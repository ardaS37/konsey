import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, realpath, stat } from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { collect } from './lib/process.mjs';
import { changes, fileDiff, git } from './lib/diff.mjs';
import { createAgentTools } from './lib/agent-tools.mjs';
import { councilInstructions, createCouncilTools, externalMember, openCouncil } from './lib/council.mjs';
import { defaultDataDir, mcpConnectionFile } from './lib/data-dir.mjs';
import { mcpEndpoint } from './lib/mcp.mjs';
import { apiProviders } from './lib/api-providers.mjs';
import { importSkill, parseMcp } from './lib/integrations.mjs';
import { mediaSettings } from './lib/media-settings.mjs';
import { agentAuth, agentAuthKinds } from './lib/agent-auth.mjs';
import { researchIntegrations } from './lib/research-integrations.mjs';
import { validatedAnswers } from './lib/questions.mjs';
import { openCodeSettings } from './lib/opencode-settings.mjs';
import { getCatalog, getClaudeContext, getProviderUsage, installProviderPlugin, providers, runAgent } from './lib/providers.mjs';
import { createFile, failure, listFiles, openState, projectPath, readText, saveText, searchFiles, writeAtomic } from './lib/workspaces.mjs';
import { normalizeLocale, translate } from './ui/i18n.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const resolvePackage = createRequire(import.meta.url).resolve;
const katexDist = path.dirname(resolvePackage('katex'));
const domPurifyDist = path.dirname(resolvePackage('dompurify'));
const xtermRoot = path.dirname(path.dirname(resolvePackage('@xterm/xterm')));
const xtermFitDist = path.dirname(resolvePackage('@xterm/addon-fit'));
const javascript = 'text/javascript; charset=utf-8';
export { defaultDataDir };
const staticFiles = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/themes.css': ['themes.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/editor.js': ['editor.js', 'text/javascript; charset=utf-8'],
  '/file-preview.js': ['file-preview.js', 'text/javascript; charset=utf-8'],
  '/i18n.js': ['i18n.js', 'text/javascript; charset=utf-8'],
  '/inspector.js': ['inspector.js', 'text/javascript; charset=utf-8'],
  '/markdown.js': ['markdown.js', javascript],
  '/terminal.js': ['terminal.js', javascript],
  '/logo.png': ['logo.png', 'image/png'],
  '/vendor/marked.js': [resolvePackage('marked'), javascript],
  '/vendor/katex/katex.mjs': [path.join(katexDist, 'katex.mjs'), javascript],
  '/vendor/katex/katex.min.css': [path.join(katexDist, 'katex.min.css'), 'text/css; charset=utf-8'],
  '/vendor/dompurify.mjs': [path.join(domPurifyDist, 'purify.es.mjs'), javascript],
  '/vendor/xterm.mjs': [path.join(xtermRoot, 'lib', 'xterm.mjs'), javascript],
  '/vendor/xterm.css': [path.join(xtermRoot, 'css', 'xterm.css'), 'text/css; charset=utf-8'],
  '/vendor/xterm-fit.mjs': [path.join(xtermFitDist, 'addon-fit.mjs'), javascript],
};

function json(response, value, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

async function readBody(request, limit) {
  if (Number(request.headers['content-length']) > limit) throw failure('İstek boyutu sınırı aşıldı.', 413);
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw failure('İstek boyutu sınırı aşıldı.', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function parseBody(request, limit = 1_600_000) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') throw failure('JSON istek gövdesi gerekiyor.', 415);
  const input = await readBody(request, limit);
  try {
    const body = JSON.parse(input.toString('utf8'));
    if (!body || Array.isArray(body) || typeof body !== 'object') throw new Error();
    return body;
  } catch { throw failure('Geçersiz istek gövdesi.'); }
}

let picking = false;
async function pickFolder(locale) {
  if (process.platform !== 'win32') throw failure('Klasör yolunu elle gir.');
  if (picking) throw failure('Klasör seçici zaten açık.', 409);
  picking = true;
  try {
    const script = '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); Add-Type -AssemblyName System.Windows.Forms; $owner = New-Object System.Windows.Forms.Form; $owner.ShowInTaskbar = $false; $owner.Opacity = 0; $owner.TopMost = $true; $owner.Show(); $dialog = New-Object System.Windows.Forms.FolderBrowserDialog; $dialog.Description = $env:TEZGAH_PICKER_TITLE; $dialog.ShowNewFolderButton = $false; if ($dialog.ShowDialog($owner) -eq "OK") { [Console]::Write($dialog.SelectedPath) }; $dialog.Dispose(); $owner.Dispose()';
    const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-STA', '-Command', script], {
      windowsHide: true,
      env: { ...process.env, TEZGAH_PICKER_TITLE: translate(locale, 'Konsey · Proje klasörü aç') },
    });
    const result = await collect(child, { timeout: 180_000 });
    if (result.code !== 0) throw failure('Klasör seçici açılamadı. Klasör yolunu elle girebilirsin.');
    return result.stdout.trim();
  } finally { picking = false; }
}

function publicError(error) {
  if (error.status) return [error.status, error.message];
  if (error.code === 'ENOENT') return [404, 'Klasör veya dosya diskte bulunamadı.'];
  if (error.code === 'EEXIST') return [409, 'Bu isimde bir dosya zaten var.'];
  if (['EACCES', 'EPERM'].includes(error.code)) return [403, 'Klasöre veya dosyaya erişim izni yok.'];
  if (error.code === 'ENOTDIR') return [400, 'Geçerli bir klasör seç.'];
  console.error(error);
  return [500, 'Yerel işlem başarısız oldu.'];
}

function validImages(image, photos) {
  const base64 = (value) => typeof value === 'string' && value.length <= 1_200_000 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
  if (image && !base64(image)) return false;
  if (photos === undefined) return true;
  return Array.isArray(photos) && photos.length <= 4 && photos.every((item) => item && ['image/png', 'image/jpeg'].includes(item.mimeType) && base64(item.data)) &&
    (image?.length || 0) + photos.reduce((size, item) => size + item.data.length, 0) <= 1_200_000;
}

export async function startServer({
  dataDir = defaultDataDir, exampleDir = path.join(here, 'example'), port = 0,
  runner = runAgent, catalog = getCatalog, usage = getProviderUsage, claudeContext = getClaudeContext, folderPicker = pickFolder,
  installPlugin = installProviderPlugin, openProjectItem, openObsidian, desktopTools = {}, preview, terminals, secretStorage, temporarySecrets, trayAvailable = false, checkUpdates, onTurnCompleted,
} = {}) {
  const state = await openState(dataDir, exampleDir);
  const council = openCouncil(dataDir, state);
  const openCode = openCodeSettings(dataDir, secretStorage, temporarySecrets);
  const media = mediaSettings(dataDir, secretStorage, temporarySecrets);
  const nativeAuth = agentAuth(dataDir, media);
  const providerLaunch = async (provider) => provider === 'opencode' ? openCode.launch()
    : Object.hasOwn(apiProviders, provider) && apiProviders[provider].local ? { endpoint: state.localEndpoints()[provider] }
    : Object.hasOwn(apiProviders, provider) ? { apiKey: await media.key(provider) } : nativeAuth(provider);
  const research = researchIntegrations(dataDir);
  const researchSummary = (settings) => ({ ...settings, canOpenObsidian: !!openObsidian });
  const token = randomBytes(32).toString('hex');
  const mcpToken = randomBytes(32).toString('hex');
  const active = new Map();
  const catalogCache = new Map();
  const usageReports = new Map();
  const usageReads = new Map();
  const usageKey = (provider, launch) => launch?.credential
    ? `${provider}:${launch.credential.kind}:${createHash('sha256').update(launch.credential.key).digest('hex')}` : provider;
  const saving = new Set();
  const mcp = new Map();
  const externalTools = createCouncilTools({
    council, state, id: externalMember.id, writable: true,
    getScope: ({ project_id, team_id }) => ({ room: council.scope(project_id, team_id), project: state.project(project_id) }),
    discover: () => ({
      activeProject: state.snapshot().view?.editorProject ?? 'demo',
      projects: state.snapshot().projects.map(({ id, name }) => {
        const workspace = state.workspace(id);
        return { id, name, activeTeam: workspace?.teamId ?? 'default',
          teams: (workspace?.teamList ?? [{ id: 'default', name: 'Default' }]).map(({ id, name }) => ({ id, name })) };
      }),
    }),
  });
  const externalMcp = mcpEndpoint('konsey', externalTools.tools, externalTools.call,
    `${councilInstructions} Call council_projects, then pass project_id and team_id to other tools.`);
  let host, origin;
  const getLocale = () => normalizeLocale(state.snapshot().view?.locale);
  const rememberUsage = (provider, windows, merge = false) => {
    const existing = new Map((merge ? usageReports.get(provider)?.windows ?? [] : []).map((window) => [window.id, window]));
    for (const window of windows) {
      const prior = existing.get(window.id);
      existing.set(window.id, { ...window, minutes: window.minutes ?? prior?.minutes, resetAt: window.resetAt ?? prior?.resetAt });
    }
    const report = { windows: [...existing.values()], updatedAt: Date.now() };
    usageReports.set(provider, report);
    return report;
  };

  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const route = url.pathname;
    const method = request.method;
    const locale = normalizeLocale(request.headers['x-tezgah-locale'] ?? getLocale());
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
    try {
      if (request.headers.host !== host || (request.headers.origin && request.headers.origin !== origin)) throw failure('Bu yerel adres kullanılamıyor.', 403);
      if (route.startsWith('/mcp/')) {
        const endpoint = route === '/mcp/council'
          ? request.headers.authorization === `Bearer ${mcpToken}` && externalMcp : mcp.get(route);
        if (!endpoint || request.headers.origin) throw failure('Araç oturumu bulunamadı.', 404);
        if (method !== 'POST') { response.writeHead(405, { Allow: 'POST' }); response.end(); return; }
        const result = await endpoint(await parseBody(request));
        if (result) return json(response, result);
        response.writeHead(202);
        response.end();
        return;
      }
      if (!route.startsWith('/api/')) {
        const font = /^\/vendor\/katex\/fonts\/(KaTeX_[a-z]+-[a-z]+\.woff2)$/i.exec(route);
        const asset = Object.hasOwn(staticFiles, route) ? staticFiles[route] : font && [path.join(katexDist, 'fonts', font[1]), 'font/woff2'];
        if (method !== 'GET' || !asset) throw failure('Sayfa bulunamadı.', 404);
        const [file, contentType] = asset;
        const content = await readFile(path.resolve(here, 'ui', file));
        response.writeHead(200, { 'Content-Type': contentType });
        response.end(content);
        return;
      }
      if (request.headers['x-tezgah-token'] !== token) throw failure('Konsey’i başlangıç bağlantısından aç.', 403);
      const query = url.searchParams;
      if (route === '/api/state' && method === 'GET') return json(response, { ...state.snapshot(), tools: Object.keys(desktopTools), preview: !!preview, terminals: !!terminals, fileActions: !!openProjectItem, trayAvailable, updateChecks: !!checkUpdates, platform: process.platform });
      if (route === '/api/updates/check' && method === 'POST' && checkUpdates) {
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        return json(response, { status: await checkUpdates() });
      }
      if (terminals && (route === '/api/terminal' || route.startsWith('/api/terminal/'))) {
        const project = state.project(query.get('project'));
        if (route === '/api/terminal' && method === 'GET') return json(response, { profiles: terminals.profiles() });
        if (route === '/api/terminal' && method === 'POST') {
          const id = await terminals.start(project, await parseBody(request, 1024));
          return json(response, { id }, 201);
        }
        if (route === '/api/terminal/read' && method === 'POST') {
          return json(response, terminals.list(project.id, await parseBody(request, 4096)));
        }
        const session = /^\/api\/terminal\/([a-f0-9-]{36})$/.exec(route);
        if (session && method === 'POST') {
          terminals.update(project.id, session[1], await parseBody(request, 400_000));
          return json(response, { ok: true });
        }
        if (session && method === 'DELETE') {
          terminals.stop(project.id, session[1]);
          return json(response, { ok: true });
        }
      }
      if (route === '/api/workspace' && method === 'GET') return json(response, { workspace: state.workspace(query.get('project')) });
      if (route === '/api/workspace' && method === 'PUT') {
        await state.updateWorkspace(query.get('project'), await parseBody(request, 6_000_000));
        return json(response, { saved: true });
      }
      if (route === '/api/council' && ['GET', 'POST'].includes(method)) {
        const room = council.scope(query.get('project'), query.get('team'));
        if (method === 'GET') return json(response, await council.board(room, 'human', {
          limit: 30, before: query.get('before') ?? undefined,
        }));
        return json(response, await council.send(room, 'human', await parseBody(request, 32_000)));
      }
      if (route === '/api/team' && method === 'GET') return json(response, { team: state.team(query.get('project'), query.get('team')) });
      if (route === '/api/branch' && ['GET', 'PUT'].includes(method)) {
        const key = ['project', 'team', 'agent', 'branch'].map((part) => query.get(part));
        if (method === 'GET') return json(response, { branch: await state.branch(...key) });
        await state.saveBranch(...key, await parseBody(request, 6_000_000));
        return json(response, { saved: true });
      }
      if (route === '/api/changes' && method === 'GET') return json(response, await changes(state.project(query.get('project'))));
      if (route === '/api/diff' && method === 'GET') return json(response, await fileDiff(state.project(query.get('project')), query.get('file')));
      if (route === '/api/preview' && preview) {
        if (method === 'GET') return json(response, preview.state());
        if (method === 'POST') {
          try { return json(response, await preview.act(await parseBody(request, 15_000))); }
          catch (error) { throw failure(error.message); }
        }
      }
      if (route === '/api/browser/tabs' && method === 'GET') {
        if (!desktopTools.chromeTabs) throw failure('Chrome sekmeleri Electron penceresinde bağlanabilir.');
        try { return json(response, await desktopTools.chromeTabs()); }
        catch (error) { throw failure(error.message); }
      }
      if (route === '/api/state' && method === 'PUT') {
        await state.update(await parseBody(request, 6_000_000));
        return json(response, { saved: true });
      }
      if (route === '/api/project' && method === 'POST') {
        const body = await parseBody(request);
        const root = body.browse ? await folderPicker(locale) : body.root;
        return json(response, { project: root ? await state.add(root) : null });
      }
      if (route === '/api/project' && method === 'DELETE') {
        const id = query.get('project');
        if ([...active.values()].some((run) => run.project === id || run.workspaceProject === id)) throw failure('Stop the running agents before removing this project.', 409);
        await state.remove(id);
        await council.remove(id);
        return json(response, { ok: true });
      }
      if (route === '/api/team' && method === 'DELETE') {
        const project = query.get('project'), team = query.get('team');
        if ([...active.values()].some((run) => run.workspaceProject === project && run.workspaceTeam === team)) throw failure('Stop the running agents before removing this team.', 409);
        await state.removeTeam(project, team);
        await council.remove(project, team);
        return json(response, { ok: true });
      }
      if (route === '/api/conversations/search' && method === 'GET') {
        return json(response, await state.searchConversations(query.get('project'), query.get('q') ?? ''));
      }
      if (route === '/api/local-models' && ['GET', 'PUT'].includes(method)) {
        const local = Object.entries(apiProviders).filter(([, provider]) => provider.local);
        if (method === 'PUT') {
          const body = await parseBody(request);
          const value = {};
          for (const [id, provider] of local) {
            let endpoint;
            try { endpoint = new URL(body[id] || provider.url); } catch { throw failure('Enter a valid local API URL.'); }
            if (!['http:', 'https:'].includes(endpoint.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) ||
                endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw failure('Use a loopback URL without credentials, a query, or a fragment.');
            value[id] = endpoint.href.replace(/\/+$/, '');
          }
          await state.setLocalEndpoints(value);
          catalogCache.clear();
        }
        return json(response, Object.fromEntries(local.map(([id, provider]) => [id, state.localEndpoints()[id] || provider.url])));
      }
      if (route === '/api/worktree' && method === 'POST') {
        const { label } = await parseBody(request);
        const project = state.project(query.get('project'));
        const name = typeof label === 'string' ? label.trim().slice(0, 65) : '';
        if (!name) throw failure('Enter a worktree name.');
        const key = randomUUID();
        const branch = `konsey/${key}`;
        const parent = path.resolve(dataDir, 'worktrees');
        const root = path.join(parent, key);
        await mkdir(parent, { recursive: true });
        const result = await git(project.root, ['worktree', 'add', '--no-checkout', '-b', branch, root, 'HEAD'], 120_000);
        if (result.code !== 0) throw failure(result.stderr.trim() || 'Could not create the Git worktree.');
        const tree = await git(root, ['ls-tree', 'HEAD']);
        const checkout = tree.code === 0 && tree.stdout ? await git(root, ['restore', '--source=HEAD', '--staged', '--worktree', '--', '.'], 120_000) : tree;
        if (checkout.code !== 0) {
          const removed = await git(project.root, ['worktree', 'remove', '--force', root]);
          if (removed.code === 0) await git(project.root, ['branch', '-D', branch]);
          throw failure(checkout.stderr.trim() || 'Could not check out the Git worktree.');
        }
        return json(response, { project: await state.add(root, { name, branch, parentProject: project.id }) });
      }
      if (route === '/api/tasks' && ['GET', 'PUT'].includes(method)) {
        const id = query.get('project');
        if (method === 'PUT') {
          const { commands, templates } = await parseBody(request);
          const validText = (value, max) => typeof value === 'string' && value.trim() && value.length <= max;
          if (!Array.isArray(commands) || commands.length > 30 || !commands.every((item) => item && validText(item.name, 80) && validText(item.command, 2000)) ||
              !Array.isArray(templates) || templates.length > 30 || !templates.every((item) => item && validText(item.name, 80) && validText(item.prompt, 12000) &&
                typeof item.command === 'string' && item.command.length <= 2000 && Array.isArray(item.roles) && item.roles.length <= 8 &&
                item.roles.every((role) => role && validText(role.name, 45) && Object.hasOwn(providers, role.provider)))) throw failure('Invalid task settings.');
          await state.setTasks(id, { commands, templates });
        }
        return json(response, state.tasks(id));
      }
      if (route === '/api/tasks/run' && method === 'POST') {
        const project = state.project(query.get('project'));
        const { command } = await parseBody(request);
        if (typeof command !== 'string' || !command.trim() || command.length > 2000 || command.includes('\0')) throw failure('Enter a valid command.');
        const started = Date.now();
        const controller = new AbortController();
        const abort = () => controller.abort();
        response.once('close', abort);
        try {
          const result = await collect(spawn(command, { cwd: project.root, shell: true, windowsHide: true }), { signal: controller.signal, timeout: 300_000 });
          return json(response, { ...result, duration: Date.now() - started });
        } finally { response.off('close', abort); }
      }
      if (route === '/api/tree' && method === 'GET') {
        return json(response, await listFiles(state.project(query.get('project')), query.get('directory') || ''));
      }
      if (route === '/api/files/search' && method === 'GET') return json(response, await searchFiles(state.project(query.get('project')), query.get('q'), locale));
      if (route === '/api/opencode' && ['GET', 'PUT'].includes(method)) {
        if (method === 'GET') return json(response, await openCode.get());
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        const settings = await openCode.save(await parseBody(request, 420_000));
        for (const key of catalogCache.keys()) if (key.startsWith('opencode:')) catalogCache.delete(key);
        return json(response, settings);
      }
      if (route === '/api/media-settings' && ['GET', 'PUT'].includes(method)) {
        if (method === 'GET') return json(response, await media.get());
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        const input = await parseBody(request, 10_000);
        const settings = await media.save(input);
        if (Object.hasOwn(apiProviders, input.service) || Object.hasOwn(agentAuthKinds, input.service)) catalogCache.delete(input.service);
        for (const key of usageReports.keys()) if (key === input.service || key.startsWith(`${input.service}:`)) usageReports.delete(key);
        return json(response, settings);
      }
      if (route === '/api/research' && method === 'GET') return json(response, researchSummary(await research.get()));
      if (route === '/api/research/notebook' && method === 'PUT') {
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        const { url } = await parseBody(request, 6000);
        return json(response, researchSummary(await research.saveNotebook(url)));
      }
      if (route === '/api/research/obsidian' && method === 'PUT') {
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        const { folder, browse } = await parseBody(request, 10_000);
        const vault = browse === true ? await folderPicker(locale) : folder;
        return json(response, researchSummary(browse === true && !vault ? await research.get() : await research.saveVault(vault)));
      }
      if (route === '/api/research/obsidian/notes' && method === 'GET') return json(response, await research.notes(query.get('q'), locale));
      if (route === '/api/research/obsidian/note' && method === 'GET') return json(response, await research.note(query.get('file')));
      if (route === '/api/research/obsidian/open' && method === 'POST') {
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        if (!openObsidian) throw failure('Obsidian uygulamasını açmak için masaüstü Konsey’i kullan.');
        const { file = '' } = await parseBody(request, 10_000);
        const url = await research.obsidianUrl(file);
        try { await openObsidian(url); }
        catch { throw failure('Obsidian açılamadı. Uygulamanın kurulu olduğunu kontrol et.'); }
        return json(response, { opened: true });
      }
      if (route === '/api/file/attachment' && method === 'POST') {
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        if (request.headers['content-type'] !== 'application/octet-stream') throw failure('Geçersiz dosya işlemi.', 415);
        const project = state.project(query.get('project'));
        const name = (query.get('name') || 'file').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[ .]+$/, '').slice(-120);
        const data = await readBody(request, 12_000_000);
        const directory = path.resolve(dataDir, 'attachments', project.id);
        await mkdir(directory, { recursive: true });
        const target = path.join(directory, `${randomUUID()}-${name || 'file'}`);
        await writeAtomic(target, data);
        return json(response, { path: target }, 201);
      }
      if (route === '/api/integrations' && ['GET', 'POST'].includes(method)) {
        if (method === 'POST' && request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        const body = method === 'POST' ? await parseBody(request, 150_000) : Object.fromEntries(query);
        const project = state.project(body.project);
        const { provider } = body;
        if (!Object.hasOwn(providers, provider) || Object.hasOwn(apiProviders, provider) || provider === 'muse') throw failure('Geçersiz sağlayıcı.');
        if (method === 'GET') return json(response, { servers: state.mcp(project.id, provider) });
        if (body.kind === 'mcp') return json(response, { servers: await state.addMcp(project.id, provider, parseMcp(body)) });
        if (body.kind === 'skill') {
          const folder = body.browse ? await folderPicker(locale) : body.folder;
          return json(response, { skill: folder ? await importSkill(project, provider, folder) : null });
        }
        if (body.kind === 'plugin') {
          if (provider === 'opencode') throw failure('OpenCode eklentilerini OpenCode JSON ayarlarına ekle.');
          if (provider === 'kimi') throw failure('Bu sağlayıcı için eklenti kurulumu desteklenmiyor.');
          const { reference } = body;
          if (typeof reference !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}(?:@[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99})?$/.test(reference) ||
              (provider !== 'antigravity' && !reference.includes('@'))) throw failure('Geçerli bir eklenti adı gir.');
          try { return json(response, await installPlugin(provider, project.root, reference)); }
          catch (error) {
            if (error.code === 'ENOENT' || error.message.includes('ENOENT')) throw failure('Sağlayıcının komut satırı aracı bulunamadı.', 404);
            throw failure(error.message);
          }
        }
        throw failure('Geçersiz entegrasyon işlemi.');
      }
      if (route === '/api/file/open' && method === 'POST' && openProjectItem) {
        if (request.headers.origin !== origin) throw failure('Bu yerel adres kullanılamıyor.', 403);
        const { project, file, action } = await parseBody(request);
        if (!['open', 'reveal', 'vscode', 'folder'].includes(action) || typeof file !== 'string' || (!file && action !== 'vscode')) throw failure('Geçersiz dosya işlemi.');
        let target;
        if (action === 'folder') {
          const folder = file.replaceAll('\\', '/');
          const localAbsolute = process.platform === 'win32' ? /^[a-z]:\/[^:]*$/i : /^\/(?!\/)/;
          if (folder.length > 4096 || /[\u0000-\u001f]/.test(folder) || folder.startsWith('//') ||
              (path.isAbsolute(folder) && !localAbsolute.test(folder)) ||
              (process.platform === 'win32' && folder.includes(':') && !localAbsolute.test(folder))) {
            throw failure('Geçersiz klasör bağlantısı.');
          }
          try {
            target = path.isAbsolute(folder) ? await realpath(folder) :
              await projectPath(state.project(project), path.posix.normalize(folder).replace(/^\.\/?$|\/$/g, ''));
            if (/^[/\\]{2}/.test(target) || !(await stat(target)).isDirectory()) throw failure('Klasör bulunamadı.', 404);
          } catch (error) {
            if (['ENOENT', 'ENOTDIR'].includes(error.code)) throw failure('Klasör bulunamadı.', 404);
            throw error;
          }
        } else {
          target = await projectPath(state.project(project), file);
        }
        const error = await openProjectItem(target, action);
        if (error) throw failure(error);
        return json(response, { opened: true });
      }
      if (route === '/api/file' && method === 'GET') {
        return json(response, await readText(state.project(query.get('project')), query.get('file')));
      }
      if (route === '/api/file' && method === 'PUT') {
        const { project, file, text, revision } = await parseBody(request, 5_000_000);
        const key = `${project}:${process.platform === 'win32' ? String(file).toLowerCase() : file}`;
        if (saving.has(key)) throw failure('Bu dosya zaten kaydediliyor.', 409);
        saving.add(key);
        try { return json(response, await saveText(state.project(project), file, text, revision)); }
        finally { saving.delete(key); }
      }
      if (route === '/api/file' && method === 'POST') {
        const { project, file } = await parseBody(request);
        return json(response, await createFile(state.project(project), file), 201);
      }
      if (route === '/api/catalog' && method === 'GET') {
        const provider = query.get('provider');
        if (!Object.hasOwn(providers, provider)) throw failure('Geçersiz sağlayıcı.');
        const project = state.project(provider === 'opencode' ? query.get('project') || 'demo' : 'demo');
        const model = provider === 'copilot' ? query.get('model') : null;
        if (model) {
          if (model.length > 300) throw failure('Geçersiz ajan ayarı veya mesaj.');
          return json(response, await catalog(provider, project.root, { model }));
        }
        const cacheKey = provider === 'opencode' ? `opencode:${project.id}` : provider;
        if (!catalogCache.has(cacheKey) || query.get('refresh') === '1') {
          const load = async () => catalog(provider, project.root, await providerLaunch(provider));
          catalogCache.set(cacheKey, load().catch((error) => { catalogCache.delete(cacheKey); throw error; }));
        }
        return json(response, await catalogCache.get(cacheKey));
      }
      if (route === '/api/usage' && method === 'GET') {
        const provider = query.get('provider');
        if (!Object.hasOwn(providers, provider)) throw failure('Geçersiz sağlayıcı.');
        const launch = await nativeAuth(provider);
        const key = usageKey(provider, launch);
        const cached = usageReports.get(key);
        if (cached && query.get('refresh') !== '1' && Date.now() - cached.updatedAt < 60_000) return json(response, cached);
        if (!usageReads.has(key)) usageReads.set(key, usage(provider, state.project('demo').root, launch)
          .then((windows) => rememberUsage(key, windows))
          .catch(() => usageReports.get(key) ?? { windows: [] })
          .finally(() => usageReads.delete(key)));
        return json(response, await usageReads.get(key));
      }
      if (route === '/api/context/claude' && method === 'GET') {
        const session = query.get('session');
        const model = query.get('model') ?? '';
        if (!session || !/^[\w.-]{1,200}$/.test(session) || model.length > 300) throw failure('Geçersiz ajan ayarı veya mesaj.');
        const cwd = state.project(query.get('project')).root;
        const launch = await nativeAuth('claude');
        return json(response, { context: await claudeContext(cwd, session, model, launch).catch(() => null) });
      }
      if (route === '/api/turn/cancel' && method === 'POST') {
        const { id } = await parseBody(request);
        active.get(id)?.abort();
        return json(response, { ok: true });
      }
      if (route === '/api/turn/steer' && method === 'POST') {
        const { id, turn, text, image, photos, messageId } = await parseBody(request);
        if (typeof text !== 'string' || !text.trim() || text.length > 110_000 ||
            typeof messageId !== 'string' || !/^[\w-]{1,100}$/.test(messageId) ||
            !validImages(image, photos)) throw failure('Geçersiz ajan ayarı veya mesaj.');
        const entry = active.get(id);
        if (!entry || !turn || entry.turn !== turn || !entry.steer) throw failure('Bu tur yönlendirmeye açık değil.', 409);
        await entry.steer({ text, image, photos, messageId });
        return json(response, { ok: true });
      }
      if (route === '/api/turn/reply' && method === 'POST') {
        const { id, requestId, value } = await parseBody(request);
        const reply = active.get(id)?.approvals.get(requestId);
        if (!reply) throw failure('Ajan artık bu yanıtı beklemiyor.', 404);
        reply(value);
        return json(response, { ok: true });
      }
      if (route === '/api/turn' && method === 'POST') {
        const { id, turn, provider, project, workspaceProject, workspaceTeam, prompt, conversation, model, effort, mode, resume, resumeAuth, options, image, photos, goal, resumeGoal, fork, fallbackHistory } = await parseBody(request);
        const effortPattern = provider === 'opencode' ? /^[a-z0-9_-]{0,50}$/i : /^(|none|minimal|low|medium|high|xhigh|max)$/;
        const validEffort = typeof effort === 'string' && (effortPattern.test(effort) || (provider === 'muse' && effort === 'ultra'));
        if (!/^[\w-]{1,100}$/.test(id) || !Object.hasOwn(providers, provider) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 110_000 ||
            typeof model !== 'string' || model.length > 300 || !validEffort ||
            !['plan', 'code'].includes(mode) || (resume && (typeof resume !== 'string' || !/^[\w.-]{1,200}$/.test(resume)))) throw failure('Geçersiz ajan ayarı veya mesaj.');
        if (!validImages(image, photos) ||
            (goal !== undefined && (typeof goal !== 'string' || goal.length > 4000))) throw failure('Geçersiz çizim veya görev hedefi.');
        const api = Object.hasOwn(apiProviders, provider);
        if (api && conversation !== undefined && (!Array.isArray(conversation) || conversation.length > 10 ||
          conversation.some((entry) => !entry || !['user', 'assistant'].includes(entry.role) || typeof entry.content !== 'string' || entry.content.length > 2800))) {
          throw failure('Geçersiz ajan ayarı veya mesaj.');
        }
        if (fork && (provider !== 'codex' || resume || ![fork.threadId, fork.lastTurnId].every((value) => typeof value === 'string' && /^[\w.-]{1,200}$/.test(value)))) throw failure('Geçersiz sohbet dalı.');
        if (fallbackHistory !== undefined && (typeof fallbackHistory !== 'string' || fallbackHistory.length > 16_000)) throw failure('Geçersiz sohbet dalı.');
        const permissions = ['ask', 'auto', 'full'].includes(options?.permissions) ? options.permissions : 'ask';
        const team = [];
        const workerIds = new Set([id]);
        if (Array.isArray(options?.workers)) for (const worker of options.workers.slice(0, 7)) {
          if (!worker || typeof worker.id !== 'string' || !/^[\w-]{1,100}$/.test(worker.id) || workerIds.has(worker.id) || !Object.hasOwn(providers, worker.provider) || typeof worker.name !== 'string') continue;
          const assigned = state.project(worker.project);
          team.push({ id: worker.id, name: worker.name.slice(0, 65), provider: providers[worker.provider].name, project: assigned.name, model: typeof worker.model === 'string' ? worker.model.slice(0, 150) : '' });
          workerIds.add(worker.id);
        }
        const settings = {
          council: workspaceProject !== undefined && workspaceTeam !== undefined,
          permissions, ultracode: provider === 'claude' && options?.ultracode === true,
          fastMode: (provider === 'codex' || provider === 'claude') && options?.fastMode === true,
          browser: mode === 'code' && options?.browser === true,
          computer: mode === 'code' && options?.computer === true,
          chrome: mode === 'code' && provider === 'claude' && options?.chrome === true,
          chromeTab: mode === 'code' && typeof options?.chromeTab === 'string' && /^[a-z0-9_-]{1,128}$/i.test(options.chromeTab) ? options.chromeTab : '',
          workers: team,
          externalMcp: state.mcp(project, provider),
        };
        const cwd = state.project(project).root;
        const teamContext = workspaceProject === undefined && workspaceTeam === undefined ? null : () => {
          const room = council.scope(workspaceProject, workspaceTeam);
          if (!room.members.some((member) => member.id === id && member.project === project && member.provider === provider)) throw failure('Agent is not registered in this team.', 403);
          return { room, project: state.project(project) };
        };
        const launch = await providerLaunch(provider);
        state.project(project);
        const authMode = provider === 'antigravity' ? (launch?.credential ? 'apiKey' : 'local') : undefined;
        const changedAuth = authMode && resume && (resumeAuth ?? 'local') !== authMode;
        const turnUsage = usageKey(provider, launch);
        const secret = launch?.credential?.key;
        const publishValue = secret ? (_key, value) => typeof value === 'string' ? value.replaceAll(secret, '••••') : value : undefined;
        if (active.has(id)) throw failure('Bu ajan zaten çalışıyor.', 409);
        if (active.size >= 12) throw failure('Aynı anda en fazla 12 ajan çalışabilir.', 409);
        const controller = new AbortController();
        const approvals = new Map();
        let settle;
        const done = new Promise((resolve) => { settle = resolve; });
        const abort = () => {
          controller.abort();
          entry.steer = null;
          for (const reply of approvals.values()) reply(false);
        };
        const entry = { turn, project, workspaceProject, workspaceTeam, abort, approvals, done, steer: null };
        active.set(id, entry);
        response.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
        response.flushHeaders();
        response.on('close', abort);
        const ping = setInterval(() => { if (!response.destroyed) response.write('\n'); }, 15_000);
        const emit = (type, payload) => {
          const data = type === 'limits' ? rememberUsage(turnUsage, payload.windows, true)
            : type === 'resume' && authMode ? { ...payload, authMode } : payload;
          if (!response.destroyed) response.write(`${JSON.stringify({ type, ...data }, publishValue)}\n`);
        };
        const setSteer = (handler) => {
          entry.steer = handler && !controller.signal.aborted ? handler : null;
          emit('steering', { ready: !!entry.steer });
        };
        const awaitReply = (type, details, cancellation) => new Promise((resolve) => {
          if (controller.signal.aborted || cancellation?.aborted) { resolve(false); return; }
          const requestId = randomUUID();
          const settleReply = (value) => {
            const answer = details.kind === 'input' ? validatedAnswers(details.questions, value, details.requireAll) : value;
            if (details.kind === 'input' && answer === undefined) throw failure('Sorular için geçerli bir yanıt seç veya yaz.');
            approvals.delete(requestId);
            cancellation?.removeEventListener('abort', cancelled);
            resolve(answer);
          };
          const cancelled = () => {
            settleReply(false);
            emit('approvalResolved', { requestId, nativeId: details.nativeId });
          };
          approvals.set(requestId, settleReply);
          cancellation?.addEventListener('abort', cancelled, { once: true });
          emit(type, { requestId, ...details });
        });
        const ask = (details, cancellation) => awaitReply('approval', details, cancellation);
        const delegate = (details) => awaitReply('delegate', details);
        const mcpRoute = `/mcp/${randomBytes(32).toString('hex')}`;
        const scopedTools = teamContext && createCouncilTools({ council, state, id, signal: controller.signal, getScope: teamContext, writable: mode === 'code' });
        const endpoint = !api && provider !== 'muse' && createAgentTools({ options: settings, desktopTools, ask, delegate, signal: controller.signal, id, locale,
          council: scopedTools, permissionPrompt: provider === 'claude', approveClaudeTools: mode === 'code' && permissions !== 'full' });
        if (endpoint) mcp.set(mcpRoute, endpoint);
        try {
          const turnPrompt = changedAuth && fallbackHistory ? `${fallbackHistory}\n\n${prompt}` : prompt;
          const status = await runner({ cwd, provider, prompt: turnPrompt, conversation: api ? conversation?.map(({ role, content }) => ({ role, content })) : undefined, model, effort, mode, resume: changedAuth ? '' : resume, fork, fallbackHistory, emit, ask, setSteer, signal: controller.signal, settings, image, photos, goal, resumeGoal: resumeGoal === true, locale, mcpUrl: endpoint ? `${origin}${mcpRoute}` : '', launch });
          emit('done', { status });
          if (status === 'completed' && !controller.signal.aborted) {
            try { onTurnCompleted?.(); } catch { /* Keep desktop notification errors out of the turn. */ }
          }
        } catch (error) {
          emit('error', { message: translate(locale, error.message) });
        } finally {
          clearInterval(ping);
          active.delete(id);
          mcp.delete(mcpRoute);
          for (const reply of approvals.values()) reply(false);
          response.end();
          settle();
        }
        return;
      }
      throw failure('İstek bulunamadı.', 404);
    } catch (error) {
      const [status, message] = publicError(error);
      if (!response.headersSent) json(response, { error: translate(locale, message) }, status);
      else response.end();
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  host = `127.0.0.1:${server.address().port}`;
  origin = `http://${host}`;
  await writeAtomic(mcpConnectionFile(dataDir), JSON.stringify({ url: `${origin}/mcp/council`, token: mcpToken })).catch((error) => {
    console.error('Could not publish the local Konsey MCP connection.', error.code);
  });
  return {
    server, url: `${origin}/#${token}`, getLocale,
    keepInTray: () => trayAvailable && state.snapshot().view?.appearance?.keepInTray === true,
    async close() {
      terminals?.close();
      const turns = [...active.values()];
      for (const entry of turns) entry.abort();
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      await Promise.all([stopped, state.flush().catch(() => {}), council.flush(), Promise.race([
        Promise.all(turns.map(({ done }) => done)), delay(5000, null, { ref: false }),
      ])]);
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const local = await startServer();
  console.log(translate(local.getLocale(), 'Konsey hazır. {url}', { url: local.url }));
}
