import { createHash, randomUUID } from 'node:crypto';
import { constants, realpath as resolveLinks } from 'node:fs';
import { cp, mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const maxFile = 750_000;
const ignored = new Set(['.git', 'node_modules', '.next', '.venv', '__pycache__', 'dist', 'coverage']);
const utf8 = new TextDecoder('utf-8', { fatal: true });
const revision = (bytes) => createHash('sha256').update(bytes).digest('hex');
const realpath = promisify(resolveLinks);

export function failure(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

export async function writeAtomic(target, content, mode = 0o600) {
  const temporary = path.join(path.dirname(target), `.eksen-${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, content, { flag: 'wx', mode });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true }).catch(() => {});
  }
}

function splitView({ agents, selectedId, viewMode, orchestration, queuedHandoffs, messageQueues, activeFile, rightPanel, teamId, teamList, ...settings }) {
  return { settings, workspace: { agents, selectedId, viewMode, orchestration, queuedHandoffs, messageQueues, activeFile, rightPanel, teamId, teamList } };
}

function showWorkspace(record) {
  if (!record?.groups) return record ?? null;
  const { groups, teamId, activeFile, rightPanel } = record;
  return { ...groups.find((group) => group.id === teamId)?.content, activeFile, rightPanel, teamId,
    teamList: groups.map(({ id, name, collapsed }) => ({ id, name, collapsed })) };
}

function saveWorkspace(previous, { teamId, teamList, activeFile, rightPanel, ...content }) {
  if (!Array.isArray(teamList) || !teamList.some((team) => team.id === teamId)) return { ...content, activeFile, rightPanel };
  const saved = new Map(previous?.groups?.map((group) => [group.id, group.content]) ?? []);
  return { teamId, activeFile, rightPanel, groups: teamList.map(({ id, name, collapsed }) => ({
    id, name, collapsed, content: id === teamId ? content : saved.get(id),
  })) };
}

export async function openState(dataDir, exampleDir) {
  await mkdir(dataDir, { recursive: true });
  const demo = path.join(dataDir, 'mini-proje');
  try { await stat(demo); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await cp(exampleDir, demo, { recursive: true });
  }
  const filename = path.join(dataDir, 'workbench.json');
  let stored = {};
  try { stored = JSON.parse(await readFile(filename, 'utf8')); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const first = { id: 'demo', root: await realpath(demo), name: 'mini-proje', initialFile: 'src/format.js' };
  const projects = new Map([[first.id, first], ...(stored.projects ?? []).filter((item) => item.id !== 'demo').map((item) => [item.id, item])]);
  const workspaces = new Map(Object.entries(stored.workspaces ?? {}).filter(([id]) => projects.has(id)));
  let integrations = stored.integrations ?? {};
  const taskSettings = new Map(Object.entries(stored.taskSettings ?? {}).filter(([id]) => projects.has(id)));
  let localEndpoints = stored.localEndpoints ?? {};
  let view = stored.view ?? null;
  if (view) {
    const id = projects.has(view.editorProject) ? view.editorProject : first.id;
    const { settings, workspace } = splitView(view);
    if (Array.isArray(workspace.agents) && !workspaces.has(id)) workspaces.set(id, workspace);
    view = { ...settings, editorProject: id };
  }
  let lastWrite = Promise.resolve();
  const persist = (updateIntegrations) => {
    const write = lastWrite.then(async () => {
      const next = updateIntegrations ? updateIntegrations(integrations) : integrations;
      const snapshot = JSON.stringify({ projects: [...projects.values()], view, workspaces: Object.fromEntries(workspaces), integrations: next, taskSettings: Object.fromEntries(taskSettings), localEndpoints });
      await writeAtomic(filename, snapshot);
      integrations = next;
    });
    lastWrite = write.catch(() => {});
    return write;
  };
  function branchPath(project, team, agent, branch) {
    if (!projects.has(project)) throw failure('Proje bulunamadı.', 404);
    if (![project, team, agent, branch].every((part) => typeof part === 'string' && /^[a-z0-9_-]{1,100}$/i.test(part))) {
      throw failure('Geçersiz sohbet dalı.');
    }
    return path.join(dataDir, 'branches', project, team, agent, `${branch}.json`);
  }
  return {
    localEndpoints: () => localEndpoints,
    async setLocalEndpoints(value) {
      localEndpoints = value;
      await persist();
    },
    tasks(id) {
      if (!projects.has(id)) throw failure('Project not found.', 404);
      return taskSettings.get(id) ?? { commands: [], templates: [] };
    },
    async setTasks(id, value) {
      this.tasks(id);
      taskSettings.set(id, value);
      await persist();
    },
    snapshot: () => ({ projects: [...projects.values()], view: view ? { ...view, ...showWorkspace(workspaces.get(view.editorProject)) } : null }),
    mcp(project, provider) { return integrations[project]?.[provider] ?? []; },
    async addMcp(project, provider, server) {
      await persist((current) => {
        const group = current[project] ?? {};
        const servers = group[provider] ?? [];
        if (servers.some((entry) => entry.name.toLowerCase() === server.name.toLowerCase())) throw failure('Bu MCP sunucu adı zaten kullanılıyor.', 409);
        return { ...current, [project]: { ...group, [provider]: [...servers, server] } };
      });
      return integrations[project][provider];
    },
    workspace(id) {
      if (!projects.has(id)) throw failure('Proje bulunamadı.', 404);
      return showWorkspace(workspaces.get(id));
    },
    async updateWorkspace(id, content) {
      if (!projects.has(id)) throw failure('Proje bulunamadı.', 404);
      if (!Array.isArray(content.agents)) throw failure('Geçersiz çalışma alanı ayarı.');
      workspaces.set(id, saveWorkspace(workspaces.get(id), content));
      await persist();
    },
    team(project, id) {
      if (!projects.has(project)) throw failure('Proje bulunamadı.', 404);
      return workspaces.get(project)?.groups?.find((group) => group.id === id)?.content ?? null;
    },
    councilTeam(project, id) {
      if (!projects.has(project)) throw failure('Proje bulunamadı.', 404);
      const workspace = workspaces.get(project);
      if (workspace?.groups) {
        const group = workspace.groups.find((entry) => entry.id === id);
        return group ? group.content ?? {} : null;
      }
      return id === 'default' ? workspace ?? {} : null;
    },
    async branch(project, team, agent, branch) {
      const file = branchPath(project, team, agent, branch);
      try { return JSON.parse(await readFile(file, 'utf8')); }
      catch (error) {
        if (error.code === 'ENOENT') throw failure('Sohbet dalı bulunamadı.', 404);
        throw error;
      }
    },
    async saveBranch(project, team, agent, branch, data) {
      const file = branchPath(project, team, agent, branch);
      if (!data || !Array.isArray(data.messages) || typeof data.draft !== 'string') throw failure('Geçersiz sohbet dalı.');
      await mkdir(path.dirname(file), { recursive: true });
      await writeAtomic(file, JSON.stringify(data));
    },
    flush: () => lastWrite,
    project(id) {
      const project = projects.get(id);
      if (!project) throw failure('Proje bulunamadı.', 404);
      return project;
    },
    async add(root, metadata = {}) {
      if (typeof root !== 'string' || !path.isAbsolute(root)) throw failure('Tam bir klasör yolu gir.');
      const resolved = await realpath(root);
      if (!(await stat(resolved)).isDirectory()) throw failure('Bir klasör seç.');
      const existing = [...projects.values()].find((project) => !path.relative(project.root, resolved));
      if (existing) return existing;
      const project = { id: randomUUID(), root: resolved, name: path.basename(resolved) || resolved, ...metadata };
      projects.set(project.id, project);
      await persist();
      return project;
    },
    async remove(id) {
      if (id === first.id) throw failure('The sample project is built in.');
      this.project(id);
      projects.delete(id);
      workspaces.delete(id);
      taskSettings.delete(id);
      if (view?.editorProject === id) view = { ...view, editorProject: first.id };
      await persist((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
      await rm(path.join(dataDir, 'branches', id), { recursive: true, force: true });
    },
    async removeTeam(project, id) {
      this.project(project);
      if (!/^[a-z0-9_-]{1,100}$/i.test(id) || workspaces.get(project)?.groups?.some((group) => group.id === id)) {
        throw failure('Switch away from the deleted team first.', 409);
      }
      await rm(path.join(dataDir, 'branches', project, id), { recursive: true, force: true });
    },
    async searchConversations(project, value) {
      this.project(project);
      const query = value.trim().slice(0, 200).toLowerCase();
      if (!query) return { results: [] };
      const record = workspaces.get(project);
      const groups = record?.groups ?? [{ id: 'default', content: record }];
      const results = [];
      for (const { id: team, content } of groups) {
        for (const job of [...(content?.orchestration?.jobs ?? [])].reverse()) {
          if (results.length >= 100) break;
          const value = [job.prompt, job.result].filter((part) => typeof part === 'string').join('\n');
          const index = value.toLowerCase().indexOf(query);
          if (index !== -1) results.push({ team, agent: job.leaderId, branch: job.branchId, name: job.workerName, job: job.id,
            text: value.slice(Math.max(0, index - 65), index + query.length + 85) });
        }
        for (const agent of content?.agents ?? []) {
          if (results.length >= 100) break;
          const scan = (messages, branch) => {
            for (const message of [...messages].reverse()) {
              if (results.length >= 100) break;
              const value = [message.text, message.output, message.title].filter((part) => typeof part === 'string').join('\n');
              const index = value.toLowerCase().indexOf(query);
              if (index !== -1) results.push({ team, agent: agent.id, name: agent.name, branch, message: message.id, text: value.slice(Math.max(0, index - 65), index + query.length + 85) });
            }
          };
          scan(agent.messages ?? [], agent.branchId);
          for (const branch of agent.branches ?? []) {
            if (results.length >= 100) break;
            if (branch.id === (agent.branchId || 'main')) continue;
            try { scan((await this.branch(project, team, agent.id, branch.id)).messages, branch.id); }
            catch (error) { if (error.status !== 404) throw error; }
          }
        }
      }
      return { results };
    },
    async update(viewData) {
      if (!viewData || typeof viewData !== 'object' || Array.isArray(viewData)) throw failure('Geçersiz çalışma alanı ayarı.');
      const { settings, workspace } = splitView(viewData);
      const id = settings.editorProject ?? first.id;
      if (!projects.has(id)) throw failure('Proje bulunamadı.', 404);
      if (Array.isArray(workspace.agents)) workspaces.set(id, saveWorkspace(workspaces.get(id), workspace));
      view = { ...settings, editorProject: id };
      await persist();
    },
  };
}

function relativeParts(file) {
  if (typeof file !== 'string' || file.length > 2048) throw failure('Geçersiz dosya yolu.');
  if (!file) return [];
  const parts = file.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || /[\x00-\x1f]/.test(part) ||
      (process.platform === 'win32' && /[<>:"\\|?*]|[ .]$/.test(part)) || ignored.has(part.toLowerCase()))) {
    throw failure('Geçersiz veya hariç tutulan dosya yolu.');
  }
  return parts;
}

export async function projectPath(project, file) {
  const target = await realpath(path.join(project.root, ...relativeParts(file)));
  const relative = path.relative(project.root, target);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative) || relative.split(path.sep).some((part) => ignored.has(part.toLowerCase()))) {
    throw failure('Dosya proje klasörünün dışında.', 403);
  }
  return target;
}

export async function listFiles(project, directory) {
  const entries = await readdir(await projectPath(project, directory), { withFileTypes: true });
  return entries.filter((entry) => !ignored.has(entry.name.toLowerCase()) && !entry.name.startsWith('.eksen-') && (entry.isFile() || entry.isDirectory()))
    .map((entry) => ({ name: entry.name, file: directory ? `${directory}/${entry.name}` : entry.name, folder: entry.isDirectory() }))
    .sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name, 'tr'));
}

export async function searchFiles(project, query, locale = 'en', filter) {
  const search = String(query || '').trim().toLocaleLowerCase(locale).slice(0, 120);
  if (!search) return { files: [] };
  const directories = [''];
  const files = [];
  for (let index = 0; index < directories.length && index < 1200 && files.length < 150; index++) {
    let entries;
    try { entries = await listFiles(project, directories[index]); }
    catch (error) { if (index === 0) throw error; continue; }
    for (const entry of entries) {
      if (filter && !filter(entry)) continue;
      if (entry.folder) directories.push(entry.file);
      else if (entry.file.toLocaleLowerCase(locale).includes(search)) files.push(entry.file);
      if (files.length === 150) break;
    }
  }
  return { files, truncated: files.length === 150 || directories.length > 1200 };
}

async function fileBytes(target) {
  const handle = await open(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > maxFile) throw failure('Editör en fazla 750 KB boyutunda metin dosyalarını açar.', 413);
    const bytes = Buffer.alloc(info.size + 1);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    if (bytesRead > maxFile || bytesRead !== info.size) throw failure('Dosya okunurken değişti. Tekrar aç.', 409);
    return bytes.subarray(0, bytesRead);
  } finally { await handle.close(); }
}

export async function readText(project, file) {
  const raw = await fileBytes(await projectPath(project, file));
  let text;
  try {
    if (raw.includes(0)) throw new Error();
    text = utf8.decode(raw);
  } catch { throw failure('Bu dosya UTF-8 metni olarak açılamıyor.', 415); }
  return { text: text.replace(/\r\n/g, '\n'), revision: revision(raw), eol: text.includes('\r\n') ? 'CRLF' : 'LF' };
}

export async function saveText(project, file, text, expectedRevision) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > maxFile || text.includes('\0')) throw failure('Geçerli bir metin dosyası kaydet.', 413);
  const target = await projectPath(project, file);
  const [raw, info] = await Promise.all([fileBytes(target), stat(target)]);
  if (revision(raw) !== expectedRevision) throw failure('Dosya diskte değişti. Kendi düzenlemeni kopyalayıp dosyayı yeniden yükle.', 409);
  const eol = raw.includes('\r\n') ? 'CRLF' : 'LF';
  const bom = raw.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) ? '\uFEFF' : '';
  const output = Buffer.from(bom + (eol === 'CRLF' ? text.replace(/(?<!\r)\n/g, '\r\n') : text));
  if (output.length > maxFile) throw failure('Dosya 750 KB sınırını aşıyor.', 413);
  await writeAtomic(target, output, info.mode & 0o777);
  return { revision: revision(output), eol };
}

export async function createFile(project, file) {
  const parts = relativeParts(file);
  const name = parts.pop();
  if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) throw failure('Geçerli bir dosya adı gir.');
  const parent = await projectPath(project, parts.join('/'));
  await writeFile(path.join(parent, name), '', { flag: 'wx' });
  return { file };
}
