const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

export const toolText = (text) => ({ content: [{ type: 'text', text }] });
export const toolError = (message) => ({ ...toolText(message), isError: true });

export function mcpEndpoint(name, tools, call, instructions) {
  return async ({ id, method, params, jsonrpc }) => {
    const error = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
    if (jsonrpc !== '2.0' || typeof method !== 'string') return error(-32600, 'Invalid request');
    if (id == null) return null;
    const respond = (result) => ({ jsonrpc: '2.0', id, result });
    if (method === 'initialize') return respond({
      protocolVersion: versions.includes(params?.protocolVersion) ? params.protocolVersion : versions[0],
      capabilities: { tools: {} }, serverInfo: { name, version: '1.0.0' }, instructions,
    });
    if (method === 'ping') return respond({});
    if (method === 'tools/list') return respond({ tools });
    if (method === 'tools/call') {
      if (!tools.some((tool) => tool.name === params?.name)) return error(-32602, 'Unknown tool');
      return respond(await call(params.name, params.arguments));
    }
    return error(-32601, 'Method not found');
  };
}
