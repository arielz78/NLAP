// Minimal client for beehiiv's MCP server over streamable HTTP (JSON-RPC 2.0). The Confirm job's only way to write
// a draft on the publication's plan (Decision_Log §117; REST create-post is Pro only, #165).
const { ISSUER } = require('./beehiivAuth.js');
const URL_MCP = `${ISSUER}/mcp`;

async function connect(accessToken) {
  let session = null, id = 0;
  async function rpc(method, params, notify = false) {
    const res = await fetch(URL_MCP, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream', ...(session ? { 'Mcp-Session-Id': session } : {}),
      },
      body: JSON.stringify(notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: ++id, method, params }),
      signal: AbortSignal.timeout(120000),
    });
    session = res.headers.get('mcp-session-id') || session;
    if (notify) return null;
    const text = await res.text();
    if (!res.ok) throw new Error(`beehiiv MCP ${method} → ${res.status}: ${text.slice(0, 300)}`);
    // A server may answer as SSE: take the last data line.
    const json = text.trim().startsWith('{') ? text : text.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5)).pop();
    const msg = JSON.parse(json);
    if (msg.error) throw new Error(`beehiiv MCP ${method}: ${msg.error.message}`);
    return msg.result;
  }
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'nlap-confirm', version: '1' } });
  await rpc('notifications/initialized', {}, true);
  return {
    async call(name, args) {
      const r = await rpc('tools/call', { name, arguments: args });
      const text = (r.content || []).map(c => c.text || '').join('');
      if (r.isError) throw new Error(`beehiiv ${name}: ${text.slice(0, 300)}`);
      try { return JSON.parse(text); } catch { return text; }
    },
  };
}

module.exports = { connect };
