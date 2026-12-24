import { cli, collect, Rpc } from './process.mjs';
import { acpWorkers, claudeWorkers, codexWorkers } from './native-workers.mjs';
import { getOpenCodeCatalog, redactOpenCode, runOpenCode } from './opencode.mjs';
import { getCopilotCatalog, runCopilot } from './copilot.mjs';
import { apiCatalog, apiProviders, runApiProvider } from './api-providers.mjs';
import { nativeCatalog, nativeProviders, runNativeProvider } from './native-providers.mjs';
import { userQuestions } from './questions.mjs';
import { councilReadToolNames } from './council.mjs';
import { randomUUID } from 'node:crypto';
import { failure } from './workspaces.mjs';
import { translate } from '../ui/i18n.js';

export const providers = {
  codex: { name: 'Codex', cli: 'codex', login: 'codex login' },
  claude: { name: 'Claude Code', cli: 'claude', login: 'claude auth login' },
  antigravity: { name: 'Antigravity', cli: 'agy', login: 'agy' },
  opencode: { name: 'OpenCode', cli: 'opencode', login: 'opencode auth login' },
  copilot: { name: 'GitHub Copilot', cli: 'copilot', login: 'copilot login' },
  ...nativeProviders,
  ...apiProviders,
};

const client = { name: 'eksen_workbench', title: 'Konsey', version: '0.2.0' };
const reasoning = ['low', 'medium', 'high', 'xhigh', 'max'];
const claudeOpus56 = { id: 'claude-opus-5-6', name: 'Claude Opus 5.6', efforts: reasoning };
const catalogFallback = {
  codex: [{ id: '', name: 'Codex varsayılanı', efforts: reasoning.slice(0, 4), defaultEffort: 'medium' }],
  claude: [...['sonnet', 'opus', 'haiku', 'fable'].map((id) => ({
    id, name: `Claude ${id[0].toUpperCase()}${id.slice(1)}`, efforts: reasoning, isDefault: id === 'sonnet',
  })), claudeOpus56],
  antigravity: [
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', efforts: reasoning.slice(0, 4) },
    { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon', efforts: reasoning.slice(0, 3) },
    { id: 'gemini-4-neon', name: 'Gemini 4 Neon', efforts: reasoning.slice(0, 4) },
  ],
  opencode: [],
  copilot: [],
};

function codexConnection(cwd, launch, handlers, mcpUrl, mcpServers = [], questions = false) {
  const args = ['app-server', '--listen', 'stdio://'];
  if (launch?.credential) args.push('-c', 'cli_auth_credentials_store="ephemeral"');
  if (questions) args.push('-c', 'features.default_mode_request_user_input=true');
  if (mcpUrl) args.push('-c', `mcp_servers.tezgah.url=${JSON.stringify(mcpUrl)}`, '-c', 'mcp_servers.tezgah.required=true');
  for (const server of mcpServers) {
    const key = `mcp_servers.${server.name}`;
    if (server.transport === 'http') args.push('-c', `${key}.url=${JSON.stringify(server.url)}`);
    else args.push('-c', `${key}.command=${JSON.stringify(server.command)}`, '-c', `${key}.args=${JSON.stringify(server.args)}`);
  }
  return new Rpc(cli('codex', args, cwd, launch), handlers);
}

async function initializeCodex(rpc, launch) {
  await rpc.request('initialize', { clientInfo: client, capabilities: { experimentalApi: true } });
  rpc.send({ method: 'initialized' });
  if (launch?.credential?.kind === 'apiKey') {
    const login = await rpc.request('account/login/start', { type: 'apiKey', apiKey: launch.credential.key });
    if (login?.type !== 'apiKey') throw new Error('Codex API anahtarıyla bağlantı kurulamadı.');
  }
}

export async function installProviderPlugin(provider, cwd, reference) {
  if (provider === 'codex') {
    const [name, marketplace] = reference.split('@');
    const rpc = codexConnection(cwd);
    try {
      await initializeCodex(rpc);
      const catalog = await rpc.request('plugin/list', { cwds: [cwd] }, 25_000);
      const entry = catalog.marketplaces.find((item) => item.name === marketplace && item.plugins.some((plugin) => plugin.name === name));
      if (!entry) throw new Error('Eklenti belirtilen mağazada bulunamadı.');
      const result = await rpc.request('plugin/install', { pluginName: name,
        ...(entry.path ? { marketplacePath: entry.path } : { remoteMarketplaceName: entry.name }) }, 50_000);
      return { needsAuth: !!result.appsNeedingAuth?.length };
    } finally { rpc.stop(); }
  }
  const args = ['plugin', 'install', reference];
  if (provider === 'claude') args.push('--scope', 'local');
  const result = await collect(cli(providers[provider].cli, args, cwd), { timeout: 60_000 });
  if (result.code !== 0) throw new Error((result.stderr.trim() || result.stdout.trim()).slice(-1500) || 'Eklenti kurulamadı.');
  return {};
}

function codexWindows(bucket) {
  if (!bucket) return [];
  const id = bucket.limitId || 'codex';
  return ['primary', 'secondary'].flatMap((key) => {
    const window = bucket[key];
    if (!Number.isFinite(window?.usedPercent)) return [];
    return [{ id: `${id}:${key}`, scope: id === 'codex' ? '' : bucket.limitName || id,
      minutes: window.windowDurationMins, usedPercent: window.usedPercent, resetAt: window.resetsAt }];
  });
}

function claudeWindows(result) {
  return result.split(/\r?\n/).flatMap((line) => {
    const match = /^(Current session|Current week)(?: \(([^)]+)\))?:\s*(\d+(?:\.\d+)?)%\s+used(?:\s*·\s*resets\s+(.+))?$/i.exec(line.trim());
    if (!match) return [];
    const [, period, model, usedPercent, resetLabel] = match;
    const minutes = period.toLowerCase() === 'current session' ? 300 : 10080;
    const scope = model && model.toLowerCase() !== 'all models' ? model : '';
    return [{ id: `${minutes}:${scope}`, scope, minutes, usedPercent: Number(usedPercent), resetLabel }];
  });
}

async function readClaudeReport(command, cwd, { session, model, launch }) {
  const args = ['--print', '--verbose', '--output-format', 'stream-json', '--no-chrome', '--strict-mcp-config', '--no-session-persistence', '--permission-mode', 'plan'];
  if (session) args.push(`--resume=${session}`, '--fork-session');
  if (model) args.push(`--model=${model}`);
  const { stdout } = await collect(cli('claude', args, cwd, launch), { input: command, timeout: 10_000 });
  return stdout.split(/\r?\n/).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}

export async function getProviderUsage(provider, cwd, launch) {
  if (provider === 'codex') {
    const rpc = codexConnection(cwd, launch);
    try {
      await initializeCodex(rpc, launch);
      const report = await rpc.request('account/rateLimits/read', undefined, 8000);
      const groups = Object.values(report.rateLimitsByLimitId ?? {});
      return (groups.length ? groups : [report.rateLimits]).flatMap(codexWindows);
    } finally { rpc.stop(); }
  }
  if (provider === 'claude') {
    const events = await readClaudeReport('/usage', cwd, { launch });
    const limits = events.findLast((event) => event.usage_report)?.usage_report.rate_limits?.limits;
    if (Array.isArray(limits)) {
      return limits.flatMap((window) => {
        if (!Number.isFinite(window.percent)) return [];
        const minutes = window.kind === 'session' ? 300 : window.group === 'weekly' ? 10080 : null;
        const scope = [window.scope?.model?.display_name, window.scope?.surface?.display_name].filter(Boolean).join(' · ');
        const resetAt = Date.parse(window.resets_at);
        return [{ id: `${window.kind}:${scope}`, scope, minutes, usedPercent: window.percent, resetAt: Number.isFinite(resetAt) ? resetAt : null }];
      });
    }
    const result = events.findLast((event) => event.type === 'result' && event.subtype === 'success')?.result;
    if (typeof result === 'string') return claudeWindows(result);
  }
  return [];
}

export async function getClaudeContext(cwd, session, model, launch) {
  const events = await readClaudeReport('/context', cwd, { session, model, launch });
  const data = events.findLast((event) => event.context_usage)?.context_usage;
  if (!Number.isFinite(data?.total_tokens) || !Number.isFinite(data.raw_max_tokens) || data.total_tokens < 0 || data.raw_max_tokens <= 0) return null;
  return { used: data.total_tokens, capacity: data.raw_max_tokens };
}

function publishContext(emit, used, capacity) {
  if (!Number.isFinite(used) || used < 0) return;
  emit('context', { used, capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : null });
}

function reportStages(emit) {
  let previous;
  return (stage) => {
    if (stage === previous) return;
    previous = stage;
    emit('stage', { stage });
  };
}

function antigravityConnection(cwd, handlers, full = false, usesMcp = false, launch) {
  const args = ['acp', full ? '--dangerously-skip-permissions' : '--sandbox'];
  if (usesMcp) args.push('--process-per-session');
  return new Rpc(cli('agy', args, cwd, launch), { versioned: true, ...handlers });
}

async function initializeAntigravity(rpc, clientCapabilities = {}) {
  const result = await rpc.request('initialize', { protocolVersion: 1, clientCapabilities, clientInfo: client });
  if (result.protocolVersion !== 1) throw new Error('Antigravity ACP protokol sürümü desteklenmiyor.');
}

function acpOption(configs, category) {
  return configs.find((config) => config.category === category || config.id === category || (category === 'thought_level' && /effort|thinking/.test(config.id)));
}

function acpChoices(config) {
  return (config?.options ?? []).flatMap((option) => option.options ?? [option]);
}

function acpEffort(value) {
  const name = value.toLowerCase().replace(/[ -]+/g, '_');
  if (['extra', 'extra_high', 'very_high', 'x_high'].includes(name)) return 'xhigh';
  return name;
}

function parseAgyModels(stdout) {
  const models = new Map();
  for (const row of stdout.split(/\r?\n/)) {
    const match = row.trim().match(/^([\w.-]+)(?:\t+| {2,})(.+)$/);
    if (!match || !match[1].includes('-')) continue;
    const [, slug, display] = match;
    const suffix = slug.match(/-(low|medium|high|xhigh|max)$/);
    const id = suffix ? slug.slice(0, -suffix[0].length) : slug;
    const model = models.get(id) ?? { id, name: suffix ? display.replace(/\s+\([^()]+\)$/, '') : display, efforts: [] };
    if (suffix && !model.efforts.includes(suffix[1])) model.efforts.push(suffix[1]);
    models.set(id, model);
  }
  return [...models.values()].map((model) => ({ ...model, efforts: reasoning.filter((level) => model.efforts.includes(level)) }));
}

function statusError(error, provider) {
  const message = error.message ?? '';
  if (error.code === 'ENOENT') return { status: 'missing', hint: `${providers[provider].cli} bulunamadı.` };
  if (/authenticat|not logged in|login required|not signed in|sign in/i.test(message)) return { status: 'login', hint: 'CLI oturumu açılmalı.' };
  return { status: 'unknown', hint: 'Canlı sağlayıcı durumu doğrulanamadı.' };
}

async function claudeModels(cwd, launch) {
  const args = ['--print', '--verbose', '--input-format', 'stream-json', '--output-format', 'stream-json', '--no-chrome', '--strict-mcp-config'];
  const input = `${JSON.stringify({ type: 'control_request', request_id: 'tezgah-catalog', request: { subtype: 'initialize' } })}\n`;
  const result = await collect(cli('claude', args, cwd, launch), { input, timeout: 5500 });
  for (const line of result.stdout.split(/\r?\n/)) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event.type !== 'control_response' || event.response?.request_id !== 'tezgah-catalog') continue;
    return (event.response.response?.models ?? []).filter((entry) => typeof entry.value === 'string' && typeof entry.displayName === 'string').map((entry) => ({
      id: entry.value === 'default' ? '' : entry.value,
      name: entry.value === 'default' ? 'Claude varsayılanı' : `Claude ${entry.displayName.replace(/^Claude /i, '')}`,
      efforts: entry.supportsEffort === false ? [] : (entry.supportedEffortLevels ?? reasoning),
      supportsAutoMode: entry.supportsAutoMode,
      supportsFastMode: entry.supportsFastMode === true,
      isDefault: entry.value === 'default',
    }));
  }
  return [];
}

export async function getCatalog(provider, cwd, launch) {
  const fallback = catalogFallback[provider] ?? [];
  let rpc;
  try {
    if (provider === 'opencode') return await getOpenCodeCatalog(cwd, launch);
    if (provider === 'copilot') return await getCopilotCatalog(cwd, launch?.model);
    if (Object.hasOwn(nativeProviders, provider)) return await nativeCatalog(provider, cwd);
    if (Object.hasOwn(apiProviders, provider)) return await apiCatalog(provider, launch?.apiKey, launch?.endpoint);
    if (provider === 'codex') {
      rpc = codexConnection(cwd, launch);
      await initializeCodex(rpc, launch);
      const [catalog, account] = await Promise.all([
        rpc.request('model/list', { limit: 100, includeHidden: false }, 10_000),
        rpc.request('account/read', { refreshToken: false }, 5000).catch(() => null),
      ]);
      const models = catalog.data.filter((model) => !model.hidden).map((model) => ({
        id: model.model, name: model.displayName, isDefault: model.isDefault,
        efforts: model.supportedReasoningEfforts.map((effort) => effort.reasoningEffort), defaultEffort: model.defaultReasoningEffort,
        supportsVision: !model.inputModalities || model.inputModalities.includes('image'),
        supportsFastMode: !!(model.serviceTiers?.some((tier) => ['fast', 'priority'].includes(tier.id)) || model.additionalSpeedTiers?.includes('fast')),
      }));
      const status = account ? (account.account || !account.requiresOpenaiAuth ? 'ready' : 'login') : 'unknown';
      return { status, models: models.length ? models : fallback, source: models.length ? 'cli' : 'example' };
    }
    if (provider === 'claude') {
      const result = await collect(cli('claude', ['auth', 'status', '--json'], cwd, launch), { timeout: 7000 });
      let account;
      try { account = JSON.parse(result.stdout); } catch { account = null; }
      const models = await claudeModels(cwd, launch).catch(() => []);
      if (models.length && !models.some(({ id }) => id === claudeOpus56.id)) models.push(claudeOpus56);
      return { status: account?.loggedIn === true ? 'ready' : account?.loggedIn === false ? 'login' : 'unknown', models: models.length ? models : fallback, source: models.length ? 'cli' : 'aliases' };
    }
    const result = await collect(cli('agy', ['models'], cwd, launch), { timeout: 10_000 });
    const models = parseAgyModels(result.stdout);
    if (result.code === 0 && models.length) return { status: 'ready', models, source: 'cli' };
    throw new Error(/not logged into Antigravity|authentication required/i.test(`${result.stdout}\n${result.stderr}`) ? 'not logged in' : 'Model list unavailable');
  } catch (error) {
    const status = error.code === -32000 && Object.hasOwn(nativeProviders, provider) ? { status: 'login', hint: 'CLI oturumu açılmalı.' } : statusError(error, provider);
    return { ...status, models: fallback, source: provider === 'claude' ? 'aliases' : fallback.length ? 'example' : 'cli' };
  } finally { rpc?.stop(); }
}

function authError(provider, message, locale, credential) {
  const status = statusError(new Error(message), provider);
  if (credential && (status.status === 'login' || /unauthori[sz]ed|api.key.invalid|invalid.api.key|\b401\b/i.test(message))) {
    return translate(locale, '{provider} için kayıtlı anahtarı veya tokenı kontrol et.', { provider: providers[provider].name });
  }
  if (status.status === 'login') return translate(locale, 'Terminalde {command} ile oturum açıp tekrar dene.', { command: providers[provider].login });
  return message.slice(0, 1800);
}

export async function runAgent(context) {
  const runners = { codex: runCodex, claude: runClaude, antigravity: runAntigravity, opencode: runOpenCode, copilot: runCopilot };
  const runner = Object.hasOwn(apiProviders, context.provider) ? runApiProvider : Object.hasOwn(nativeProviders, context.provider) ? runNativeProvider : runners[context.provider];
  try { return await runner(context); }
  catch (error) {
    if (context.signal.aborted) return 'cancelled';
    if (error.code === 'ENOENT') throw new Error(translate(context.locale, '{command} çalıştırılabilir dosyası bulunamadı.', { command: providers[context.provider].cli }));
    if (error.code === -32000 && Object.hasOwn(nativeProviders, context.provider)) throw new Error(authError(context.provider, 'Authentication required', context.locale));
    const message = context.provider === 'opencode' ? redactOpenCode(error.message, context.launch) : error.message;
    throw new Error(authError(context.provider, message, context.locale, context.launch?.credential));
  }
}

function imagesFor(image, photos = []) {
  return image ? [{ mimeType: 'image/png', data: image }, ...photos] : photos;
}

function codexInput(text, image, photos) {
  return [{ type: 'text', text, text_elements: [] }, ...imagesFor(image, photos).map(({ mimeType, data }) => ({ type: 'image', url: `data:${mimeType};base64,${data}` }))];
}

async function runCodex({ cwd, prompt, model, effort, mode, resume, fork, fallbackHistory, emit, ask, setSteer, signal, settings, mcpUrl, image, photos, goal, resumeGoal, locale, launch }) {
  let threadId, turnId, lastFinishedTurn;
  let turnStarted = false;
  const stage = reportStages(emit);
  const nativeWorker = codexWorkers(emit);
  stage('connecting');
  let stopping;
  let awaitingContinuation;
  let goalStatus = '';
  let complete;
  const finished = new Promise((resolve) => { complete = resolve; });
  const seen = new Set();
  const questionWaits = new Map();
  const registerSteering = (expectedTurnId) => setSteer?.(({ text, image, photos, messageId }) => rpc.request('turn/steer', {
    threadId, expectedTurnId, clientUserMessageId: messageId, input: codexInput(text, image, photos),
  }, 6000));
  const rpc = codexConnection(cwd, launch, {
    locale,
    onMessage({ method, params }) {
      nativeWorker.observe(method, params, threadId);
      if (method === 'serverRequest/resolved') questionWaits.get(String(params?.requestId))?.abort();
      if (method === 'account/rateLimits/updated') {
        const windows = codexWindows(params.rateLimits);
        if (windows.length) emit('limits', { windows });
        return;
      }
      if (params?.threadId !== threadId) return;
      if (method === 'thread/tokenUsage/updated') publishContext(emit, params.tokenUsage?.last?.totalTokens, params.tokenUsage?.modelContextWindow);
      if (method === 'turn/started') {
        const continuing = !!awaitingContinuation;
        clearTimeout(awaitingContinuation);
        awaitingContinuation = undefined;
        turnId = params.turn.id;
        turnStarted = true;
        stage('waiting');
        registerSteering(turnId);
        if (continuing) emit('activity', { text: 'Codex hedef üzerinde çalışmaya devam ediyor' });
      }
      if (method.startsWith('item/reasoning/')) stage('thinking');
      if (method === 'thread/goal/updated') {
        goalStatus = params.goal.status;
        emit('goal', { status: goalStatus });
      }
      if (method === 'thread/goal/cleared') {
        goalStatus = '';
        emit('goal', { status: '' });
      }
      if (method === 'item/agentMessage/delta' || method === 'item/plan/delta') {
        seen.add(params.itemId);
        emit('text', { text: params.delta, channel: method === 'item/plan/delta' ? 'plan' : 'answer', id: params.itemId });
      }
      if (method === 'turn/plan/updated') emit('plan', { steps: params.plan });
      if (method === 'item/completed') {
        const item = params.item;
        if ((item.type === 'agentMessage' || item.type === 'plan') && !seen.has(item.id) && item.text) {
          emit('text', { text: item.text, channel: item.type === 'plan' ? 'plan' : 'answer', id: item.id });
        }
        if (item.type === 'fileChange') emit('activity', { text: item.changes.map((change) => change.path).join(', '), refresh: true });
      }
      if (method === 'item/started') {
        const item = params.item;
        if (item.type === 'commandExecution') emit('activity', { text: item.command });
        if (item.type === 'fileChange') emit('activity', { text: 'Dosyalar düzenleniyor' });
      }
      if (method === 'turn/completed') {
        lastFinishedTurn = params.turn.id;
        if (turnId === lastFinishedTurn) setSteer?.(null);
        if (params.turn.status === 'completed') emit('checkpoint', { threadId, lastTurnId: lastFinishedTurn });
        if (!goal || mode === 'plan' || goalStatus !== 'active' || params.turn.status !== 'completed' || signal.aborted) complete(params.turn);
        else awaitingContinuation = setTimeout(() => complete(params.turn), 1800);
      }
    },
    async onRequest({ id: requestId, method, params }) {
      const nativeId = nativeWorker.has(params?.threadId) ? params.threadId : undefined;
      if (method === 'item/commandExecution/requestApproval' || method === 'item/fileChange/requestApproval') {
        if (mode === 'plan' || signal.aborted || (params.availableDecisions && !params.availableDecisions.includes('accept'))) return { decision: 'decline' };
        const command = method === 'item/commandExecution/requestApproval';
        const offered = params.availableDecisions?.find((choice) => choice?.acceptWithExecpolicyAmendment);
        const proposed = offered?.acceptWithExecpolicyAmendment.execpolicy_amendment ?? params.proposedExecpolicyAmendment;
        const prefix = Array.isArray(proposed) ? proposed : proposed?.command;
        const always = command && (!params.kind || params.kind === 'command') && (!params.availableDecisions || offered) &&
          Array.isArray(prefix) && prefix.length > 0 && prefix.every((part) => typeof part === 'string');
        const allowed = await ask({ title: command ? 'Komut çalıştırma izni' : 'Dosya değiştirme izni', detail: params.command || params.reason || '', kind: 'approval', nativeId,
          ...(always ? { always: { scope: 'Codex komut kuralı · {rule}', rule: JSON.stringify(prefix) } } : {}) });
        if (allowed === 'always' && always && !signal.aborted) return { decision: { acceptWithExecpolicyAmendment: { execpolicy_amendment: proposed } } };
        return { decision: allowed === true ? 'accept' : 'decline' };
      }
      if (method === 'item/tool/requestUserInput') {
        const questions = userQuestions(params.questions);
        if (!questions.length || (params.threadId !== threadId && !nativeId)) return { answers: {} };
        const controller = new AbortController();
        questionWaits.set(String(requestId), controller);
        try {
          const answers = await ask({ kind: 'input', title: 'Codex bir yanıt bekliyor', questions, nativeId }, controller.signal);
          return { answers: Object.fromEntries(questions.filter(({ id }) => answers && Object.hasOwn(answers, id)).map(({ id, options }) => [id, {
            answers: answers[id].map((value) => options.some(({ label }) => label === value) ? value : `user_note: ${value}`),
          }])) };
        } finally { questionWaits.delete(String(requestId)); }
      }
      if (method === 'item/permissions/requestApproval') return { permissions: {}, scope: 'turn' };
      throw new Error('Bu ajan isteği desteklenmiyor.');
    },
  }, mcpUrl, settings.externalMcp, true);
  const stop = () => {
    if (turnId) {
      if (goalStatus === 'active') rpc.request('thread/goal/set', { threadId, status: 'paused' }, 2000).catch(() => {});
      rpc.request('turn/interrupt', { threadId, turnId }, 2000).catch(() => rpc.stop());
      stopping = setTimeout(() => rpc.stop(), 4000);
    } else rpc.stop();
  };
  signal.addEventListener('abort', stop, { once: true });
  try {
    if (signal.aborted) return 'cancelled';
    await initializeCodex(rpc, launch);
    stage(fork ? 'forking' : resume ? 'resuming' : 'opening');
    const full = mode === 'code' && settings.permissions === 'full';
    const reviewer = mode === 'code' && settings.permissions === 'auto' ? 'auto_review' : 'user';
    const serviceTier = settings.fastMode ? 'priority' : 'default';
    const threadSettings = { cwd, model: model || undefined, serviceTier, sandbox: mode === 'plan' ? 'read-only' : full ? 'danger-full-access' : 'workspace-write', approvalPolicy: mode === 'plan' || full ? 'never' : 'on-request', approvalsReviewer: reviewer };
    let thread;
    if (fork) {
      try {
        const branch = await rpc.request('thread/fork', { ...threadSettings, threadId: fork.threadId, lastTurnId: fork.lastTurnId, excludeTurns: false }, 12_000);
        if (!branch.thread.id || branch.thread.id === fork.threadId || branch.thread.turns?.at(-1)?.id !== fork.lastTurnId) throw new Error('Unverified fork boundary');
        thread = branch;
      }
      catch (error) {
        if (signal.aborted) throw error;
        if (fallbackHistory) prompt = `${fallbackHistory}\n\n${prompt}`;
        emit('notice', { text: translate(locale, 'Codex sohbet dalı oluşturamadı. Kayıtlı metin geçmişiyle devam ediliyor.') });
      }
    }
    thread ??= resume ? await rpc.request('thread/resume', { ...threadSettings, threadId: resume, excludeTurns: true }) : await rpc.request('thread/start', threadSettings);
    threadId = thread.thread.id;
    emit('resume', { id: threadId });
    if (goal !== undefined) {
      stage('configuring');
      const current = resume ? (await rpc.request('thread/goal/get', { threadId })).goal : null;
      if (goal && (current?.objective !== goal || resumeGoal)) {
        const result = await rpc.request('thread/goal/set', { threadId, objective: goal, status: mode === 'plan' ? 'paused' : 'active' });
        goalStatus = result.goal.status;
      } else if (!goal && current) await rpc.request('thread/goal/clear', { threadId });
      else goalStatus = current?.status || '';
      emit('goal', { status: goalStatus });
    }
    const selectedModel = model || thread.model;
    const input = codexInput(prompt, image, photos);
    stage('sending');
    const start = await rpc.request('turn/start', {
      threadId, cwd, input, serviceTier, approvalPolicy: threadSettings.approvalPolicy, approvalsReviewer: reviewer,
      sandboxPolicy: mode === 'plan' ? { type: 'readOnly', networkAccess: false } : full ? { type: 'dangerFullAccess' } : { type: 'workspaceWrite', writableRoots: [cwd], networkAccess: false, excludeTmpdirEnvVar: true, excludeSlashTmp: true },
      ...(selectedModel ? { collaborationMode: { mode: mode === 'plan' ? 'plan' : 'default', settings: { model: selectedModel, reasoning_effort: effort || null, developer_instructions: null } } } : { model: model || undefined, effort: effort || undefined }),
    });
    turnId ||= start.turn.id;
    if (!turnStarted && turnId !== lastFinishedTurn) stage('waiting');
    if (turnId !== lastFinishedTurn) registerSteering(turnId);
    const result = await Promise.race([finished, rpc.done.then((error) => { throw error; })]);
    if (result.status === 'failed') throw new Error(result.error?.message || 'Codex görevi tamamlayamadı.');
    return result.status === 'interrupted' || signal.aborted ? 'cancelled' : 'completed';
  } finally {
    setSteer?.(null);
    clearTimeout(awaitingContinuation);
    clearTimeout(stopping);
    signal.removeEventListener('abort', stop);
    rpc.stop();
  }
}

async function runClaude({ cwd, prompt, model, effort, mode, resume, emit, setSteer, signal, settings, mcpUrl, image, photos, goal, locale, launch }) {
  const stage = reportStages(emit);
  const nativeWorker = claudeWorkers(emit);
  stage(resume ? 'resuming' : 'connecting');
  const permissionMode = mode === 'plan' ? 'plan' : { ask: 'manual', auto: 'auto', full: 'bypassPermissions' }[settings.permissions];
  const promptHost = !!mcpUrl;
  const fastMode = settings.fastMode === true;
  const args = ['--print', '--verbose', '--input-format', 'stream-json', '--output-format', 'stream-json', '--include-partial-messages', '--permission-prompts', promptHost ? 'host' : 'none', '--permission-mode', permissionMode,
    settings.chrome && !launch?.credential ? '--chrome' : '--no-chrome', '--settings', JSON.stringify({ ultracode: settings.ultracode, fastMode })];
  const mcpServers = Object.fromEntries((settings.externalMcp ?? []).map((server) => [server.name, server.transport === 'http'
    ? { type: 'http', url: server.url } : { type: 'stdio', command: server.command, args: server.args }]));
  if (mcpUrl) mcpServers.tezgah = { type: 'http', url: mcpUrl };
  if (Object.keys(mcpServers).length) args.push('--mcp-config', JSON.stringify({ mcpServers }));
  if (promptHost) args.push('--permission-prompt-tool', 'mcp__tezgah__permission');
  const allowed = [settings.browser && 'mcp__tezgah__browser', settings.computer && 'mcp__tezgah__computer'];
  if (settings.workers?.length) allowed.push('mcp__tezgah__list_workers', 'mcp__tezgah__run_workers', 'mcp__tezgah__wait_workers');
  if (mcpUrl && allowed.some(Boolean)) args.push('--allowedTools', allowed.filter(Boolean).join(','));
  if (model) args.push('--model', model);
  if (effort) args.push('--effort', effort);
  if (resume) args.push('--resume', resume);
  const text = goal ? translate(locale, 'Görev hedefi: {goal}\n\n{prompt}', { goal, prompt }) : prompt;
  let sessionId = resume || '';
  const message = (text, image, photos, options) => {
    const visuals = imagesFor(image, photos);
    const content = visuals.length ? [{ type: 'text', text }, ...visuals.map(({ mimeType, data }) => ({ type: 'image', source: { type: 'base64', media_type: mimeType, data } }))] : text;
    return `${JSON.stringify({ type: 'user', message: { role: 'user', content }, parent_tool_use_id: null, session_id: sessionId, origin: { kind: 'human' }, ...options })}\n`;
  };
  if (settings.council) allowed.push(...councilReadToolNames.map((name) => `mcp__tezgah__${name}`));
  const input = `${fastMode ? message('/fast on') : ''}${message(text, image, photos, { uuid: randomUUID() })}`;
  const child = cli('claude', args, cwd, launch);
  const pending = new Set();
  const consumed = new Set();
  let inputClosed = false;
  const unavailable = () => failure('Bu tur yönlendirmeye açık değil.', 409);
  const enableSteering = () => setSteer?.(({ text, image, photos, messageId }) => new Promise((resolve, reject) => {
    if (signal.aborted || inputClosed || !child.stdin.writable || child.exitCode !== null) { reject(unavailable()); return; }
    const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(messageId) ? messageId : randomUUID();
    if (pending.has(uuid)) { resolve(); return; }
    pending.add(uuid);
    child.stdin.write(message(text, image, photos, { uuid, priority: 'next', client_composed: true }), (error) => {
      if (error) { pending.delete(uuid); reject(unavailable()); }
      else resolve();
    });
  }));
  let activatingFast = fastMode;
  let lastContext;
  let errorText = '', partial = false, output = false, resultSeen = false;
  const result = await collect(child, {
    input, signal, keepInputOpen: true,
    onLine(line) {
      let event;
      try { event = JSON.parse(line); } catch { return; }
      if (event.type === 'system' && event.subtype === 'init') {
        if (event.session_id) sessionId = event.session_id;
        emit('resume', { id: sessionId });
        if (!activatingFast && !inputClosed) enableSteering();
        if (!output) stage(activatingFast ? 'configuring' : 'waiting');
      }
      if (activatingFast) {
        if (event.type === 'result') {
          activatingFast = false;
          if (!inputClosed) enableSteering();
          stage('waiting');
          if (event.fast_mode_state !== 'on' && !/^fast mode on\b/i.test(event.result ?? '')) {
            emit('notice', { text: translate(locale, 'Claude Code Fast Mode’u açamadı. Bu tur standart hızda çalışıyor.') });
          }
        }
        return;
      }
      if ((event.type === 'assistant' || event.type === 'result') && !event.parent_tool_use_id) {
        const ids = Array.isArray(event.user_message_uuids) ? event.user_message_uuids : [];
        for (const id of [...ids, event.user_message_uuid]) if (pending.has(id)) consumed.add(id);
      }
      nativeWorker(event);
      if (event.type === 'stream_event' && !event.parent_tool_use_id) {
        if (event.event.type === 'message_start') partial = false;
        if (event.event.content_block?.type === 'thinking' || event.event.delta?.type === 'thinking_delta') stage('thinking');
        const delta = event.event.delta;
        if (delta?.type === 'text_delta') {
          partial = output = true;
          emit('text', { text: delta.text });
        }
      }
      if (event.type === 'assistant' && !event.parent_tool_use_id) {
        const usage = event.message?.usage;
        if (Number.isFinite(usage?.input_tokens)) {
          const used = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens']
            .reduce((sum, key) => sum + (Number.isFinite(usage[key]) ? usage[key] : 0), 0);
          lastContext = { used, model: event.message.model };
          publishContext(emit, used);
        }
        for (const block of event.message?.content ?? []) {
          if (block.type === 'text' && !partial) { emit('text', { text: block.text }); output = true; }
          if (block.type === 'tool_use') emit('activity', { text: block.input?.command || block.input?.file_path || block.name, refresh: /Edit|Write/.test(block.name) });
        }
      }
      if (event.type === 'result') {
        resultSeen = true;
        if (lastContext) publishContext(emit, lastContext.used, event.modelUsage?.[lastContext.model]?.contextWindow);
        errorText = event.is_error ? event.errors?.join('\n') || event.result || 'Claude Code görevi tamamlayamadı.' : '';
        if (!errorText && !output && event.result) emit('text', { text: event.result });
        output = false;
        if (event.permission_denials?.length) emit('activity', { text: translate(locale, '{count} araç isteği izin gerektirdiği için reddedildi.', { count: event.permission_denials.length }) });
        for (const id of consumed) pending.delete(id);
        consumed.clear();
        if (!pending.size && !inputClosed) {
          inputClosed = true;
          setSteer?.(null);
          child.stdin.end();
        }
      }
    },
  }).finally(() => setSteer?.(null));
  if (signal.aborted) return 'cancelled';
  if (result.code !== 0 || errorText || !resultSeen || pending.size) throw new Error(errorText || result.stderr.trim().split(/\r?\n/).slice(-3).join('\n') || 'Claude Code yanıt vermedi.');
  return 'completed';
}

async function runAntigravity({ cwd, prompt, model, effort, mode, resume, emit, ask, setSteer, signal, settings, mcpUrl, image, photos, goal, locale, launch }) {
  let sessionId;
  const stage = reportStages(emit);
  const nativeWorker = acpWorkers(emit);
  stage('connecting');
  const steering = new Set();
  const contentFor = (text, sketch, photos) => [{ type: 'text', text }, ...imagesFor(sketch, photos).map(({ mimeType, data }) => ({ type: 'image', mimeType, data }))];
  const full = mode === 'code' && settings.permissions === 'full';
  const rpc = antigravityConnection(cwd, {
    locale,
    onMessage({ method, params }) {
      if (method !== 'session/update') return;
      const update = params.update;
      nativeWorker.observe(params.sessionId, update, sessionId || resume);
      if (params.sessionId !== sessionId) return;
      if (update.sessionUpdate === 'usage_update') publishContext(emit, update.used, update.size);
      if (update.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text') emit('text', { text: update.content.text });
      if (update.sessionUpdate === 'agent_thought_chunk') stage('thinking');
      if (update.sessionUpdate === 'plan') emit('plan', { steps: update.entries.map((entry) => ({ step: entry.content, status: entry.status === 'in_progress' ? 'inProgress' : entry.status })) });
      if (update.sessionUpdate === 'tool_call') emit('activity', { text: update.title, refresh: update.kind === 'edit' });
      if (update.sessionUpdate === 'tool_call_update' && update.status === 'completed') emit('activity', { refresh: true });
    },
    async onRequest({ method, params }) {
      if (method !== 'session/request_permission') throw new Error('Bu ACP isteği desteklenmiyor.');
      if (mode === 'plan' || signal.aborted) return { outcome: { outcome: 'cancelled' } };
      const options = params.options;
      const approve = options.find((option) => option.kind === 'allow_once');
      const always = options.find((option) => option.kind === 'allow_always');
      const deny = options.find((option) => option.kind === 'reject_once');
      const tool = params.toolCall;
      const detail = tool?.rawInput ? JSON.stringify(tool.rawInput, null, 2).slice(0, 4000) : '';
      const allow = (approve || always) && await ask({ kind: 'approval', title: tool?.title || 'Antigravity araç izni', detail, once: !!approve,
        nativeId: nativeWorker.has(params.sessionId) ? params.sessionId : undefined,
        ...(always ? { always: { scope: 'Antigravity izin kuralı · {rule}', rule: always.name } } : {}) });
      const selected = signal.aborted ? null : allow === 'always' ? always : allow === true ? approve : deny;
      return { outcome: selected ? { outcome: 'selected', optionId: selected.optionId } : { outcome: 'cancelled' } };
    },
  }, full, !!mcpUrl || !!settings.externalMcp?.length, launch);
  let stopping;
  const stop = () => {
    if (sessionId) rpc.send({ method: 'session/cancel', params: { sessionId } });
    stopping = setTimeout(() => rpc.stop(), 1500);
  };
  signal.addEventListener('abort', stop, { once: true });
  try {
    if (signal.aborted) return 'cancelled';
    await initializeAntigravity(rpc, { subagents: {} });
    stage(resume ? 'resuming' : 'opening');
    const mcpServers = (settings.externalMcp ?? []).map((server) => server.transport === 'http'
      ? { type: 'http', name: server.name, url: server.url, headers: [] }
      : { type: 'stdio', name: server.name, command: server.command, args: server.args, env: [] });
    if (mcpUrl) mcpServers.push({ type: 'http', name: 'tezgah', url: mcpUrl, headers: [] });
    const session = resume
      ? await rpc.request('session/resume', { sessionId: resume, cwd, mcpServers })
      : await rpc.request('session/new', { cwd, mcpServers });
    sessionId = session.sessionId || resume;
    if (!sessionId) throw new Error('Antigravity oturumu oluşturulamadı.');
    emit('resume', { id: sessionId });
    stage('configuring');
    let configs = session.configOptions ?? [];
    const setOption = async (config, value) => {
      if (config.currentValue === value) return;
      const result = await rpc.request('session/set_config_option', { sessionId, configId: config.id, value });
      configs = result.configOptions ?? configs;
    };
    const modeConfig = acpOption(configs, 'mode');
    const requestedMode = mode === 'plan' ? 'plan' : settings.permissions === 'auto' ? 'auto' : 'default';
    if (modeConfig) await setOption(modeConfig, requestedMode);
    else await rpc.request('session/set_mode', { sessionId, modeId: requestedMode });
    if (model) {
      const modelConfig = acpOption(configs, 'model');
      const choices = modelConfig ? acpChoices(modelConfig) : (session.models?.availableModels ?? []).map((entry) => ({ value: entry.modelId, name: entry.name }));
      const lowerName = model.replaceAll('-', ' ').toLowerCase();
      const choice = choices.find((entry) => entry.value === model) || choices.find((entry) => entry.name?.toLowerCase() === lowerName) ||
        choices.find((entry) => effort && entry.value === `${model}-${effort}`) || choices.find((entry) => entry.value.startsWith(`${model}-`));
      if (modelConfig && !choice) throw new Error('Seçilen model Antigravity hesabındaki ACP seçenekleri arasında görünmüyor.');
      if (modelConfig) await setOption(modelConfig, choice.value);
      else await rpc.request('session/set_model', { sessionId, modelId: choice?.value || model });
    }
    if (effort) {
      const thought = acpOption(configs, 'thought_level');
      const value = acpChoices(thought).find((entry) => acpEffort(entry.value) === effort || acpEffort(entry.name ?? '') === effort)?.value;
      if (thought && value) await setOption(thought, value);
      else if (!acpChoices(acpOption(configs, 'model')).some((entry) => entry.value === `${model}-${effort}`)) throw new Error('Bu Antigravity modeli seçilen düşünme seviyesini sunmuyor.');
      else await setOption(acpOption(configs, 'model'), `${model}-${effort}`);
    }
    const content = contentFor(goal ? translate(locale, 'Görev hedefi: {goal}\n\n{prompt}', { goal, prompt }) : prompt, image, photos);
    stage('waiting');
    const prompting = rpc.request('session/prompt', { sessionId, prompt: content }, 0);
    setSteer?.(({ text, image, photos }) => {
      const update = rpc.request('session/prompt', { sessionId, prompt: contentFor(text, image, photos) }, 6000)
        .finally(() => steering.delete(update));
      steering.add(update);
      return update;
    });
    const result = await prompting;
    setSteer?.(null);
    await Promise.allSettled(steering);
    if (signal.aborted || result.stopReason === 'cancelled') return 'cancelled';
    if (result.stopReason && result.stopReason !== 'end_turn') emit('activity', { text: translate(locale, 'Antigravity turu durdu ({reason})', { reason: result.stopReason }) });
    return 'completed';
  } finally {
    setSteer?.(null);
    clearTimeout(stopping);
    signal.removeEventListener('abort', stop);
    rpc.stop();
  }
}
