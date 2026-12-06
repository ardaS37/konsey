import { stat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { failure, writeAtomic } from './workspaces.mjs';

const variableName = /^[A-Z_][A-Z0-9_]{0,99}$/;
const validObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

export function openCodeSettings(dataDir, vault, temporary = false) {
  const filename = path.join(dataDir, 'opencode.settings');
  let pending = Promise.resolve();
  let cached;
  let loading;

  function load() {
    if (cached) return Promise.resolve(cached);
    loading ??= (async () => {
      const encrypted = !vault && temporary ? undefined : await readFile(filename).catch((error) => { if (error.code !== 'ENOENT') throw error; });
      if (!encrypted) return (cached = { executable: '', config: '', tokens: {} });
      if (!vault || !await vault.isAsyncEncryptionAvailable()) throw failure('OpenCode ayarlarını açmak için masaüstü Konsey’i kullan.');
      try {
        const { result } = await vault.decryptStringAsync(encrypted);
        return (cached = JSON.parse(result));
      } catch { throw failure('OpenCode ayarlarının şifresi çözülemedi.'); }
    })().finally(() => { loading = undefined; });
    return loading;
  }

  function summary(settings) {
    return { executable: settings.executable, hasConfig: !!settings.config, tokenNames: Object.keys(settings.tokens).sort(), desktop: !!vault || temporary, temporary: !vault && temporary };
  }

  return {
    async get() { return summary(await load()); },
    async launch() {
      const { executable, config, tokens } = await load();
      if (!config && !Object.keys(tokens).length) return { executable: executable || undefined };
      const env = { ...process.env, ...tokens };
      if (config) env.OPENCODE_CONFIG_CONTENT = JSON.stringify(JSON.parse(config, (_, value) =>
        typeof value === 'string' ? value.replace(/\{env:([\w]+)\}/g, (_match, name) => env[name] ?? '') : value));
      return {
        executable: executable || undefined,
        env,
        secrets: [...Object.values(tokens), ...[...config.matchAll(/"(?:apiKey|accessToken|token|secret|authorization)"\s*:\s*"([^"\r\n]+)"/gi)].map((match) => match[1])],
      };
    },
    save(input) {
      const write = pending.then(async () => {
        if ((!vault && !temporary) || (vault && !await vault.isAsyncEncryptionAvailable())) throw failure('OpenCode ayarları için güvenli saklama alanı açılamadı.');
        const old = await load();
        const next = { ...old, tokens: { ...old.tokens } };
        if (input.executable !== undefined) {
          const value = input.executable;
          if (typeof value !== 'string' || (value && (!path.isAbsolute(value) || (process.platform === 'win32' && !/\.exe$/i.test(value)) ||
              !(await stat(value).catch(() => null))?.isFile()))) throw failure('OpenCode çalıştırılabilir dosyasının tam yolunu gir.');
          next.executable = value;
        }
        if (input.config !== undefined) {
          if (typeof input.config !== 'string' || input.config.length > 100_000) throw failure('Geçerli bir OpenCode JSON nesnesi gir.');
          if (input.config) {
            let config;
            try { config = JSON.parse(input.config); } catch { throw failure('Geçerli bir OpenCode JSON nesnesi gir.'); }
            if (!validObject(config)) throw failure('Geçerli bir OpenCode JSON nesnesi gir.');
            next.config = JSON.stringify(config);
          } else next.config = '';
        }
        if (input.tokenName !== undefined) {
          const { tokenName, token } = input;
          if (typeof tokenName !== 'string' || !variableName.test(tokenName) || tokenName === 'OPENCODE_CONFIG_CONTENT' ||
              (token !== null && (typeof token !== 'string' || !token.trim() || token.length > 8000 || /[\x00\r\n]/.test(token)))) {
            throw failure('Geçerli bir değişken adı ve token gir.');
          }
          if (token === null) delete next.tokens[tokenName];
          else next.tokens[tokenName] = token;
        }
        if (vault) await writeAtomic(filename, await vault.encryptStringAsync(JSON.stringify(next)));
        cached = next;
        return summary(next);
      });
      pending = write.catch(() => {});
      return write;
    },
  };
}
