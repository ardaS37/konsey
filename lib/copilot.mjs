import { cli, Rpc } from './process.mjs';
import { translate } from '../ui/i18n.js';

const effortLevels = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
const config = (options, name) => options.find((option) => option.id === name || option.category === name);
const choices = (option) => (option?.options ?? []).flatMap((entry) => entry.options ?? [entry]);
const reasoningOption = (options) => options.option('reasoning_effort') ?? options.option('thought_level');

function connect(cwd, handlers, flags = []) {
  return new Rpc(cli('copilot', ['--acp', '--stdio', '--no-auto-update', ...flags], cwd), { versioned: true, ...handlers });
}

async function initialize(rpc) {
  const result = await rpc.request('initialize', { protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'konsey', title: 'Konsey', version: '0.2.0' } });
  if (result.protocolVersion !== 1) throw new Error('GitHub Copilot ACP sürümü desteklenmiyor.');
  return result;
}

function sessionOptions(rpc, session, sessionId) {
  let options = session.configOptions ?? [];
  return {
    option: (name) => config(options, name),
    async select(option, value) {
      if (option.currentValue === value) return;
      const result = await rpc.request('session/set_config_option', { sessionId, configId: option.id, value });
      options = result.configOptions ?? options;
    },
  };
}

function modelChoices(session) {
  const model = config(session.configOptions ?? [], 'model');
  const current = model?.currentValue ?? session.models?.currentModelId;
  const entries = model ? choices(model) : (session.models?.availableModels ?? []).map(({ modelId, ...entry }) => ({ ...entry, value: modelId }));
  const models = new Map();
  for (const entry of entries) {
    if (typeof entry.value !== 'string' || !entry.value || models.has(entry.value)) continue;
    models.set(entry.value, { id: entry.value, name: entry.name || entry.value, isDefault: entry.value === current, supportsAutoMode: false });
  }
  return [...models.values()];
}

async function selectModel(rpc, session, sessionId, options, model) {
  if (!model) return;
  const option = options.option('model');
  if (option) await options.select(option, model);
  else if (session.models?.currentModelId !== model) await rpc.request('session/set_model', { sessionId, modelId: model });
}

export async function getCopilotCatalog(cwd, model) {
  const rpc = connect(cwd);
  let session, capabilities;
  try {
    const info = await initialize(rpc);
    capabilities = info.agentCapabilities?.sessionCapabilities;
    session = await rpc.request('session/new', { cwd, mcpServers: [] }, 15_000);
    const models = modelChoices(session);
    const options = sessionOptions(rpc, session, session.sessionId);
    const selected = models.find((entry) => model ? entry.id === model : entry.isDefault);
    if (selected) {
      await selectModel(rpc, session, session.sessionId, options, model);
      selected.efforts = choices(reasoningOption(options)).map(({ value }) => value).filter((value) => effortLevels.includes(value));
    }
    return { status: models.length ? 'ready' : info.authMethods?.length ? 'login' : 'unknown', models, source: 'cli' };
  } finally {
    if (session?.sessionId && capabilities?.close) await rpc.request('session/close', { sessionId: session.sessionId }, 1500).catch(() => {});
    rpc.stop();
  }
}

export async function runCopilot({ cwd, prompt, model, effort, mode, resume, emit, ask, signal, settings, mcpUrl, image, photos, goal, locale }) {
  if (signal.aborted) return 'cancelled';
  let sessionId, stopping, stage;
  const setStage = (next) => { if (next !== stage) { stage = next; emit('stage', { stage }); } };
  const plan = mode === 'plan';
  const full = !plan && settings.permissions === 'full';
  setStage('connecting');
  const flags = plan ? ['--available-tools=view,glob,grep', '--disable-builtin-mcps'] : full ? ['--allow-all'] : [];
  const rpc = connect(cwd, {
    locale,
    onMessage({ method, params }) {
      if (method !== 'session/update' || !sessionId || params?.sessionId !== sessionId || !params.update) return;
      const update = params.update;
      switch (update.sessionUpdate) {
        case 'agent_message_chunk':
          if (update.content?.type === 'text') emit('text', { text: update.content.text, ...(plan ? { channel: 'plan' } : {}) });
          break;
        case 'agent_thought_chunk': setStage('thinking'); break;
        case 'plan':
          if (Array.isArray(update.entries)) emit('plan', { steps: update.entries.map(({ content, status }) => ({ step: content, status: status === 'in_progress' ? 'inProgress' : status })) });
          break;
        case 'tool_call': emit('activity', { text: update.title }); break;
        case 'tool_call_update':
          if (update.status === 'completed') emit('activity', { refresh: !plan });
          break;
        case 'usage_update':
          if (Number.isFinite(update.used) && update.used >= 0) emit('context', { used: update.used, capacity: Number.isFinite(update.size) && update.size > 0 ? update.size : null });
          if (update.cost?.currency === 'USD' && Number.isFinite(update.cost.amount) && update.cost.amount >= 0) emit('cost', { amount: update.cost.amount, currency: 'USD' });
          break;
      }
    },
    async onRequest({ method, params }) {
      if (method !== 'session/request_permission') throw new Error('Bu ACP isteği desteklenmiyor.');
      const cancelled = { outcome: { outcome: 'cancelled' } };
      if (signal.aborted || !sessionId || params?.sessionId !== sessionId) return cancelled;
      const options = params.options ?? [];
      const once = options.find((option) => option.kind === 'allow_once');
      const always = options.find((option) => option.kind === 'allow_always');
      const deny = options.find((option) => option.kind === 'reject_once');
      const tool = params.toolCall;
      const allowed = !plan && (once || always) && await ask({ kind: 'approval', title: tool?.title || 'GitHub Copilot araç izni',
        detail: tool?.rawInput ? JSON.stringify(tool.rawInput, null, 2).slice(0, 4000) : '', once: !!once,
        ...(always ? { always: { scope: 'GitHub Copilot izin kuralı · {rule}', rule: always.name } } : {}) });
      const selected = allowed === 'always' ? always : allowed === true ? once : deny;
      return !signal.aborted && selected ? { outcome: { outcome: 'selected', optionId: selected.optionId } } : cancelled;
    },
  }, flags);
  const stop = () => {
    if (sessionId) rpc.send({ method: 'session/cancel', params: { sessionId } });
    stopping = setTimeout(() => rpc.stop(), 1000);
  };
  signal.addEventListener('abort', stop, { once: true });
  try {
    const info = await initialize(rpc);
    if (signal.aborted) return 'cancelled';
    const mcpServers = plan ? [] : (settings.externalMcp ?? []).map((server) => server.transport === 'http'
      ? { type: 'http', name: server.name, url: server.url, headers: [] }
      : { type: 'stdio', name: server.name, command: server.command, args: server.args, env: [] });
    if (mcpUrl && !plan) mcpServers.push({ type: 'http', name: 'tezgah', url: mcpUrl, headers: [] });
    setStage(resume ? 'resuming' : 'opening');
    const session = resume
      ? await rpc.request('session/load', { sessionId: resume, cwd, mcpServers })
      : await rpc.request('session/new', { cwd, mcpServers });
    sessionId = session.sessionId || resume;
    if (!sessionId) throw new Error('GitHub Copilot oturumu oluşturulamadı.');
    if (signal.aborted) return 'cancelled';
    if (!modelChoices(session).length && info.authMethods?.length) throw new Error('Not logged in');
    setStage('configuring');
    const options = sessionOptions(rpc, session, sessionId);
    const modeOption = options.option('mode');
    const modeNames = plan ? ['plan'] : ['agent', 'default'];
    const modes = modeOption ? choices(modeOption) : (session.modes?.availableModes ?? []).map(({ id }) => ({ value: id }));
    const picked = modes.find(({ value }) => modeNames.includes(value.split('#').at(-1)))?.value;
    if (picked && modeOption) await options.select(modeOption, picked);
    else if (picked && session.modes?.currentModeId !== picked) await rpc.request('session/set_mode', { sessionId, modeId: picked });
    const permission = options.option('allow_all');
    if (permission && !full) await options.select(permission, 'off');
    await selectModel(rpc, session, sessionId, options, model);
    if (effort) {
      const option = reasoningOption(options);
      if (!option || !choices(option).some(({ value }) => value === effort)) throw new Error('Bu GitHub Copilot modeli seçilen düşünme seviyesini sunmuyor.');
      await options.select(option, effort);
    }
    const visuals = [...(image ? [{ mimeType: 'image/png', data: image }] : []), ...(photos ?? [])];
    if (visuals.length && info.agentCapabilities?.promptCapabilities?.image !== true) throw new Error('Bu model görsel kabul etmiyor.');
    const text = goal ? translate(locale, 'Görev hedefi: {goal}\n\n{prompt}', { goal, prompt }) : prompt;
    const content = [{ type: 'text', text }, ...visuals.map(({ mimeType, data }) => ({ type: 'image', mimeType, data }))];
    if (signal.aborted) return 'cancelled';
    emit('resume', { id: sessionId });
    setStage('waiting');
    const result = await rpc.request('session/prompt', { sessionId, prompt: content }, 0);
    if (signal.aborted || result.stopReason === 'cancelled') return 'cancelled';
    if (result.stopReason === 'refusal') throw new Error('GitHub Copilot isteği reddetti.');
    return 'completed';
  } finally {
    signal.removeEventListener('abort', stop);
    clearTimeout(stopping);
    rpc.stop();
  }
}
