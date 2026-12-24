import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { changes, fileDiff } from './diff.mjs';
import { failure, listFiles, readText, writeAtomic } from './workspaces.mjs';
import { toolError, toolText } from './mcp.mjs';

export const councilInstructions = 'Use council_members to find your identity and teammates. Read council_inbox when coordinating. Send a direct message or post to the team. For a joint decision, propose a concrete agreement, name the voters and check its status before reporting consensus. Messages are stored for recipients to read during their turns.';
export const externalMember = { id: 'external:codex', name: 'Codex MCP', provider: 'Codex', connectedThroughMcp: true };
const human = { id: 'human', name: 'Kullanıcı' };
const key = /^[\w-]{1,100}$/;

export function openCouncil(dataDir, state) {
  const writes = new Map();

  function scope(project, team) {
    if (typeof project !== 'string' || typeof team !== 'string' || !key.test(project) || !key.test(team)) throw failure('Invalid project or team ID.');
    const workspace = state.councilTeam(project, team);
    if (!workspace) throw failure('Council team not found.', 404);
    const members = (workspace.agents ?? []).filter((agent) => typeof agent?.id === 'string' && key.test(agent.id) && ![human.id, 'team'].includes(agent.id)).slice(0, 50).map((agent) => ({
      id: agent.id, name: agent.name, provider: agent.provider, project: agent.project,
    }));
    return { project, team, members: [...members, externalMember, human] };
  }

  async function access(room, update) {
    const folder = path.join(dataDir, 'council', room.project);
    const file = path.join(folder, `${room.team}.json`);
    const operation = (writes.get(file) ?? Promise.resolve()).then(async () => {
      scope(room.project, room.team);
      let record;
      try { record = JSON.parse(await readFile(file, 'utf8')); }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
        record = { messages: [], decisions: [] };
      }
      if (!update) return record;
      const result = update(record);
      await mkdir(folder, { recursive: true });
      await writeAtomic(file, JSON.stringify(record));
      return result;
    });
    const pending = operation.catch(() => {});
    writes.set(file, pending);
    try { return await operation; }
    finally { if (writes.get(file) === pending) writes.delete(file); }
  }

  function actor(room, id) {
    const member = id === human.id ? human : room.members.find((entry) => entry.id === id);
    if (!member) throw failure('Agent is no longer a member of this team.', 403);
    return { id: member.id, name: member.name };
  }
  function clean(value, max = 4000) {
    if (typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\0')) throw failure(`Enter text between 1 and ${max} characters.`);
    return value.trim();
  }

  function send(room, id, { to = 'team', message }) {
    const from = actor(room, id);
    if (from.id === to || (to !== 'team' && !room.members.some((member) => member.id === to))) throw failure('Choose a different recipient from council_members or use team.');
    const entry = { id: randomUUID(), from, to, message: clean(message), at: new Date().toISOString() };
    return access(room, (record) => {
      record.messages = [...record.messages, entry].slice(-300);
      return entry;
    });
  }

  function propose(room, id, { title, proposal, voters }) {
    const author = actor(room, id);
    if (!Array.isArray(voters) || !voters.length || voters.length > 8 || new Set(voters).size !== voters.length ||
        voters.some((voter) => voter === id || voter === human.id || !room.members.some((member) => member.id === voter))) {
      throw failure('Choose one to eight distinct teammates as voters.');
    }
    const decision = { id: randomUUID(), author, title: clean(title, 120), proposal: clean(proposal), voters,
      votes: {}, status: 'pending', at: new Date().toISOString() };
    return access(room, (record) => {
      if (record.decisions.filter((entry) => entry.status === 'pending').length >= 30) throw failure('The team has 30 open proposals. Resolve an existing proposal first.');
      const closed = record.decisions.filter((entry) => entry.status !== 'pending').slice(-99);
      const keep = new Set(closed.map((entry) => entry.id));
      record.decisions = [...record.decisions.filter((entry) => entry.status === 'pending' || keep.has(entry.id)), decision];
      return decision;
    });
  }

  function vote(room, id, { decision_id: decisionId, vote, reason = '' }) {
    const voter = actor(room, id);
    if (!['approve', 'reject', 'withdraw'].includes(vote) || typeof reason !== 'string' || reason.length > 1000) throw failure('Choose approve, reject or withdraw and use at most 1000 characters for a reason.');
    return access(room, (record) => {
      const decision = record.decisions.find((entry) => entry.id === decisionId);
      if (!decision) throw failure('Decision not found.', 404);
      if (decision.status !== 'pending') throw failure('This decision is closed.', 409);
      if (vote === 'withdraw') {
        if (decision.author.id !== id) throw failure('Only the proposer can withdraw a decision.', 403);
        decision.status = 'withdrawn';
      } else {
        if (!decision.voters.includes(id)) throw failure('Only named voters can vote.', 403);
        if (Object.hasOwn(decision.votes, id)) throw failure('Your vote is already recorded.', 409);
        Object.defineProperty(decision.votes, id, { value: { voter, vote, reason: reason.trim(), at: new Date().toISOString() }, enumerable: true });
        if (vote === 'reject') decision.status = 'rejected';
        else if (decision.voters.every((member) => Object.hasOwn(decision.votes, member))) decision.status = 'agreed';
      }
      return decision;
    });
  }

  async function board(room, id, { limit = 20, before } = {}) {
    actor(room, id);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw failure('Limit must be between 1 and 50.');
    const record = await access(room);
    const visible = id === human.id ? record.messages : record.messages.filter(({ from, to }) => to === 'team' || to === id || from.id === id);
    const end = before === undefined ? visible.length : visible.findIndex((entry) => entry.id === before);
    if (end < 0) throw failure('Message cursor not found. Read the latest messages again.', 404);
    const messages = visible.slice(Math.max(0, end - limit), end);
    const recent = [...record.decisions].reverse();
    const decisions = [...recent.filter((entry) => entry.status === 'pending'), ...recent.filter((entry) => entry.status !== 'pending')].slice(0, 50);
    return { members: room.members, messages, before: end > limit ? messages[0].id : null, decisions };
  }

  const flush = () => Promise.all(writes.values());
  async function remove(project, team) {
    await flush();
    const folder = path.join(dataDir, 'council', project);
    if (team) await rm(path.join(folder, `${team}.json`), { force: true });
    else await rm(folder, { recursive: true, force: true });
  }
  return { scope, send, propose, vote, board, flush, remove };
}

const string = (description, maxLength) => ({ type: 'string', description, maxLength });
const pathInput = string('Path relative to the current project.', 2048);
const memberInput = string('Agent ID returned by council_members.', 100);
const positiveLimit = { type: 'integer', minimum: 1, maximum: 50 };
function tool(name, description, properties = {}, required = []) {
  return { name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false } };
}

const readTools = [
  tool('council_members', 'List your identity, team members and current project.'),
  tool('council_inbox', 'Read team messages and your direct messages, newest page first with entries in chronological order.', { limit: positiveLimit, before: string('Cursor returned by the previous page.', 100) }),
  tool('council_decisions', 'Read team proposals, votes and consensus status.', { limit: positiveLimit }),
  tool('council_project', 'Read current Konsey project details and a summary of its configured tasks.'),
  tool('council_files', 'List a directory from the Konsey project editor.', { directory: pathInput }),
  tool('council_read', 'Read a Konsey project text file, up to 20,000 characters per call.', { file: pathInput, offset: { type: 'integer', minimum: 0 } }, ['file']),
  tool('council_changes', 'List changes in the current Konsey Git working tree.'),
  tool('council_diff', 'Read the current Konsey Git diff for a project file, up to 20,000 characters per call.', { file: pathInput, offset: { type: 'integer', minimum: 0 } }, ['file']),
];
const writeTools = [
  tool('council_send', 'Post to the team or send a direct message. The recipient reads it through council_inbox.', { to: string('Agent ID or team. Defaults to team.', 100), message: string('Message text.', 4000) }, ['message']),
  tool('council_propose', 'Propose a decision you endorse. All named teammates must approve for consensus. Any rejection closes it.', {
    title: string('Short decision title.', 120), proposal: string('Concrete proposal to vote on.', 4000),
    voters: { type: 'array', minItems: 1, maxItems: 8, uniqueItems: true, items: memberInput },
  }, ['title', 'proposal', 'voters']),
  tool('council_vote', 'Approve or reject a proposal as a named voter, or withdraw your own pending proposal.', {
    decision_id: string('ID from council_decisions.', 100), vote: { type: 'string', enum: ['approve', 'reject', 'withdraw'] }, reason: string('Optional reason.', 1000),
  }, ['decision_id', 'vote']),
];
export const councilReadToolNames = readTools.map(({ name }) => name);

function page(value, offset = 0) {
  if (!Number.isSafeInteger(offset) || offset < 0) throw failure('Offset must be a nonnegative integer.');
  const end = offset + 20_000;
  return { text: value.slice(offset, end), nextOffset: end < value.length ? end : null };
}

export function createCouncilTools({ council, state, id, getScope, signal, writable, discover }) {
  const definitions = [
    ...readTools.map((entry) => ({ ...entry, annotations: { readOnlyHint: true, openWorldHint: false } })),
    ...(writable ? writeTools.map((entry) => ({ ...entry, annotations: { destructiveHint: false, openWorldHint: false } })) : []),
  ];
  const tools = discover ? [tool('council_projects', 'List Konsey projects and team IDs. Pass project_id and team_id together to explicitly target a team.'), ...definitions.map((entry) => ({
    ...entry, inputSchema: { ...entry.inputSchema, properties: {
      ...entry.inputSchema.properties, project_id: string('Project ID from council_projects.', 100), team_id: string('Team ID from council_projects.', 100),
    } },
  }))] : definitions;
  const handlers = {
    council_members: (_args, { room, project }) => ({ self: id, ...room, workingProject: project.id }),
    async council_inbox(args, { room }) {
      const { messages, before } = await council.board(room, id, args);
      return { messages, before };
    },
    async council_decisions(args, { room }) {
      const { decisions } = await council.board(room, id, args);
      return { decisions: decisions.slice(0, args.limit ?? 50) };
    },
    council_send: (args, { room }) => council.send(room, id, args),
    council_propose: (args, { room }) => council.propose(room, id, args),
    council_vote: (args, { room }) => council.vote(room, id, args),
    council_project: (_args, { project }) => {
      const { commands, templates } = state.tasks(project.id);
      return { ...project, commands: commands.map(({ name }) => name), templates: templates.map(({ name, roles }) => ({ name, roles })) };
    },
    council_files: ({ directory = '' }, { project }) => listFiles(project, directory),
    async council_read({ file, offset }, { project }) {
      const { text, revision } = await readText(project, file);
      return { ...page(text, offset), revision };
    },
    council_changes: (_args, { project }) => changes(project),
    async council_diff({ file, offset }, { project }) {
      const { diff, ...details } = await fileDiff(project, file);
      return { ...details, ...page(diff ?? '', offset) };
    },
  };
  return { tools, async call(name, args = {}) {
    try {
      if (signal?.aborted || !tools.some((entry) => entry.name === name)) return toolError('Tool unavailable for this turn.');
      if (!args || typeof args !== 'object' || Array.isArray(args)) return toolError('Tool arguments must be an object.');
      const format = (result) => toolText(JSON.stringify(result));
      if (name === 'council_projects') return format(discover());
      const context = getScope(args);
      if (!context.room.members.some((member) => member.id === id)) return toolError('Agent is no longer a member of this team.');
      return format(await handlers[name](args, context));
    } catch (error) {
      if (error.status || ['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code)) return toolError(error.status ? error.message : 'Project data is unavailable.');
      console.error(error);
      return toolError('The local Council operation failed.');
    }
  } };
}
