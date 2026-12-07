import { cli, Rpc } from './process.mjs';
import { translate } from '../ui/i18n.js';

const optionFor = (options, name) => options?.find((option) => option.id === name || option.category === name ||
  (name === 'effort' && (option.category === 'thought_level' || option.id === 'reasoning_effort')));
const choices = (option) => (option?.options ?? []).flatMap((entry) => entry.options ?? [entry]);
const offer = (option, value) => choices(option).some((entry) => entry.value === value);

function nativeMode(adapter, mode, permissions, current, modes) {
  const modeName = (value) => value?.split('#').at(-1);
  const defaults = ['default', 'agent', 'build', 'normal'];
  const names = mode === 'plan' ? ['plan'] : permissions === 'auto' ? ['auto', ...defaults]
    : permissions === 'full' ? ['bypassPermissions', 'yolo', ...defaults] : defaults;
  const value = names.map((name) => modes.find((value) => modeName(value) === name)).find(Boolean);
  if (value) return value;
  if (adapter.cli === 'grok' && !modes.length) return names[0];
  if (mode === 'plan' && modeName(current) !== 'plan') throw new Error('Bu yerel sağlayıcı Plan modunu sunmuyor.');
  if (modeName(current) === 'plan' && mode === 'code') throw new Error('Sağlayıcı kod moduna geçemedi.');
  return '';
}

function connection(cwd, launch, handlers) {
  return new Rpc(cli(launch?.adapter?.cli || 'opencode', launch?.adapter?.args || ['acp'], cwd, launch), { versioned: true, ...handlers });
}

async function initialize(rpc, adapter) {
  const result = await rpc.request('initialize', {
    protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'konsey', title: 'Konsey', version: '0.2.0' },
  });
  if (result.protocolVersion !== 1) throw new Error(adapter ? 'Sağlayıcının ACP sürümü desteklenmiyor.' : 'OpenCode ACP sürümü desteklenmiyor.');
  return result.agentCapabilities;
}

function catalogModels(session) {
  const model = optionFor(session.configOptions, 'model');
  const current = model?.currentValue ?? session.models?.currentModelId;
  const entries = model ? choices(model) : (session.models?.availableModels ?? []).map(({ modelId, name }) => ({ value: modelId, name }));
  const models = new Map(entries.filter((entry) => typeof entry.value === 'string').map((entry) => [entry.value, { id: entry.value, name: entry.name || entry.value, efforts: [], isDefault: entry.value === current }]));
  for (const [id, entry] of models) {
    const match = id.match(/^(.*)[/#]([a-z0-9_-]+)$/i);
    const base = match && models.get(match[1]);
    if (!base) continue;
    if (!base.efforts.includes(match[2])) base.efforts.push(match[2]);
    if (entry.isDefault) Object.assign(base, { isDefault: true, defaultEffort: match[2] });
    models.delete(id);
  }
  const selected = [...models.values()].find((entry) => entry.isDefault);
  if (selected) {
    const effort = optionFor(session.configOptions, 'effort');
    selected.efforts = [...new Set([...selected.efforts, ...choices(effort).map((entry) => entry.value).filter((value) => typeof value === 'string' && value !== 'default')])];
    if (effort?.currentValue && effort.currentValue !== 'default') selected.defaultEffort = effort.currentValue;
  }
  return [...models.values()];
}

export async function getOpenCodeCatalog(cwd, launch) {
  const rpc = connection(cwd, launch);
  try {
    const capabilities = await initialize(rpc, launch?.adapter);
    const session = await rpc.request('session/new', { cwd, mcpServers: [] }, 15_000);
    const models = catalogModels(session);
    if (session.sessionId && capabilities?.sessionCapabilities?.delete) {
      await rpc.request('session/delete', { sessionId: session.sessionId }, 2500).catch(() => {});
    } else if (session.sessionId && launch?.adapter && capabilities?.sessionCapabilities?.close) {
      await rpc.request('session/close', { sessionId: session.sessionId }, 2500).catch(() => {});
    }
    return { status: models.length ? 'ready' : 'login', models, source: 'cli' };
  } finally { rpc.stop(); }
}

export function redactOpenCode(message, launch) {
  let output = message;
  for (const secret of launch?.secrets ?? []) if (secret?.length >= 4) output = output.replaceAll(secret, '••••');
  return output;
}

export async function runOpenCode({ cwd, prompt, model, effort, mode, resume, emit, ask, signal, settings, mcpUrl, image, photos, goal, locale, launch }) {
  let sessionId, stopping;
  let stage;
  const children = new Map();
  const adapter = launch?.adapter;
  const setStage = (next) => { if (next !== stage) { stage = next; emit('stage', { stage }); } };
  const childFor = (meta) => {
    const child = meta?.['opencode/child-session'];
    if (!child || typeof child.id !== 'string' || child.id === sessionId) return null;
    if (!children.has(child.id)) {
      children.set(child.id, '');
      emit('nativeWorker', { id: child.id, name: child.title, status: 'running' });
    }
    return child.id;
  };
  setStage('connecting');
  const rpc = connection(cwd, launch, {
    locale,
    onMessage({ method, params }) {
      if (!sessionId || method !== 'session/update' || params.sessionId !== sessionId || !params.update) return;
      const update = params.update;
      const child = childFor(update._meta);
      if (child) {
        if (update.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text') {
          const result = (children.get(child) + update.content.text).slice(0, 360);
          if (result !== children.get(child)) { children.set(child, result); emit('nativeWorker', { id: child, result }); }
        }
        return;
      }
      if (update.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text') emit('text', { text: update.content.text });
      if (update.sessionUpdate === 'agent_thought_chunk') setStage('thinking');
      if (update.sessionUpdate === 'plan' && Array.isArray(update.entries)) emit('plan', { steps: update.entries.map(({ content, status }) => ({ step: content, status: status === 'in_progress' ? 'inProgress' : status })) });
      if (update.sessionUpdate === 'tool_call') emit('activity', { text: update.title, refresh: update.kind === 'edit' });
      if (update.sessionUpdate === 'tool_call_update' && update.status === 'completed') emit('activity', { refresh: true });
      if (update.sessionUpdate === 'usage_update') {
        if (Number.isFinite(update.used) && update.used >= 0) emit('context', { used: update.used, capacity: Number.isFinite(update.size) && update.size > 0 ? update.size : null });
        if (update.cost?.currency === 'USD' && Number.isFinite(update.cost.amount) && update.cost.amount >= 0) emit('cost', { amount: update.cost.amount, currency: 'USD' });
      }
    },
    async onRequest({ method, params }) {
      if (method !== 'session/request_permission') throw new Error('Bu ACP isteği desteklenmiyor.');
      if (signal.aborted) return { outcome: { outcome: 'cancelled' } };
      const tool = params.toolCall;
      const options = params.options ?? [];
      const once = options.find((option) => option.kind === 'allow_once');
      const always = options.find((option) => option.kind === 'allow_always');
      const reject = options.find((option) => option.kind === 'reject_once');
      const allowed = (once || always) && await ask({ kind: 'approval', title: tool?.title || (adapter?.name ? `${adapter.name} · ${translate(locale, 'Araç izni')}` : 'OpenCode araç izni'),
        detail: tool?.rawInput ? redactOpenCode(JSON.stringify(tool.rawInput, null, 2).slice(0, 4000), launch) : '', once: !!once,
        nativeId: childFor(tool?._meta), ...(always ? { always: { scope: adapter ? 'İzin kuralı · {rule}' : 'OpenCode izin kuralı · {rule}', rule: always.name } } : {}) });
      const selected = signal.aborted ? null : allowed === 'always' ? always : allowed === true ? once : reject;
      return { outcome: selected ? { outcome: 'selected', optionId: selected.optionId } : { outcome: 'cancelled' } };
    },
  });
  const stop = () => {
    if (sessionId) rpc.send({ method: 'session/cancel', params: { sessionId } });
    stopping = setTimeout(() => rpc.stop(), 1500);
  };
  signal.addEventListener('abort', stop, { once: true });
  try {
    if (signal.aborted) return 'cancelled';
    const capabilities = await initialize(rpc, adapter);
    const mcpServers = (settings.externalMcp ?? []).map((server) => server.transport === 'http'
      ? { type: 'http', name: server.name, url: server.url, headers: [] }
      : { ...(adapter ? { type: 'stdio' } : {}), name: server.name, command: server.command, args: server.args, env: [] });
    if (mcpUrl) mcpServers.push({ type: 'http', name: 'tezgah', url: mcpUrl, headers: [] });
    setStage(resume ? 'resuming' : 'opening');
    const session = resume
      ? await rpc.request(capabilities?.sessionCapabilities?.resume ? 'session/resume' : 'session/load', { sessionId: resume, cwd, mcpServers })
      : await rpc.request('session/new', { cwd, mcpServers });
    sessionId = session.sessionId || resume;
    if (!sessionId) throw new Error(adapter ? 'Sağlayıcı oturumu oluşturulamadı.' : 'OpenCode oturumu oluşturulamadı.');
    if (signal.aborted) return 'cancelled';
    emit('resume', { id: sessionId });
    setStage('configuring');
    let configs = session.configOptions ?? [];
    const setOption = async (config, value) => {
      if (config.currentValue === value) return;
      const result = await rpc.request('session/set_config_option', { sessionId, configId: config.id, value });
      configs = result.configOptions ?? configs;
    };
    const modelOption = optionFor(configs, 'model');
    const variant = model && effort ? [`${model}/${effort}`, `${model}#${effort}`].find((id) => offer(modelOption, id)) : undefined;
    const legacyGrok = adapter?.cli === 'grok' && !modelOption;
    if (model) {
      if (modelOption) await setOption(modelOption, variant || model);
      else if (session.models?.currentModelId !== model || (legacyGrok && effort)) await rpc.request('session/set_model', { sessionId, modelId: model,
        ...(legacyGrok && effort ? { _meta: { reasoningEffort: effort } } : {}) });
    }
    const effortOption = optionFor(configs, 'effort');
    if (!variant && effortOption && (effort || offer(effortOption, 'default'))) await setOption(effortOption, effort || 'default');
    const modeOption = optionFor(configs, 'mode');
    const currentMode = modeOption?.currentValue ?? session.modes?.currentModeId;
    const modes = modeOption ? choices(modeOption).map(({ value }) => value) : session.modes?.availableModes?.map(({ id }) => id) ?? [];
    const requestedMode = adapter ? nativeMode(adapter, mode, settings.permissions, currentMode, modes) : mode === 'plan' ? 'plan' : currentMode === 'plan' ? 'build' : '';
    if (requestedMode) {
      if (modeOption) await setOption(modeOption, requestedMode);
      else if (currentMode !== requestedMode) await rpc.request('session/set_mode', { sessionId, modeId: requestedMode });
    }
    if (signal.aborted) return 'cancelled';
    const text = goal ? translate(locale, 'Görev hedefi: {goal}\n\n{prompt}', { goal, prompt }) : prompt;
    const content = [{ type: 'text', text }];
    if (image) content.push({ type: 'image', mimeType: 'image/png', data: image });
    for (const { mimeType, data } of photos ?? []) content.push({ type: 'image', mimeType, data });
    setStage('waiting');
    const result = await rpc.request('session/prompt', { sessionId, prompt: content }, 0);
    if (signal.aborted || result.stopReason === 'cancelled') return 'cancelled';
    if (result.stopReason === 'refusal') throw new Error(adapter ? 'Sağlayıcı isteği reddetti.' : 'OpenCode isteği reddetti.');
    return 'completed';
  } finally {
    signal.removeEventListener('abort', stop);
    clearTimeout(stopping);
    rpc.stop();
  }
}
