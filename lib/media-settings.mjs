import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { failure, writeAtomic } from './workspaces.mjs';
import { apiProviders } from './api-providers.mjs';
import { agentAuthKinds } from './agent-auth.mjs';

const services = ['higgsfield', 'elevenlabs', ...Object.keys(apiProviders), ...Object.keys(agentAuthKinds)];
const validKey = (value) => typeof value === 'string' && value.length <= 4096 && /^[\x21-\x7e]+$/.test(value);
const kindsFor = (service) => Object.hasOwn(agentAuthKinds, service) ? agentAuthKinds[service] : undefined;
const validCredential = (value, kinds) => !!value && typeof value.kind === 'string' && Object.hasOwn(kinds, value.kind) &&
  typeof value.enabled === 'boolean' && validKey(value.key) && value.key.length >= 8;

export function mediaSettings(dataDir, vault, temporary = false) {
  const filename = path.join(dataDir, 'media.settings');
  let memory = {};
  let pending = Promise.resolve();

  async function storageMode() {
    if (vault && await vault.isAsyncEncryptionAvailable().catch(() => false)) return 'encrypted';
    return !vault && temporary ? 'session' : 'unavailable';
  }

  async function load(storage) {
    if (storage === 'session') return memory;
    if (storage !== 'encrypted') return {};
    try {
      const encrypted = await readFile(filename).catch((error) => { if (error.code !== 'ENOENT') throw error; });
      if (!encrypted) return {};
      const { result } = await vault.decryptStringAsync(encrypted);
      const saved = JSON.parse(result);
      return Object.fromEntries(services.filter((service) => {
        const kinds = kindsFor(service);
        return kinds ? validCredential(saved[service], kinds) : validKey(saved[service]);
      }).map((service) => [service, saved[service]]));
    } catch { throw failure('API anahtarları açılamadı.'); }
  }

  function summary(storage, keys) {
    return { storage, services: Object.fromEntries(services.map((service) => {
      const saved = keys[service];
      const kinds = kindsFor(service);
      return [service, { hasKey: !!saved, ...(kinds && { kinds, kind: saved?.kind, enabled: saved?.enabled ?? false }) }];
    })) };
  }

  return {
    async get() {
      await pending;
      const storage = await storageMode();
      return summary(storage, await load(storage));
    },
    async key(service) {
      if (!services.includes(service) || kindsFor(service)) return undefined;
      await pending;
      return (await load(await storageMode()))[service];
    },
    async credential(service) {
      if (!kindsFor(service)) return undefined;
      await pending;
      return (await load(await storageMode()))[service];
    },
    save({ service, key, kind, enabled }) {
      if (!services.includes(service)) throw failure('Geçersiz API servisi.');
      const kinds = kindsFor(service);
      const value = typeof key === 'string' ? key.trim() : key;
      const toggle = kinds && value === undefined && typeof enabled === 'boolean';
      if (!toggle && value !== null && (kinds ? !validCredential({ kind, key: value, enabled: true }, kinds) : !validKey(value))) {
        throw failure(kinds ? 'Geçerli bir anahtar veya token gir.' : 'Geçerli bir API anahtarı gir.');
      }
      const write = pending.then(async () => {
        const storage = await storageMode();
        if (storage === 'unavailable') throw failure('API anahtarlarını kaydetmek için masaüstü Konsey’i kullan.');
        const keys = { ...await load(storage) };
        if (toggle) {
          if (!keys[service]) throw failure('Önce bir anahtar veya token kaydet.');
          keys[service] = { ...keys[service], enabled };
        } else if (value === null) delete keys[service];
        else keys[service] = kinds ? { kind, key: value, enabled: true } : value;
        if (storage === 'encrypted') {
          try { await writeAtomic(filename, await vault.encryptStringAsync(JSON.stringify(keys))); }
          catch { throw failure('API anahtarları kaydedilemedi.'); }
        } else memory = keys;
        return summary(storage, keys);
      });
      pending = write.catch(() => {});
      return write;
    },
  };
}
