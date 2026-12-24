import { bindEditor, language } from './editor.js';
import { previewFormat, renderFilePreview } from './file-preview.js';
import { bindInspector } from './inspector.js';
import { getLocale, localizePage, setLocale, t } from './i18n.js';
import { renderMarkdown } from './markdown.js';
import { bindTerminal } from './terminal.js';

const $ = (id) => document.getElementById(id);
const paths = {
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12 4 4L19 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>', corner: '<path d="M6 17 17 6M8 6h9v9"/>',
  steer: '<path d="M5 17h6a4 4 0 0 0 4-4V5m-4 4 4-4 4 4"/>',
  folder: '<path d="M3 7.4V6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  file: '<path d="M7 3h7l4 4v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 0v5h4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 3 3 3-4 5 6"/>',
  filePlus: '<path d="M7 3h7l4 4v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 0v5h4m-9 7h5m-2.5-2.5v5"/>',
  markdown: '<path d="M4 5h16v14H4zM7 15V9l3 3 3-3v6m3-2 2 2m0 0 2-2"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/>',
  layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m-4-12h2m-2 4h2"/>',
  single: '<rect x="4" y="5" width="16" height="14" rx="2"/>', split: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/>',
  chat: '<path d="M20 11a7 7 0 0 1-7 7H9l-5 3 1-5a7 7 0 0 1 4-12h4a7 7 0 0 1 7 7Z"/><path d="M9 11h.01m3 0h.01m3 0h.01"/>',
  refresh: '<path d="M20 7v5h-5m-1-7a7 7 0 1 0 6 8m0-1a7 7 0 0 0-6-7"/>',
  save: '<path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v6h9V3M7 21v-7h10v7"/>',
  settings: '<path d="M9 4 8 6 6 6l-2 3 1 2v2l-1 2 2 3h2l1 2h5l1-2h2l2-3-1-2v-2l1-2-2-3h-2l-1-2Z"/><circle cx="11.5" cy="12" r="2.5"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  sparkle: '<path d="M12 2c.2 6.8 3.2 9.8 10 10-6.8.2-9.8 3.2-10 10-.2-6.8-3.2-9.8-10-10 6.8-.2 9.8-3.2 10-10Z"/>',
  codex: '<path d="M12 3a4 4 0 0 1 4 3 4 4 0 0 1 3 6 4 4 0 0 1-3 6 4 4 0 0 1-8 0 4 4 0 0 1-3-6 4 4 0 0 1 3-6 4 4 0 0 1 4-3Z"/><path d="m12 8 3.5 2v4L12 16l-3.5-2v-4Z"/>',
  claude: '<path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5m-11-2 8 18M3 16l18-8"/>',
  antigravity: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z" fill="currentColor" stroke="none"/>',
  opencode: '<path d="M8 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h2m8-16h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2"/><path d="M9 14l3-4 3 4"/>',
  copilot: '<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 7V4M9 12v2m6-2v2m-2 3h-2M4 12H2m18 0h2"/>',
  cloud: '<path d="M6 17a4 4 0 1 1 1-7.9 5 5 0 0 1 9.6.3A3.8 3.8 0 1 1 18 17Z"/>',
  checklist: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="m7 9 1 1 2-2m3 1h4m-10 6 1 1 2-2m3 1h4"/>',
  bolt: '<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>',
  speed: '<path d="M5 19a9 9 0 1 1 14 0H5ZM12 13l4-4"/><circle cx="12" cy="13" r="1"/>',
  clip: '<path d="m9 15 6-6a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6l9-9a5 5 0 0 1 7 7l-8 8"/>',
  handoff: '<path d="M4 7h14m-4-4 4 4-4 4m6 6H6m4-4-4 4 4 4"/>',
  shield: '<path d="M12 3c3 2 6 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6c2 0 5-1 8-3Z"/><path d="m9 12 2 2 4-4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  draw: '<path d="m15 5 4 4M4 20l2-5L17 4a2.1 2.1 0 0 1 3 3L9 18Z"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  square: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  circle: '<circle cx="12" cy="12" r="7"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  orchestrator: '<path d="m12 2 3.5 3.5L12 9 8.5 5.5 12 2ZM12 9v7M4 16v-3h16v3"/><circle cx="4" cy="19" r="2.25"/><circle cx="12" cy="19" r="2.25"/><circle cx="20" cy="19" r="2.25"/>',
  branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="6" r="2"/><path d="M6 7v10m0-4h6a6 6 0 0 0 6-5"/>',
};

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [key, value] of Object.entries({ class: 'icon', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.65', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(key, value);
  svg.innerHTML = paths[name] ?? paths.file;
  return svg;
}

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((child) => child != null));
  return node;
}
function button(className, title, ...children) {
  const node = el('button', className, ...children);
  node.type = 'button';
  if (title) { node.title = title; node.setAttribute('aria-label', title); }
  return node;
}
function option(value, name) { const node = el('option', '', name); node.value = value; return node; }
function providerIcon(id) { return el('span', `provider-icon ${id}`, icon(paths[id] ? id : providers[id]?.api ? 'cloud' : 'terminal')); }

const token = location.hash.slice(1) || sessionStorage.getItem('tezgah-token') || '';
if (location.hash && token) {
  sessionStorage.setItem('tezgah-token', token);
  history.replaceState(null, '', location.pathname);
}
const providers = {
  codex: { name: 'Codex', login: 'codex login' },
  claude: { name: 'Claude Code', login: 'claude auth login' },
  antigravity: { name: 'Antigravity', login: 'agy' },
  opencode: { name: 'OpenCode', login: 'opencode auth login' },
  copilot: { name: 'GitHub Copilot', login: 'copilot login' },
  grok: { name: 'Grok', login: 'grok login' },
  kimi: { name: 'Kimi', login: 'kimi login' },
  muse: { name: 'Muse', login: 'muse login' },
  deepseek: { name: 'DeepSeek', api: true },
  perplexity: { name: 'Perplexity', api: true },
  refuseless: { name: 'Refuseless', api: true },
  gemini: { name: 'Google AI Studio', api: true },
  ollama: { name: 'Ollama', api: true, local: true },
  lmstudio: { name: 'LM Studio', api: true, local: true },
};
const usesWorkspaceBridge = (provider) => !providers[provider]?.api && provider !== 'muse';
const effortLabels = { '': 'Otomatik', none: 'Yok', minimal: 'Asgari', low: 'Düşük', medium: 'Orta', high: 'Yüksek', xhigh: 'Çok yüksek', max: 'En yüksek', ultra: 'Ultra' };
const statusLabels = { ready: 'CLI bağlı', installed: 'CLI kurulu', login: 'Oturum açılmalı', missing: 'CLI bulunamadı', unknown: 'Durum doğrulanamadı', loading: 'Kontrol ediliyor' };
const connectionStatus = (id, status) => providers[id]?.api && ['ready', 'login'].includes(status)
  ? status === 'ready' ? 'API bağlı' : 'API anahtarını kontrol et' : statusLabels[status];
const approvalLabels = { ask: 'Onay iste', auto: 'Benim için onayla', full: 'Tam erişim' };
const goalLabels = { active: 'Etkin', paused: 'Duraklatıldı', blocked: 'Beklemede', complete: 'Tamamlandı', usageLimited: 'Kullanım sınırı', budgetLimited: 'Bütçe sınırı' };
const stageLabels = {
  connecting: 'Sağlayıcıya bağlanılıyor…',
  opening: 'Oturum açılıyor…',
  resuming: 'Önceki oturum açılıyor…',
  forking: 'Sohbet dalı hazırlanıyor…',
  configuring: 'Oturum ayarları uygulanıyor…',
  sending: 'Mesaj gönderiliyor…',
  waiting: 'Modelin yanıtı bekleniyor…',
  thinking: 'Model düşünüyor…',
};
const maxPanels = 8;
const modelProfiles = new Map();
const palettes = { dark: 'Tam Siyah / Tam Beyaz', konsey: 'Konsey', darcula: 'Darcula', dracula: 'Dracula', nord: 'Nord', graphite: 'Grafit', amber: 'Kehribar', blue: 'Gece mavisi', green: 'Fosfor' };
let appearance = { mode: 'terminal', scheme: 'system', palettes: { terminal: 'dark', standard: 'graphite' } };
const systemDarkTheme = matchMedia('(prefers-color-scheme: dark)');
let availableTools = [];
let platform = '';
const catalogs = {};
const openCodeCatalogs = new Map();
const openCodeCatalogReads = new Map();
const copilotEffortReads = new Map();
const usageReports = new Map();
const usageReads = new Map();
const contextReads = new WeakMap();
const tabs = new Map();
const layouts = new Map();
const busy = new Map();
const workspaceCache = new Map();
const workspaceSaveTimers = new Map();
const branchCache = new WeakMap();
const treeCache = new Map();
const expanded = new Set(['demo:src']);
let agents = [], messageQueues = new Map(), orchestration = { leaderId: '', workerIds: [], jobs: [] };
let teamId = 'default', teamList = [], teamCache = new Map();
let switchingProject = false;
let projects = [], selectedId, activeFile, editorProject = 'demo', viewMode = 'single', editorVisible = innerWidth > 655, width = 46;
let rightPanel = 'editor';
let inspector;
let terminalPanel;
let searchTimer;
let searchVersion = 0;
let toastTimer, saveTimer, stateWrites = Promise.resolve(), popAnchor, popRender, popPoint;
let fileActions = false;
let trayAvailable = false;
let updateChecks = false;
const commandResults = new Map();
let comparison = [];

async function request(route, { method = 'GET', body, raw = false, keepalive = false, signal } = {}) {
  const headers = { 'X-Tezgah-Token': token, 'X-Tezgah-Locale': getLocale() };
  const binary = body instanceof Blob;
  if (body != null) headers['Content-Type'] = binary ? 'application/octet-stream' : 'application/json';
  const response = await fetch(`/api/${route}`, { method, headers, body: binary ? body : body == null ? undefined : JSON.stringify(body), keepalive, signal });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw Object.assign(new Error(error.error || t('Yerel bağlantı kurulamadı.')), { status: response.status });
  }
  return raw ? response : response.json();
}

const query = (route, params) => `${route}?${new URLSearchParams(params)}`;
const projectOf = (id) => projects.find((project) => project.id === id);
const agentOf = (id) => agents.find((agent) => agent.id === id);
const selected = () => agentOf(selectedId);
const openTab = () => tabs.get(activeFile);
const keyFor = (project, file) => `${project}:${file}`;
const filename = (file) => file.split('/').at(-1);
const providerCatalog = (provider, project = editorProject) => provider === 'opencode' ? openCodeCatalogs.get(project) : catalogs[provider];
const catalogModel = (agent) => (providerCatalog(agent.provider, agent.project)?.models ?? []).find((entry) => entry.id === agent.model);
const modelLabel = (agent) => t(catalogModel(agent)?.name || agent.modelName || 'Varsayılan model');
const isDirty = (tab) => tab && tab.text !== tab.disk;
const modelKey = (agent) => JSON.stringify([agent.provider, agent.model]);
const profile = (agent) => ({ permissions: 'ask', ...modelProfiles.get(modelKey(agent)) });
const attachedChrome = (agent) => agent.chromeTab?.model === modelKey(agent) ? agent.chromeTab : null;
const activeEffort = (agent) => profile(agent).effort ?? agent.effort;
const activeMode = (agent) => profile(agent).mode ?? agent.mode;
const activeBranch = (agent) => agent?.branchId || 'main';
const supportsFastMode = (agent) => catalogModel(agent)?.supportsFastMode === true;
const fastModeOn = (agent) => supportsFastMode(agent) && profile(agent).fastMode === true;
const pendingFolder = (agent, project = editorProject) => !agent.projectOverride && agent.project !== project;
const hasVisuals = (entry) => !!(entry?.image || entry?.photos?.length);
const itemLabels = (entry) => [...(entry.attachments ?? []).map((item) => item.file), ...(entry.photos ?? []).map((item) => item.name), ...(entry.image ? [t('Çizim')] : [])];
const canSend = (agent) => !agent.attaching && !!(agent.draft.trim() || agent.attachments?.length || hasVisuals(agent) || (agent.goal && (agent.goal !== agent.sentGoal || agent.resumeGoal)));
const handoffTarget = (agent) => JSON.stringify([agent.project, agent.provider, agent.model, activeMode(agent), activeEffort(agent), profile(agent),
  ...(activeBranch(agent) === 'main' ? [] : [activeBranch(agent)])]);

function saveModelOption(agent, key, value) {
  const id = modelKey(agent);
  modelProfiles.set(id, { ...modelProfiles.get(id), [key]: value });
  for (const item of agents) if (modelKey(item) === id) updateAgentControls(item);
  saveView();
}

function freshAgent(provider, project, name) {
  const models = providerCatalog(provider, project)?.models ?? [];
  const first = models.find((model) => model.isDefault) || (provider === 'claude' ? models[0] : null);
  return { id: crypto.randomUUID(), name: name || providers[provider].name, provider, project, projectOverride: false, model: first?.id ?? '', modelName: first?.name ?? '', effort: first?.defaultEffort ?? '', mode: 'code', messages: [], draft: '', resume: '', state: 'idle' };
}

function resetAgentContext(agent) {
  Object.assign(agent, { resume: '', resumeAuth: undefined, forkFrom: null, contextUsage: null, sessionCost: null, attachments: [], image: '', photos: [], chromeTab: null, sentGoal: '', goalStatus: '', resumeGoal: false });
}

function setAgentProject(agent, project) {
  if (agent.project === project) return;
  agent.project = project;
  resetAgentContext(agent);
  agent.goal = '';
  agent.transferHistory = false;
}

function syncAgentProjects() {
  const activeTeam = new Set([...busy.values()].flatMap((run) => run.team.map((worker) => worker.id)));
  for (const agent of agents) {
    if (!pendingFolder(agent) || busy.has(agent.id) || activeTeam.has(agent.id)) continue;
    setAgentProject(agent, editorProject);
    updateAgentControls(agent);
  }
}

function readWorkspace(snapshot, project) {
  const items = (Array.isArray(snapshot?.agents) ? snapshot.agents : [])
    .filter((entry) => entry && Object.hasOwn(providers, entry.provider))
    .map((entry) => {
      const agent = { ...entry, projectOverride: entry.projectOverride ?? (entry.project !== project), state: 'idle' };
      if (!projectOf(agent.project)) {
        agent.projectOverride = false;
        setAgentProject(agent, project);
      }
      return agent;
    });
  const ids = new Set(items.map((agent) => agent.id));
  const team = snapshot?.orchestration;
  const leaderId = ids.has(team?.leaderId) ? team.leaderId : '';
  const mode = snapshot?.viewMode === 'orchestrator' && leaderId ? 'orchestrator' : snapshot?.viewMode === 'split' ? 'split' : 'single';
  const queues = Array.isArray(snapshot?.messageQueues) ? snapshot.messageQueues :
    (Array.isArray(snapshot?.queuedHandoffs) ? snapshot.queuedHandoffs : []).flatMap((entry) =>
      Array.isArray(entry) && entry[1] ? [[entry[0], [{ ...entry[1], id: crypto.randomUUID() }]]] : []);
  return {
    agents: items,
    selectedId: mode === 'orchestrator' ? leaderId : ids.has(snapshot?.selectedId) ? snapshot.selectedId : items[0]?.id,
    viewMode: mode,
    messageQueues: new Map(queues.filter((entry) => Array.isArray(entry) && ids.has(entry[0]) && Array.isArray(entry[1]) && entry[1].length)),
    orchestration: {
      leaderId,
      workerIds: (Array.isArray(team?.workerIds) ? team.workerIds : []).filter((id) => id !== leaderId && ids.has(id)).slice(0, 7),
      jobs: (Array.isArray(team?.jobs) ? team.jobs : []).slice(-24).map((job) => ({ ...job, status: workingJob(job) ? (job.nativeId ? 'unknown' : 'interrupted') : job.status })),
    },
    rightPanel: snapshot?.rightPanel || 'editor',
    activeFile: snapshot?.activeFile,
  };
}

function readProjectWorkspace(snapshot, project) {
  const groups = Array.isArray(snapshot?.teamList) ? snapshot.teamList : [];
  return {
    ...readWorkspace(snapshot, project),
    teamId: snapshot?.teamId || 'default',
    teamList: groups.length ? groups : [{ id: 'default', name: '', collapsed: false }],
    teamCache: new Map(),
  };
}

const teamName = (team) => team?.name || t('Ana ekip');

function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4200);
}

function currentWorkspace() {
  return { id: editorProject, agents, selectedId, viewMode, orchestration, messageQueues, teamId, teamList, teamCache, rightPanel, activeFile: openTab()?.file };
}

const workspaceVisible = (workspace) => workspace.id === editorProject && workspace.teamId === teamId;
const liveWorkspace = (workspace) => workspaceVisible(workspace) ? currentWorkspace() : workspaceCache.get(workspace.id) ?? workspace;
const workspaceAgent = (workspace, id) => liveWorkspace(workspace).agents.find((agent) => agent.id === id);

function workspaceSnapshot(workspace) {
  const { selectedId, viewMode, rightPanel, activeFile, teamId, teamList, orchestration } = workspace;
  return {
    agents: workspace.agents.map(({ id, name, provider, project, projectOverride, model, modelName, effort, mode, messages, draft, resume, resumeAuth, transferHistory, goal, sentGoal, goalStatus, branchId, branches, forkFrom, contextUsage, sessionCost }) => ({
      id, name, provider, project, projectOverride, model, modelName, effort, mode, draft: draft.slice(0, 60_000), resume, resumeAuth, transferHistory, branchId, branches, forkFrom,
      goal, sentGoal, goalStatus, contextUsage, sessionCost, messages: storedMessages(messages),
    })),
    selectedId, viewMode, rightPanel, activeFile, teamId, teamList: teamList.map((team) => ({ ...team })), messageQueues: [...workspace.messageQueues],
    orchestration: { leaderId: orchestration.leaderId, workerIds: orchestration.workerIds, jobs: orchestration.jobs.slice(-24).map(({ done, ...job }) => job) },
  };
}

function storeView(route, snapshot) {
  stateWrites = stateWrites.then(async () => {
    try { await request(route, { method: 'PUT', body: snapshot }); return true; }
    catch { $('status-message').textContent = t('Çalışma görünümü kaydedilemedi'); return false; }
  });
  return stateWrites;
}

function saveView(immediately = false) {
  clearTimeout(saveTimer);
  const write = () => storeView('state', { ...workspaceSnapshot(currentWorkspace()), modelProfiles: [...modelProfiles], appearance, locale: getLocale(), editorProject, editorVisible, width });
  if (immediately) return write();
  else saveTimer = setTimeout(write, 350);
}

function saveRunWorkspace(workspace, immediately = false) {
  clearTimeout(workspaceSaveTimers.get(workspace.id));
  workspaceSaveTimers.delete(workspace.id);
  if (workspaceVisible(workspace)) return saveView(immediately);
  const write = () => {
    workspaceSaveTimers.delete(workspace.id);
    if (workspaceVisible(workspace)) return;
    return storeView(query('workspace', { project: workspace.id }), workspaceSnapshot(liveWorkspace(workspace)));
  };
  if (immediately) return write();
  workspaceSaveTimers.set(workspace.id, setTimeout(write, 350));
}

function storedMessages(messages) {
  return messages.slice(-20).map(({ replayInput, approval, ...entry }) => ({
    ...entry, text: entry.text?.slice(0, 9000), promptText: entry.promptText?.slice(0, 9000),
    ...(entry.role === 'user' && (entry.text?.length > 9000 || entry.promptText?.length > 9000) ? { truncatedInput: true } : {}),
  }));
}

function fileIcon(file) {
  const ext = file.split('.').at(-1).toLowerCase();
  if (['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx'].includes(ext)) return el('span', `file-icon ${ext.startsWith('t') ? 'ts' : 'js'}`, ext.startsWith('t') ? 'TS' : 'JS');
  return el('span', 'file-icon', icon(ext === 'md' ? 'markdown' : 'file'));
}

function renderGlobal() {
  applyAppearance();
  terminalPanel?.setProject(editorProject);
  $('app').classList.toggle('editor-hidden', !editorVisible);
  $('app').style.setProperty('--editor-width', `${width}%`);
  $('editor-toggle').setAttribute('aria-pressed', editorVisible);
  $('view-single').setAttribute('aria-pressed', viewMode === 'single');
  $('view-split').setAttribute('aria-pressed', viewMode === 'split');
  $('view-orchestrator').setAttribute('aria-pressed', viewMode === 'orchestrator');
  for (const id of ['view-single', 'view-split', 'view-orchestrator']) $(id).disabled = !agents.length;
  for (const id of ['workspace-button', 'add-project', 'sidebar-add-agent']) $(id).disabled = switchingProject;
  document.querySelector('.agent-area').inert = switchingProject;
  $('agent-list').inert = switchingProject;
  document.querySelector('.connection-dot').classList.toggle('ok', Object.keys(providers).some((id) => providerCatalog(id)?.status === 'ready'));
  const project = projectOf(editorProject);
  const background = new Set([...busy.values()].filter((run) => run.workspace.id !== editorProject).map((run) => run.workspace.id)).size;
  const backgroundCount = background ? el('small', 'project-activity', t('{count} arka planda', { count: background })) : null;
  $('workspace-button').replaceChildren(...[icon('folder'), el('strong', '', project?.name || t('Proje aç')), backgroundCount, icon('down')].filter(Boolean));
  $('workspace-button').title = project?.root || t('Proje aç');
  $('tree-project').replaceChildren(icon('folder'), el('span', '', project?.name || t('Proje seçilmedi')));
  $('status-project').replaceChildren(icon('folder'), el('span', '', project?.name || 'Konsey'));
  const currentRuns = [...busy.values()].filter((run) => run.workspace.id === editorProject);
  const running = currentRuns.length;
  $('running-count').hidden = running === 0;
  $('running-count').textContent = t('{count} çalışıyor', { count: running });
  const projectsRunning = currentRuns.map((item) => item.project);
  const shared = projectsRunning.find((id, index) => projectsRunning.indexOf(id) !== index);
  $('status-message').textContent = switchingProject ? t('Proje değiştiriliyor…')
    : shared ? t('{project} · Ortak klasörde paralel çalışma', { project: projectOf(shared)?.name || t('Proje') })
    : running === 1 ? t('1 ajan çalışıyor') : running ? t('{count} ajan çalışıyor', { count: running }) : '';
  $('agent-list').replaceChildren(...agents.map((agent) => {
    const row = button(`agent-row ${agent.id === selectedId ? 'active' : ''}`, `${agent.name} · ${projectOf(agent.project)?.name || ''}`,
      providerIcon(agent.provider), el('span', 'agent-label', el('strong', '', agent.name), el('small', '', [agent.id === orchestration.leaderId ? 'Orchestrator' : agent.name !== providers[agent.provider].name && providers[agent.provider].name, projectOf(agent.project)?.name || t('Proje')].filter(Boolean).join(' · '))),
      el('span', `agent-dot ${busy.has(agent.id) ? 'running' : agent.state === 'error' ? 'error' : providerCatalog(agent.provider, agent.project)?.status === 'ready' ? 'ready' : ''}`));
    row.setAttribute('aria-pressed', agent.id === selectedId);
    row.onclick = () => selectAgent(agent, true);
    return row;
  }));
  renderTeams();
  renderWorkerMonitor();
  renderBuildResult();
}

function selectAgent(agent, focus = false) {
  if (selectedId !== agent.id || (focus && viewMode === 'orchestrator' && agent.id !== orchestration.leaderId)) {
    if (focus && viewMode === 'orchestrator' && agent.id !== orchestration.leaderId) viewMode = 'single';
    selectedId = agent.id;
    renderAgents();
    renderGlobal();
    saveView();
  }
  if (focus) {
    layouts.get(agent.id)?.pane.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    layouts.get(agent.id)?.prompt.focus({ preventScroll: true });
    $('app').classList.remove('sidebar-open');
  }
}

function renderAgents() {
  const grid = $('agent-grid');
  if (!agents.length) {
    grid.classList.remove('split', 'single-tile', 'many-tiles');
    grid.replaceChildren(el('div', 'welcome', el('p', '', t('Bu projede henüz ajan yok.'))));
    return;
  }
  const start = Math.max(0, Math.min(agents.findIndex((item) => item.id === selectedId), agents.length - maxPanels));
  const visible = viewMode === 'split' ? agents.slice(start, start + maxPanels)
    : [viewMode === 'orchestrator' ? agentOf(orchestration.leaderId) : selected()].filter(Boolean);
  const focused = document.activeElement;
  grid.classList.toggle('split', viewMode === 'split');
  grid.classList.toggle('single-tile', visible.length === 1);
  grid.classList.toggle('many-tiles', visible.length > 4);
  for (const node of [...grid.children]) if (!visible.some((agent) => agent.id === node.dataset.agent)) node.remove();
  for (const [index, agent] of visible.entries()) {
    if (!layouts.has(agent.id)) createAgentPane(agent);
    const layout = layouts.get(agent.id);
    if (grid.children[index] !== layout.pane) grid.insertBefore(layout.pane, grid.children[index] ?? null);
    updateAgentControls(agent);
    if (!layout.transcript.hasChildNodes()) renderTranscript(agent, true);
  }
  if (focused?.isConnected && focused !== document.activeElement && grid.contains(focused)) focused.focus({ preventScroll: true });
}

function chooseOrchestrator(id) {
  const agent = agentOf(id);
  if (!agent || busy.has(orchestration.leaderId)) return;
  orchestration.leaderId = agent.id;
  orchestration.workerIds = agents.filter((worker) => worker.id !== id && worker.project === agent.project).slice(0, 7).map((worker) => worker.id);
  selectedId = agent.id;
  renderGlobal();
  renderAgents();
  saveView();
}

function workerTeamDialog() {
  const leader = agentOf(orchestration.leaderId);
  if (!leader || busy.has(leader.id)) return;
  openDialog(t('Görev ajanları'), (body, close) => {
    const candidates = agents.filter((agent) => agent.id !== leader.id);
    const list = el('div', 'worker-options');
    for (const candidate of candidates) {
      const checkbox = el('input');
      checkbox.type = 'checkbox';
      checkbox.value = candidate.id;
      checkbox.checked = orchestration.workerIds.includes(candidate.id);
      list.append(el('label', 'worker-option', checkbox, providerIcon(candidate.provider), el('span', '', `${candidate.name} · ${projectOf(candidate.project)?.name || t('Proje')}`)));
    }
    const apply = button('button-primary', '', t('Kaydet'));
    apply.disabled = !candidates.length;
    apply.onclick = () => {
      orchestration.workerIds = [...list.querySelectorAll(':checked')].map((input) => input.value).slice(0, 7);
      close();
      renderWorkerMonitor();
      saveView(true);
    };
    body.append(el('p', '', t(candidates.length ? 'Görev alabilecek ajanları seç.' : 'Görev ajanı eklemek için yeni bir ajan oluştur.')), list, el('div', 'dialog-actions', apply));
  });
}

const workingJob = (job) => ['running', 'waiting'].includes(job.status);

function renderWorkerMonitor() {
  const viewing = viewMode === 'orchestrator';
  $('orchestration-toolbar').hidden = !viewing;
  const monitor = $('orchestration-monitor');
  monitor.hidden = !viewing;
  if (!viewing) return;
  const leader = agentOf(orchestration.leaderId);
  const select = $('orchestrator-select');
  if (select.options.length !== agents.length || [...select.options].some((item, index) => item.value !== agents[index].id || item.textContent !== agents[index].name)) {
    select.replaceChildren(...agents.map((agent) => option(agent.id, agent.name)));
  }
  select.value = leader?.id || '';
  select.disabled = !!leader && busy.has(leader.id);
  $('orchestrator-team').disabled = !leader || busy.has(leader.id);
function councilDialog() {
  const workspace = currentWorkspace();
  const route = { project: workspace.id, team: workspace.teamId };
  openDialog(t('Konsey yazışmaları'), (body) => {
    const status = el('p', 'council-status');
    status.setAttribute('role', 'status');
    const messages = el('div', 'council-records');
    const decisions = el('div', 'council-records');
    const older = button('secondary-button', '', t('Eski mesajları göster'));
    const latest = button('secondary-button', '', t('Son mesajları göster'));
    older.hidden = true;
    latest.hidden = true;
    const recipient = el('select', '', option('team', t('Tüm ekip')));
    const input = el('textarea');
    input.rows = 2;
    input.maxLength = 4000;
    input.required = true;
    const send = button('button-primary', '', t('Gönder'));
    send.type = 'submit';
    send.disabled = true;
    const form = el('form', 'council-compose', field(t('Alıcı'), recipient), field(t('Mesaj'), input), send);
    body.append(status, form, el('h3', '', t('Mesajlar')), messages, el('div', 'dialog-actions', older, latest), el('h3', '', t('Kararlar')), decisions);
    let cursor, timer, reading = false, posting = false, signature;
    const panel = $('dialog');
    const opened = () => panel.open && body.isConnected;
    panel.addEventListener('close', () => clearTimeout(timer), { once: true });
    const label = (id, members) => id === 'team' ? t('Tüm ekip') : id === 'human' ? t('Kullanıcı') : members.find((member) => member.id === id)?.name ?? id;
    async function refresh(before) {
      if (reading || !opened()) return;
      reading = true;
      clearTimeout(timer);
      older.disabled = true;
      try {
        const data = await request(query('council', before ? { ...route, before } : route));
        if (!opened()) return;
        status.textContent = '';
        const snapshot = JSON.stringify(data);
        if (snapshot !== signature) {
          signature = snapshot;
          cursor = data.before;
          const previous = recipient.value;
          recipient.replaceChildren(option('team', t('Tüm ekip')), ...data.members.filter(({ id }) => id !== 'human').map(({ id, name }) => option(id, name)));
          if ([...recipient.options].some(({ value }) => value === previous)) recipient.value = previous;
          messages.replaceChildren(...[...data.messages].reverse().map((entry) => el('article', 'council-record',
            el('strong', '', `${entry.from.id === 'human' ? t('Kullanıcı') : entry.from.name} → ${label(entry.to, data.members)}`),
            el('time', '', new Date(entry.at).toLocaleString(getLocale())), el('p', '', entry.message))));
          if (!data.messages.length) messages.append(el('p', '', t('Henüz mesaj yok.')));
          const statuses = { pending: 'Oylama sürüyor', agreed: 'Anlaşıldı', rejected: 'Reddedildi', withdrawn: 'Geri çekildi' };
          decisions.replaceChildren(...data.decisions.map((entry) => el('article', 'council-record',
            el('strong', '', entry.title), el('small', '', `${t(statuses[entry.status])} · ${entry.author.name}`), el('p', '', entry.proposal),
            ...entry.voters.map((id) => {
              const vote = Object.hasOwn(entry.votes, id) ? entry.votes[id] : null;
              return el('small', '', `${label(id, data.members)} · ${t(vote?.vote === 'approve' ? 'Onayladı' : vote ? 'Reddetti' : 'Oy bekleniyor')}${vote?.reason ? ` · ${vote.reason}` : ''}`);
            }))));
          if (!data.decisions.length) decisions.append(el('p', '', t('Henüz karar önerisi yok.')));
        }
        older.hidden = !cursor;
        latest.hidden = !before;
        send.disabled = posting;
      } catch (error) {
        if (opened()) status.textContent = error.message;
      } finally {
        reading = false;
        older.disabled = false;
        if (opened() && !before) timer = setTimeout(() => refresh(), 3500);
      }
    }
    older.onclick = () => refresh(cursor);
    latest.onclick = () => refresh();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (posting || !input.value.trim()) return;
      posting = true;
      send.disabled = true;
      try {
        await request(query('council', route), { method: 'POST', body: { to: recipient.value, message: input.value } });
        input.value = '';
        await refresh();
      } catch (error) { if (opened()) status.textContent = error.message; }
      finally { posting = false; send.disabled = false; }
    };
    const saved = saveView(true);
    void saved.then(() => refresh());
  });
}

  const focused = monitor.contains(document.activeElement) ? document.activeElement : null;
  const jobs = orchestration.jobs.filter((job) => job.leaderId === leader?.id && (job.branchId || 'main') === activeBranch(leader));
  const recent = [...jobs.filter(workingJob).reverse(), ...jobs.filter((job) => !workingJob(job)).slice(-12).reverse()];
  const statuses = { running: 'Çalışıyor', completed: 'Tamamlandı', failed: 'Başarısız', cancelled: 'Durduruldu', interrupted: 'Yarım kaldı', idle: 'Boşta', waiting: 'İşlem bekliyor', unknown: 'Durum alınamadı' };
  const current = new Map([...monitor.querySelectorAll('.worker-job')].map((row) => [row.dataset.job, row]));
  const rows = recent.map((job) => {
    const worker = agentOf(job.sourceAgentId || job.workerId);
    const active = busy.get(worker?.id);
    const run = (job.nativeId ? active?.nativeJobs.get(job.nativeId) === job : active?.jobId === job.id) ? active : null;
    const pending = worker && run ? [...run.approvals.values()].filter((event) => job.nativeId ? event.nativeId === job.nativeId : !run.nativeJobs.has(event.nativeId)) : [];
    const approvals = pending.map((event) => {
      event.monitorCard ??= approvalCard(worker, event);
      return event.monitorCard;
    });
    const partial = !job.nativeId && run && [...run.outputs.values()].at(-1)?.text;
    const result = job.result || (!job.nativeId && workingJob(job) ? partial || run?.activity : '');
    let row = current.get(job.id);
    if (!row) {
      const view = button('icon-button small', '', icon('corner'));
      const source = [job.nativeId && t('Alt ajan'), job.projectName].filter(Boolean).join(' · ');
      const identity = el('div', 'worker-identity', el('strong'), source ? el('span', '', source) : null);
      row = el('article', 'worker-job', el('header', '', providerIcon(job.provider), identity, el('small'), view),
        el('div', 'worker-approvals'), el('div', 'worker-task'), el('div', 'worker-result'));
      row.dataset.job = job.id;
    }
    row.className = `worker-job ${job.status}`;
    row.querySelector('.worker-identity strong').textContent = job.workerName || providers[job.provider].name;
    const task = row.querySelector('.worker-task');
    task.hidden = !job.prompt;
    task.textContent = job.prompt || '';
    row.querySelector('header > small').textContent = t(pending.length ? (pending.every((event) => event.kind === 'input') ? 'Yanıt bekleniyor…' : 'Onay bekliyor') : statuses[job.status]);
    const view = row.querySelector('header > button');
    view.hidden = !!job.nativeId;
    view.title = t('Ajan sohbetini aç');
    view.setAttribute('aria-label', view.title);
    view.disabled = !worker;
    view.onclick = () => selectAgent(worker, true);
    const canOpenSideBySide = !!worker && !job.nativeId;
    row.classList.toggle('worker-job-can-split', canOpenSideBySide);
    row.ondblclick = canOpenSideBySide ? (event) => {
      if (event.target.closest('button, input, textarea, select, a, .approval')) return;
      viewMode = 'split';
      selectedId = worker.id;
      renderAgents();
      renderGlobal();
      selectAgent(worker, true);
      saveView();
    } : null;
    const requests = row.querySelector('.worker-approvals');
    for (const card of [...requests.children]) if (!approvals.includes(card)) card.remove();
    for (const card of approvals) if (card.parentElement !== requests) requests.append(card);
    const output = row.querySelector('.worker-result');
    output.hidden = !result;
    output.textContent = result ? t(result).slice(0, 360) : '';
    return row;
  });
  const scroll = monitor.scrollTop;
  const title = el('header', 'worker-monitor-title', el('strong', '', t('Ajan görevleri')),
    el('small', '', t('{count} ajan seçili', { count: orchestration.workerIds.length })));
  monitor.querySelector('.worker-monitor-title')?.remove();
  monitor.querySelector('.worker-empty')?.remove();
  monitor.prepend(title);
  for (const row of current.values()) if (!rows.includes(row)) row.remove();
  for (const [index, row] of rows.entries()) if (monitor.children[index + 1] !== row) monitor.insertBefore(row, monitor.children[index + 1] ?? null);
  if (!rows.length) monitor.append(el('p', 'worker-empty', t('Bu ekipte henüz görev yok.')));
  monitor.scrollTop = scroll;
  if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
}

function jobResult(job) {
  return { worker_id: job.workerId, job_id: job.id, status: job.status, ...(job.result ? { result: job.result } : {}) };
}

function rememberWorkerJob(job, jobs) {
  jobs.push(job);
  if (jobs.length > 48) {
    const oldestFinished = jobs.findIndex((entry) => !workingJob(entry));
    if (oldestFinished !== -1) jobs.splice(oldestFinished, 1);
  }
}

function updateNativeWorker(agent, run, event) {
  const { leaderId, branchId } = run.nativeScope;
  const jobs = liveWorkspace(run.workspace).orchestration.jobs;
  let job = run.nativeJobs.get(event.id);
  if (!job) {
    job = jobs.find((entry) => entry.leaderId === leaderId && entry.branchId === branchId &&
      entry.sourceAgentId === agent.id && entry.nativeId === event.id);
    if (!job) {
      job = { id: crypto.randomUUID(), leaderId, branchId, sourceAgentId: agent.id, nativeId: event.id,
        provider: agent.provider, projectName: projectOf(run.project)?.name, status: 'running' };
      rememberWorkerJob(job, jobs);
    }
    run.nativeJobs.set(event.id, job);
  }
  if (typeof event.name === 'string' && event.name) job.workerName = event.name.slice(0, 100);
  if (typeof event.prompt === 'string' && event.prompt) job.prompt = event.prompt.slice(0, 500);
  if (typeof event.result === 'string') job.result = event.result.slice(0, 360);
  if (event.status) job.status = event.status;
  run.nativeChanged = true;
  saveRunWorkspace(run.workspace);
}

async function handleWorkerRequest(leader, run, event) {
  let values = [];
  if (run.stopRequested || busy.get(leader.id) !== run) return;
  if (event.operation === 'start') {
    values = event.tasks.map((task) => {
      const worker = workspaceAgent(run.workspace, task.id);
      const selectedWorker = run.team.find((entry) => entry.id === task.id);
      if (!worker || worker.branchSwitching || !selectedWorker || selectedWorker.configuration !== handoffTarget(worker)) {
        return { worker_id: task.id, status: 'unavailable', result: t('Görev gönderme yetkisi yok.') };
      }
      if (busy.has(worker.id)) return { worker_id: task.id, status: 'busy' };
      const job = { id: crypto.randomUUID(), leaderId: leader.id, branchId: activeBranch(leader), workerId: worker.id, workerName: worker.name, provider: worker.provider, projectName: projectOf(worker.project)?.name, prompt: task.prompt.slice(0, 500), status: 'running' };
      run.jobs.push(job);
      rememberWorkerJob(job, liveWorkspace(run.workspace).orchestration.jobs);
      const text = t('{agent} tarafından verilen görev:\n{task}', { agent: leader.name, task: task.prompt });
      job.done = submit(worker, { text, workspace: run.workspace, delegatedBy: leader.id, jobId: job.id, nativeScope: { leaderId: leader.id, branchId: job.branchId }, mode: run.mode === 'plan' ? 'plan' : undefined }).then((outcome) => {
        job.status = outcome?.status ?? 'failed';
        job.result = outcome?.result ?? '';
        if (workspaceVisible(run.workspace)) renderWorkerMonitor();
        saveRunWorkspace(run.workspace, true);
      });
      return jobResult(job);
    });
    if (workspaceVisible(run.workspace)) renderWorkerMonitor();
    saveRunWorkspace(run.workspace);
  } else if (event.operation === 'wait') {
    const jobs = run.jobs.slice(-12);
    let timer;
    try { await Promise.race([Promise.all(jobs.map((job) => job.done)), new Promise((resolve) => { timer = setTimeout(resolve, 14_000); })]); }
    finally { clearTimeout(timer); }
    values = jobs.map(jobResult);
  }
  if (busy.get(leader.id) !== run) return;
  try { await request('turn/reply', { method: 'POST', body: { id: leader.id, requestId: event.requestId, value: values } }); }
  catch (error) { if (!run.stopRequested && error.status !== 404) toast(error.message); }
}

function createAgentPane(agent) {
  const pane = el('article', 'agent-pane');
  pane.dataset.agent = agent.id;
  pane.setAttribute('aria-label', t('{agent} sohbeti', { agent: agent.name }));
  const head = el('header', 'agent-head');
  const transcript = el('div', 'transcript');
  const prompt = el('textarea', 'prompt');
  prompt.placeholder = t('Ajana bir görev ver…');
  prompt.rows = 2;
  prompt.maxLength = 60_000;
  prompt.value = agent.draft;
  prompt.setAttribute('aria-label', t('{agent} mesajı', { agent: agent.name }));
  prompt.setAttribute('aria-autocomplete', 'list');
  const context = el('div', 'composer-context');
  const controls = el('div', 'composer-controls');
  const send = button('send-button', t('Mesajı gönder'), icon('arrowUp'));
  send.onclick = () => sendDraft(agent);
  const steer = button('composer-tool steer-button', t('Çalışan ajanı yönlendir'), icon('steer'), el('span', '', 'Steer'));
  steer.onclick = () => sendDraft(agent, true);
  const stop = button('stop-button', t('Ajanı durdur'), icon('square'));
  stop.onclick = () => stopTurn(agent);
  const usage = button('usage-toggle', t('Kullanım ve bağlam'));
  usage.onclick = () => usageMenu(usage, agent);
  const note = el('div', 'composer-note');
  const queue = el('div', 'message-queue');
  const composer = el('div', 'composer', context, prompt, controls);
  bindComposerAttachments(agent, composer, prompt);
  const area = el('div', 'composer-area', queue, composer, note);
  pane.append(head, transcript, area);
  layouts.set(agent.id, { pane, head, transcript, prompt, controls, send, steer, stop, note, context, usage, queue, bubbles: new Map() });
  pane.addEventListener('focusin', () => {
    if (selectedId !== agent.id) {
      selectedId = agent.id;
      renderGlobal();
      saveView();
    }
  });
  prompt.addEventListener('input', () => {
    agent.draft = prompt.value;
    updateSendControls(agent, layouts.get(agent.id));
    if (!busy.has(agent.id)) renderSlashMenu(agent);
    saveView();
  });
  prompt.addEventListener('focus', () => { if (!busy.has(agent.id)) renderSlashMenu(agent); });
  prompt.addEventListener('blur', () => { if (popAnchor === prompt) closePopover(); });
  prompt.addEventListener('keydown', (event) => {
    if (event.isComposing || event.shiftKey || event.altKey) return;
    if (popAnchor === prompt && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      const options = [...$('popover').querySelectorAll('.slash-option')];
      const current = options.findIndex((option) => option.getAttribute('aria-selected') === 'true');
      const step = event.key === 'ArrowDown' ? 1 : -1;
      event.preventDefault();
      selectSlashOption(prompt, options[(options.length + current + step) % options.length]);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const highlighted = popAnchor === prompt && $('popover').querySelector('.slash-option[aria-selected="true"]');
      if (highlighted) highlighted.click();
      else if (!event.repeat) void sendDraft(agent, event.ctrlKey || event.metaKey);
    }
  });
}

const slashCommands = {
  model: ['sparkle', 'Model seç', (agent) => layouts.get(agent.id)?.controls.querySelector('.model').click()],
  effort: ['bolt', 'Düşünme seviyesi', (agent) => layouts.get(agent.id)?.controls.querySelector('.effort-toggle').click()],
  fast: ['speed', 'Fast Mode’u aç veya kapat', (agent, value) => setFastMode(agent, value ? value === 'on' : !fastModeOn(agent))],
  plan: ['checklist', 'Plan modunu aç veya kapat', (agent) => setMode(agent, activeMode(agent) === 'plan' ? 'code' : 'plan')],
  code: ['terminal', 'Kod moduna geç', (agent) => setMode(agent, 'code')],
  permissions: ['shield', 'Onay ayarlarını aç', (agent) => layouts.get(agent.id)?.controls.querySelector('.permissions-toggle').click()],
  usage: ['speed', 'Kullanım ve bağlam', (agent) => layouts.get(agent.id)?.usage.click()],
  goal: ['target', 'Görev hedefi', goalDialog],
  split: ['layout', 'Ajanları yan yana göster', () => $('view-split').click()],
  orchestrator: ['orchestrator', 'Orchestrator görünümünü aç', () => $('view-orchestrator').click()],
};

function selectSlashOption(prompt, next) {
  if (!next) return;
  $('popover').querySelector('[aria-selected="true"]')?.setAttribute('aria-selected', 'false');
  next.setAttribute('aria-selected', 'true');
  prompt.setAttribute('aria-activedescendant', next.id);
  next.scrollIntoView({ block: 'nearest' });
}

function renderSlashMenu(agent) {
  const prompt = layouts.get(agent.id).prompt;
  const query = prompt.value.trimStart();
  const matches = /^\/[a-z-]*$/i.test(query) ? Object.entries(slashCommands)
    .filter(([name]) => name.startsWith(query.slice(1).toLowerCase()) && (name !== 'fast' || supportsFastMode(agent))) : [];
  if (!matches.length) {
    if (popAnchor === prompt) closePopover();
    return;
  }
  const choices = matches.map(([name, [glyph, label]]) => {
    const entry = button('menu-item slash-option', '', icon(glyph), el('code', '', `/${name}`), el('span', 'menu-fill', t(label)));
    entry.id = `slash-${name}`;
    entry.tabIndex = -1;
    entry.setAttribute('role', 'option');
    entry.setAttribute('aria-selected', 'false');
    entry.onmousedown = (event) => event.preventDefault();
    entry.onclick = () => runSlashCommand(agent, `/${name}`);
    return entry;
  });
  const list = el('div', 'slash-options', ...choices);
  list.id = 'slash-commands';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', t('Komutlar'));
  if (popAnchor === prompt) {
    $('popover').replaceChildren(list);
    positionPopover();
  } else openPopover(prompt, () => [list], 'slash-menu', false);
  prompt.setAttribute('aria-controls', list.id);
  selectSlashOption(prompt, choices[0]);
}

function runSlashCommand(agent, text) {
  if (text === '/') { renderSlashMenu(agent); return true; }
  const match = /^\/([a-z-]+)(?:[ \t]+(on|off))?$/i.exec(text);
  const name = match?.[1].toLowerCase();
  const value = match?.[2]?.toLowerCase();
  if (!Object.hasOwn(slashCommands, name) || (value && name !== 'fast')) return false;
  closePopover();
  setDraft(agent, '', false);
  slashCommands[name][2](agent, value);
  return true;
}

function setFastMode(agent, enabled) {
  if (!supportsFastMode(agent)) { toast(t('Bu model Fast Mode’u desteklemiyor.')); return; }
  saveModelOption(agent, 'fastMode', enabled);
  toast(t(enabled ? 'Fast Mode açık' : 'Fast Mode kapalı'));
}

function composerTool(className, glyph, label, title, arrow = true) {
  return button(`composer-tool ${className}`, title, icon(glyph), el('span', 'truncate', label), arrow ? el('span', 'chevron', icon('down')) : null);
}

function updateAgentControls(agent) {
  const layout = layouts.get(agent.id);
  if (!layout) return;
  const running = busy.has(agent.id);
  const changing = !!agent.branchSwitching;
  layout.pane.setAttribute('aria-label', t('{agent} sohbeti', { agent: agent.name }));
  layout.prompt.setAttribute('aria-label', t('{agent} mesajı', { agent: agent.name }));
  layout.prompt.placeholder = t('Ajana bir görev ver…');
  const transfer = button('icon-button', t('Yanıtı başka ajana aktar'), icon('handoff'));
  transfer.disabled = changing || agents.length < 2 || !agent.messages.some((message) => message.role === 'assistant' && message.text?.trim());
  transfer.onclick = () => handoffDialog(agent);
  const more = button('icon-button', t('Ajan ayarları'), icon('dots'));
  more.disabled = changing;
  more.onclick = () => openPopover(more, () => [
    menuButton('settings', t('Ajanı düzenle'), () => agentDialog(agent)),
    menuButton('x', t('Ajanı kapat'), () => closeAgent(agent), { disabled: running || agents.length === 1 }),
  ]);
  const branch = agent.branches?.length > 1 ? button('icon-button branch-toggle', t('Sohbet dalları'), icon('branch'),
    el('span', '', branchName(agent.branches.find((item) => item.id === activeBranch(agent))))) : null;
  if (branch) {
    branch.disabled = running || changing || !!agent.steering;
    branch.onclick = () => branchMenu(branch, agent);
  }
  layout.head.replaceChildren(providerIcon(agent.provider), el('span', 'agent-label', el('strong', '', agent.name), el('small', '', projectOf(agent.project)?.name || t('Proje'))),
    ...(running ? [el('span', 'agent-running-label', el('span', 'agent-dot running'), t('Çalışıyor'))] : []),
    ...(branch ? [branch] : []), transfer, more);
  const model = composerTool(`model ${agent.provider}`, agent.provider, modelLabel(agent), t('Model seç'));
  model.onclick = () => modelPopover(model, agent);
  const prefs = profile(agent);
  const chosenEffort = activeEffort(agent);
  const chosenMode = activeMode(agent);
  const effort = composerTool('effort-toggle', 'bolt', `${t(effortLabels[chosenEffort] || chosenEffort)}${agent.provider === 'claude' && prefs.ultracode ? ' · Ultra' : ''}`, t('Düşünme seviyesi'));
  effort.onclick = () => effortPopover(effort, agent, chosenEffort);
  const mode = composerTool(chosenMode === 'plan' ? 'plan' : '', chosenMode === 'plan' ? 'checklist' : 'terminal', chosenMode === 'plan' ? t('Plan modu') : t('Kod modu'), t('Çalışma modu'));
  mode.onclick = () => openPopover(mode, () => [
    el('div', 'popover-heading', t('Çalışma modu')),
    menuButton('terminal', t('Kod modu'), () => setMode(agent, 'code'), { checked: chosenMode === 'code' }),
    menuButton('checklist', t('Plan modu'), () => setMode(agent, 'plan'), { checked: chosenMode === 'plan' }),
  ]);
  const actions = button('composer-tool tool-toggle', t('Araçlar ve ekler'), icon('plus'));
  actions.onclick = () => toolsPopover(actions, agent);
  const api = providers[agent.provider].api;
  const permissions = button('composer-tool permissions-toggle', t(api ? 'API bağlantıları' : agent.provider === 'opencode' ? 'OpenCode ayarları' : 'Onay ayarı · {setting}', { setting: t(approvalLabels[prefs.permissions]) }), icon('shield'));
  permissions.classList.toggle('full-access', !api && agent.provider !== 'opencode' && prefs.permissions === 'full');
  permissions.onclick = () => providers[agent.provider].local ? localModelsDialog() : api ? mediaSettingsDialog() : agent.provider === 'opencode' ? openCodeDialog() : approvalPopover(permissions, agent);
  const fast = supportsFastMode(agent) ? button('composer-tool fast-toggle', t(fastModeOn(agent) ? 'Fast Mode açık' : 'Fast Mode kapalı'), icon('speed')) : null;
  if (fast) {
    fast.setAttribute('aria-pressed', fastModeOn(agent));
    fast.disabled = running || changing;
    fast.onclick = () => setFastMode(agent, !fastModeOn(agent));
  }
  model.disabled = effort.disabled = mode.disabled = actions.disabled = permissions.disabled = running || changing;
  layout.controls.replaceChildren(model, effort, mode, el('span', 'composer-spacer'), el('div', 'composer-end', fast, actions, permissions, layout.steer, layout.stop, layout.send));
  updateSendControls(agent, layout);
  const status = pendingFolder(agent) ? t('Tur bitince çalışma klasörü · {project}', { project: projectOf(editorProject)?.name })
    : running ? t('Ajan çalışıyor') : chosenMode === 'plan' ? t(['opencode', 'grok', 'kimi'].includes(agent.provider) ? 'Plan modu' : 'Salt okunur planlama') : t(connectionStatus(agent.provider, providerCatalog(agent.provider, agent.project)?.status) || 'Kontrol ediliyor');
  layout.note.replaceChildren(el('span', '', status), layout.usage, el('span', 'keyboard-hint', el('kbd', '', '↵'),
    t(running || messageQueues.has(agent.id) ? ' kuyruğa ekle · ' : ' gönder · '),
    ...(running ? [el('kbd', '', 'Ctrl ↵'), t(' yönlendir · ')] : []), el('kbd', '', '⇧ ↵'), t(' yeni satır')));
  updateUsageControl(agent);
  const chips = (agent.attachments || []).map((entry) => contextChip(entry.folder ? 'folder' : 'file', entry.file, () => {
    agent.attachments = agent.attachments.filter((item) => item !== entry);
    updateAgentControls(agent);
  }));
  for (const photo of agent.photos ?? []) chips.push(contextChip('image', photo.name, () => {
    agent.photos = agent.photos.filter((item) => item !== photo);
    updateAgentControls(agent);
  }));
  if (agent.image) chips.push(contextChip('draw', t('Çizim'), () => { agent.image = ''; updateAgentControls(agent); }));
  const chrome = attachedChrome(agent);
  if (chrome) chips.push(contextChip('monitor', `Chrome · ${chrome.title}`, () => detachChrome(agent)));
  if (agent.goal) {
    const suffix = t(goalLabels[agent.goalStatus]);
    const edit = button('attachment', t('Görev hedefini düzenle'), icon('target'), el('span', '', suffix ? `${suffix} · ${agent.goal}` : agent.goal));
    edit.onclick = () => goalDialog(agent);
    chips.push(edit);
  }
  layout.context.hidden = !chips.length;
  layout.context.replaceChildren(...chips);
  renderMessageQueue(agent, layout.queue);
}

function contextFor(agent) {
  const run = busy.get(agent.id);
  const sample = run?.contextUsage ?? (run?.jobId ? null : agent.contextUsage);
  return sample && sample.model === agent.model && sample.provider === agent.provider ? sample : null;
}

const usageRatio = (value) => Math.min(1, Math.max(0, value));
const usagePercent = (ratio) => new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 1 }).format(usageRatio(ratio));
const tokenCount = (count) => new Intl.NumberFormat(getLocale()).format(count);
const sessionCostFor = (agent) => busy.get(agent.id)?.sessionCost ?? (busy.get(agent.id)?.jobId ? null : agent.sessionCost);
const usd = (amount) => new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD', maximumFractionDigits: 8 }).format(amount);

function updateUsageControl(agent) {
  const control = layouts.get(agent.id)?.usage;
  if (!control) return;
  const context = contextFor(agent);
  const cost = sessionCostFor(agent);
  const label = [context?.capacity ? t('Bağlam {percent}', { percent: usagePercent(context.used / context.capacity) }) : '',
    cost && usd(cost.amount)].filter(Boolean).join(' · ') || t('Kullanım');
  control.replaceChildren(icon('speed'), el('span', '', label));
  control.title = t('Kullanım ve bağlam');
  control.setAttribute('aria-label', `${control.title} · ${label}`);
  if (popAnchor === control) popRender?.();
}

function usageMeter(label, value) {
  const meter = el('meter', 'usage-meter');
  meter.min = 0;
  meter.max = 1;
  meter.value = usageRatio(value);
  meter.setAttribute('aria-label', label);
  return meter;
}

function usageReset(window) {
  if (window.resetLabel) return t('Yenilenme · {time}', { time: window.resetLabel });
  if (!Number.isFinite(window.resetAt)) return '';
  const date = new Date(window.resetAt * (window.resetAt < 1_000_000_000_000 ? 1000 : 1));
  if (!Number.isFinite(date.getTime())) return '';
  return t('Yenilenme · {time}', { time: new Intl.DateTimeFormat(getLocale(), { dateStyle: 'short', timeStyle: 'short' }).format(date) });
}

function refreshClaudeContext(agent) {
  const { project, provider, model, resume } = agent;
  if (provider !== 'claude' || !resume || busy.has(agent.id) || contextReads.has(agent)) return;
  const branch = activeBranch(agent);
  const read = request(query('context/claude', { project, session: resume, model })).then(({ context }) => {
    if (context && agentOf(agent.id) === agent && agent.project === project && agent.provider === provider && agent.model === model &&
        agent.resume === resume && activeBranch(agent) === branch && !busy.has(agent.id) && !agent.branchSwitching) {
      agent.contextUsage = { ...context, model, provider };
      updateUsageControl(agent);
      saveView();
    }
  }).catch(() => {}).finally(() => contextReads.delete(agent));
  contextReads.set(agent, read);
}

function usageMenu(anchor, agent) {
  const panel = el('div', 'usage-panel');
  const refresh = button('secondary-button', '', icon('refresh'), t('Yenile'));
  const provider = agent.provider;
  const draw = () => {
    const report = usageReports.get(provider);
    const limits = (report?.windows ?? []).map((window) => {
      const period = window.minutes === 300 ? t('5 saat') : window.minutes === 10080 ? t('1 hafta') :
        Number.isFinite(window.minutes) ? t('{count} dakika', { count: window.minutes }) : t('Kullanım penceresi');
      const label = [period, window.scope].filter(Boolean).join(' · ');
      const remaining = 1 - window.usedPercent / 100;
      const reset = usageReset(window);
      return el('div', 'usage-row', el('div', 'usage-row-title', el('span', '', label), el('strong', '', t('Kalan {percent}', { percent: usagePercent(remaining) }))),
        usageMeter(label, remaining), reset ? el('small', '', reset) : null);
    });
    const context = contextFor(agent);
    const detail = context ? t('{used} token kullanıldı', { used: tokenCount(context.used) }) : t('Ajan bağlam verisi henüz yok.');
    const contextText = context?.capacity ? t('{used} / {capacity} token', { used: tokenCount(context.used), capacity: tokenCount(context.capacity) }) : detail;
    const contextLabel = t('Bağlam penceresi');
    const cost = sessionCostFor(agent);
    refresh.disabled = usageReads.has(provider);
    panel.replaceChildren(
      el('div', 'usage-row', el('div', 'usage-row-title', el('span', '', contextLabel),
        context?.capacity ? el('strong', '', usagePercent(context.used / context.capacity)) : null),
      context?.capacity ? usageMeter(contextLabel, context.used / context.capacity) : null, el('small', '', contextText)),
      ...(cost ? [el('div', 'usage-row', el('div', 'usage-row-title', el('span', '', t('Bildirilen oturum maliyeti')), el('strong', '', usd(cost.amount))))] : []),
      el('div', 'usage-provider', el('strong', '', providers[provider].name), refresh),
      ...(limits.length ? limits : [el('div', 'popover-empty', t(refresh.disabled ? 'Kullanım verisi alınıyor…' : 'Sağlayıcı kullanım sınırı bildirmedi.'))]),
      ...(report?.updatedAt && limits.length ? [el('small', 'usage-updated', t('Son güncelleme · {time}', {
        time: new Intl.DateTimeFormat(getLocale(), { timeStyle: 'short' }).format(report.updatedAt),
      }))] : []),
    );
    positionPopover();
  };
  const load = (force = false) => {
    refreshClaudeContext(agent);
    if (!usageReads.has(provider)) {
      const requestUsage = request(query('usage', { provider, refresh: force ? '1' : '0' }))
        .then((report) => {
          if ((usageReports.get(provider)?.updatedAt ?? 0) <= (report.updatedAt ?? 0)) usageReports.set(provider, report);
        })
        .catch(() => {}).finally(() => {
          usageReads.delete(provider);
          if (popAnchor === anchor) draw();
        });
      usageReads.set(provider, requestUsage);
    }
    draw();
  };
  refresh.onclick = () => load(true);
  openPopover(anchor, () => [panel], 'usage-popover');
  if ($('popover').hidden) return;
  popRender = draw;
  load();
}

function updateSendControls(agent, layout) {
  const run = busy.get(agent.id);
  layout.send.disabled = !canSend(agent) || !!run?.pendingSteer || !!agent.branchSwitching;
  layout.prompt.readOnly = !!agent.branchSwitching;
  layout.send.title = t(run || messageQueues.has(agent.id) ? 'Kuyruğa ekle' : 'Mesajı gönder');
  layout.send.setAttribute('aria-label', layout.send.title);
  layout.steer.hidden = layout.stop.hidden = !run;
  layout.steer.disabled = !canSend(agent) || !!run?.pendingSteer || !!run?.stopRequested;
  layout.stop.disabled = !!run?.stopRequested;
}

function replaceQueue(agent, items, workspace = currentWorkspace()) {
  const queue = liveWorkspace(workspace).messageQueues;
  if (items.length) queue.set(agent.id, items);
  else queue.delete(agent.id);
  updateAgentControls(agent);
  saveRunWorkspace(workspace);
}

function queueFits(agent, items, workspace = currentWorkspace()) {
  const remaining = [...liveWorkspace(workspace).messageQueues].filter(([id]) => id !== agent.id);
  if (items.length <= 20 && new TextEncoder().encode(JSON.stringify([...remaining, [agent.id, items]])).length <= 1_000_000) return true;
  toast(t('Mesaj kuyruğu dolu.'));
  return false;
}

function enqueue(agent, item, first = false, workspace = currentWorkspace()) {
  const items = liveWorkspace(workspace).messageQueues.get(agent.id) ?? [];
  const next = first ? [item, ...items] : [...items, item];
  if (!queueFits(agent, next, workspace)) return false;
  replaceQueue(agent, next, workspace);
  return true;
}

function editQueuedMessage(agent, item) {
  openDialog(t('Kuyruktaki mesajı düzenle'), (body, close) => {
    const field = el('textarea', 'queue-edit');
    field.rows = 6;
    field.maxLength = 60_000;
    field.value = item.text;
    const apply = button('button-primary', '', t('Kaydet'));
    apply.onclick = () => {
      const items = messageQueues.get(agent.id) ?? [];
      if (!field.value.trim()) return;
      const next = items.map((entry) => entry.id === item.id ? { ...entry, text: field.value.trim() } : entry);
      if (!queueFits(agent, next)) return;
      replaceQueue(agent, next);
      close();
    };
    body.append(field, el('div', 'dialog-actions', apply));
  });
  $('dialog').querySelector('.queue-edit').focus();
}

function renderMessageQueue(agent, element) {
  if (!element) return;
  const items = messageQueues.get(agent.id) ?? [];
  element.hidden = !items.length;
  if (!items.length) { element.replaceChildren(); return; }
  const run = busy.get(agent.id);
  const running = !!run || pendingFolder(agent) || agent.steering || agent.attaching;
  const changed = items[0].target !== handoffTarget(agent);
  const process = button('secondary-button', '', t(changed ? 'Taslağa al' : 'Kuyruğu çalıştır'));
  process.onclick = () => {
    if (!changed) { void runMessageQueue(agent); return; }
    const next = [agent.draft, items[0].text].filter(Boolean).join('\n\n');
    if (next.length > 60_000) { toast(t('Taslağın boyut sınırı aşılıyor.')); return; }
    if (!restoreQueuedAttachments(agent, items[0])) return;
    replaceQueue(agent, items.slice(1));
    setDraft(agent, next);
  };
  const rows = items.map((item, index) => {
    const action = (glyph, label, handler, disabled = false) => {
      const control = button('icon-button small', t(label), icon(glyph));
      control.disabled = disabled;
      control.onclick = handler;
      return control;
    };
    const move = (direction) => {
      const next = [...items];
      next.splice(index + direction, 0, ...next.splice(index, 1));
      replaceQueue(agent, next);
      element.querySelectorAll('.queue-row')[index + direction]?.querySelector(`button[title="${t(direction < 0 ? 'Yukarı taşı' : 'Aşağı taşı')}"]`)?.focus();
    };
    const label = [item.source, item.text, ...itemLabels(item)].filter(Boolean).join(' · ');
    const preview = el('span', 'queue-text', label);
    preview.title = label;
    const steer = button('queue-steer', t('Kuyruktaki mesajla yönlendir'), icon('steer'), 'Steer');
    steer.disabled = !canSteerMessage(agent, run, item);
    steer.onclick = () => steerQueuedMessage(agent, item.id);
    return el('li', 'queue-row', preview, run && steer, action('draw', 'Mesajı düzenle', () => editQueuedMessage(agent, item), agent.steering),
      action('arrowUp', 'Yukarı taşı', () => move(-1), agent.steering || index === 0),
      action('down', 'Aşağı taşı', () => move(1), agent.steering || index === items.length - 1),
      action('x', 'Mesajı kuyruktan kaldır', () => replaceQueue(agent, items.filter((entry) => entry.id !== item.id)), agent.steering));
  });
  element.replaceChildren(el('div', 'queue-heading', el('strong', '', t('Mesaj kuyruğu · {count}', { count: items.length })),
    changed ? el('small', '', t('Ajan ayarları değişti')) : null, running ? null : process), el('ol', 'queue-list', ...rows));
}

function runMessageQueue(agent, workspace = currentWorkspace()) {
  const items = liveWorkspace(workspace).messageQueues.get(agent.id);
  const pending = items?.[0];
  if (!pending || workspaceAgent(workspace, agent.id) !== agent || busy.has(agent.id) || agent.steering || agent.branchSwitching || pendingFolder(agent, workspace.id) || pending.target !== handoffTarget(agent)) return;
  if (!checkMessageVisuals(agent, pending)) return;
  replaceQueue(agent, items.slice(1), workspace);
  void submit(agent, { ...pending, workspace });
}

function setMode(agent, mode) { saveModelOption(agent, 'mode', mode); }

function welcome(agent) {
  const starters = [
    ['code', t('Projeyi tanı'), t('Bu projeyi incele ve önemli dosyalarla birlikte kısa bir özet çıkar.'), 'plan'],
    ['checklist', t('Bir değişikliği planla'), t('Bu projede yapılabilecek bir iyileştirme öner ve adım adım uygulama planı hazırla.'), 'plan'],
    ['terminal', t('Testleri incele'), t('Testleri incele ve eksik olan önemli test senaryolarını listele.'), 'plan'],
  ];
  const list = el('div', 'starter-list');
  for (const [glyph, title, text, mode] of starters) {
    const start = button('starter', '', icon(glyph), el('span', '', title), icon('corner'));
    start.onclick = () => { setMode(agent, mode); setDraft(agent, text); };
    list.append(start);
  }
  return el('div', 'welcome', list);
}

function questionFields(card, event, reply) {
  const draft = event.answerDraft ??= new Map();
  const refresh = event.refreshQuestionCards ??= new Set();
  const submit = button('button-primary', '', t('Yanıtla'));
  const controls = event.questions.map((question) => {
    const state = draft.get(question.id) ?? { choices: new Set(), text: '' };
    draft.set(question.id, state);
    const fieldset = el('fieldset', 'input-question', el('legend', '', question.header || question.question));
    if (question.header) fieldset.append(el('p', '', question.question));
    const options = question.options.map((choice) => {
      const pick = button('question-option', '', el('strong', '', choice.label), choice.description && el('small', '', choice.description));
      pick.onclick = () => {
        if (question.multiSelect && state.choices.has(choice.label)) state.choices.delete(choice.label);
        else {
          if (!question.multiSelect) { state.choices.clear(); state.text = ''; }
          state.choices.add(choice.label);
        }
        for (const render of refresh) render();
      };
      return [choice.label, pick];
    });
    if (options.length) fieldset.append(el('div', 'question-options', ...options.map(([, pick]) => pick)));
    const input = question.isOther || !options.length ? el('input') : null;
    if (input) {
      input.type = question.isSecret ? 'password' : 'text';
      input.maxLength = 2000;
      input.autocomplete = 'off';
      input.oninput = () => {
        state.text = input.value;
        if (!question.multiSelect && state.text.trim()) state.choices.clear();
        for (const render of refresh) render();
      };
      fieldset.append(field(t('Kendi yanıtın'), input));
    }
    card.append(fieldset);
    return { question, state, options, input };
  });
  const answers = () => Object.fromEntries(controls.flatMap(({ question, state }) => {
    const values = [...state.choices, ...(state.text.trim() ? [question.isSecret ? state.text : state.text.trim()] : [])];
    return values.length ? [[question.id, values]] : [];
  }));
  const render = () => {
    for (const { state, options, input } of controls) {
      for (const [label, pick] of options) pick.setAttribute('aria-pressed', String(state.choices.has(label)));
      if (input && input.value !== state.text) input.value = state.text;
    }
    const count = Object.keys(answers()).length;
    submit.disabled = event.replying || !count || (event.requireAll && count !== controls.length);
  };
  refresh.add(render);
  render();
  submit.onclick = () => reply(answers());
  return submit;
}

function removeApproval(run, requestId) {
  run.approvals.delete(requestId);
  if (!['Onay bekliyor', 'Yanıt bekleniyor…'].includes(run.activity)) return;
  const pending = [...run.approvals.values()];
  run.activity = !pending.length ? 'Ajan çalışıyor' : pending.every((item) => item.kind === 'input') ? 'Yanıt bekleniyor…' : 'Onay bekliyor';
}

function approvalCard(agent, event) {
  const card = el('div', 'approval', el('strong', '', t(event.title)));
  if (event.detail) card.append(el('pre', '', event.detail));
  const actions = el('div', 'approval-actions');
  const reply = async (value) => {
    const run = busy.get(agent.id);
    if (run?.approvals.get(event.requestId) !== event || event.replying) return;
    const setReplying = (pending) => {
      event.replying = pending;
      for (const node of [event.card, event.monitorCard].filter(Boolean)) {
        node.setAttribute('aria-busy', String(pending));
        for (const control of node.querySelectorAll('button, input')) control.disabled = pending;
      }
      for (const render of event.refreshQuestionCards ?? []) render();
    };
    setReplying(true);
    try {
      await request('turn/reply', { method: 'POST', body: { id: agent.id, requestId: event.requestId, value } });
    } catch (error) {
      if (error.status !== 404) { setReplying(false); toast(error.message); return; }
    }
    removeApproval(run, event.requestId);
    renderTranscript(agent);
    if (run.jobId || event.nativeId) renderWorkerMonitor();
  };
  if (event.kind === 'input') {
    actions.append(questionFields(card, event, reply));
  } else {
    if (event.once !== false) {
      const yes = button('button-primary', '', t('Bir kez izin ver'));
      yes.onclick = () => reply(true);
      actions.append(yes);
    }
    if (event.always) {
      const always = button('secondary-button always-allow', '', t('Her zaman izin ver'));
      always.onclick = () => reply('always');
      card.append(el('pre', 'approval-rule', t(event.always.scope, { rule: event.always.rule })));
      actions.append(always);
    }
  }
  const no = button('secondary-button', '', event.kind === 'input' ? t('Atla') : t('Reddet'));
  no.onclick = () => reply(false);
  actions.append(no);
  card.append(actions);
  if (event.replying) {
    card.setAttribute('aria-busy', 'true');
    for (const control of card.querySelectorAll('input, button')) control.disabled = true;
  }
  return card;
}

function renderTranscript(agent, reset = false) {
  const layout = layouts.get(agent.id);
  if (!layout) return;
  const box = layout.transcript;
  const nearBottom = reset || box.scrollHeight - box.clientHeight - box.scrollTop < 90;
  const run = busy.get(agent.id);
  const focused = box.querySelector('.run-progress')?.contains(document.activeElement) ? document.activeElement : null;
  box.classList.toggle('has-messages', agent.messages.length > 0);
  if (reset) { box.replaceChildren(); layout.bubbles.clear(); }
  if (!agent.messages.length) { box.replaceChildren(welcome(agent)); return; }
  box.querySelector('.welcome')?.remove();
  box.querySelector('.run-progress')?.remove();
  for (const message of agent.messages) {
    const markdown = ['user', 'assistant'].includes(message.role);
    let bubble = layout.bubbles.get(message.id);
    if (!bubble) {
      const body = el('div', ['message-body', markdown && 'message-markdown', message.channel === 'plan' && 'message-plan'].filter(Boolean).join(' '));
      const name = message.role === 'assistant' ? el('div', 'message-name', providerIcon(message.provider || agent.provider), providers[message.provider || agent.provider].name, message.channel === 'plan' ? ' · Plan' : '') : null;
      const actions = markdown ? button('icon-button small message-actions', t('Mesaj seçenekleri'), icon('dots')) : null;
      if (actions) actions.onclick = () => messageMenu(actions, agent, message);
      const node = el('div', `message message-${message.role}`, name, ...(message.role === 'user' ? [actions, body] : [body, actions]));
      box.append(node);
      bubble = { node, body, actions };
      layout.bubbles.set(message.id, bubble);
    }
    if (bubble.actions) {
      bubble.actions.hidden = message.project !== agent.project;
      bubble.actions.disabled = !!run || !!agent.branchSwitching;
    }
    if (bubble.text !== message.text) {
      bubble.text = message.text;
      if (markdown) {
        const project = message.project || agent.project;
        bubble.body.replaceChildren(renderMarkdown(message.text, (path, name) => visualizationLink(path, name, project),
          fileActions ? (folder) => openWorkspaceFile(project, folder, 'folder') : undefined));
      }
      else if (message.role === 'error') bubble.body.replaceChildren(el('div', 'turn-error', t(message.text)));
      else bubble.body.textContent = message.role === 'notice' ? t(message.text) : message.text;
    }
  }
  if (run) {
    const progress = el('div', 'run-progress');
    if (run.steps?.length) progress.append(el('div', 'plan-steps', ...run.steps.map((step) => el('div', `plan-step ${step.status}`, icon(step.status === 'completed' ? 'check' : step.status === 'inProgress' ? 'clock' : 'circle'), el('span', '', step.step)))));
    if (run.activity) {
      const elapsed = run.stageAt == null ? null : el('small', 'activity-elapsed', elapsedStage(run));
      if (elapsed) elapsed.setAttribute('aria-hidden', 'true');
      progress.append(el('span', 'activity-label', t(run.activity), elapsed));
    }
    for (const event of run.approvals.values()) {
      if (!event.card) event.card = approvalCard(agent, event);
      progress.append(event.card);
    }
    box.append(progress);
    if (focused?.isConnected) focused.focus({ preventScroll: true });
  }
  if (nearBottom) box.scrollTop = box.scrollHeight;
}

function elapsedStage(run) {
  const seconds = Math.floor((performance.now() - run.stageAt) / 1000);
  return seconds > 0 ? ` · ${t('{seconds} sn', { seconds })}` : '';
}

function setRunStage(run, stage) {
  const message = stageLabels[stage];
  if (!message || run.stopRequested || run.approvals.size || run.activity === message) return;
  run.activity = message;
  run.stageAt = performance.now();
}

function branchName(branch) {
  return branch?.number ? t('Dal {number}', { number: branch.number }) : t('Ana sohbet');
}

function conversationSnapshot(agent) {
  const { project, provider, messages, draft, resume, resumeAuth, forkFrom, transferHistory, goal, sentGoal, goalStatus, resumeGoal, attachments, image, photos, contextUsage, sessionCost } = agent;
  return { project, provider, messages, draft, resume, resumeAuth, forkFrom, transferHistory, goal, sentGoal, goalStatus, resumeGoal, attachments, image, photos, contextUsage, sessionCost,
    queue: messageQueues.get(agent.id) ?? [] };
}

function branchRoute(agent, branch) {
  return query('branch', { project: editorProject, team: teamId, agent: agent.id, branch });
}

function useConversation(agent, branchId, saved) {
  const sameProject = saved.project === agent.project;
  const sameContext = sameProject && saved.provider === agent.provider;
  Object.assign(agent, {
    branchId, messages: saved.messages, draft: saved.draft, state: 'idle',
    resume: sameContext ? saved.resume : '', resumeAuth: sameContext ? saved.resumeAuth : undefined, forkFrom: sameContext ? saved.forkFrom : null,
    contextUsage: sameContext ? saved.contextUsage : null,
    sessionCost: sameContext ? saved.sessionCost : null,
    transferHistory: sameContext ? saved.transferHistory : sameProject,
    goal: sameProject ? saved.goal : '', sentGoal: sameContext ? saved.sentGoal : '', goalStatus: sameContext ? saved.goalStatus : '',
    resumeGoal: sameContext && saved.resumeGoal, attachments: sameProject ? saved.attachments ?? [] : [], image: sameProject ? saved.image ?? '' : '',
    photos: sameProject ? saved.photos ?? [] : [],
  });
  if (saved.queue?.length) messageQueues.set(agent.id, saved.queue);
  else messageQueues.delete(agent.id);
}

async function changeBranch(agent, descriptor, created) {
  if (switchingProject || agentOf(agent.id) !== agent || activeBranch(agent) === descriptor.id || busy.has(agent.id) || agent.steering || agent.branchSwitching) return false;
  const currentId = activeBranch(agent);
  const current = conversationSnapshot(agent);
  const branches = agent.branches;
  const cache = branchCache.get(agent) ?? new Map();
  branchCache.set(agent, cache);
  const change = async () => {
    const incoming = created ?? cache.get(descriptor.id) ?? (await request(branchRoute(agent, descriptor.id))).branch;
    const { attachments, image, photos, ...saved } = current;
    await request(branchRoute(agent, currentId), { method: 'PUT', body: { ...saved, messages: storedMessages(current.messages) } });
    cache.set(currentId, current);
    useConversation(agent, descriptor.id, incoming);
    if (created) agent.branches = [...(agent.branches ?? [{ id: 'main' }]), descriptor];
    if (!await saveView(true)) {
      useConversation(agent, currentId, current);
      agent.branches = branches;
      throw new Error(t('Çalışma görünümü kaydedilemedi'));
    }
    const layout = layouts.get(agent.id);
    if (layout) layout.prompt.value = agent.draft;
    renderTranscript(agent, true);
    renderWorkerMonitor();
    return true;
  };
  agent.branchSwitching = change();
  updateAgentControls(agent);
  try { return await agent.branchSwitching; }
  catch (error) { toast(error.message); return false; }
  finally {
    agent.branchSwitching = null;
    updateAgentControls(agent);
    renderTranscript(agent);
  }
}

function branchMenu(anchor, agent) {
  openPopover(anchor, () => [
    el('div', 'popover-heading', t('Sohbet dalları')),
    ...agent.branches.map((branch) => menuButton('branch', branchName(branch), () => changeBranch(agent, branch), { checked: activeBranch(agent) === branch.id })),
  ]);
}

async function branchFrom(agent, message, input) {
  const index = agent.messages.indexOf(message);
  if (index === -1 || message.project !== agent.project) return;
  const messages = agent.messages.slice(0, input ? index : index + 1);
  const last = messages.findLast((entry) => entry.project === agent.project && ['user', 'assistant'].includes(entry.role));
  const forkFrom = agent.provider === 'codex' && last?.provider === 'codex' ? last.checkpoint : null;
  const descriptor = { id: crypto.randomUUID(), number: (agent.branches?.length ?? 1) };
  const needsReview = input && (message.hadAttachments && !message.replayInput || message.truncatedInput || (hasVisuals(message.replayInput) && catalogModel(agent)?.supportsVision === false));
  const created = { project: agent.project, provider: agent.provider, messages, forkFrom, resume: '', transferHistory: !!last,
    draft: needsReview ? input.text : '' };
  if (!await changeBranch(agent, descriptor, created)) return;
  if (needsReview) {
    layouts.get(agent.id)?.prompt.focus();
    toast(t('Göndermeden önce taslağı ve ekleri kontrol et.'));
  } else if (input) {
    if (switchingProject) setDraft(agent, input.text, false);
    else void submit(agent, { ...input, ...message.replayInput });
  } else layouts.get(agent.id)?.prompt.focus();
}

function editPastMessage(agent, message) {
  openDialog(t('Düzenle ve yeniden gönder'), (body, close) => {
    const form = el('form', 'team-form');
    const text = el('textarea', 'queue-edit');
    text.rows = 7;
    text.maxLength = 60_000;
    text.required = true;
    text.value = message.promptText ?? message.text;
    const send = el('button', 'button-primary', t('Düzenle ve yeniden gönder'));
    form.append(field(t('Mesajı düzenle'), text), el('div', 'dialog-actions', send));
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!text.value.trim()) return;
      close();
      void branchFrom(agent, message, { text: text.value.trim() });
    };
    body.append(form);
  });
  $('dialog').querySelector('textarea').focus();
}

function messageMenu(anchor, agent, message) {
  if (busy.has(agent.id) || agent.branchSwitching || message.project !== agent.project) return;
  const user = message.role === 'assistant' && message.turn
    ? agent.messages.slice(0, agent.messages.indexOf(message)).findLast((entry) => entry.role === 'user' && entry.turn === message.turn && entry.project === agent.project)
    : null;
  openPopover(anchor, () => [
    menuButton('branch', t('Buradan dal aç'), () => branchFrom(agent, message)),
    ...(message.role === 'user' ? [menuButton('draw', t('Düzenle ve yeniden gönder'), () => editPastMessage(agent, message))] : []),
    ...(user ? [menuButton('refresh', t('Yanıtı yeniden üret'), () => branchFrom(agent, user, { text: user.promptText ?? user.text }))] : []),
  ]);
}

function setDraft(agent, text, focus = true) {
  agent.draft = text.slice(0, 60_000);
  const layout = layouts.get(agent.id);
  if (layout) {
    layout.prompt.value = agent.draft;
    updateSendControls(agent, layout);
    if (focus) layout.prompt.focus();
  }
  saveView();
}

async function stopTurn(agent) {
  const run = busy.get(agent.id);
  if (!run) return;
  run.stopRequested = true;
  run.activity = 'Durduruluyor…';
  run.stageAt = null;
  renderTranscript(agent);
  const layout = layouts.get(agent.id);
  if (layout) { updateSendControls(agent, layout); renderMessageQueue(agent, layout.queue); }
  for (const job of run.jobs) {
    const worker = workspaceAgent(run.workspace, job.workerId);
    if (worker && job.status === 'running' && busy.get(worker.id)?.jobId === job.id) void stopTurn(worker);
  }
  try { await request('turn/cancel', { method: 'POST', body: { id: agent.id } }); }
  catch (error) { toast(error.message); }
}

function messageContext(attachments) {
  return attachments.map((item) => `${item.folder ? t('Proje klasörü') : t('Eklenen dosya')} (${item.file})\n${item.text}`).join('\n\n');
}

function recordUserMessage(agent, turn, { text, attachments, image, photos }, id = turn) {
  const labels = itemLabels({ attachments, image, photos });
  agent.messages.push({ id, turn, project: agent.project, role: 'user', text: labels.length ? `${text}\n\n${t('Ekler: {list}', { list: labels.join(', ') })}` : text,
    ...(labels.length ? { promptText: text, hadAttachments: true, replayInput: { attachments, image, photos } } : {}) });
}

function checkMessageVisuals(agent, entry) {
  if (hasVisuals(entry) && catalogModel(agent)?.supportsVision === false) {
    toast(t('Bu model görsel kabul etmiyor.'));
    return false;
  }
  return true;
}

function draftPrompt(agent) {
  return agent.draft.trim() || (agent.photos?.length ? t('Eklediğim görselleri incele.') : agent.image ? t('Eklediğim çizimi incele.') :
    agent.attachments?.length ? t('Eklediğim dosyaları incele.') : agent.goal ? t('Bu görev hedefi üzerinde çalış.') : '');
}

function canSteerMessage(agent, run, item) {
  return !!(item && run?.canSteer && !run.stopRequested && !run.done && !agent.steering && !switchingProject && item.target === run.target);
}

function steerMessage(agent, run, item, onAccepted, onUnavailable) {
  agent.steering = true;
  const dispatch = async () => {
    try {
      const text = [messageContext(item.attachments ?? []), item.text].filter(Boolean).join('\n\n');
      await request('turn/steer', { method: 'POST', body: { id: agent.id, turn: run.turn, messageId: item.id, text, image: item.image, photos: item.photos } });
      recordUserMessage(agent, run.turn, item, item.id);
      onAccepted();
      renderTranscript(agent);
    } catch (error) {
      if (error.status === 409 && !switchingProject && onUnavailable) onUnavailable();
      else toast(error.message);
    } finally {
      agent.steering = false;
      run.pendingSteer = null;
      updateAgentControls(agent);
    }
  };
  run.pendingSteer = dispatch();
  updateAgentControls(agent);
  return run.pendingSteer;
}

function steerQueuedMessage(agent, id) {
  const run = busy.get(agent.id);
  const item = messageQueues.get(agent.id)?.find((entry) => entry.id === id);
  if (!canSteerMessage(agent, run, item) || !checkMessageVisuals(agent, item)) return;
  return steerMessage(agent, run, item, () => {
    const items = liveWorkspace(run.workspace).messageQueues.get(agent.id) ?? [];
    replaceQueue(agent, items.filter((entry) => entry.id !== id), run.workspace);
  });
}

function sendDraft(agent, steer = false) {
  const run = busy.get(agent.id);
  if (switchingProject || !canSend(agent) || agent.steering || agent.branchSwitching) return;
  if (!run && runSlashCommand(agent, agent.draft.trim())) return;
  if (!run && steer && !pendingFolder(agent)) { void submit(agent); return; }
  if (!run && !messageQueues.has(agent.id) && !pendingFolder(agent)) { void submit(agent); return; }
  const draft = agent.draft;
  const item = { id: crypto.randomUUID(), target: handoffTarget(agent),
    text: draftPrompt(agent), attachments: agent.attachments || [], image: agent.image || undefined, photos: agent.photos };
  if (!checkMessageVisuals(agent, item)) return;
  const consume = () => {
    agent.attachments = (agent.attachments || []).filter((entry) => !item.attachments.includes(entry));
    agent.photos = (agent.photos ?? []).filter((entry) => !item.photos?.includes(entry));
    if (agent.image === item.image) agent.image = '';
    if (agent.draft === draft) {
      agent.draft = '';
      const layout = layouts.get(agent.id);
      if (layout) layout.prompt.value = '';
    }
    updateAgentControls(agent);
    saveRunWorkspace(run?.workspace ?? currentWorkspace());
  };
  const queue = () => {
    if (!enqueue(agent, item, steer, run?.workspace ?? currentWorkspace())) return;
    consume();
    if (steer) toast(t('Mesaj kuyruğun başına alındı.'));
  };
  if (!steer || !canSteerMessage(agent, run, item)) { queue(); return; }
  return steerMessage(agent, run, item, consume, queue);
}

async function submit(agent, handoff) {
  const workspace = handoff?.workspace ?? currentWorkspace();
  if ((switchingProject && !handoff?.workspace) || (!handoff && !canSend(agent)) || busy.has(agent.id) || agent.steering || agent.branchSwitching) return;
  if (!handoff && runSlashCommand(agent, agent.draft.trim())) return;
  if (!handoff?.delegatedBy && pendingFolder(agent, workspace.id)) {
    toast(t('Tur bitince çalışma klasörü · {project}', { project: projectOf(editorProject)?.name }));
    return;
  }
  if (!checkMessageVisuals(agent, handoff ?? agent)) return;
  const text = handoff?.text || draftPrompt(agent);
  const delegatedBy = handoff?.delegatedBy;
  const mode = handoff?.mode ?? activeMode(agent);
  const owner = liveWorkspace(workspace);
  const api = providers[agent.provider].api;
  const team = !delegatedBy && usesWorkspaceBridge(agent.provider) && owner.viewMode === 'orchestrator' && owner.orchestration.leaderId === agent.id
    ? owner.orchestration.workerIds.map((id) => workspaceAgent(workspace, id)).filter(Boolean).map((worker) => ({ id: worker.id, name: worker.name, project: worker.project, provider: worker.provider, model: worker.model, configuration: handoffTarget(worker) })) : [];
  const instruction = team.length ? t('Bu turda Orchestrator olarak çalış. Bağımsız görevleri seçili ajanlara aktar. Son yanıtını vermeden önce görevlerin sonuçlarını topla ve birleştir.') : '';
  const antigravityResume = agent.provider === 'antigravity' && !!agent.resume;
  const recent = !delegatedBy && (api || agent.transferHistory || antigravityResume) ? agent.messages.filter((item) => item.project === agent.project && ['user', 'assistant'].includes(item.role)) : [];
  const conversation = api ? recent.slice(-10).map(({ role, text }) => ({ role, content: text.slice(0, 2800) })) : undefined;
  const history = api ? '' : recent.slice(-6).map((item) => `${item.role === 'user' ? t('Kullanıcı') : t('Ajan')}: ${item.text}`).join('\n\n').slice(-14_000);
  const priorConversation = history ? t('Aynı projedeki önceki konuşma:\n{history}', { history }) : '';
  const fork = !delegatedBy && agent.provider === 'codex' && !agent.resume ? agent.forkFrom : undefined;
  const attachments = (handoff ? handoff.attachments : agent.attachments) || [];
  const context = messageContext(attachments);
  const prompt = [instruction, !fork && agent.transferHistory && priorConversation, context, text].filter(Boolean).join('\n\n');
  const image = handoff ? handoff.image : agent.image;
  const photos = handoff ? handoff.photos : agent.photos;
  const goal = delegatedBy ? undefined : (agent.goal ?? (agent.sentGoal ? '' : undefined));
  const resumeGoal = !handoff && agent.resumeGoal === true;
  if (resumeGoal) agent.resumeGoal = false;
  const turn = crypto.randomUUID();
  const stream = new AbortController();
  let finishRun;
  const settled = new Promise((resolve) => { finishRun = resolve; });
  const run = { project: agent.project, workspace, target: handoffTarget(agent), turn, approvals: new Map(), outputs: new Map(), activity: 'Ajan başlatılıyor…', stageAt: performance.now(), done: false, frame: 0, team, jobs: [], jobId: handoff?.jobId, mode, stream, settled };
  run.nativeJobs = new Map();
  run.nativeScope = handoff?.nativeScope ?? { leaderId: agent.id, branchId: activeBranch(agent) };
  recordUserMessage(agent, turn, { text, attachments, image, photos });
  if (!handoff) {
    agent.attachments = [];
    agent.image = '';
    agent.photos = [];
  }
  agent.state = 'idle';
  busy.set(agent.id, run);
  if (!handoff) setDraft(agent, '', false);
  else saveRunWorkspace(workspace);
  if (workspaceVisible(workspace)) closePopover();
  renderGlobal();
  updateAgentControls(agent);
  renderTranscript(agent);
  const redraw = () => {
    if (!run.frame) run.frame = requestAnimationFrame(() => {
      run.frame = 0;
      renderTranscript(agent);
      if (workspaceVisible(workspace) && (delegatedBy || run.nativeChanged)) renderWorkerMonitor();
      run.nativeChanged = false;
    });
  };
  const handle = (event) => {
    if (event.type === 'stage') setRunStage(run, event.stage);
    if (event.type === 'resume' && event.id && !delegatedBy) {
      if (agent.resume !== event.id) agent.sessionCost = null;
      agent.resume = event.id; agent.resumeAuth = event.authMode; agent.forkFrom = null; agent.transferHistory = false; saveRunWorkspace(workspace);
    }
    if (event.type === 'checkpoint' && !delegatedBy) run.checkpoint = { threadId: event.threadId, lastTurnId: event.lastTurnId };
    if (event.type === 'limits') {
      usageReports.set(agent.provider, { windows: event.windows, updatedAt: event.updatedAt });
      for (const member of agents) if (member.provider === agent.provider) updateUsageControl(member);
    }
    if (event.type === 'context') {
      run.contextUsage = { used: event.used, capacity: event.capacity, model: agent.model, provider: agent.provider };
      if (!delegatedBy) agent.contextUsage = run.contextUsage;
      updateUsageControl(agent);
    }
    if (event.type === 'cost' && event.currency === 'USD' && Number.isFinite(event.amount) && event.amount >= 0) {
      run.sessionCost = { amount: event.amount };
      if (!delegatedBy) { agent.sessionCost = run.sessionCost; saveRunWorkspace(workspace); }
      updateUsageControl(agent);
    }
    if (event.type === 'delegate') void handleWorkerRequest(agent, run, event);
    if (event.type === 'nativeWorker') updateNativeWorker(agent, run, event);
    if (event.type === 'steering') { run.canSteer = event.ready; renderMessageQueue(agent, layouts.get(agent.id)?.queue); }
    if (event.type === 'goal') {
      agent.goalStatus = event.status;
      agent.sentGoal = goal;
      updateAgentControls(agent);
      saveRunWorkspace(workspace);
    }
    if (event.type === 'text' && typeof event.text === 'string') {
      const id = `${turn}:${event.id ?? 'reply'}`;
      let message = run.outputs.get(id);
      if (!message) {
        message = { id, turn, project: agent.project, role: 'assistant', channel: event.channel, provider: agent.provider, text: '' };
        run.outputs.set(id, message);
        agent.messages.push(message);
        updateAgentControls(agent);
      }
      if (message.text.length < 180_000) message.text += event.text;
      run.activity = '';
      run.stageAt = null;
    }
    if (event.type === 'plan') run.steps = event.steps;
    if (event.type === 'activity') {
      if (event.text) { run.activity = event.text; run.stageAt = null; }
      if (event.refresh && editorProject === agent.project) checkEditorChanges();
    }
    if (event.type === 'notice' && event.text) agent.messages.push({ id: crypto.randomUUID(), turn, role: 'notice', text: event.text });
    if (event.type === 'approval') {
      run.approvals.set(event.requestId, event);
      if (event.nativeId) run.nativeChanged = true;
      run.activity = event.kind === 'input' ? 'Yanıt bekleniyor…' : 'Onay bekliyor';
      run.stageAt = null;
      if (!workspaceVisible(workspace)) toast(t('{project} projesi arka planda yanıt bekliyor.', { project: projectOf(workspace.id)?.name || t('Proje') }));
    }
    if (event.type === 'approvalResolved') {
      removeApproval(run, event.requestId);
      if (event.nativeId) run.nativeChanged = true;
    }
    if (event.type === 'error') {
      run.done = true;
      run.problem = event.message;
      agent.state = 'error';
      agent.messages.push({ id: crypto.randomUUID(), turn, role: 'error', text: event.message });
    }
    if (event.type === 'done') {
      run.done = true;
      if (event.status === 'completed') { if (!delegatedBy) agent.sentGoal = goal; run.completed = true; }
      run.cancelled = event.status === 'cancelled';
      if (event.status === 'cancelled') agent.messages.push({ id: crypto.randomUUID(), turn, role: 'notice', text: 'Ajan durduruldu.' });
      else if (!run.outputs.size && !run.steps?.length) agent.messages.push({ id: crypto.randomUUID(), turn, role: 'notice', text: 'Görev tamamlandı.' });
      else if (!run.outputs.size) agent.messages.push({ id: crypto.randomUUID(), turn, project: agent.project, role: 'assistant', provider: agent.provider, channel: 'plan', text: run.steps.map((step) => `- ${step.step}`).join('\n') });
    }
    redraw();
  };
  try {
    const chromeTab = attachedChrome(agent)?.id ?? '';
    const councilReady = usesWorkspaceBridge(agent.provider) && await saveRunWorkspace(workspace, true);
    const response = await request('turn', { method: 'POST', raw: true, signal: stream.signal, body: { id: agent.id, turn, provider: agent.provider, project: agent.project,
      ...(councilReady && { workspaceProject: workspace.id, workspaceTeam: workspace.teamId }),
      prompt, conversation, model: agent.model, effort: activeEffort(agent), mode, resume: delegatedBy ? '' : agent.resume, resumeAuth: agent.resumeAuth, fork, fallbackHistory: fork || (antigravityResume && !agent.transferHistory) ? priorConversation : undefined, options: { ...profile(agent), fastMode: fastModeOn(agent), chromeTab, workers: team }, image, photos, goal, resumeGoal } });
    if (run.stopRequested) stopTurn(agent);
    let buffer = '';
    for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) if (line.trim()) handle(JSON.parse(line));
    }
    if (buffer.trim()) handle(JSON.parse(buffer));
    if (!run.done) throw new Error(t('Ajan bağlantısı yanıt tamamlanmadan kapandı.'));
  } catch (error) {
    if (run.stopRequested) {
      run.cancelled = true;
      agent.messages.push({ id: crypto.randomUUID(), turn, role: 'notice', text: 'Ajan durduruldu.' });
    } else {
      agent.state = 'error';
      run.problem = error.message;
      agent.messages.push({ id: crypto.randomUUID(), turn, role: 'error', text: error.message });
    }
  } finally {
    cancelAnimationFrame(run.frame);
    for (const job of run.nativeJobs.values()) if (workingJob(job)) job.status = 'unknown';
    if (run.completed && run.checkpoint) {
      const last = agent.messages.findLast((item) => item.turn === turn && ['user', 'assistant'].includes(item.role));
      if (last?.role === 'assistant') last.checkpoint = run.checkpoint;
    }
    busy.delete(agent.id);
    finishRun();
    syncAgentProjects();
    renderGlobal();
    updateAgentControls(agent);
    renderTranscript(agent);
    saveRunWorkspace(workspace, true);
    if (editorProject === run.project) { refreshTree(); checkEditorChanges(); }
    if (run.completed && !run.stopRequested) {
      await run.pendingSteer;
      runMessageQueue(agent, workspace);
    }
  }
  const result = [...run.outputs.values()].map((item) => item.text).join('\n\n') || run.steps?.map((step) => step.step).join('\n') || run.problem || '';
  return { status: run.completed ? 'completed' : run.cancelled || run.stopRequested ? 'cancelled' : 'failed', result: result.slice(0, 6000), cost: run.sessionCost?.amount };
}

function menuButton(glyph, label, action, { checked, disabled } = {}) {
  const node = button('menu-item', '', icon(glyph), el('span', 'menu-fill', label), checked ? el('span', 'check', icon('check')) : null);
  node.disabled = !!disabled;
  node.onclick = () => { closePopover(); action(); };
  return node;
}

function contextChip(glyph, label, onRemove) {
  const chip = button('attachment', t('{label} ekini kaldır', { label }), icon(glyph), el('span', '', label), icon('x'));
  chip.onclick = onRemove;
  return chip;
}

function detachChrome(agent) {
  agent.chromeTab = null;
  updateAgentControls(agent);
  saveView();
}

function toolsPopover(anchor, agent) {
  const prefs = profile(agent);
  const plan = activeMode(agent) === 'plan';
  const bridge = usesWorkspaceBridge(agent.provider);
  openPopover(anchor, () => [
    el('div', 'popover-heading', t('Mesaja ekle')),
    menuButton('folder', t('Dosya ve klasörler'), () => attachmentDialog(agent)),
    menuButton('file', t('Obsidian notu'), () => obsidianNotesDialog(agent)),
    menuButton('target', t('Görev hedefi'), () => goalDialog(agent), { checked: !!agent.goal }),
    menuButton('draw', t('Çizim ekle'), () => sketchDialog(agent), { checked: !!agent.image, disabled: catalogModel(agent)?.supportsVision === false }),
    menuButton('checklist', t('Plan modu'), () => setMode(agent, plan ? 'code' : 'plan'), { checked: plan }),
    ...(bridge ? [el('div', 'popover-heading', t('Bu modelin araçları')),
      menuButton('settings', t('Bilgisayar ve tarayıcı kontrolü'), () => desktopControlsDialog(agent)),
      menuButton('monitor', t('Tarayıcı kullanımı'), () => saveModelOption(agent, 'browser', !prefs.browser), { checked: prefs.browser, disabled: plan || !availableTools.includes('browser') }),
      menuButton('monitor', t('Google Chrome bağla'), () => chromeDialog(agent), { checked: !!attachedChrome(agent), disabled: plan || !availableTools.includes('chromeTabs') }),
      menuButton('terminal', t('Bilgisayar kullanımı'), () => saveModelOption(agent, 'computer', !prefs.computer), { checked: prefs.computer, disabled: plan || !availableTools.includes('computer') }),
      ...(agent.provider === 'claude' ? [menuButton('monitor', 'Claude in Chrome', () => saveModelOption(agent, 'chrome', !prefs.chrome), { checked: prefs.chrome, disabled: plan })] : []),
      ...(plan ? [el('div', 'popover-empty', t('Tarayıcı ve bilgisayar araçları kod modunda kullanılabilir.'))] : !availableTools.length ? [el('div', 'popover-empty', t('Masaüstü araçları Electron penceresinde kullanılabilir.'))] : []),
    ] : []),
  ]);
}

function desktopControlsDialog(initialAgent = selected()) {
  openDialog(t('Bilgisayar ve tarayıcı kontrolü'), (body, close) => {
    const select = el('select', '', ...agents.map((agent) => option(agent.id, `${agent.name} · ${modelLabel(agent)}`)));
    select.value = agentOf(initialAgent?.id)?.id ?? agents[0]?.id ?? '';
    select.disabled = !agents.length;
    const content = el('div', 'desktop-control-list');
    const notice = el('p', 'integration-status');
    notice.setAttribute('role', 'status');
    const done = button('button-primary', '', t('Tamam'));
    done.onclick = close;
    body.append(field(t('Ajan'), select), content, notice, el('div', 'dialog-actions', done));
    select.onchange = render;
    render();

    function render() {
      const agent = agentOf(select.value);
      if (!agent) { content.replaceChildren(); notice.textContent = t('Kontrol ayarları için önce bir ajan ekle.'); return; }
      const prefs = profile(agent);
      const bridge = usesWorkspaceBridge(agent.provider);
      const plan = activeMode(agent) === 'plan';
      const running = busy.has(agent.id);
      const editable = bridge && !plan && !running;
      const chrome = attachedChrome(agent);
      const target = chrome ? t('Chrome sekmesi · {title}', { title: chrome.title }) : t('Konsey tarayıcısı');
      const toggle = (key, title, detail) => {
        const input = el('input');
        input.type = 'checkbox';
        input.checked = !!prefs[key];
        input.disabled = !editable || !availableTools.includes(key);
        input.onchange = () => saveModelOption(agent, key, input.checked);
        return el('label', 'desktop-control-row', el('span', '', el('strong', '', t(title)), el('small', '', detail)), input);
      };
      const attach = button('secondary-button', '', icon('monitor'), t(chrome ? 'Chrome sekmesini değiştir' : 'Google Chrome bağla'));
      attach.disabled = !editable || !availableTools.includes('browser') || !availableTools.includes('chromeTabs');
      attach.onclick = () => chromeDialog(agent, () => desktopControlsDialog(agent));
      const detach = chrome && button('secondary-button', '', t('Chrome sekmesini ayır'));
      if (detach) {
        detach.disabled = running;
        detach.onclick = () => { detachChrome(agent); render(); };
      }
      const browserLabel = availableTools.includes('browser') ? target : t('Masaüstü Konsey’de kullanılabilir.');
      const computerLabel = availableTools.includes('computer') ? t('Windows ana ekranı') : t('Windows masaüstünde kullanılabilir.');
      content.replaceChildren(toggle('browser', 'Tarayıcı kullanımı', browserLabel), el('div', 'dialog-actions', detach, attach),
        toggle('computer', 'Bilgisayar kullanımı', computerLabel));
      notice.textContent = t(!bridge ? 'Bu sağlayıcı Konsey’in bilgisayar ve tarayıcı araçlarını kullanamıyor.'
        : running ? 'Kontrolleri değiştirmek için ajan turunun bitmesini bekle.'
          : plan ? 'Tarayıcı ve bilgisayar araçları kod modunda kullanılabilir.'
            : 'Ayarlar model bazında kaydedilir. Konsey her araç eylemi için onay ister.');
    }
  });
}

function chromeDialog(agent, onReturn) {
  const originalModel = modelKey(agent);
  openDialog(t('Google Chrome bağla'), (body, close) => {
    const tabs = el('div', 'chrome-tabs');
    const status = el('p');
    const refresh = button('secondary-button', '', icon('refresh'), t('Yenile'));
    const load = async () => {
      status.textContent = t('Chrome sekmeleri yükleniyor…');
      tabs.replaceChildren();
      refresh.disabled = true;
      try {
        const entries = await request('browser/tabs');
        status.textContent = entries.length ? t('Bu ajana bağlanacak sekmeyi seç.') : t('Chrome’da bağlanılabilir bir sekme bulunamadı.');
        for (const entry of entries) {
          const select = button('chrome-tab', entry.url, icon('monitor'), el('span', '', el('strong', '', entry.title || entry.url), el('small', '', entry.url)));
          select.onclick = () => {
            if (agentOf(agent.id) !== agent || modelKey(agent) !== originalModel || busy.has(agent.id) || activeMode(agent) !== 'code') return;
            agent.chromeTab = { id: entry.id, title: entry.title || entry.url, model: originalModel };
            saveModelOption(agent, 'browser', true);
            (onReturn ?? close)();
          };
          tabs.append(select);
        }
      } catch (error) { status.textContent = error.message; }
      finally { refresh.disabled = false; }
    };
    refresh.onclick = load;
    const back = onReturn && button('secondary-button', '', t('Geri'));
    if (back) back.onclick = onReturn;
    body.append(status, tabs, el('div', 'dialog-actions', back, refresh));
    load();
  });
}

function approvalPopover(anchor, agent) {
  const prefs = profile(agent);
  openPopover(anchor, () => [
    el('div', 'popover-heading', modelLabel(agent)),
    ...Object.entries(approvalLabels).map(([id, label]) => menuButton('shield', t(label), () => {
      if (id !== 'full' || prefs.permissions === 'full') { saveModelOption(agent, 'permissions', id); return; }
      openDialog(t('Bu modele tam erişim ver'), (body, close) => {
        const cancel = button('secondary-button', '', t('Vazgeç'));
        cancel.onclick = close;
        const confirm = button('button-primary', '', t('Tam erişimi aç'));
        confirm.onclick = () => { saveModelOption(agent, 'permissions', 'full'); close(); };
        body.append(el('p', '', t('{model} kod modunda sağlayıcının tam erişim ayarıyla çalışacak. Konsey’in tarayıcı ve bilgisayar işlemleri kendi onaylarını göstermeye devam eder.', { model: modelLabel(agent) })), el('div', 'dialog-actions', cancel, confirm));
      });
    }, { checked: prefs.permissions === id, disabled: id === 'auto' && (agent.provider === 'copilot' || catalogModel(agent)?.supportsAutoMode === false) })),
    ...(activeMode(agent) === 'plan' ? [el('div', 'popover-empty', t('Plan modunda sağlayıcı salt okunur çalışır.'))] : []),
  ]);
}

const attachmentLimit = 26_000;
const photoLimit = 850_000;
const photoBytes = (photos = []) => photos.reduce((size, photo) => size + photo.data.length, 0);
const mergedAttachments = (current, entry) => [...current.filter((item) => item.file !== entry.file), entry];
const attachmentSize = (entries) => entries.reduce((size, item) => size + item.text.length, 0);

function addTextAttachment(agent, entry) {
  const merged = mergedAttachments(agent.attachments ?? [], entry);
  const remaining = attachmentLimit - attachmentSize(merged.slice(0, -1));
  if (merged.length > 6 || remaining < 500) return false;
  agent.attachments = [...merged.slice(0, -1), { ...entry, text: entry.text.slice(0, remaining) }];
  return true;
}

function restoreQueuedAttachments(agent, item) {
  const attachments = (item.attachments ?? []).reduce(mergedAttachments, agent.attachments ?? []);
  const photos = [...(agent.photos ?? []), ...(item.photos ?? [])];
  const image = agent.image || item.image;
  if ((agent.image && item.image && agent.image !== item.image) || attachments.length > 6 || attachmentSize(attachments) > attachmentLimit ||
      photos.length > 4 || photoBytes(photos) + (image?.length ?? 0) > 1_200_000) {
    toast(t('Bu mesajın ek kapasitesi dolu.'));
    return false;
  }
  Object.assign(agent, { attachments, photos, image });
  return true;
}

async function readAttachmentText(file) {
  const sample = await file.slice(0, attachmentLimit * 4).arrayBuffer();
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(sample, { stream: sample.byteLength < file.size });
    if (!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text) && !text.startsWith('%PDF-')) return text;
  } catch { /* Non-text files are saved as local attachments. */ }
  return null;
}

async function encodePhoto(file, maxSize) {
  if (file.size > 24_000_000) throw new Error(t('Görsel çok büyük.'));
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = el('canvas');
    const context = canvas.getContext('2d');
    let scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    while (scale * Math.max(bitmap.width, bitmap.height) >= Math.min(120, Math.max(bitmap.width, bitmap.height))) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png').split(',')[1];
      if (png && png.length <= maxSize) return { mimeType: 'image/png', data: png };
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', .8).split(',')[1];
      if (jpeg && jpeg.length <= maxSize) return { mimeType: 'image/jpeg', data: jpeg };
      scale *= .7;
    }
    throw new Error(t('Görsel çok büyük.'));
  } finally { bitmap.close(); }
}

async function importComposerFiles(agent, files) {
  if (agent.attaching || agent.branchSwitching || switchingProject) return;
  const project = agent.project;
  const branch = activeBranch(agent);
  const current = () => agentOf(agent.id) === agent && agent.project === project && activeBranch(agent) === branch && !agent.branchSwitching && !switchingProject;
  agent.attaching = true;
  updateAgentControls(agent);
  const rejected = [];
  try {
    for (const file of files.slice(0, 10)) {
      if (!current()) break;
      const name = file.name.replace(/[\r\n]/g, ' ').slice(0, 240) || t('Yapıştırılan görsel');
      try {
        if (file.type.startsWith('image/') || /\.(?:png|jpe?g|webp|gif|bmp|avif|ico)$/i.test(name)) {
          const photos = agent.photos ?? [];
          if (catalogModel(agent)?.supportsVision === false) throw new Error(t('Bu model görsel kabul etmiyor.'));
          const remaining = photoLimit - photoBytes(photos) - (agent.image?.length ?? 0);
          if (photos.length >= 4 || remaining < 12_000) throw new Error(t('Bu mesajın ek kapasitesi dolu.'));
          const picture = await encodePhoto(file, Math.min(remaining, files.length > 1 ? 210_000 : 480_000));
          if (current()) agent.photos = [...(agent.photos ?? []), { name, ...picture }];
        } else {
          let text = await readAttachmentText(file);
          if (!current()) break;
          if (text === null) {
            if (file.size > 12_000_000) throw new Error(t('Dosya eklemek için en fazla 12 MB olabilir.'));
            const { path } = await request(query('file/attachment', { project, name }), { method: 'POST', body: file });
            text = t('Eklenen yerel dosya. İçeriği okumak için şu dosya yolunu kullan:\n{path}', { path });
          }
          if (current() && !addTextAttachment(agent, { file: name, text })) throw new Error(t('Bu mesajın ek kapasitesi dolu.'));
        }
      } catch (error) {
        const reason = error instanceof DOMException ? t('Görsel okunamadı.') : error.message;
        rejected.push(`${name} · ${reason}`);
      }
    }
    if (files.length > 10) rejected.push(t('Bu mesajın ek kapasitesi dolu.'));
    if (current() && rejected.length) toast(rejected.join('\n'));
  } finally {
    agent.attaching = false;
    if (current()) updateAgentControls(agent);
  }
}

function bindComposerAttachments(agent, composer, prompt) {
  const hasFiles = (transfer) => !!transfer && [...transfer.types].includes('Files');
  let dragDepth = 0;
  const attach = (event, transfer) => {
    const files = [...(transfer?.files ?? [])];
    if (!files.length && transfer?.items) for (const item of transfer.items) {
      const file = item.kind === 'file' && item.getAsFile();
      if (file) files.push(file);
    }
    if (!files.length) return;
    event.preventDefault();
    void importComposerFiles(agent, files);
  };
  prompt.addEventListener('paste', (event) => attach(event, event.clipboardData));
  composer.addEventListener('dragenter', (event) => {
    if (!hasFiles(event.dataTransfer)) return;
    dragDepth += 1;
    composer.classList.add('drop-ready');
  });
  composer.addEventListener('dragover', (event) => {
    if (!hasFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });
  composer.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) composer.classList.remove('drop-ready');
  });
  composer.addEventListener('drop', (event) => {
    dragDepth = 0;
    composer.classList.remove('drop-ready');
    if (!hasFiles(event.dataTransfer)) return;
    event.preventDefault();
    attach(event, event.dataTransfer);
  });
}

function attachmentDialog(agent) {
  openDialog(t('Dosya ve klasörler'), (body, close) => {
    const form = el('form', 'dialog-body');
    form.style.padding = '0';
    const input = el('input');
    input.placeholder = t('src/dosya.js veya src');
    input.required = true;
    const type = el('select', '', option('file', t('Dosya içeriği')), option('folder', t('Klasör listesi')));
    const error = el('span', 'dialog-error');
    const open = openTab();
    const fromEditor = button('secondary-button', '', t('Açık dosyayı ekle'));
    fromEditor.disabled = !open || open.project !== agent.project;
    const add = el('button', 'button-primary', t('Ekle'));
    add.type = 'submit';
    function apply(entry) {
      if (!addTextAttachment(agent, entry)) { error.textContent = t('Bu mesajın ek kapasitesi dolu.'); return; }
      close();
      updateAgentControls(agent);
    }
    fromEditor.onclick = () => apply({ file: open.file, text: open.text });
    form.onsubmit = async (event) => {
      event.preventDefault();
      const file = input.value.trim().replaceAll('\\', '/').replace(/\/$/, '');
      const project = agent.project;
      add.disabled = true;
      try {
        const folder = type.value === 'folder';
        const text = folder
          ? (await request(query('tree', { project, directory: file === '.' ? '' : file }))).map((entry) => `${entry.name}${entry.folder ? '/' : ''}`).join('\n')
          : (await request(query('file', { project, file }))).text;
        apply({ file, text, folder });
      } catch (failure) { error.textContent = failure.message; }
      finally { add.disabled = false; }
    };
    form.append(field(t('Proje yolu · {project}', { project: projectOf(agent.project)?.name || t('Proje') }), input), field(t('İçerik'), type), error, el('div', 'dialog-actions', fromEditor, add));
    body.append(form);
  });
}

function goalDialog(agent) {
  openDialog(t('Görev hedefi'), (body, close) => {
    const input = el('textarea');
    input.rows = 5;
    input.maxLength = 4000;
    input.value = agent.goal || '';
    input.placeholder = t('Örn. Testler geçene kadar bu hatayı düzelt.');
    const save = button('button-primary', '', t('Hedefi kaydet'));
    save.onclick = () => {
      const value = input.value.trim();
      if (value !== agent.goal) agent.goalStatus = '';
      agent.goal = value;
      close();
      updateAgentControls(agent);
      saveView();
    };
    const resume = button('secondary-button', '', t('Hedefe devam et'));
    resume.onclick = () => { agent.resumeGoal = true; close(); updateAgentControls(agent); submit(agent); };
    const showResume = agent.provider === 'codex' && activeMode(agent) === 'code' && agent.goal && ['paused', 'blocked', 'active'].includes(agent.goalStatus) && !busy.has(agent.id);
    body.append(field(t('Ajanın takip edeceği sonuç'), input), el('div', 'dialog-actions', showResume ? resume : null, save));
  });
}

function sketchDialog(agent) {
  openDialog(t('Çizim ekle'), (body, close) => {
    const canvas = el('canvas', 'sketch');
    canvas.width = 680;
    canvas.height = 420;
    canvas.setAttribute('aria-label', t('Çizim alanı'));
    const context = canvas.getContext('2d');
    const clear = button('secondary-button', '', t('Temizle'));
    const add = button('button-primary', '', t('Çizimi ekle'));
    const reset = () => { context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); add.disabled = true; };
    reset();
    if (agent.image) {
      const previous = new Image();
      previous.onload = () => { context.drawImage(previous, 0, 0); add.disabled = false; };
      previous.src = `data:image/png;base64,${agent.image}`;
    }
    let pointer;
    const point = (event) => {
      const box = canvas.getBoundingClientRect();
      return [(event.clientX - box.left) * canvas.width / box.width, (event.clientY - box.top) * canvas.height / box.height];
    };
    canvas.onpointerdown = (event) => {
      if (pointer != null || event.button !== 0) return;
      pointer = event.pointerId;
      canvas.setPointerCapture(pointer);
      const [x, y] = point(event);
      context.strokeStyle = '#262233';
      context.lineWidth = 3;
      context.lineCap = context.lineJoin = 'round';
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + .1, y);
      context.stroke();
      add.disabled = false;
    };
    canvas.onpointermove = (event) => { if (pointer === event.pointerId) { context.lineTo(...point(event)); context.stroke(); } };
    canvas.onlostpointercapture = () => { pointer = undefined; };
    clear.onclick = reset;
    add.onclick = () => {
      const image = canvas.toDataURL('image/png').split(',')[1];
      if (image.length + photoBytes(agent.photos) > 1_200_000) { toast(t('Bu mesajın ek kapasitesi dolu.')); return; }
      agent.image = image;
      close();
      updateAgentControls(agent);
    };
    body.append(canvas, el('div', 'dialog-actions', clear, add));
  });
}

function positionPopover() {
  if (!popAnchor || $('popover').hidden) return;
  const rect = popPoint ? { left: popPoint.x, top: popPoint.y, bottom: popPoint.y } : popAnchor.getBoundingClientRect();
  const pop = $('popover');
  const below = innerHeight - rect.bottom - 12;
  const above = rect.top - 10;
  const up = below < 305 && above > below;
  pop.style.maxHeight = `${Math.max(70, Math.min(up ? above : below, 435))}px`;
  pop.style.left = `${Math.max(7, Math.min(rect.left, innerWidth - pop.offsetWidth - 7))}px`;
  pop.style.top = `${up ? rect.top - pop.offsetHeight - 5 : rect.bottom + 5}px`;
}

function openPopover(anchor, build, className = '', focus = true, point) {
  if (popAnchor === anchor && !$('popover').hidden) { closePopover(); return; }
  popAnchor = anchor;
  popPoint = point;
  const pop = $('popover');
  pop.className = `popover ${className}`;
  pop.replaceChildren(...build());
  pop.hidden = false;
  positionPopover();
  if (focus) (pop.querySelector('input') || pop.querySelector('button:not([disabled])'))?.focus({ preventScroll: true });
}

function closePopover(returnFocus = false) {
  const anchor = popAnchor;
  anchor?.removeAttribute('aria-activedescendant');
  if (anchor?.classList.contains('prompt')) anchor.removeAttribute('aria-controls');
  popAnchor = popRender = popPoint = null;
  $('popover').hidden = true;
  if (returnFocus && anchor !== document.activeElement) anchor?.focus({ preventScroll: true });
}

function effortPopover(anchor, agent, chosenEffort) {
  const model = catalogModel(agent);
  const levels = model?.efforts ?? (['codex', 'claude'].includes(agent.provider) ? ['low', 'medium', 'high', 'xhigh'] : []);
  const pick = (level) => menuButton('bolt', t(effortLabels[level] || level), () => saveModelOption(agent, 'effort', level), { checked: chosenEffort === level });
  const pending = agent.provider === 'copilot' && model && !model.efforts ? el('div', 'popover-empty', t('Düşünme seviyeleri kontrol ediliyor…')) : null;
  const list = el('div', '', ...levels.map(pick), pending);
  openPopover(anchor, () => [el('div', 'popover-heading', t('Düşünme seviyesi')), pick(''), list,
    ...(agent.provider === 'claude' ? [el('div', 'popover-heading', 'Claude Code'), menuButton('sparkle', 'Ultracode', () => saveModelOption(agent, 'ultracode', !profile(agent).ultracode), { checked: profile(agent).ultracode, disabled: !levels.includes('xhigh') })] : [])]);
  if (!pending || popAnchor !== anchor) return;
  const id = model.id;
  if (!copilotEffortReads.has(id)) {
    const load = request(query('catalog', { provider: 'copilot', model: id }))
      .then((catalog) => catalog.models.find((entry) => entry.id === id)?.efforts)
      .catch(() => undefined)
      .then((result) => {
        if (!result && copilotEffortReads.get(id) === load) copilotEffortReads.delete(id);
        return result;
      });
    copilotEffortReads.set(id, load);
  }
  void copilotEffortReads.get(id).then((result) => {
    if (popAnchor !== anchor || agent.provider !== 'copilot' || agent.model !== id) return;
    list.replaceChildren(...(result ? result.map(pick) : [el('div', 'popover-empty', t('Düşünme seviyeleri doğrulanamadı.'))]));
    positionPopover();
  });
}

function modelPopover(anchor, agent) {
  const search = el('input', 'menu-search');
  search.type = 'search';
  search.placeholder = t('Model ara…');
  search.setAttribute('aria-label', t('Model ara'));
  const list = el('div', 'models-list');
  const draw = () => {
    const filter = search.value.toLocaleLowerCase(getLocale()).trim();
    const groups = [];
    for (const [provider, info] of Object.entries(providers)) {
      const catalog = providerCatalog(provider, agent.project);
      const models = (catalog?.models ?? []).filter((model) => `${info.name} ${t(model.name)} ${model.id}`.toLocaleLowerCase(getLocale()).includes(filter));
      if (filter && !models.length && !info.name.toLocaleLowerCase(getLocale()).includes(filter)) continue;
      groups.push(el('div', 'popover-heading', `${info.name}${catalog?.source === 'example' ? t(' · Örnek modeller') : ''}`));
      if (!models.length) groups.push(el('div', 'popover-empty', t(connectionStatus(provider, catalog?.status) || 'Modeller kontrol ediliyor…')));
      if (provider === 'opencode' && !models.length) groups.push(menuButton('settings', t('OpenCode ayarları'), openCodeDialog));
      if (provider === 'copilot' && !models.length) groups.push(menuButton('settings', t('Bağlantılar'), connectionsDialog));
      if (info.api && !models.length) groups.push(menuButton('settings', t(info.local ? 'Yerel model ayarları' : 'API bağlantıları'), info.local ? localModelsDialog : () => mediaSettingsDialog(provider)));
      if (['grok', 'kimi', 'muse'].includes(provider) && !models.length) groups.push(menuButton('settings', t('Bağlantılar'), connectionsDialog));
      for (const model of models) {
        const active = provider === agent.provider && model.id === agent.model;
        const pick = button('menu-item model-item', '', providerIcon(provider), el('span', 'model-description', el('strong', '', t(model.name)), el('small', '', model.id || info.name)), active ? el('span', 'check', icon('check')) : null);
        pick.onclick = () => {
          if (agent.provider !== provider) {
            agent.transferHistory = agent.messages.length > 0;
            agent.resume = '';
            agent.forkFrom = null;
            agent.sessionCost = null;
            agent.sentGoal = '';
            agent.goalStatus = '';
          }
          Object.assign(agent, { provider, model: model.id, modelName: model.name, effort: model.defaultEffort || '' });
          closePopover();
          updateAgentControls(agent);
          renderGlobal();
          saveView();
        };
        groups.push(pick);
      }
    }
    list.replaceChildren(...(groups.length ? groups : [el('div', 'popover-empty', t('Eşleşen model yok.')) ]));
    positionPopover();
  };
  openPopover(anchor, () => [search, list], 'models');
  if ($('popover').hidden) return;
  popRender = draw;
  search.addEventListener('input', draw);
  search.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); list.querySelector('button')?.focus(); }
  });
  draw();
  void refreshOpenCodeCatalog(agent.project);
}

function openDialog(title, build) {
  closePopover();
  const dialog = $('dialog');
  const close = button('icon-button', t('Kapat'), icon('x'));
  close.onclick = () => dialog.close();
  const heading = el('h2', '', title);
  heading.id = 'dialog-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const body = el('div', 'dialog-body');
  dialog.replaceChildren(el('div', 'dialog-header', heading, close), body);
  build(body, () => dialog.close());
  if (!dialog.open) dialog.showModal();
  return body;
}

const field = (label, input) => el('label', 'field', el('span', '', label), input);

function agentDialog(agent) {
  openDialog(agent ? t('Ajanı düzenle') : t('Yeni ajan'), (body, close) => {
    const form = el('form', 'dialog-body');
    form.style.padding = '0';
    const name = el('input');
    name.placeholder = t('Örn. Test ajanı');
    name.maxLength = 45;
    name.value = agent?.name || '';
    const provider = el('select', '', ...Object.entries(providers).map(([id, entry]) => option(id, entry.name)));
    provider.value = agent?.provider || Object.keys(providers).find((id) => !agents.some((item) => item.provider === id)) || 'codex';
    const project = el('select', '', option('', t('Seçili proje · {project}', { project: projectOf(editorProject)?.name })),
      ...projects.filter((item) => item.id !== editorProject).map((item) => option(item.id, item.name)));
    project.value = agent?.projectOverride && agent.project !== editorProject ? agent.project : '';
    const running = agent && busy.has(agent.id);
    provider.disabled = project.disabled = !!running;
    const addProject = button('secondary-button', '', t('Proje ekle'));
    addProject.onclick = () => {
      const draft = { name: name.value, provider: provider.value };
      projectDialog((added) => {
        agentDialog(agent);
        const fields = $('dialog').querySelectorAll('input, select');
        fields[0].value = draft.name;
        fields[1].value = draft.provider;
        fields[2].value = added.id === editorProject ? '' : added.id;
      });
    };
    addProject.disabled = !!running;
    const confirm = el('button', 'button-primary', agent ? t('Kaydet') : t('Ajanı ekle'));
    const error = el('span', 'dialog-error');
    const isolate = el('input');
    isolate.type = 'checkbox';
    const worktree = el('label', 'feature-toggle', isolate, t('Ayrı Git worktree içinde aç'));
    const updateWorktree = () => { worktree.hidden = !!agent || providers[provider.value].api === true; };
    provider.addEventListener('change', updateWorktree);
    updateWorktree();
    form.append(field(t('Ajan adı'), name), field(t('Sağlayıcı'), provider), field(t('Çalışma klasörü'), project), error, el('div', 'dialog-actions', addProject, confirm));
    form.insertBefore(worktree, error);
    body.append(form);
    name.focus();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!agent && agents.length >= maxPanels) { error.textContent = t('Bölünmüş görünümde en fazla 8 ajan açılabilir.'); return; }
      let target = agent;
      if (!target) {
        let assigned = project.value || editorProject;
        if (!worktree.hidden && isolate.checked) {
          confirm.disabled = true;
          try { assigned = (await createWorktree(assigned, name.value.trim() || providers[provider.value].name)).id; }
          catch (problem) { error.textContent = problem.message; return; }
          finally { confirm.disabled = false; }
          if (!form.isConnected) return;
        }
        target = freshAgent(provider.value, assigned, name.value.trim());
        target.projectOverride = assigned !== editorProject;
        agents.push(target);
        viewMode = 'split';
      } else {
        if (!project.disabled && !busy.has(target.id)) {
          if (target.provider !== provider.value) {
            const defaults = freshAgent(provider.value, target.project);
            Object.assign(target, { provider: defaults.provider, model: defaults.model, modelName: defaults.modelName, effort: defaults.effort });
            resetAgentContext(target);
            target.transferHistory = target.messages.length > 0;
          }
          target.projectOverride = !!project.value;
          if (target.projectOverride) setAgentProject(target, project.value);
          else syncAgentProjects();
        }
        target.name = name.value.trim() || providers[target.provider].name;
      }
      selectedId = target.id;
      close();
      renderAgents();
      renderGlobal();
      saveView(true);
      selectAgent(target, true);
      if (target.provider === 'opencode') void refreshOpenCodeCatalog(target.project);
    };
  });
}

function closeAgent(agent) {
  if (busy.has(agent.id) || agents.length === 1) return;
  openDialog(t('Ajanı kapat'), (body, close) => {
    body.append(el('p', '', t('{agent} sohbeti çalışma alanından kaldırılacak.', { agent: agent.name })));
    const cancel = button('secondary-button', '', t('Vazgeç'));
    cancel.onclick = close;
    const confirm = button('button-primary', '', t('Ajanı kapat'));
    confirm.onclick = () => {
      agents.splice(agents.indexOf(agent), 1);
      layouts.delete(agent.id);
      messageQueues.delete(agent.id);
      orchestration.workerIds = orchestration.workerIds.filter((id) => id !== agent.id);
      if (orchestration.leaderId === agent.id) {
        orchestration.leaderId = '';
        if (viewMode === 'orchestrator') viewMode = 'single';
      }
      if (selectedId === agent.id) selectedId = agents[0].id;
      close();
      renderAgents();
      renderGlobal();
      saveView(true);
    };
    body.append(el('div', 'dialog-actions', cancel, confirm));
  });
}

function handoffDialog(source) {
  const last = source.messages.findLast((item) => item.role === 'assistant' && item.text.trim());
  if (!last || agents.length < 2) return;
  const reply = source.messages.filter((item) => item.role === 'assistant' && (last.turn ? item.turn === last.turn : item.id === last.id)).map((item) => item.text).join('\n\n');
  openDialog(t('Yanıtı ajana aktar'), (body, close) => {
    const destination = el('select', '', ...agents.filter((item) => item.id !== source.id).map((item) => option(item.id, `${item.name} · ${projectOf(item.project)?.name || t('Proje')}`)));
    const content = el('textarea');
    content.rows = 7;
    content.value = t('{source} ({project}) şu yanıtı paylaştı:\n\n{reply}', { source: source.name, project: projectOf(last.project || source.project)?.name || t('Proje'), reply }).slice(0, 30_000);
    content.maxLength = 30_000;
    const add = button('secondary-button', '', t('Mesaj taslağına ekle'));
    add.onclick = () => {
      const target = agentOf(destination.value);
      if (!target || !content.value.trim()) return;
      if (target.draft.length + content.value.length > 59_990) { toast(t('Aktarım hedef mesajın boyut sınırını aşıyor.')); return; }
      close();
      selectAgent(target, true);
      setDraft(target, [target.draft, content.value].filter(Boolean).join('\n\n'));
      toast(t('{agent} için taslağa eklendi.', { agent: target.name }));
    };
    const send = button('button-primary');
    const shouldQueue = (target) => busy.has(target.id) || pendingFolder(target);
    const label = () => { send.textContent = shouldQueue(agentOf(destination.value)) ? t('Tur bitince çalıştır') : t('Aktar ve çalıştır'); };
    destination.onchange = label;
    label();
    send.onclick = () => {
      const target = agentOf(destination.value);
      const text = content.value.trim().slice(0, 30_000);
      if (!target || !text) return;
      close();
      selectAgent(target);
      const pending = { id: crypto.randomUUID(), source: source.name, text, target: handoffTarget(target) };
      if (shouldQueue(target) || messageQueues.has(target.id)) {
        if (enqueue(target, pending)) toast(t('{agent} için sıraya alındı.', { agent: target.name }));
      } else submit(target, pending);
    };
    body.append(field(t('Hedef ajan'), destination), field(t('Aktarılacak içerik'), content), el('div', 'dialog-actions', add, send));
  });
}

function projectDialog(onAdd = switchEditorProject) {
  openDialog(t('Proje klasörü aç'), (body, close) => {
    const form = el('form', 'dialog-body');
    form.style.padding = '0';
    const root = el('input');
    root.placeholder = t(platform === 'linux' ? '/home/kullanıcı/projeler/uygulama' : 'C:\\Projeler\\uygulama');
    root.spellcheck = false;
    const error = el('span', 'dialog-error');
    const browse = button('secondary-button', '', icon('folder'), t('Gözat'));
    const open = el('button', 'button-primary', t('Projeyi aç'));
    const add = async (payload) => {
      error.textContent = '';
      browse.disabled = open.disabled = true;
      try {
        const { project } = await request('project', { method: 'POST', body: payload });
        if (project) {
          if (!projectOf(project.id)) projects.push(project);
          close();
          onAdd(project);
        }
      } catch (problem) { error.textContent = problem.message; }
      finally { browse.disabled = open.disabled = false; }
    };
    browse.onclick = () => add({ browse: true });
    form.onsubmit = (event) => { event.preventDefault(); add({ root: root.value.trim() }); };
    form.append(field(t('Klasör yolu'), root), error, el('div', 'dialog-actions', browse, open));
    body.append(form);
  });
}

function connectionsDialog() {
  openDialog(t('Sağlayıcı bağlantıları'), (body, close) => {
    const rows = el('div', 'dialog-body');
    rows.style.padding = '0';
    rows.id = 'connection-rows';
    const refresh = button('secondary-button', '', icon('refresh'), t('Yenile'));
    refresh.onclick = async () => {
      refresh.disabled = true;
      await refreshCatalogs(true);
      refresh.disabled = false;
    };
    const done = button('button-primary', '', t('Tamam'));
    done.onclick = close;
    const integrations = button('secondary-button', '', icon('settings'), t('Entegrasyonlar'));
    integrations.onclick = integrationsDialog;
    const openCode = button('secondary-button', '', icon('opencode'), t('OpenCode ayarları'));
    openCode.onclick = openCodeDialog;
    const media = button('secondary-button', '', t('API bağlantıları'));
    media.onclick = mediaSettingsDialog;
    body.append(el('p', '', t('Yerel sağlayıcılara terminalden, API sağlayıcılarına API anahtarıyla bağlan.')), rows,
      el('div', 'dialog-actions', openCode, media, integrations, refresh, done));
    renderConnections();
  });
}

function externalLink(url, label) {
  const link = el('a', 'secondary-button', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function notebookDialog() {
  openDialog('NotebookLM', (body) => {
    const form = el('form', 'integration-fields');
    const input = el('input');
    input.type = 'url';
    input.maxLength = 2048;
    input.spellcheck = false;
    input.placeholder = 'https://notebooklm.google.com/notebook/…';
    const home = 'https://notebooklm.google.com/';
    const link = externalLink(home, t('Tarayıcıda aç'));
    const submit = el('button', 'button-primary', t('Kaydet'));
    submit.disabled = input.disabled = true;
    const status = el('p', 'integration-status');
    status.setAttribute('role', 'status');
    function show(info) {
      input.value = info.notebook;
      link.href = info.notebook || home;
      submit.disabled = input.disabled = false;
    }
    function report(message, error = false) {
      status.classList.toggle('dialog-error', error);
      status.textContent = message;
    }
    form.onsubmit = async (event) => {
      event.preventDefault();
      submit.disabled = input.disabled = true;
      try {
        show(await request('research/notebook', { method: 'PUT', body: { url: input.value.trim() } }));
        report(t('Defter bağlantısı kaydedildi.'));
      } catch (error) {
        report(error.message, true);
        submit.disabled = input.disabled = false;
      }
    };
    form.append(field(t('NotebookLM defter bağlantısı'), input), el('div', 'dialog-actions', link, submit), status);
    body.append(form);
    request('research').then(show).catch((error) => report(error.message, true));
  });
}

function obsidianSettingsDialog() {
  openDialog('Obsidian', (body) => {
    const form = el('form', 'integration-fields');
    const folder = el('input');
    folder.required = true;
    folder.spellcheck = false;
    const status = el('p', 'integration-status');
    status.setAttribute('role', 'status');
    const browse = button('secondary-button', '', icon('folder'), t('Gözat'));
    const unlink = button('secondary-button', '', t('Kasa bağlantısını kaldır'));
    const notes = button('secondary-button', '', t('Notları göster'));
    const open = button('secondary-button', '', t('Obsidian’da aç'));
    const save = el('button', 'button-primary', t('Kasayı bağla'));
    let current;
    function render(info) {
      current = info;
      folder.value = info.vault;
      setBusy(false);
    }
    function setBusy(busy) {
      folder.disabled = save.disabled = browse.disabled = busy;
      unlink.hidden = notes.hidden = open.hidden = !current?.vault;
      unlink.disabled = notes.disabled = busy;
      open.disabled = busy || !current?.canOpenObsidian;
    }
    async function update(payload) {
      setBusy(true);
      status.textContent = '';
      status.classList.remove('dialog-error');
      try { render(await request('research/obsidian', { method: 'PUT', body: payload })); }
      catch (error) { status.classList.add('dialog-error'); status.textContent = error.message; setBusy(false); }
    }
    browse.onclick = () => update({ browse: true });
    unlink.onclick = () => update({ folder: '' });
    notes.onclick = () => obsidianNotesDialog();
    open.onclick = () => request('research/obsidian/open', { method: 'POST', body: {} }).catch((error) => toast(error.message));
    form.onsubmit = (event) => { event.preventDefault(); void update({ folder: folder.value.trim() }); };
    form.append(field(t('Obsidian kasa klasörü'), folder), el('div', 'dialog-actions', browse, save),
      el('div', 'dialog-actions', unlink, notes, open), status);
    body.append(form);
    setBusy(true);
    request('research').then(render).catch((error) => { status.classList.add('dialog-error'); status.textContent = error.message; });
  });
}

function obsidianNotesDialog(agent) {
  openDialog(t('Obsidian notları'), (body, close) => {
    const search = el('input');
    search.type = 'search';
    const list = el('div', 'obsidian-note-list');
    const status = el('p', 'integration-status');
    status.setAttribute('role', 'status');
    const setup = button('secondary-button', '', t('Kasa ayarları'));
    setup.onclick = obsidianSettingsDialog;
    const open = button('secondary-button', '', t('Obsidian’da aç'));
    const add = agent && button('button-primary', '', t('Mesaja ekle'));
    const branch = agent && activeBranch(agent);
    const project = agent?.project;
    let settings, selectedFile = '', loadId = 0, debounce;
    const buttons = new Map();
    function selectFile(file) {
      if (selectedFile) buttons.get(selectedFile)?.setAttribute('aria-pressed', 'false');
      selectedFile = file;
      if (file) buttons.get(file)?.setAttribute('aria-pressed', 'true');
      open.disabled = !file || !settings?.canOpenObsidian;
      if (add) add.disabled = !file;
    }
    async function load() {
      if (!body.isConnected || !settings?.vault) return;
      const id = ++loadId;
      selectFile('');
      buttons.clear();
      list.replaceChildren();
      status.textContent = t('Yükleniyor…');
      try {
        const data = await request(query('research/obsidian/notes', { q: search.value }));
        if (id !== loadId || !body.isConnected) return;
        list.replaceChildren(...data.files.map((file) => {
          const row = button('menu-item', file, icon('file'), file);
          row.onclick = () => selectFile(file);
          row.setAttribute('aria-pressed', 'false');
          buttons.set(file, row);
          return row;
        }));
        status.textContent = data.files.length ? data.truncated ? t('Daha az sonuç için aramanı daralt.') : '' : t('Markdown notu bulunamadı.');
      } catch (error) { if (id === loadId) status.textContent = error.message; }
    }
    search.oninput = () => { clearTimeout(debounce); loadId += 1; selectFile(''); debounce = setTimeout(load, 180); };
    open.onclick = () => request('research/obsidian/open', { method: 'POST', body: { file: selectedFile } }).catch((error) => toast(error.message));
    if (add) add.onclick = async () => {
      add.disabled = true;
      try {
        const note = await request(query('research/obsidian/note', { file: selectedFile }));
        if (!body.isConnected || switchingProject || agent.branchSwitching || agentOf(agent.id) !== agent || agent.project !== project || activeBranch(agent) !== branch) return;
        if (!addTextAttachment(agent, { file: `Obsidian / ${note.file}`, text: note.text })) throw new Error(t('Bu mesajın ek kapasitesi dolu.'));
        close();
        updateAgentControls(agent);
        saveView();
      } catch (error) { status.textContent = error.message; }
      finally { add.disabled = !selectedFile; }
    };
    status.textContent = t('Yükleniyor…');
    search.disabled = true;
    selectFile('');
    body.append(field(t('Obsidian notu ara'), search), list, status, el('div', 'dialog-actions', setup, open, add));
    request('research').then((info) => {
      settings = info;
      search.disabled = !info.vault;
      if (info.vault) void load();
      else status.textContent = t('Önce bir Obsidian kasası bağla.');
    }).catch((error) => { status.textContent = error.message; });
  });
}

function mediaSettingsDialog(focusedService) {
  openDialog(t('API bağlantıları'), (body, close) => {
    const notice = el('p', 'integration-status', t('Yükleniyor…'));
    notice.setAttribute('role', 'status');
    const services = Object.entries(providers).filter(([, info]) => info.api).map(([id, { name }]) => [id, name]);
    const cliServices = ['codex', 'claude', 'antigravity'];
    const forms = [...cliServices.map((id) => [id, providers[id].name]), ...services, ['higgsfield', 'Higgsfield'], ['elevenlabs', 'ElevenLabs']].map(([service, name]) => {
      const cli = cliServices.includes(service);
      const form = el('form', 'media-service');
      form.setAttribute('aria-label', name);
      const fields = el('fieldset', 'integration-fields');
      const key = el('input');
      key.id = `api-key-${service}`;
      key.type = 'password';
      key.autocomplete = 'off';
      key.spellcheck = false;
      key.maxLength = 4096;
      key.required = true;
      const status = el('small');
      status.setAttribute('role', 'status');
      const kind = el('select');
      const connection = el('select', '', option('local', t('Mevcut CLI oturumu')), option('credential', t('Kayıtlı anahtar veya token')));
      connection.onchange = () => void save({ enabled: connection.value === 'credential' });
      const error = el('p', 'dialog-error integration-status');
      error.setAttribute('role', 'alert');
      const remove = button('secondary-button', '', t(cli ? 'Anahtarı veya tokenı kaldır' : 'Anahtarı kaldır'));
      remove.hidden = true;
      remove.onclick = () => save({ key: null });
      const submit = button('button-primary', '', t('Kaydet'));
      submit.type = 'submit';
      form.onsubmit = (event) => { event.preventDefault(); void save({ key: key.value, ...(cli && { kind: kind.value }) }); };
      fields.disabled = true;
      fields.append(el('div', 'media-service-heading', el('strong', '', name), status),
        ...(cli ? [field(t('Bağlantı yöntemi'), connection), field(t('Kimlik bilgisi türü'), kind)] : []),
        field(t(cli ? 'Anahtar veya token' : '{service} API anahtarı', { service: name }), key), error, el('div', 'dialog-actions',
          ['gemini', 'antigravity'].includes(service) ? externalLink('https://aistudio.google.com/apikey', t('Google AI Studio’dan anahtar al')) : null, remove, submit));
      form.append(fields);
      body.append(form);

      let current;
      function render(info) {
        current = info;
        const details = info.services[service];
        const saved = details.hasKey;
        status.textContent = t(cli ? (details.enabled ? details.kinds[details.kind] : 'Mevcut CLI oturumu') : saved ? 'Anahtar kayıtlı' : 'Anahtar eklenmedi');
        key.placeholder = t(cli ? 'Anahtarı veya tokenı yapıştır' : saved ? 'Değiştirmek için yeni anahtarı gir' : 'API anahtarını yapıştır');
        if (cli) {
          kind.replaceChildren(...Object.entries(details.kinds).map(([id, label]) => option(id, t(label))));
          if (details.kind) kind.value = details.kind;
          connection.value = details.enabled ? 'credential' : 'local';
          connection.disabled = !saved;
        }
        remove.hidden = !saved;
        fields.disabled = info.storage === 'unavailable';
      }

      async function save(change) {
        fields.disabled = true;
        error.textContent = '';
        try {
          const info = await request('media-settings', { method: 'PUT', body: { service, ...change } });
          if (Object.hasOwn(change, 'key')) key.value = '';
          render(info);
          if (cli) usageReports.delete(service);
          if (cli || providers[service]?.api) void refreshProviderCatalog(service, true).then(() => saveView());
        } catch (problem) {
          if (current) render(current);
          error.textContent = problem.message;
        }
      }
      return render;
    });
    const done = button('secondary-button', '', t('Tamam'));
    done.onclick = close;
    body.prepend(notice);
    body.append(el('div', 'dialog-actions', done));
    request('media-settings').then((info) => {
      for (const render of forms) render(info);
      notice.textContent = info.storage === 'session' ? t('Sistem anahtarlığı bulunamadı. Anahtarlar bu oturumda bellekte tutulur.')
        : info.storage === 'unavailable' ? t('API anahtarlarını kaydetmek için masaüstü Konsey’i kullan.') : '';
      if (body.isConnected && typeof focusedService === 'string') $(`api-key-${focusedService}`)?.focus();
    }).catch((problem) => { notice.classList.add('dialog-error'); notice.textContent = problem.message; });
  });
}

function openCodeDialog() {
  openDialog(t('OpenCode ayarları'), (body) => {
    const notice = el('p', 'integration-status', t('OpenCode, cihazdaki ayarları ve oturumları kullanır. Aşağıdaki alanlarla Konsey’e özel ayar ekleyebilirsin.'));
    const form = el('form', 'integration-form');
    const fields = el('fieldset', 'integration-fields');
    const executable = el('input');
    executable.placeholder = t('Boşsa OpenCode otomatik bulunur');
    const config = el('textarea');
    config.spellcheck = false;
    config.rows = 5;
    const load = el('input');
    load.type = 'file';
    load.accept = '.json,application/json';
    load.hidden = true;
    const choose = button('secondary-button', '', icon('file'), t('JSON dosyası seç'));
    choose.onclick = () => load.click();
    load.onchange = async () => {
      const [file] = load.files;
      if (!file) return;
      try {
        if (file.size > 400_000) throw new Error(t('Geçerli bir OpenCode JSON nesnesi gir.'));
        config.value = await file.text();
      } catch (error) { status.textContent = error.message; }
      finally { load.value = ''; }
    };
    const tokenName = el('input');
    tokenName.placeholder = 'OPENAI_API_KEY';
    tokenName.spellcheck = false;
    const token = el('input');
    token.type = 'password';
    token.autocomplete = 'off';
    const names = el('ul', 'integration-servers');
    const reset = button('secondary-button', '', t('Ek JSON’u kaldır'));
    reset.onclick = () => save({ config: '' });
    const status = el('p', 'integration-status');
    status.setAttribute('role', 'status');
    const submit = button('button-primary', '', t('Kaydet'));
    submit.type = 'submit';
    fields.append(field(t('OpenCode çalıştırılabilir dosyası'), executable), field(t('OpenCode JSON'), config), load,
      el('div', 'dialog-actions', choose, reset), field(t('Token değişkeni'), tokenName), field(t('API tokenı'), token),
      el('small', '', t('JSON içinde {env:VARIABLE} ile kayıtlı değişkeni kullanabilirsin.')),
      names, el('div', 'dialog-actions', submit));
    form.append(fields);
    body.append(notice, form, status);
    const show = (info) => {
      executable.value = info.executable;
      config.placeholder = t(info.hasConfig ? 'Ek JSON kayıtlı. Değiştirmek için yeni JSON yapıştır.' : 'OpenCode JSON’u yapıştır veya dosyadan seç');
      reset.hidden = !info.hasConfig;
      names.hidden = !info.tokenNames.length;
      names.replaceChildren(...info.tokenNames.map((name) => {
        const remove = button('icon-button small', t('{name} tokenını kaldır', { name }), icon('x'));
        remove.onclick = () => save({ tokenName: name, token: null });
        return el('li', '', el('code', '', name), remove);
      }));
      fields.disabled = !info.desktop;
      if (!info.desktop) status.textContent = t('OpenCode ayarlarını kaydetmek için masaüstü Konsey’i kullan.');
      else if (info.temporary) status.textContent = t('Sistem anahtarlığı bulunamadı. Ayarlar bu oturumda bellekte tutulur.');
    };
    async function save(payload) {
      fields.disabled = true;
      status.classList.remove('dialog-error');
      status.textContent = t('OpenCode ayarları kaydediliyor…');
      try {
        const info = await request('opencode', { method: 'PUT', body: payload });
        if (payload.config !== undefined) config.value = '';
        if (payload.tokenName !== undefined) tokenName.value = token.value = '';
        show(info);
        if (!info.temporary) status.textContent = t('OpenCode ayarları kaydedildi.');
        openCodeCatalogs.clear();
        for (const project of new Set([editorProject, ...agents.filter((agent) => agent.provider === 'opencode').map((agent) => agent.project)])) void refreshOpenCodeCatalog(project, true);
      } catch (error) {
        status.classList.add('dialog-error');
        status.textContent = error.message;
        fields.disabled = false;
      }
    }
    form.onsubmit = (event) => {
      event.preventDefault();
      const name = tokenName.value.trim();
      const configText = config.value.trim();
      void save({ executable: executable.value.trim(), ...(configText ? { config: configText } : {}),
        ...(name || token.value ? { tokenName: name, token: token.value } : {}) });
    };
    fields.disabled = true;
    request('opencode').then(show).catch((error) => { status.classList.add('dialog-error'); status.textContent = error.message; });
  });
}

function integrationsDialog() {
  const project = editorProject;
  openDialog(t('Entegrasyonlar'), (body) => {
    const provider = el('select', '', ...Object.entries(providers).filter(([id]) => usesWorkspaceBridge(id)).map(([id, value]) => option(id, value.name)));
    provider.id = 'integration-provider';
    provider.value = selected()?.provider || 'codex';
    const kind = el('select', '', option('mcp', 'MCP'), option('skill', 'Skill'), option('plugin', t('Eklenti')));
    kind.id = 'integration-type';
    const form = el('form', 'integration-form');
    body.append(el('small', 'integration-project', projectOf(project)?.name), field(t('Sağlayıcı'), provider), field(t('Entegrasyon türü'), kind), form);

    function render() {
      const providerId = provider.value;
      const kindId = kind.value;
      const controls = el('fieldset', 'integration-fields');
      const status = el('p', 'integration-status');
      status.setAttribute('role', 'status');
      const servers = el('ul', 'integration-servers');
      const showServers = (list) => {
        servers.hidden = !list.length;
        servers.replaceChildren(...list.map((entry) => el('li', '', entry.name, el('small', '', entry.transport === 'http' ? 'HTTP' : 'stdio'))));
      };
      const save = async (config) => {
        status.classList.remove('dialog-error');
        status.textContent = t('Ekleniyor…');
        controls.disabled = provider.disabled = kind.disabled = true;
        try {
          const result = await request('integrations', { method: 'POST', body: { project, provider: providerId, kind: kindId, ...config } });
          if (result.servers) showServers(result.servers);
          if (result.skill) refreshTree();
          status.textContent = result.needsAuth ? t('Eklenti kuruldu. Bağlı servis için oturum açman gerekiyor.') :
            result.skill?.path ?? (result.skill === null ? '' : t('Eklendi. Sonraki ajan turunda kullanılabilir.'));
        } catch (error) { status.classList.add('dialog-error'); status.textContent = error.message; }
        finally { controls.disabled = provider.disabled = kind.disabled = false; }
      };
      const add = button('button-primary', '', t(kindId === 'plugin' ? 'Kur' : 'Ekle'));
      add.type = 'submit';
      let payload;
      if (kindId === 'mcp') {
        const name = el('input');
        name.required = true;
        name.maxLength = 64;
        name.pattern = '[A-Za-z0-9_\\-]+';
        const transport = el('select', '', option('http', 'HTTP'), option('stdio', 'stdio'));
        const url = el('input');
        url.type = 'url';
        url.placeholder = 'https://example.com/mcp';
        const command = el('input');
        const args = el('textarea');
        args.rows = 3;
        const remote = field(t('MCP adresi'), url);
        const local = el('div', 'integration-fields', field(t('Çalıştırılacak program'), command), field(t('Her satıra bir bağımsız değişken'), args));
        const showTransport = () => {
          const stdio = transport.value === 'stdio';
          remote.hidden = url.disabled = command.required = stdio;
          local.hidden = command.disabled = args.disabled = url.required = !stdio;
        };
        transport.onchange = showTransport;
        showTransport();
        controls.append(servers, field(t('Sunucu adı'), name), field(t('Bağlantı türü'), transport), remote, local);
        payload = () => ({ name: name.value.trim(), transport: transport.value, url: url.value.trim(), command: command.value.trim(),
          args: args.value.split(/\r?\n/).filter((line) => line.length) });
        request(query('integrations', { project, provider: providerId })).then(({ servers: list }) => {
          if (servers.isConnected) showServers(list);
        }).catch((error) => { if (servers.isConnected) { status.classList.add('dialog-error'); status.textContent = error.message; } });
      } else if (kindId === 'skill') {
        const folder = el('input');
        folder.required = true;
        const browse = button('secondary-button', '', icon('folder'), t('Klasörden içe aktar'));
        browse.onclick = () => save({ browse: true });
        controls.append(field(t('SKILL.md içeren klasör'), folder), browse);
        payload = () => ({ folder: folder.value.trim() });
      } else {
        const reference = el('input');
        reference.required = true;
        reference.placeholder = providerId === 'antigravity' ? 'plugin-name' : 'plugin-name@marketplace';
        controls.append(field(t('Eklenti adı'), reference), el('small', '', t(providerId === 'claude' ?
          'Claude Code eklentiyi bu proje için yerel olarak kurar.' : 'Eklenti sağlayıcının kendi kurulum alanına eklenir.')));
        payload = () => ({ reference: reference.value.trim() });
      }
      controls.append(el('div', 'dialog-actions', add));
      form.replaceChildren(controls, status);
      form.onsubmit = (event) => { event.preventDefault(); void save(payload()); };
    }
    provider.onchange = () => {
      const plugins = kind.querySelector('[value="plugin"]');
      plugins.disabled = ['opencode', 'kimi'].includes(provider.value);
      if (plugins.disabled && kind.value === 'plugin') kind.value = 'mcp';
      render();
    };
    kind.onchange = render;
    provider.onchange();
  });
}

function applyAppearance() {
  document.documentElement.dataset.appearance = appearance.mode;
  document.documentElement.dataset.palette = appearance.palettes[appearance.mode];
  document.documentElement.dataset.scheme = appearance.scheme === 'system' ? (systemDarkTheme.matches ? 'dark' : 'light') : appearance.scheme;
  $('app').classList.toggle('hide-brand', appearance.hideBrand === true);
  terminalPanel?.refreshTheme();
}

function changeLanguage(value) {
  setLocale(value);
  localizePage();
  renderGlobal();
  for (const agent of agents) {
    updateAgentControls(agent);
    renderTranscript(agent, true);
  }
  renderEditorChrome();
  if (openTab()) editor.refreshPosition();
  renderTree();
  inspector?.refreshLanguage();
  terminalPanel?.refreshLanguage();
  saveView(true);
}

function appearanceDialog() {
  openDialog(t('Ayarlar'), (body, close) => {
    const locale = el('select', '', option('en', 'English'), option('tr', 'Türkçe'));
    locale.id = 'language-setting';
    locale.value = getLocale();
    locale.onchange = () => {
      changeLanguage(locale.value);
      appearanceDialog();
      $('language-setting').focus();
    };
    const mode = el('select', '', option('terminal', 'Terminal'), option('standard', t('Klasik')));
    mode.value = appearance.mode;
    const scheme = el('select', '', option('system', t('Sistem')), option('dark', t('Karanlık')), option('light', t('Aydınlık')));
    scheme.value = appearance.scheme;
    scheme.onchange = () => { appearance.scheme = scheme.value; applyAppearance(); saveView(); };
    const swatches = el('div', 'theme-swatches');
    swatches.setAttribute('role', 'group');
    swatches.setAttribute('aria-label', t('Renk teması'));
    function drawPalettes() {
      swatches.replaceChildren(...Object.entries(palettes).map(([id, label]) => {
        const swatch = button('theme-swatch', t(label), el('span', 'theme-sample'), el('span', '', t(label)));
        swatch.dataset.sample = id;
        swatch.setAttribute('aria-pressed', appearance.palettes[appearance.mode] === id);
        swatch.onclick = () => {
          appearance.palettes[appearance.mode] = id;
          applyAppearance();
          drawPalettes();
          swatches.querySelector(`[data-sample="${id}"]`)?.focus();
          saveView();
        };
        return swatch;
      }));
    }
    mode.onchange = () => { appearance.mode = mode.value; applyAppearance(); drawPalettes(); saveView(); };
    const connections = button('secondary-button', '', t('Sağlayıcı bağlantıları'));
    connections.onclick = connectionsDialog;
    const media = button('secondary-button', '', t('API bağlantıları'));
    media.onclick = mediaSettingsDialog;
    const desktop = button('secondary-button', '', icon('monitor'), t('Bilgisayar ve tarayıcı kontrolü'));
    desktop.onclick = () => desktopControlsDialog();
    const about = button('secondary-button', '', t('Hakkında'));
    about.onclick = aboutDialog;
    const preference = (key, label) => {
      const checkbox = el('input');
      checkbox.type = 'checkbox';
      checkbox.checked = appearance[key] === true;
      checkbox.onchange = () => { appearance[key] = checkbox.checked; applyAppearance(); void saveView(true); };
      return el('label', 'feature-toggle', checkbox, t(label));
    };
    const done = button('button-primary', '', t('Tamam'));
    done.onclick = close;
    drawPalettes();
    body.append(field(t('Dil'), locale), field(t('Görünüm'), mode), field(t('Tema modu'), scheme),
      el('div', 'field', el('span', '', t('Renk teması')), swatches),
      preference('hideBrand', 'Üst çubuktaki logo ve program adını gizle'));
    if (trayAvailable) body.append(preference('keepInTray', 'Pencere kapanınca sistem tepsisinde çalışmaya devam et'));
    body.append(el('div', 'dialog-actions', about, connections, media, desktop, done));
  });
}

function aboutDialog() {
  openDialog(t('Hakkında'), (body, close) => {
    const done = button('button-primary', '', t('Tamam'));
    done.onclick = close;
    const feedback = el('div');
    feedback.setAttribute('role', 'status');
    const check = button('secondary-button', '', t('Güncellemeleri denetle'));
    check.onclick = async () => {
      const checking = t('Güncellemeler denetleniyor…');
      const statuses = {
        current: 'Konsey güncel.',
        available: 'Yeni sürüm mevcut.',
        checking: 'Güncellemeler denetleniyor…',
      };
      check.disabled = true;
      feedback.textContent = checking;
      try {
        const { status } = await request('updates/check', { method: 'POST' });
        feedback.textContent = t(statuses[status] || 'Güncelleme denetimi başarısız oldu.');
      } catch (error) { feedback.textContent = error.message; }
      finally { check.disabled = false; }
    };
    body.append(el('img', 'about-logo'), el('strong', '', 'Konsey'), el('div', '', t('Hazırlayan Arda Saplıoğlu')));
    if (updateChecks) body.append(feedback);
    body.append(el('div', 'dialog-actions', externalLink('https://github.com/ardaS37', 'GitHub · ardaS37'), updateChecks ? check : null, done));
    const logo = body.querySelector('img');
    logo.src = '/logo.png';
    logo.alt = '';
  });
}

function renderConnections() {
  const rows = $('connection-rows');
  if (!rows) return;
  const externalRow = (name, glyph, action) => el('div', 'connection-row', el('span', 'provider-icon', icon(glyph)), el('div', '', el('strong', '', name)), action);
  const notebook = button('secondary-button', '', t('Defter bağlantısı'));
  notebook.onclick = notebookDialog;
  const obsidian = button('secondary-button', '', t('Kasa ayarları'));
  obsidian.onclick = obsidianSettingsDialog;
  rows.replaceChildren(...Object.entries(providers).map(([id, provider]) => {
    const catalog = providerCatalog(id);
    const status = catalog?.status || 'loading';
    const source = { aliases: t('Model takma adları'), cli: t('CLI kataloğu'), example: t('Örnek model listesi') }[catalog?.source];
    const label = el('div', '', el('strong', '', provider.name), el('small', '', [t(connectionStatus(id, status)), source].filter(Boolean).join(' · ')));
    if (provider.api) {
      const edit = button('secondary-button', '', provider.local ? t('Yerel model ayarları') : t('API anahtarı'));
      edit.onclick = provider.local ? localModelsDialog : () => mediaSettingsDialog(id);
      return el('div', 'connection-row', providerIcon(id), label, edit);
    }
    const copy = button('secondary-button', t('Kopyala: {command}', { command: provider.login }), t('Kopyala'));
    copy.onclick = async () => { try { await navigator.clipboard.writeText(provider.login); toast(t('Komut kopyalandı.')); } catch { toast(provider.login); } };
    label.append(el('code', '', provider.login));
    return el('div', 'connection-row', providerIcon(id), label, copy);
  }), externalRow('Microsoft Copilot', 'monitor', externalLink('https://copilot.microsoft.com/', t('Tarayıcıda aç'))),
    externalRow('NotebookLM', 'file', notebook), externalRow('Obsidian', 'folder', obsidian),
    externalRow('Google Colab CLI', 'terminal', externalLink('https://github.com/googlecolab/google-colab-cli', t('Colab CLI kurulum kılavuzu'))));
}

function refreshOpenCodeCatalog(project, force = false) {
  if (!project || (!force && openCodeCatalogs.has(project))) return;
  if (!force && openCodeCatalogReads.has(project)) return openCodeCatalogReads.get(project);
  const load = request(query('catalog', { provider: 'opencode', project, refresh: force ? '1' : '0' }))
    .catch(() => ({ models: [], status: 'unknown' })).then((catalog) => {
      if (openCodeCatalogReads.get(project) !== load) return;
      openCodeCatalogReads.delete(project);
      openCodeCatalogs.set(project, catalog);
      for (const agent of agents) {
        if (agent.provider !== 'opencode' || agent.project !== project) continue;
        const preferred = !agent.model && !agent.resume && !busy.has(agent.id) && catalog.models.find((model) => model.isDefault);
        if (preferred) Object.assign(agent, { model: preferred.id, modelName: preferred.name, effort: preferred.defaultEffort || '' });
        if (!layouts.get(agent.id)?.pane.contains(popAnchor)) updateAgentControls(agent);
      }
      popRender?.();
      renderConnections();
      renderGlobal();
      saveView();
    });
  openCodeCatalogReads.set(project, load);
  return load;
}

async function refreshProviderCatalog(id, force = false) {
  if (id === 'opencode') return refreshOpenCodeCatalog(editorProject, force);
  try {
    catalogs[id] = await request(query('catalog', { provider: id, refresh: force ? '1' : '0' }));
    for (const agent of agents) {
      if (agent.provider !== id || agent.model || agent.resume || busy.has(agent.id)) continue;
      const preferred = catalogs[id].models.find((model) => model.isDefault);
      if (preferred) Object.assign(agent, { model: preferred.id, modelName: preferred.name, effort: preferred.defaultEffort || '' });
    }
    if (popRender) popRender();
    for (const agent of agents) if (!layouts.get(agent.id)?.pane.contains(popAnchor)) updateAgentControls(agent);
  } catch { catalogs[id] ||= { models: [], status: 'unknown' }; }
  renderConnections();
  renderGlobal();
}

async function refreshCatalogs(force = false) {
  if (force) copilotEffortReads.clear();
  await Promise.all(Object.keys(providers).map((id) => refreshProviderCatalog(id, force)));
  saveView();
}

function projectMenu() {
  openPopover($('workspace-button'), () => [el('div', 'popover-heading', t('Çalışma alanı klasörleri')), ...projects.map((project) => {
    const runs = [...busy.values()].filter((run) => run.workspace.id === project.id);
    const approvals = runs.reduce((count, run) => count + run.approvals.size, 0);
    const detail = [runs.length && t('{count} çalışıyor', { count: runs.length }), approvals && t('{count} onay bekliyor', { count: approvals })].filter(Boolean);
    const item = menuButton('folder', project.name, () => switchEditorProject(project), { checked: project.id === editorProject });
    if (detail.length) item.querySelector('.menu-fill').append(el('small', 'project-activity', detail.join(' · ')));
    return item;
  }), menuButton('plus', t('Proje klasörü aç'), () => projectDialog()),
  ...(fileActions ? [menuButton('code', t('VS Code’da aç'), () => openWorkspaceFile(editorProject, '', 'vscode'))] : []),
  menuButton('split', t('Git worktree aç'), worktreeDialog),
  menuButton('search', t('Sohbetlerde ara'), conversationSearchDialog),
  menuButton('terminal', t('Test ve build'), () => taskDialog('commands')),
  menuButton('file', t('Görev şablonları'), () => taskDialog('templates')),
  menuButton('split', t('Model karşılaştır'), comparisonDialog),
  menuButton('x', t('Projeyi sil'), deleteProjectDialog, { disabled: editorProject === 'demo' })]);
}

function deleteProjectDialog() {
  const project = projectOf(editorProject);
  if (!project || project.id === 'demo') return;
  if ([...busy.values()].some((run) => run.project === project.id || run.workspace.id === project.id || run.team.some((worker) => worker.project === project.id))) {
    return toast(t('Önce bu projede çalışan ajanları durdur.'));
  }
  if ([...tabs.values()].some((tab) => tab.project === project.id && isDirty(tab))) return toast(t('Önce projedeki dosya değişikliklerini kaydet veya kapat.'));
  openDialog(t('Projeyi sil'), (body, close) => {
    const cancel = button('secondary-button', '', t('Vazgeç'));
    const confirm = button('button-primary', '', t('Projeyi sil'));
    cancel.onclick = close;
    confirm.onclick = async () => {
      confirm.disabled = true;
      try {
        const fallback = projects.find((item) => item.id === 'demo');
        if (!await switchEditorProject(fallback, true)) return;
        await request(query('project', { project: project.id }), { method: 'DELETE' });
        projects = projects.filter((item) => item.id !== project.id);
        workspaceCache.delete(project.id);
        commandResults.delete(project.id);
        for (const [key, tab] of tabs) if (tab.project === project.id) tabs.delete(key);
        for (const workspace of [currentWorkspace(), ...workspaceCache.values()]) {
          for (const agent of workspace.agents) if (agent.project === project.id) {
            agent.projectOverride = false;
            setAgentProject(agent, workspace.id);
          }
        }
        close();
        renderAgents();
        renderGlobal();
        renderEditorChrome();
        saveView(true);
      } catch (error) { toast(error.message); }
      finally { confirm.disabled = false; }
    };
    body.append(el('p', '', t('{project} ve Konsey sohbetleri kaldırılacak. Diskteki proje dosyaları korunacak.', { project: project.name })),
      el('div', 'dialog-actions', cancel, confirm));
  });
}

async function createWorktree(project, label) {
  const { project: created } = await request(query('worktree', { project }), { method: 'POST', body: { label } });
  projects.push(created);
  return created;
}

function worktreeDialog() {
  const project = editorProject;
  openDialog(t('Git worktree aç'), (body, close) => {
    const form = el('form', 'feature-form');
    const name = el('input');
    name.maxLength = 65;
    name.required = true;
    const create = el('button', 'button-primary', t('Oluştur'));
    const error = el('div', 'dialog-error');
    form.append(field(t('Görev adı'), name), el('p', '', t('Yeni Git dalı mevcut HEAD commitinden oluşturulur.')), error, create);
    form.onsubmit = async (event) => {
      event.preventDefault();
      create.disabled = true;
      try {
        const worktree = await createWorktree(project, name.value);
        close();
        await switchEditorProject(worktree, true);
      } catch (problem) { error.textContent = problem.message; }
      finally { create.disabled = false; }
    };
    body.append(form);
  });
}

function localModelsDialog() {
  const body = openDialog(t('Yerel model ayarları'), () => {});
  void request('local-models').then((settings) => {
    const form = el('form', 'feature-form');
    const inputs = Object.entries(settings).map(([id, value]) => {
      const input = el('input');
      input.type = 'url';
      input.value = value;
      form.append(field(providers[id].name, input));
      return [id, input];
    });
    const save = el('button', 'button-primary', t('Kaydet'));
    const error = el('div', 'dialog-error');
    form.append(error, save);
    form.onsubmit = async (event) => {
      event.preventDefault();
      save.disabled = true;
      try {
        await request('local-models', { method: 'PUT', body: Object.fromEntries(inputs.map(([id, input]) => [id, input.value.trim()])) });
        if (body.isConnected) connectionsDialog();
        await refreshCatalogs(true);
      } catch (problem) { error.textContent = problem.message; }
      finally { save.disabled = false; }
    };
    body.append(form);
  }).catch((error) => { body.textContent = error.message; });
}

function conversationSearchDialog() {
  const project = editorProject;
  openDialog(t('Sohbetlerde ara'), (body, close) => {
    const form = el('form', 'feature-form');
    const input = el('input');
    input.type = 'search';
    input.maxLength = 200;
    input.required = true;
    const search = el('button', 'button-primary', t('Ara'));
    const results = el('div', 'feature-results');
    form.append(field(t('Aranan metin'), input), search, results);
    form.onsubmit = async (event) => {
      event.preventDefault();
      search.disabled = true;
      try {
        if (!await saveView(true)) throw new Error(t('Çalışma görünümü kaydedilemedi'));
        const data = await request(query('conversations/search', { project, q: input.value }));
        results.replaceChildren(...data.results.map((result) => {
          const open = button('secondary-button feature-result', '', el('strong', '', result.name), el('span', '', result.text));
          open.onclick = async () => {
            close();
            if (result.team !== teamId && !await switchTeam(result.team)) return;
            const agent = agentOf(result.agent);
            if (!agent) return;
            const branch = agent.branches?.find((item) => item.id === result.branch);
            if (branch && branch.id !== activeBranch(agent) && !await changeBranch(agent, branch)) return;
            if (result.job) {
              viewMode = 'orchestrator';
              orchestration.leaderId = selectedId = agent.id;
              renderAgents();
              renderGlobal();
              renderWorkerMonitor();
              saveView();
              $('orchestration-monitor').querySelector(`[data-job="${CSS.escape(result.job)}"]`)?.scrollIntoView({ block: 'center' });
            } else {
              selectAgent(agent, true);
              requestAnimationFrame(() => layouts.get(agent.id)?.bubbles.get(result.message)?.node.scrollIntoView({ block: 'center' }));
            }
          };
          return open;
        }));
        if (!data.results.length) results.textContent = t('Sonuç bulunamadı.');
      } catch (error) { results.textContent = error.message; }
      finally { search.disabled = false; }
    };
    body.append(form);
    queueMicrotask(() => input.focus());
  });
}

function buildStatus(result) {
  return t('Çıkış kodu {code} · {seconds} sn', { code: result.code ?? '—', seconds: (result.duration / 1000).toFixed(2) });
}

function renderBuildResult() {
  const panel = $('diff-build');
  const latest = [...(commandResults.get(editorProject) ?? [])].at(-1);
  panel.hidden = !latest;
  if (!latest) { panel.open = false; return; }
  const [command, result] = latest;
  panel.querySelector('summary').textContent = `${command} · ${buildStatus(result)}`;
  panel.querySelector('pre').textContent = [result.stdout, result.stderr].filter(Boolean).join('\n\n');
}

async function taskDialog(kind, initialCommand = '') {
  const project = editorProject;
  const template = kind === 'templates';
  const body = openDialog(t(template ? 'Görev şablonları' : 'Test ve build'), () => {});
  try {
    const settings = await request(query('tasks', { project }));
    const list = el('select');
    const name = el('input');
    name.maxLength = 80;
    const command = el('input');
    command.maxLength = 2000;
    const prompt = el('textarea');
    prompt.maxLength = 12000;
    prompt.rows = 5;
    const roleInputs = agents.map((agent) => {
      const input = el('input');
      input.type = 'checkbox';
      return { input, name: agent.name, provider: agent.provider };
    });
    const roles = el('div', 'feature-roles');
    let retainedRoles = [];
    const error = el('div', 'dialog-error');
    const output = el('pre', 'feature-output');
    const diff = button('secondary-button', '', t('Diff ile aç'));
    diff.hidden = true;
    diff.onclick = () => {
      if (editorProject !== project) return;
      const result = results.get(command.value.trim());
      if (!result) return;
      $('dialog').close();
      editorVisible = true;
      renderGlobal();
      inspector.select('diff');
      const panel = $('diff-build');
      panel.querySelector('summary').textContent = `${command.value.trim()} · ${buildStatus(result)}`;
      panel.querySelector('pre').textContent = [result.stdout, result.stderr].filter(Boolean).join('\n\n');
      panel.open = true;
    };
    const save = button('secondary-button', '', t('Kaydet'));
    const remove = button('secondary-button', '', t('Sil'));
    const action = button('button-primary', '', t(template ? 'Şablonu uygula' : 'Komutu çalıştır'));
    const results = commandResults.get(project) ?? new Map();
    commandResults.set(project, results);
    const showResult = () => {
      const result = results.get(command.value.trim());
      output.hidden = !result;
      diff.hidden = !result || template;
      if (result) output.textContent = [buildStatus(result), result.stdout, result.stderr].filter(Boolean).join('\n\n');
    };
    const load = (entry) => {
      name.value = entry?.name ?? '';
      command.value = entry?.command ?? '';
      prompt.value = entry?.prompt ?? '';
      const remaining = [...(entry?.roles ?? [])];
      for (const role of roleInputs) {
        const index = remaining.findIndex((item) => item.name === role.name && item.provider === role.provider);
        role.input.checked = index !== -1;
        if (index !== -1) remaining.splice(index, 1);
      }
      retainedRoles = remaining.map((item) => {
        const input = el('input');
        input.type = 'checkbox';
        input.checked = true;
        return { ...item, input };
      });
      roles.replaceChildren(...[...roleInputs, ...retainedRoles].map((role) => el('label', '', role.input, role.name)));
      if (!template) showResult();
    };
    const labels = (selectedIndex = '') => {
      list.replaceChildren(option('', t('Yeni kayıt')), ...settings[kind].map((entry, index) => option(String(index), entry.name)));
      list.value = selectedIndex;
      load(settings[kind][selectedIndex]);
      remove.disabled = selectedIndex === '';
    };
    const update = async (entries, next) => {
      error.textContent = '';
      save.disabled = remove.disabled = true;
      try {
        const value = await request(query('tasks', { project }), { method: 'PUT', body: { ...settings, [kind]: entries } });
        Object.assign(settings, value);
        labels(next);
      } catch (problem) { error.textContent = problem.message; }
      finally { save.disabled = false; remove.disabled = list.value === ''; }
    };
    list.onchange = () => { load(settings[kind][list.value]); remove.disabled = list.value === ''; };
    command.oninput = showResult;
    const getRoles = () => [...roleInputs, ...retainedRoles].filter((role) => role.input.checked).map(({ name, provider }) => ({ name, provider }));
    save.onclick = () => {
      const entry = { name: name.value.trim(), command: command.value.trim(), ...(template && { prompt: prompt.value.trim(), roles: getRoles() }) };
      const entries = [...settings[kind]];
      const index = list.value === '' ? entries.length : Number(list.value);
      entries[index] = entry;
      void update(entries, String(index));
    };
    remove.onclick = () => void update(settings[kind].filter((_, index) => String(index) !== list.value), '');
    action.onclick = async () => {
      error.textContent = '';
      if (template) {
        const members = getRoles();
        if (!prompt.value.trim()) { error.textContent = t('Görev metnini gir.'); return; }
        if (agents.length + members.length > maxPanels) { error.textContent = t('Bu takımda şablon için yeterli ajan yeri yok.'); return; }
        const additions = members.map((role) => freshAgent(role.provider, project, role.name));
        agents.push(...additions);
        const target = additions[0] ?? selected() ?? freshAgent('codex', project);
        if (!agents.includes(target)) agents.push(target);
        if (additions.length > 1 && !busy.size) {
          viewMode = 'orchestrator';
          orchestration = { leaderId: target.id, workerIds: additions.slice(1).map((agent) => agent.id), jobs: [] };
        }
        $('dialog').close();
        renderAgents();
        selectAgent(target);
        setDraft(target, [target.draft.trim(), prompt.value.trim()].filter(Boolean).join('\n\n'));
        saveView(true);
        if (command.value.trim()) {
          toast(t('Şablon uygulandı. Test komutu çalıştırılmaya hazır.'));
          void taskDialog('commands', command.value.trim());
        }
        return;
      }
      const text = command.value.trim();
      if (!text) return;
      action.disabled = true;
      output.hidden = false;
      output.textContent = t('Komut çalışıyor…');
      try {
        const result = await request(query('tasks/run', { project }), { method: 'POST', body: { command: text } });
        results.delete(text);
        results.set(text, result);
        showResult();
        renderBuildResult();
        refreshTree();
        checkEditorChanges();
      } catch (problem) { error.textContent = problem.message; showResult(); }
      finally { action.disabled = false; }
    };
    labels();
    command.value = initialCommand;
    showResult();
    body.append(field(t('Kayıtlı öğe'), list), field(t('Ad'), name));
    if (template) {
      const examples = [
        ['Hata düzelt', 'Hatayı yeniden üret, kök nedenini bul, düzelt ve sonucu ilgili testle doğrula.'],
        ['PR incele', 'Değişiklikleri incele ve bulguları önem sırasına göre dosya ve satır bilgisiyle yaz.'],
      ];
      const starters = examples.map(([label, text]) => {
        const starter = button('secondary-button', '', t(label));
        starter.onclick = () => {
          labels();
          name.value = t(label);
          prompt.value = t(text);
        };
        return starter;
      });
      body.append(el('div', 'feature-roles', ...starters), field(t('Görev metni'), prompt), el('div', 'field', el('span', '', t('Ajan rolleri')), roles));
    }
    body.append(field(t('Komut'), command), error, el('div', 'dialog-actions', remove, save, diff, action), output);
  } catch (error) { body.textContent = error.message; }
}

function comparisonDialog() {
  const project = editorProject;
  openDialog(t('Model karşılaştır'), (body, close) => {
    const models = Object.keys(providers).flatMap((provider) => (providerCatalog(provider, project)?.models ?? []).map((model) => ({ provider, ...model })));
    const choices = el('select', '', ...models.map((model, index) => option(String(index), `${providers[model.provider].name} · ${model.name}`)));
    choices.multiple = true;
    choices.size = Math.min(8, Math.max(3, models.length));
    const prompt = el('textarea');
    prompt.rows = 4;
    prompt.maxLength = 60000;
    const code = el('input');
    code.type = 'checkbox';
    const compare = button('button-primary', '', t('Karşılaştır'));
    const error = el('div', 'dialog-error');
    const grid = el('div', 'comparison-grid');
    const statuses = { completed: 'Tamamlandı', failed: 'Başarısız', cancelled: 'Durduruldu' };
    const render = () => grid.replaceChildren(...comparison.filter((item) => item.project === project).map((item) => {
      const open = item.worktree && projectOf(item.worktree) ? button('secondary-button', '', t('Worktree’yi aç')) : null;
      if (open) open.onclick = () => { close(); void switchEditorProject(projectOf(item.worktree)); };
      const status = item.status === 'running' ? t('Çalışıyor…') :
        [t(statuses[item.status]), `${(item.duration / 1000).toFixed(2)} s`, item.cost != null && `USD ${item.cost}`].filter(Boolean).join(' · ');
      return el('section', 'comparison-result', el('strong', '', item.name), el('small', '', status), el('pre', 'feature-output', item.result ?? ''), open);
    }));
    compare.onclick = async () => {
      const picked = [...choices.selectedOptions].map((entry) => models[Number(entry.value)]);
      if (comparison.some((item) => item.status === 'running')) { error.textContent = t('Model karşılaştırması devam ediyor.'); return; }
      if (picked.length < 2 || picked.length + agents.length > maxPanels || !prompt.value.trim() || switchingProject) {
        error.textContent = t('En az iki model ve bir görev metni seç. Takımda yeterli boş panel olmalı.');
        return;
      }
      const text = prompt.value.trim();
      const isolated = code.checked;
      compare.disabled = true;
      const entries = [];
      try {
        for (const model of picked) {
          const working = isolated && !providers[model.provider].api ? await createWorktree(project, `${model.name} · ${t('Karşılaştırma')}`) : projectOf(project);
          const agent = freshAgent(model.provider, working.id, model.name.slice(0, 45));
          Object.assign(agent, { projectOverride: working.id !== project, model: model.id, modelName: model.name, effort: model.defaultEffort ?? '' });
          entries.push(agent);
        }
      } catch (problem) { error.textContent = problem.message; compare.disabled = false; return; }
      agents.push(...entries);
      viewMode = 'split';
      close();
      renderAgents();
      renderGlobal();
      selectAgent(entries[0]);
      const workspace = currentWorkspace();
      comparison = entries.map((agent) => ({ project, name: agent.name, worktree: agent.projectOverride ? agent.project : '', status: 'running' }));
      await Promise.all(entries.map(async (agent, index) => {
        const item = comparison[index];
        const started = performance.now();
        try { Object.assign(item, await submit(agent, { text, workspace, mode: isolated ? 'code' : 'plan' }) ?? { status: 'failed' }); }
        catch (problem) { Object.assign(item, { status: 'failed', result: problem.message }); }
        item.duration = performance.now() - started;
      }));
      if (editorProject === project && !$('dialog').open) comparisonDialog();
      else toast(t('Karşılaştırma tamamlandı.'));
    };
    render();
    body.append(field(t('Modeller'), choices), field(t('Görev metni'), prompt),
      el('label', 'feature-toggle', code, t('Kod ajanlarına ayrı Git worktree aç')), error, compare, grid);
  });
}

async function transitionWorkspace(change, keepRunning = false) {
  if (switchingProject) return;
  switchingProject = true;
  renderGlobal();
  try {
    const running = keepRunning ? [] : agents.flatMap((agent) => busy.has(agent.id) ? [[agent, busy.get(agent.id)]] : []);
    for (const [agent, run] of running) if (!run.stopRequested) void stopTurn(agent);
    const abortStreams = setTimeout(() => { for (const [, run] of running) run.stream.abort(); }, 7000);
    try {
      const drains = [...agents.map((agent) => agent.branchSwitching), ...running.flatMap(([, run]) => [run.settled, run.pendingSteer, ...run.jobs.map((job) => job.done)])];
      await Promise.allSettled(drains);
    } finally { clearTimeout(abortStreams); }
    if (!await saveView(true)) throw new Error(t('Çalışma görünümü kaydedilemedi'));
    await change();
    layouts.clear();
    $('orchestrator-select').replaceChildren();
    $('orchestration-monitor').replaceChildren();
    syncAgentProjects();
    renderAgents();
    if (!await saveView(true)) throw new Error(t('Çalışma görünümü kaydedilemedi'));
    void refreshOpenCodeCatalog(editorProject);
    return true;
  } catch (error) {
    toast(error.message);
  } finally {
    switchingProject = false;
    renderGlobal();
  }
}

function switchEditorProject(project, keepRunning) {
  if (!project || switchingProject) return;
  if (editorProject === project.id) {
    for (const agent of agents) agent.projectOverride = false;
    syncAgentProjects();
    renderAgents();
    renderGlobal();
    refreshTree();
    saveView(true);
    return;
  }
  if (keepRunning === undefined && agents.some((agent) => busy.has(agent.id))) {
    return openDialog(t('Projeyi değiştir'), (body, close) => {
      const stop = button('secondary-button', '', t('Durdur ve geç'));
      const keep = button('button-primary', '', t('Arka planda çalışır bırak'));
      stop.onclick = () => { close(); void switchEditorProject(project, false); };
      keep.onclick = () => { close(); void switchEditorProject(project, true); };
      body.append(el('p', '', t('{project} projesine geçiliyor.', { project: project.name })), el('div', 'dialog-actions', stop, keep));
    });
  }
  return transitionWorkspace(async () => {
    workspaceCache.set(editorProject, currentWorkspace());
    const incoming = workspaceCache.get(project.id) ?? readProjectWorkspace((await request(query('workspace', { project: project.id }))).workspace, project.id);
    editorProject = project.id;
    ({ agents, selectedId, viewMode, orchestration, messageQueues, teamId, teamList, teamCache, rightPanel } = incoming);
    $('tree-search').value = '';
    searchVersion++;
    fileSelection++;
    const file = incoming.activeFile || project.initialFile;
    const tab = (file && tabs.get(keyFor(editorProject, file))) || [...tabs.values()].findLast((item) => item.project === editorProject);
    setActiveTab(tab?.key || null);
    inspector.select(rightPanel, false);
    refreshTree();
    if (!tab && file) await openFile(editorProject, file, false);
  }, keepRunning);
}

function renderTeams() {
  const team = teamList.find((item) => item.id === teamId);
  const menu = $('team-menu');
  menu.replaceChildren(icon('folder'), el('span', '', teamName(team)));
  menu.title = t('Ajan ekipleri');
  menu.setAttribute('aria-label', menu.title);
  $('agent-list').hidden = !!team?.collapsed;
  $('team-folders').replaceChildren(...teamList.map((item) => {
    const active = item.id === teamId;
    const folder = button(`team-folder${active ? ' active' : ''}`, teamName(item),
      icon(active && !item.collapsed ? 'down' : 'right'), icon('folder'), el('span', '', teamName(item)));
    folder.setAttribute('aria-expanded', active && !item.collapsed);
    folder.onclick = () => {
      if (!active) { void switchTeam(item.id); return; }
      item.collapsed = !item.collapsed;
      renderTeams();
      $('team-folders').querySelector('.active')?.focus();
      saveView();
    };
    return folder;
  }));
  $('team-folders').inert = switchingProject;
}

async function switchTeam(next, { create, remove } = {}) {
  if (next === teamId || (!create && !teamList.some((item) => item.id === next))) return;
  const project = editorProject;
  const switched = await transitionWorkspace(async () => {
    const stored = teamCache.get(next) ?? readWorkspace(create ? null : (await request(query('team', { project: editorProject, team: next }))).team, editorProject);
    teamCache.set(teamId, { agents, selectedId, viewMode, orchestration, messageQueues });
    if (create) teamList.push(create);
    if (remove) {
      teamList = teamList.filter((item) => item.id !== remove);
      teamCache.delete(remove);
    }
    teamId = next;
    ({ agents, selectedId, viewMode, orchestration, messageQueues } = stored);
  });
  if (switched && remove) {
    try { await request(query('team', { project, team: remove }), { method: 'DELETE' }); }
    catch (error) { toast(error.message); }
  }
  return switched;
}

function teamMenu() {
  openPopover($('team-menu'), () => [
    el('div', 'popover-heading', t('Ajan ekipleri')),
    ...teamList.map((team) => menuButton('folder', teamName(team), () => switchTeam(team.id), { checked: team.id === teamId })),
    menuButton('plus', t('Yeni ekip'), () => teamDialog()),
    menuButton('draw', t('Ekibi düzenle'), () => teamDialog(teamList.find((team) => team.id === teamId))),
  ]);
}

function teamDialog(team) {
  openDialog(t(team ? 'Ekibi düzenle' : 'Yeni ekip'), (body, close) => {
    const form = el('form', 'team-form');
    const name = el('input');
    name.maxLength = 50;
    name.required = true;
    name.value = team ? teamName(team) : '';
    const apply = el('button', 'button-primary', t(team ? 'Kaydet' : 'Ekibi oluştur'));
    const remove = team ? button('secondary-button', '', t('Ekibi sil')) : null;
    if (remove) remove.onclick = () => {
      openDialog(t('Ekibi sil'), (dialogBody, dismiss) => {
        const cancel = button('secondary-button', '', t('Vazgeç'));
        cancel.onclick = () => { dismiss(); teamDialog(team); };
        const confirm = button('button-primary', '', t('Ekibi sil'));
        confirm.onclick = () => {
          dismiss();
          const fallback = teamList.find((item) => item.id !== team.id);
          const create = fallback ? undefined : { id: crypto.randomUUID(), name: '', collapsed: false };
          void switchTeam((fallback ?? create).id, { remove: team.id, create });
        };
        dialogBody.append(el('p', '', t('{team} ekibi ve sohbetleri silinecek.', { team: teamName(team) })), el('div', 'dialog-actions', cancel, confirm));
      });
    };
    form.append(field(t('Ekip adı'), name), el('div', 'dialog-actions', remove, apply));
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!name.value.trim()) return;
      close();
      if (team) { team.name = name.value.trim(); renderTeams(); saveView(true); }
      else {
        const group = { id: crypto.randomUUID(), name: name.value.trim(), collapsed: false };
        void switchTeam(group.id, { create: group });
      }
    };
    body.append(form);
  });
  $('dialog').querySelector('input').focus();
}

async function fetchFolder(project, directory, force = false) {
  const key = keyFor(project, directory);
  if (force || !treeCache.has(key)) {
    const nodes = await request(query('tree', { project, directory }));
    treeCache.set(key, nodes);
  }
  return treeCache.get(key);
}

async function refreshTree() {
  const project = editorProject;
  inspector?.refreshDiff();
  try {
    await fetchFolder(project, '', true);
    for (const key of [...expanded]) if (key.startsWith(`${project}:`)) {
      const directory = key.slice(project.length + 1);
      try { await fetchFolder(project, directory, true); }
      catch { expanded.delete(key); treeCache.delete(key); }
    }
    if (editorProject === project) renderTree();
  } catch (error) { if (editorProject === project) $('file-tree').replaceChildren(el('div', 'tree-empty', error.message)); }
}

async function openWorkspaceFile(project, file, action = 'open') {
  try { await request('file/open', { method: 'POST', body: { project, file, action } }); }
  catch (error) { toast(error.message); }
}

function visualizationLink(path, name, projectId) {
  const content = [icon('monitor'), el('span', '', name)];
  if (!fileActions) return el('span', 'visualization-link', ...content);
  const link = button('visualization-link', t('Görselleştirmeyi aç · {name}', { name }), ...content, icon('corner'));
  link.onclick = () => {
    const file = path.replaceAll('\\', '/');
    if (/^(?:[A-Za-z]:\/|\/)/.test(file)) {
      const compare = (value) => platform === 'win32' ? value.toLowerCase() : value;
      for (const project of [projectOf(projectId), ...projects].filter(Boolean)) {
        const root = `${project.root.replaceAll('\\', '/').replace(/\/+$/, '')}/`;
        if (compare(file).startsWith(compare(root))) return openWorkspaceFile(project.id, file.slice(root.length));
      }
      toast(t('Görselleştirmeyi açmak için dosyanın proje klasörünü ekle.'));
      return;
    }
    return openWorkspaceFile(projectId, file.replace(/^\.\//, ''));
  };
  return link;
}

function bindFileMenu(row, project, file) {
  if (!fileActions) return;
  row.oncontextmenu = (event) => {
    event.preventDefault();
    const point = event.button === 2 ? { x: event.clientX, y: event.clientY } : undefined;
    openPopover(row, () => [
      menuButton('corner', t('Varsayılan uygulamayla aç'), () => openWorkspaceFile(project, file)),
      menuButton('code', t('VS Code’da aç'), () => openWorkspaceFile(project, file, 'vscode')),
      menuButton('folder', t(platform === 'linux' ? 'Dosya yöneticisinde göster' : 'Dosya Gezgini’nde aç'), () => openWorkspaceFile(project, file, 'reveal')),
    ], 'file-menu', true, point);
  };
}

function renderTree() {
  const project = editorProject;
  const search = $('tree-search').value.trim();
  if (search) {
    clearTimeout(searchTimer);
    const version = ++searchVersion;
    searchTimer = setTimeout(async () => {
      try {
        const { files, truncated } = await request(query('files/search', { project, q: search }));
        if (version !== searchVersion || $('tree-search').value.trim() !== search || project !== editorProject) return;
        const rows = files.map((file) => {
          const row = button('tree-row search-file', file, fileIcon(file), el('span', 'tree-name', file));
          row.onclick = () => openFile(project, file);
          bindFileMenu(row, project, file);
          return row;
        });
        if (truncated) rows.push(el('div', 'tree-empty', t('Aramayı daraltarak daha fazla sonuç bulabilirsin.')));
        $('file-tree').replaceChildren(...(rows.length ? rows : [el('div', 'tree-empty', t('Eşleşen dosya bulunamadı.'))]));
      } catch (error) { if (version === searchVersion) $('file-tree').replaceChildren(el('div', 'tree-empty', error.message)); }
    }, 170);
    return;
  }
  searchVersion++;
  const children = [];
  function group(directory, level) {
    if (level > 28) return;
    for (const item of treeCache.get(keyFor(project, directory)) ?? []) {
      const key = keyFor(project, item.file);
      const isOpen = expanded.has(key);
      const row = button(`tree-row ${activeFile === key ? 'active' : ''}`, item.file,
        el('span', 'chev', item.folder ? icon(isOpen ? 'down' : 'right') : null), item.folder ? el('span', 'file-icon', icon('folder')) : fileIcon(item.file), el('span', 'tree-name', item.name));
      row.style.setProperty('--level', level);
      if (item.folder) row.setAttribute('aria-expanded', isOpen);
      bindFileMenu(row, project, item.file);
      row.onclick = async () => {
        if (!item.folder) {
          if (await openFile(project, item.file)) $('app').classList.remove('sidebar-open');
          return;
        }
        if (expanded.has(key)) expanded.delete(key);
        else {
          try { await fetchFolder(project, item.file); expanded.add(key); }
          catch (error) { toast(error.message); }
        }
        if (editorProject === project) renderTree();
      };
      children.push(row);
      if (item.folder && isOpen) group(item.file, level + 1);
    }
  }
  group('', 0);
  $('file-tree').replaceChildren(...(children.length ? children : [el('div', 'tree-empty', t('Bu klasörde dosya yok.'))]));
}

const editor = bindEditor({ input: $('code-input'), highlight: $('highlight'), gutter: $('line-numbers'), position: $('editor-position'), onInput(text) {
  const tab = openTab();
  if (!tab) return;
  const dirty = isDirty(tab);
  tab.text = text;
  if (dirty !== isDirty(tab)) renderEditorChrome();
} });

let fileSelection = 0;
async function openFile(project, file, reveal = true) {
  const key = keyFor(project, file);
  const selection = ++fileSelection;
  try {
    if (!tabs.has(key)) {
      const data = await request(query('file', { project, file }));
      if (!tabs.has(key)) tabs.set(key, { key, project, file, ...data, disk: data.text });
    }
    if (selection !== fileSelection || editorProject !== project) return false;
    if (reveal) { editorVisible = true; inspector?.select('editor'); }
    setActiveTab(key);
    renderGlobal();
    saveView();
    return true;
  } catch (error) { toast(error.message); return false; }
}

function setActiveTab(key) {
  const old = openTab();
  if (old) old.view = editor.view();
  activeFile = key;
  const tab = openTab();
  if (tab) editor.set(tab.text, tab.file, tab.view);
  renderEditorChrome();
  renderTree();
  for (const agent of agents) updateAgentControls(agent);
}

let displayedPreview;
function updateFileView(tab) {
  const format = previewFormat(tab?.file);
  const showingPreview = !!(format && tab.preview);
  $('file-view-controls').hidden = !format;
  $('file-source-button').setAttribute('aria-pressed', !showingPreview);
  $('file-preview-button').setAttribute('aria-pressed', showingPreview);
  $('code-editor').hidden = !tab || showingPreview;
  const preview = $('file-preview');
  preview.hidden = !showingPreview;
  if (!showingPreview) {
    if (displayedPreview) preview.replaceChildren();
    displayedPreview = undefined;
    return;
  }
  const locale = getLocale();
  if (displayedPreview?.tab === tab && displayedPreview.text === tab.text && displayedPreview.locale === locale) return;
  preview.replaceChildren(renderFilePreview(format, tab.text));
  preview.scrollTop = 0;
  displayedPreview = { tab, text: tab.text, locale };
}

for (const [id, enabled] of [['file-source-button', false], ['file-preview-button', true]]) {
  $(id).onclick = () => {
    const tab = openTab();
    if (!previewFormat(tab?.file)) return;
    tab.preview = enabled;
    updateFileView(tab);
  };
}

function renderEditorChrome() {
  const current = openTab();
  $('editor-tabs').replaceChildren(...[...tabs.values()].filter((tab) => tab.project === editorProject).map((tab) => {
    const open = button('tab-open', tab.file, fileIcon(tab.file), el('span', 'tab-name', filename(tab.file)));
    open.setAttribute('role', 'tab');
    open.setAttribute('aria-selected', tab.key === activeFile);
    open.onclick = () => { setActiveTab(tab.key); saveView(); };
    const close = button('tab-close', t('{file} dosyasını kapat', { file: filename(tab.file) }), isDirty(tab) ? el('span', 'dirty-dot') : icon('x'));
    close.onclick = () => closeTab(tab);
    return el('div', `editor-tab ${tab.key === activeFile ? 'selected' : ''}`, open, close);
  }));
  $('save').disabled = !isDirty(current) || !!current?.saving;
  $('file-reload').disabled = !current || !!current.saving;
  updateFileView(current);
  $('editor-empty').hidden = !!current;
  $('breadcrumbs').hidden = !current;
  const crumb = [];
  if (current) for (const [index, segment] of current.file.split('/').entries()) {
    if (index) crumb.push(icon('right'));
    crumb.push(el('span', '', segment));
  }
  $('breadcrumbs').replaceChildren(...crumb);
  $('editor-eol').textContent = current?.eol || 'LF';
  $('editor-language').textContent = t(language(current?.file));
  $('editor-notice').hidden = !current?.conflict;
  $('editor-notice').textContent = t(current?.conflict || '');
  if (!current) $('editor-position').textContent = '—';
}

function closeTab(tab) {
  const remove = () => {
    tabs.delete(tab.key);
    if (activeFile === tab.key) setActiveTab([...tabs.values()].findLast((item) => item.project === editorProject)?.key || null);
    else renderEditorChrome();
    saveView();
  };
  if (!isDirty(tab)) { remove(); return; }
  confirmDiscard(t('{file} dosyasındaki değişiklikler kaydedilmedi.', { file: filename(tab.file) }), t('Değişiklikleri at ve kapat'), remove);
}

function confirmDiscard(message, label, action) {
  openDialog(t('Kaydedilmemiş değişiklikler'), (body, close) => {
    body.append(el('p', '', message));
    const cancel = button('secondary-button', '', t('Vazgeç'));
    cancel.onclick = close;
    const confirm = button('button-primary', '', label);
    confirm.onclick = () => { close(); action(); };
    body.append(el('div', 'dialog-actions', cancel, confirm));
  });
}

async function saveFile() {
  const tab = openTab();
  if (!isDirty(tab) || tab.saving) return;
  tab.saving = true;
  const text = tab.text;
  renderEditorChrome();
  try {
    const result = await request('file', { method: 'PUT', body: { project: tab.project, file: tab.file, text, revision: tab.revision } });
    Object.assign(tab, result, { disk: text, conflict: '' });
    inspector?.refreshDiff();
    toast(t('{file} kaydedildi.', { file: filename(tab.file) }));
  } catch (error) {
    if (error.status === 409) tab.conflict = error.message;
    toast(error.message);
  } finally { tab.saving = false; renderEditorChrome(); }
}

async function reloadFile(tab) {
  try {
    const data = await request(query('file', { project: tab.project, file: tab.file }));
    Object.assign(tab, data, { disk: data.text, conflict: '' });
    if (openTab() === tab) editor.set(tab.text, tab.file, editor.view());
    renderEditorChrome();
  } catch (error) { toast(error.message); }
}

async function checkEditorChanges() {
  const project = editorProject;
  await Promise.all([...tabs.values()].filter((tab) => tab.project === project && !tab.saving).map(async (tab) => {
    const revision = tab.revision;
    try {
      const data = await request(query('file', { project: tab.project, file: tab.file }));
      if (tab.saving || tab.revision !== revision || data.revision === revision) return;
      if (isDirty(tab)) tab.conflict = 'Dosya diskte değişti. Kendi düzenlemeni kopyalayıp dosyayı yeniden yükle.';
      else {
        Object.assign(tab, data, { disk: data.text, conflict: '' });
        if (openTab() === tab) editor.set(tab.text, tab.file, editor.view());
      }
      renderEditorChrome();
    } catch (error) {
      if (error.status === 404 && tabs.has(tab.key)) { tab.conflict = 'Dosya diskte bulunamadı.'; renderEditorChrome(); }
    }
  }));
}

function newFileDialog() {
  const project = editorProject;
  openDialog(t('Yeni dosya'), (body, close) => {
    const form = el('form', 'dialog-body');
    form.style.padding = '0';
    const input = el('input');
    input.placeholder = t('src/yeni-dosya.js');
    input.required = true;
    const error = el('span', 'dialog-error');
    const create = el('button', 'button-primary', t('Oluştur'));
    form.onsubmit = async (event) => {
      event.preventDefault();
      create.disabled = true;
      try {
        const { file } = await request('file', { method: 'POST', body: { project, file: input.value.trim().replaceAll('\\', '/') } });
        const parts = file.split('/');
        for (let i = 1; i < parts.length; i++) expanded.add(keyFor(project, parts.slice(0, i).join('/')));
        close();
        await refreshTree();
        await openFile(project, file);
        $('code-input').focus();
      } catch (problem) { error.textContent = problem.message; }
      finally { create.disabled = false; }
    };
    form.append(field(t('Projeye göre dosya yolu'), input), error, el('div', 'dialog-actions', create));
    body.append(form);
  });
}

function bindApp() {
  for (const node of document.querySelectorAll('[data-icon]')) node.prepend(icon(node.dataset.icon));
  $('workspace-button').onclick = projectMenu;
  $('team-menu').onclick = teamMenu;
  $('add-project').onclick = () => projectDialog();
  $('connections').onclick = connectionsDialog;
  $('settings').onclick = appearanceDialog;
  $('add-agent').onclick = $('sidebar-add-agent').onclick = () => agentDialog();
  $('save').onclick = saveFile;
  $('tree-refresh').onclick = () => { refreshTree(); checkEditorChanges(); };
  $('tree-search').oninput = renderTree;
  $('file-reload').onclick = () => {
    const tab = openTab();
    if (!tab) return;
    if (isDirty(tab)) confirmDiscard(t('{file} diskteki son haliyle açılacak.', { file: filename(tab.file) }), t('Diske dön'), () => reloadFile(tab));
    else reloadFile(tab);
  };
  $('new-file').onclick = newFileDialog;
  $('editor-toggle').onclick = () => { editorVisible = !editorVisible; renderGlobal(); saveView(); };
  $('sidebar-toggle').onclick = () => $('app').classList.toggle('sidebar-open');
  const view = (mode) => {
    if (!agents.length) return;
    viewMode = mode;
    if (mode === 'orchestrator') {
      if (!agentOf(orchestration.leaderId)) { chooseOrchestrator(selectedId); return; }
      selectedId = orchestration.leaderId;
    }
    renderGlobal();
    renderAgents();
    saveView();
  };
  $('view-single').onclick = () => view('single');
  $('view-split').onclick = () => view('split');
  $('view-orchestrator').onclick = () => view('orchestrator');
  $('orchestrator-select').onchange = () => chooseOrchestrator($('orchestrator-select').value);
  $('orchestrator-team').onclick = workerTeamDialog;
  document.addEventListener('pointerdown', (event) => {
    if (popAnchor && !popAnchor.contains(event.target) && !$('popover').contains(event.target)) closePopover();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && popAnchor) closePopover(true);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); saveFile(); }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f' && !$('dialog').open) {
      event.preventDefault();
      void conversationSearchDialog();
    }
  });
  window.addEventListener('resize', positionPopover);
  window.addEventListener('focus', checkEditorChanges);
  window.setInterval(() => {
    if (document.hidden) return;
    for (const [id, run] of busy) {
      const elapsed = layouts.get(id)?.transcript.querySelector('.activity-elapsed');
      if (elapsed && run.stageAt != null) elapsed.textContent = elapsedStage(run);
    }
  }, 1000);
  window.setInterval(() => { if (!document.hidden) checkEditorChanges(); }, 2500);
  window.addEventListener('beforeunload', (event) => {
    if ([...tabs.values()].some(isDirty) || busy.size || switchingProject || agents.some((agent) => agent.branchSwitching)) { event.preventDefault(); event.returnValue = ''; }
  });
  const grip = $('resizer');
  function resize(value) {
    width = Math.min(65, Math.max(23, value));
    $('app').style.setProperty('--editor-width', `${width}%`);
    grip.setAttribute('aria-valuenow', Math.round(width));
  }
  grip.setAttribute('aria-valuemin', 23);
  grip.setAttribute('aria-valuemax', 65);
  grip.addEventListener('pointerdown', (event) => { grip.setPointerCapture(event.pointerId); grip.classList.add('dragging'); });
  grip.addEventListener('pointermove', (event) => { if (grip.hasPointerCapture(event.pointerId)) resize(100 * (innerWidth - event.clientX) / innerWidth); });
  grip.addEventListener('lostpointercapture', () => { grip.classList.remove('dragging'); saveView(); });
  grip.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    resize(width + (event.key === 'ArrowLeft' ? 2 : -2));
    saveView();
  });
}

async function init() {
  bindApp();
  inspector = bindInspector({ request, query, project: () => editorProject, changed(panel) { rightPanel = panel; saveView(); } });
  try {
    const state = await request('state');
    projects = state.projects;
    availableTools = state.tools || [];
    platform = state.platform;
    fileActions = !!state.fileActions;
    trayAvailable = state.trayAvailable === true;
    updateChecks = state.updateChecks === true;
    const view = state.view || {};
    setLocale(view.locale);
    localizePage();
    if (state.terminals) {
      $('terminal-toggle').hidden = false;
      terminalPanel = bindTerminal({ request, query, el, button, icon, option, toast });
    }
    if (Array.isArray(view.modelProfiles)) for (const [key, values] of view.modelProfiles) modelProfiles.set(key, values);
    if (['terminal', 'standard'].includes(view.appearance?.mode)) appearance.mode = view.appearance.mode;
    const savedPalettes = view.appearance?.palettes;
    appearance.hideBrand = view.appearance?.hideBrand === true;
    appearance.keepInTray = view.appearance?.keepInTray === true;
    appearance.scheme = ['light', 'dark', 'system'].includes(view.appearance?.scheme)
      ? view.appearance.scheme : savedPalettes?.[appearance.mode] === 'light' ? 'light' : savedPalettes ? 'dark' : 'system';
    for (const mode of ['terminal', 'standard']) {
      const palette = savedPalettes?.[mode];
      if (Object.hasOwn(palettes, palette)) appearance.palettes[mode] = palette;
      else if (palette === 'light') appearance.palettes[mode] = 'dark';
    }
    editorProject = projectOf(view.editorProject)?.id || projects[0].id;
    ({ agents, selectedId, viewMode, orchestration, messageQueues, teamId, teamList, teamCache, rightPanel } = readProjectWorkspace(view, editorProject));
    if (!Array.isArray(view.agents) && editorProject === 'demo') {
      agents.push(freshAgent('codex', editorProject), freshAgent('claude', editorProject));
      selectedId = agents[0].id;
    }
    syncAgentProjects();
    editorVisible = view.editorVisible ?? editorVisible;
    width = Math.min(65, Math.max(23, view.width || width));
    $('resizer').setAttribute('aria-valuenow', Math.round(width));
    renderGlobal();
    renderAgents();
    inspector.setup(rightPanel, state.preview);
    const firstFile = view.activeFile || projectOf(editorProject)?.initialFile;
    if (firstFile) {
      const dirs = firstFile.split('/').slice(0, -1);
      dirs.forEach((_, index) => expanded.add(keyFor(editorProject, dirs.slice(0, index + 1).join('/'))));
  $('council-board').onclick = councilDialog;
    }
    refreshTree();
    refreshCatalogs();
    if (firstFile) await openFile(editorProject, firstFile, false);
  } catch (error) {
    $('agent-grid').replaceChildren(el('div', 'welcome', el('h2', '', t('Konsey açılamadı')), el('p', '', error.message)));
  }
}

systemDarkTheme.addEventListener('change', () => { if (appearance.scheme === 'system') applyAppearance(); });
init();
