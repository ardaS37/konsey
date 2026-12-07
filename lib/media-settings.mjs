import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { failure, writeAtomic } from './workspaces.mjs';
import { apiProviders } from './api-providers.mjs';

const services = ['higgsfield', 'elevenlabs', ...Object.keys(apiProviders)];
const validKey = (value) => typeof value === 'string' && value.length <= 4096 && /^[\x21-\x7e]+$/.test(value);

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
      return Object.fromEntries(services.filter((service) => validKey(saved[service])).map((service) => [service, saved[service]]));
    } catch { throw failure('API anahtarları açılamadı.'); }
  }

  function summary(storage, keys) {
    return { storage, services: Object.fromEntries(services.map((service) => [service, { hasKey: !!keys[service] }])) };
  }

  return {
    async get() {
      await pending;
      const storage = await storageMode();
      return summary(storage, await load(storage));
    },
    async key(service) {
      if (!services.includes(service)) return undefined;
      await pending;
      return (await load(await storageMode()))[service];
    },
    save({ service, key }) {
      if (!services.includes(service)) throw failure('Geçersiz API servisi.');
      const value = typeof key === 'string' ? key.trim() : key;
      if (value !== null && !validKey(value)) throw failure('Geçerli bir API anahtarı gir.');
      const write = pending.then(async () => {
        const storage = await storageMode();
        if (storage === 'unavailable') throw failure('API anahtarlarını kaydetmek için masaüstü Konsey’i kullan.');
        const keys = { ...await load(storage) };
        if (value === null) delete keys[service];
        else keys[service] = value;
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
