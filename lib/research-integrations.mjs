import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { failure, projectPath, readText, searchFiles, writeAtomic } from './workspaces.mjs';

export const notebookHome = 'https://notebooklm.google.com/';

export function notebookLink(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  const url = URL.parse(value.trim());
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  if (['notebooklm.google.com', 'notebook.google.com'].includes(url.hostname) &&
      /^\/(?:u\/\d+\/)?(?:notebook\/[\w-]{1,160}\/?)?$/.test(url.pathname)) return `${url.origin}${url.pathname}`;
  if (['notebook.cloud.google.com', 'notebook.cloud.google'].includes(url.hostname) &&
      /^\/(?:us|eu|global)\/notebook\/[\w-]{1,160}\/?$/.test(url.pathname)) {
    const project = url.searchParams.get('project');
    if (/^\d{1,24}$/.test(project ?? '')) return `${url.origin}${url.pathname}?project=${project}`;
  }
  return null;
}

const visiblePath = (file) => !file.split('/').some((part) => part.startsWith('.'));
const markdownPath = (file) => typeof file === 'string' && visiblePath(file) && /\.md$/i.test(file);

export function researchIntegrations(dataDir) {
  const filename = path.join(dataDir, 'research-integrations.json');
  let pending = Promise.resolve();

  async function load() {
    const file = await readFile(filename, 'utf8').catch((error) => { if (error.code !== 'ENOENT') throw error; });
    const data = file ? JSON.parse(file) : {};
    return { notebook: notebookLink(data.notebook) ?? '', vault: typeof data.vault === 'string' && path.isAbsolute(data.vault) ? data.vault : '' };
  }

  async function update(change) {
    const write = pending.then(async () => {
      const next = { ...await load(), ...change };
      await writeAtomic(filename, JSON.stringify(next));
      return next;
    });
    pending = write.catch(() => {});
    return write;
  }

  async function currentVault() {
    await pending;
    const { vault } = await load();
    if (!vault) throw failure('Önce bir Obsidian kasası bağla.', 409);
    const root = await realpath(vault);
    if (path.relative(vault, root)) throw failure('Obsidian kasası taşınmış. Klasörü yeniden seç.', 409);
    return { root };
  }

  async function selectedNote(file) {
    if (!markdownPath(file)) throw failure('Kasadan bir Markdown notu seç.');
    const vault = await currentVault();
    const target = await projectPath(vault, file);
    const relative = path.relative(vault.root, target).split(path.sep).join('/');
    if (!markdownPath(relative) || !(await stat(target)).isFile()) throw failure('Kasadan bir Markdown notu seç.');
    return { vault, target, relative };
  }

  return {
    async get() { await pending; return load(); },
    saveNotebook(value) {
      const notebook = value === '' ? '' : notebookLink(value);
      if (notebook === null) throw failure('Geçerli bir NotebookLM defter bağlantısı gir.');
      return update({ notebook });
    },
    async saveVault(folder) {
      if (folder === '') return update({ vault: '' });
      if (typeof folder !== 'string' || folder.length > 2048 || !path.isAbsolute(folder)) throw failure('Tam bir klasör yolu gir.');
      const vault = await realpath(folder);
      if (!(await stat(vault)).isDirectory()) throw failure('Bir klasör seç.');
      return update({ vault });
    },
    async notes(query, locale) {
      return searchFiles(await currentVault(), query?.trim() || '.md', locale, (entry) => visiblePath(entry.file) && (entry.folder || markdownPath(entry.file)));
    },
    async note(file) {
      const { vault, relative } = await selectedNote(file);
      const { text } = await readText(vault, relative);
      return { file: relative, text: text.slice(0, 26_000) };
    },
    async obsidianUrl(file) {
      const target = file === '' ? (await currentVault()).root : (await selectedNote(file)).target;
      return `obsidian://open?path=${encodeURIComponent(target)}`;
    },
  };
}
