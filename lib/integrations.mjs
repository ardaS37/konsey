import { cp, lstat, mkdir, mkdtemp, realpath, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { failure } from './workspaces.mjs';

const mcpName = /^[a-zA-Z0-9_-]{1,64}$/;

export function parseMcp({ name, transport, url, command, args }) {
  if (typeof name !== 'string' || !mcpName.test(name) || name.toLowerCase() === 'tezgah') throw failure('Geçerli ve benzersiz bir MCP sunucu adı gir.');
  if (transport === 'http') {
    const parsed = typeof url === 'string' && url.length <= 2048 ? URL.parse(url) : null;
    if (!parsed || !['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.hash) throw failure('Geçerli bir HTTP veya HTTPS MCP adresi gir.');
    return { name, transport, url: parsed.href };
  }
  if (transport !== 'stdio' || typeof command !== 'string' || !command.trim() || command.length > 1000 || /[\x00-\x1f]/.test(command) ||
      !Array.isArray(args) || args.length > 60 || args.some((arg) => typeof arg !== 'string' || arg.length > 2000 || arg.includes('\0'))) {
    throw failure('MCP programını ve bağımsız değişkenlerini kontrol et.');
  }
  return { name, transport, command: command.trim(), args };
}

export async function importSkill(project, provider, folder) {
  if (typeof folder !== 'string' || !path.isAbsolute(folder)) throw failure('Skill klasörünün tam yolunu seç.');
  const source = await realpath(folder);
  const name = path.basename(source);
  const manifest = await lstat(path.join(source, 'SKILL.md')).catch((error) => { if (error.code !== 'ENOENT') throw error; });
  if (!manifest?.isFile() || !/^[a-zA-Z0-9_-]{1,80}$/.test(name)) throw failure('SKILL.md içeren bir skill klasörü seç.');

  let parent = project.root;
  const root = { claude: '.claude', copilot: '.github', opencode: '.opencode' }[provider] || '.agents';
  for (const segment of [root, 'skills']) {
    parent = path.join(parent, segment);
    try { await mkdir(parent); } catch (error) { if (error.code !== 'EEXIST') throw error; }
    const resolved = await realpath(parent);
    if (path.relative(parent, resolved) || !(await stat(resolved)).isDirectory()) throw failure('Skill hedefi proje klasöründe bir dizin olmalı.');
  }
  const destination = path.join(parent, name);
  async function checkDestination() {
    try { await lstat(destination); } catch (error) { if (error.code === 'ENOENT') return; throw error; }
    throw failure('Bu skill bu projede zaten var.', 409);
  }
  await checkDestination();
  const staging = await mkdtemp(path.join(parent, '.eksen-skill-'));
  try {
    const copy = path.join(staging, name);
    await cp(source, copy, { recursive: true, async filter(item) {
      const entry = await lstat(item);
      if (!entry.isFile() && !entry.isDirectory()) throw failure('Skill klasörü yalnızca dosya ve dizin içerebilir.');
      return path.basename(item) !== '.git';
    } });
    await checkDestination();
    await rename(copy, destination);
  } finally { await rm(staging, { recursive: true, force: true }); }
  return { name, path: path.relative(project.root, destination).split(path.sep).join('/') };
}
