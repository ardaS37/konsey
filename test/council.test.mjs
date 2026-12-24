import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';

const bridge = fileURLToPath(new URL('../lib/council-stdio.mjs', import.meta.url));
const spec = { project_id: 'demo', team_id: 'default' };
const agents = ['alice', 'bob', 'carol', 'planner'].map((id) => ({ id, name: id, provider: 'codex', project: 'demo' }));
const rpc = (method, params) => ({ jsonrpc: '2.0', id: 1, method, params });
const call = (name, args) => rpc('tools/call', { name, arguments: args });
const value = (result) => {
  assert.ok(!result.isError, result.content[0].text);
  return JSON.parse(result.content[0].text);
};

test('team messages, consensus, workspace tools and the external stdio bridge share one store', { timeout: 30_000 }, async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'konsey-council-'));
  let local;
  t.after(async () => {
    await local?.close();
    await rm(dataDir, { recursive: true, force: true });
  });

  const endpoints = new Map();
  const started = [];
  let finish;
  const runner = async ({ mcpUrl, prompt, emit, signal }) => {
    endpoints.set(prompt, mcpUrl);
    started.shift()();
    await finish;
    if (signal.aborted) return 'cancelled';
    emit('text', { text: 'done' });
    return 'completed';
  };
  const api = async (route, options = {}) => {
    const url = new URL(local.url);
    return fetch(new URL(`/api/${route}`, url), {
      ...options, headers: { 'X-Tezgah-Token': url.hash.slice(1), 'Content-Type': 'application/json' },
      body: options.body && JSON.stringify(options.body),
    });
  };
  const http = async (url, message) => {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify(message) });
    assert.equal(response.status, 200);
    return response.json();
  };
  const agentCall = async (who, name, args) => (await http(endpoints.get(who), call(name, args))).result;
  local = await startServer({ dataDir, runner });
  const teamList = [{ id: 'default', name: 'Main' }, { id: 'other', name: 'Other' }];
  assert.equal((await api('state', { method: 'PUT', body: { editorProject: 'demo', agents, teamId: 'default', teamList } })).status, 200);
  let finishTurns;
  finish = new Promise((resolve) => { finishTurns = resolve; });
  const turns = [];
  for (const agent of agents) {
    const ready = new Promise((resolve) => started.push(resolve));
    turns.push(api('turn', { method: 'POST', body: { ...agent, workspaceProject: 'demo', workspaceTeam: 'default',
      prompt: agent.id, model: '', effort: '', mode: agent.id === 'planner' ? 'plan' : 'code',
      options: agent.id === 'alice' ? { workers: [agents[1]] } : undefined } }).then((response) => response.text()));
    await ready;
  }

  const child = spawn(process.execPath, [bridge, dataDir], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
  const closed = once(child, 'close');
  t.after(() => { if (child.exitCode === null) child.kill(); });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  async function stdio(message) {
    child.stdin.write(`${JSON.stringify(message)}\n`);
    return JSON.parse((await lines.next()).value);
  }
  const external = async (name, args = spec) => (await stdio(call(name, args))).result;

  assert.equal((await stdio(rpc('initialize', { protocolVersion: '2025-11-25' }))).result.serverInfo.name, 'konsey');
  child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  assert.ok((await stdio(rpc('tools/list'))).result.tools.some(({ name }) => name === 'council_vote'));
  assert.equal(value(await external('council_projects')).projects[0].teams.length, 2);
  assert.equal(value(await agentCall('alice', 'council_members')).self, 'alice');
  assert.equal(value(await agentCall('alice', 'list_workers'))[0].id, 'bob');
  const planTools = (await http(endpoints.get('planner'), rpc('tools/list'))).result.tools;
  assert.ok(planTools.some(({ name }) => name === 'council_inbox'));
  assert.ok(!planTools.some(({ name }) => name === 'council_send'));
  assert.equal((await agentCall('alice', 'council_send', { to: 'carol', message: 'Private message' })).isError, undefined);
  assert.deepEqual(value(await agentCall('bob', 'council_inbox')).messages, []);
  assert.equal(value(await agentCall('carol', 'council_inbox')).messages[0].from.id, 'alice');
  assert.ok((await external('council_files')).content[0].text.includes('src'));
  assert.ok(value(await external('council_read', { ...spec, file: 'src/format.js' })).text.length > 0);
  assert.equal((await external('council_read', { ...spec, file: '../workbench.json' })).isError, true);
  value(await external('council_send', { ...spec, message: 'Team announcement' }));
  assert.equal(value(await external('council_inbox', { ...spec, team_id: 'other' })).messages.length, 0);
  assert.equal(value(await agentCall('bob', 'council_inbox')).messages[0].from.id, 'external:codex');
  assert.equal((await api('council?project=demo&team=default').then((response) => response.json())).messages.length, 2);

  const proposal = value(await agentCall('alice', 'council_propose', { title: 'Review', proposal: 'Review before merging.', voters: ['bob', 'carol'] }));
  assert.equal((await external('council_vote', { ...spec, decision_id: proposal.id, vote: 'approve' })).isError, true);
  const votes = await Promise.all(['bob', 'carol'].map((agent) => agentCall(agent, 'council_vote', { decision_id: proposal.id, vote: 'approve' })));
  assert.deepEqual(votes.map(value).map(({ status }) => status).sort(), ['agreed', 'pending']);
  assert.equal(value(await external('council_decisions')).decisions[0].status, 'agreed');
  assert.equal((await agentCall('bob', 'council_vote', { decision_id: proposal.id, vote: 'reject' })).isError, true);

  const base = new URL(local.url);
  assert.equal((await fetch(new URL('/mcp/council', base), { method: 'POST' })).status, 404);
  finishTurns();
  await Promise.all(turns);
  assert.equal((await fetch(endpoints.get('alice'), { method: 'POST' })).status, 404);

  await local.close();
  local = await startServer({ dataDir });
  assert.equal(value(await external('council_decisions')).decisions[0].id, proposal.id);
  assert.equal(value(await external('council_inbox')).messages[0].message, 'Team announcement');
  child.stdin.end();
  await closed;
});
