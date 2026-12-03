const codexStatus = {
  pendingInit: 'running', running: 'running', interrupted: 'interrupted', completed: 'completed',
  errored: 'failed', failed: 'failed', shutdown: 'cancelled', notFound: 'unknown',
};
const claudeStatus = { running: 'running', completed: 'completed', failed: 'failed', stopped: 'cancelled' };

export function codexWorkers(emit) {
  const children = new Map();
  const spawnPrompts = new Map();

  function update(id, { name, prompt, status, result }, { start = false, create = false } = {}) {
    if (!id || (!create && !children.has(id))) return;
    const previous = children.get(id);
    const task = {
      id, name: name || previous?.name, prompt: prompt || previous?.prompt,
      status: status === 'running' && previous && !start ? previous.status : status || previous?.status || 'running',
      result: result || (start ? undefined : previous?.result),
    };
    if (previous && Object.keys(task).every((key) => task[key] === previous[key])) return;
    children.set(id, task);
    emit('nativeWorker', task);
  }

  function observe(method, params, root) {
    if (!root) return;
    const thread = params?.thread;
    if (method === 'thread/started' && thread?.id !== root && (thread?.parentThreadId === root || children.has(thread?.parentThreadId))) {
      update(thread.id, { name: thread.agentNickname || thread.name || thread.agentRole, prompt: thread.preview }, { create: true });
      return;
    }
    const sender = params?.threadId;
    if (sender !== root && !children.has(sender)) return;
    const item = params.item;
    const itemEvent = method === 'item/started' || method === 'item/completed';
    if (itemEvent && item?.type === 'subAgentActivity' && item.agentThreadId !== root && item.agentThreadId !== sender) {
      const status = { started: 'running', completed: 'completed', interrupted: 'interrupted' }[item.kind];
      if (status) update(item.agentThreadId, { status }, { create: true, start: item.kind === 'started' });
    }
    if (itemEvent && item?.type === 'collabAgentToolCall') {
      const spawn = item.tool === 'spawnAgent';
      if (spawn && method === 'item/started' && item.prompt) spawnPrompts.set(item.id, item.prompt);
      const prompt = item.prompt || spawnPrompts.get(item.id);
      for (const id of item.receiverThreadIds ?? []) {
        if (id === root || id === sender) continue;
        const state = item.agentsStates?.[id];
        update(id, { prompt: spawn ? prompt : undefined, status: codexStatus[state?.status], result: state?.message },
          { create: spawn && state?.status !== 'notFound' });
      }
      if (method === 'item/completed') spawnPrompts.delete(item.id);
    }
    if (sender === root) return;
    if (method === 'turn/started') update(sender, { status: 'running' }, { start: true });
    if (method === 'turn/completed') update(sender, { status: codexStatus[params.turn?.status], result: params.turn?.error?.message });
    if (method === 'thread/status/changed' && params.status?.type === 'systemError') update(sender, { status: 'failed' });
  }
  return { observe, has: (id) => children.has(id) };
}

export function claudeWorkers(emit) {
  const calls = new Map();
  const tasks = new Map();
  const running = new Set();
  function callFor(id) {
    if (typeof id !== 'string' || !id) return undefined;
    if (!calls.has(id)) calls.set(id, { id: `tool:${id}` });
    return calls.get(id);
  }
  function update(id, details) {
    if (details.status === 'running') running.add(id);
    else if (details.status) running.delete(id);
    emit('nativeWorker', { id, ...details });
  }

  return (event) => {
    if (event.type === 'assistant') {
      for (const block of event.message?.content ?? []) {
        if (block.type !== 'tool_use' || !['Agent', 'Task'].includes(block.name)) continue;
        const call = callFor(block.id);
        if (!call || call.observed) continue;
        call.observed = true;
        call.background = block.input?.run_in_background === true;
        update(call.id, { name: block.input?.name || block.input?.subagent_type, prompt: block.input?.description || block.input?.prompt,
          status: call.task ? undefined : 'running' });
      }
    }
    if (event.type === 'user') {
      const outcome = event.tool_use_result;
      const content = event.message?.content;
      for (const block of Array.isArray(content) ? content : []) {
        if (block.type !== 'tool_result') continue;
        const call = calls.get(block.tool_use_id);
        if (!call || !running.has(call.id) || call.task?.background || (!block.is_error && (call.background || outcome?.status === 'async_launched'))) continue;
        const result = typeof block.content === 'string' ? block.content : Array.isArray(block.content)
          ? block.content.filter((part) => part.type === 'text').map((part) => part.text).join('\n') : undefined;
        update(call.id, { status: block.is_error ? 'failed' : 'completed', result });
      }
    }
    if (event.type !== 'system' || event.ambient || typeof event.task_id !== 'string') return;
    let previous = tasks.get(event.task_id);
    if (previous?.runId && event.run_id && event.run_id < previous.runId) return;
    if (event.subtype === 'task_started' || (!previous && event.subtype === 'task_progress' && event.subagent_type)) {
      const typed = ['local_agent', 'remote_agent'].includes(event.task_type) || (event.subtype === 'task_progress' && event.subagent_type);
      if (!typed && (event.task_type || (!calls.has(event.tool_use_id) && !previous))) return;
      const call = callFor(event.tool_use_id);
      const id = previous?.id || (!call?.task && call?.id) || `task:${event.session_id ?? ''}:${event.task_id}`;
      previous = { id, runId: event.run_id || previous?.runId, background: event.is_backgrounded ?? call?.background };
      if (id === call?.id) call.task = previous;
      tasks.set(event.task_id, previous);
      update(id, { status: 'running', name: event.subagent_type, prompt: event.description, result: event.summary ?? '' });
    } else if (previous && event.subtype === 'task_updated') {
      if (typeof event.patch?.is_backgrounded === 'boolean') previous.background = event.patch.is_backgrounded;
      const status = claudeStatus[event.patch?.status];
      if (status) update(previous.id, { status });
    } else if (previous && event.subtype === 'task_notification') {
      const status = claudeStatus[event.status];
      if (status) update(previous.id, { status, result: event.summary });
    } else if (previous && event.subtype === 'task_progress' && running.has(previous.id)) {
      update(previous.id, { name: event.subagent_type, result: event.summary });
    }
  };
}

function acpWorkerStatus(state) {
  if (state?.state === 'idle') {
    if (state.stopReason === 'end_turn') return 'completed';
    if (state.stopReason === 'cancelled') return 'cancelled';
    if (state.stopReason === 'error') return 'failed';
    return 'idle';
  }
  if (state?.state === 'running') return 'running';
  if (state?.state === 'requires_action') return 'waiting';
  return 'unknown';
}

export function acpWorkers(emit) {
  const children = new Map();
  const has = (id) => children.has(id);
  function observe(sessionId, update, root) {
    if (!root || !update) return;
    if (update.sessionUpdate === 'subagent_update' && (sessionId === root || has(sessionId))) {
      const id = update.sessionId;
      if (!id || id === root || id === sessionId || (has(id) && children.get(id).parent !== sessionId)) return;
      const child = children.get(id) ?? { parent: sessionId, result: '' };
      const status = Object.hasOwn(update, 'state') || !has(id) ? acpWorkerStatus(update.state) : undefined;
      if (status === 'running' && child.status !== 'running' && child.status !== 'waiting') child.result = '';
      if (status) child.status = status;
      children.set(id, child);
      emit('nativeWorker', { id, name: update.title, prompt: update.description, status, result: child.result });
    }
    if (update.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text' && has(sessionId)) {
      const child = children.get(sessionId);
      if (child.result.length >= 360) return;
      child.result = (child.result + update.content.text).slice(0, 360);
      emit('nativeWorker', { id: sessionId, result: child.result });
    }
    if (update.sessionUpdate === 'session_message' && update.recipientSessionId === sessionId && has(sessionId)) {
      const prompt = update.content?.filter((block) => block.type === 'text').map((block) => block.text).join('\n');
      if (prompt) emit('nativeWorker', { id: sessionId, prompt });
    }
  }
  return { has, observe };
}
