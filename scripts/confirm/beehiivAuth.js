/**
 * beehiivAuth.js — signs the Confirm job into beehiiv's MCP server (Decision_Log §117), so the runner can fill the
 * draft without a person. OAuth 2.1 with PKCE and dynamic client registration, against the server's own metadata
 * (https://mcp.beehiiv.com/.well-known/oauth-authorization-server).
 *
 *   node scripts/confirm/beehiivAuth.js login
 *     One time, by Ariel: registers a client, prints a link, waits for the browser sign-in on 127.0.0.1, and saves
 *     { client_id, refresh_token } to ../beehiiv_oauth.env (gitignored). The token is never printed.
 *
 * refresh(): trades the refresh token for a ~2-hour access token. beehiiv rotates the refresh token on every trade
 * and the old one stops working, so the caller must save the new one before doing anything else.
 */
const crypto = require('crypto'), http = require('http'), fs = require('fs'), path = require('path');
const ISSUER = 'https://mcp.beehiiv.com';
const PORT = 8765, REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const STORE = path.join(__dirname, '../../beehiiv_oauth.env');

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function post(url, body, form) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json', Accept: 'application/json' },
    body: form ? new URLSearchParams(body).toString() : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${url} → ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

async function refresh({ client_id, refresh_token }) {
  const t = await post(`${ISSUER}/token`, { grant_type: 'refresh_token', client_id, refresh_token }, true);
  return { access_token: t.access_token, refresh_token: t.refresh_token || refresh_token, expires_in: t.expires_in };
}

function save(obj) {
  fs.writeFileSync(STORE, Object.entries(obj).map(([k, v]) => `BEEHIIV_${k.toUpperCase()}=${v}`).join('\n') + '\n', { mode: 0o600 });
}

async function login() {
  const client = await post(`${ISSUER}/register`, {
    client_name: 'NLAP Confirm job', redirect_uris: [REDIRECT],
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none',
    scope: 'read write',
  });
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const state = b64url(crypto.randomBytes(16));
  const url = `${ISSUER}/authorize?` + new URLSearchParams({
    response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, scope: 'read write',
    code_challenge: challenge, code_challenge_method: 'S256', state, resource: ISSUER,
  });
  console.log('\nOpen this link, sign in to beehiiv and approve:\n\n' + url + '\n\nWaiting for the sign-in (5 min)...');

  const code = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const q = new URL(req.url, REDIRECT).searchParams;
      if (!req.url.startsWith('/callback')) { res.end(); return; }
      const ok = q.get('state') === state && q.get('code');
      res.end(ok ? 'Signed in. You can close this tab.' : `Sign-in failed: ${q.get('error') || 'state mismatch'}`);
      server.close();
      ok ? resolve(q.get('code')) : reject(new Error(q.get('error_description') || q.get('error') || 'state mismatch'));
    }).listen(PORT, '127.0.0.1');
    setTimeout(() => { server.close(); reject(new Error('No sign-in within 5 minutes.')); }, 300000);
  });

  const t = await post(`${ISSUER}/token`, {
    grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: client.client_id, code_verifier: verifier, resource: ISSUER,
  }, true);
  if (!t.refresh_token) throw new Error('beehiiv returned no refresh token.');
  save({ client_id: client.client_id, refresh_token: t.refresh_token });
  console.log(`Saved the client id and refresh token to ${path.basename(STORE)} (not printed). Access token lasts ${t.expires_in}s.`);
}

if (require.main === module) {
  if (process.argv[2] !== 'login') { console.error('Usage: node scripts/confirm/beehiivAuth.js login'); process.exit(1); }
  login().catch(e => { console.error(e.message); process.exit(1); });
}

module.exports = { refresh, ISSUER };
