import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { councilInstructions, createCouncilTools } from './council.mjs';
import { mcpConnectionFile } from './data-dir.mjs';
import { mcpEndpoint, toolError } from './mcp.mjs';

const filename = mcpConnectionFile(process.argv[2]);
const { tools } = createCouncilTools({ writable: true, discover: () => {} });

async function call(name, args) {
  try {
    const { url, token } = JSON.parse(await readFile(filename, 'utf8'));
    if (typeof url !== 'string' || !/^http:\/\/127\.0\.0\.1:\d{1,5}\/mcp\/council$/.test(url) ||
        typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return toolError('The Konsey connection file is invalid. Restart Konsey.');
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25_000),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    });
    if (response.ok) {
      const reply = await response.json();
      if (reply.result) return reply.result;
      if (reply.error?.message) return toolError(reply.error.message);
    }
  } catch {
    return toolError('Could not connect to the local Konsey app. Open Konsey and retry.');
  }
  return toolError('The local Konsey app did not accept the connection. Restart Konsey and retry.');
}

const endpoint = mcpEndpoint('konsey', tools, call,
  `${councilInstructions} Call council_projects, then pass project_id and team_id to other tools.`);
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);
input.on('line', async (line) => {
  let message;
  try { message = JSON.parse(line); }
  catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return; }
  const result = await endpoint(message ?? {});
  if (result) send(result);
});
