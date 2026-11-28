/**
 * beehiivFill.js — fills a beehiiv draft from the saved blurbs (Decision_Log §117; method proven by #165).
 *
 * 1. Signs in: trades the stored refresh token for an access token and saves the rotated one FIRST (beehiiv kills
 *    the old token on use, so a crash after the trade must not lose the new one).
 * 2. Duplicates the newest published issue into a draft (theme, ad slots, Local Aroma, recipe, poll, footer carry over).
 * 3. Replaces each event item in Families / Couples / Golden Age by its <ol> id, in the editor's own markup, in one
 *    atomic edit. A slot with no blurb (self-filled, nothing typed) keeps last week's item; the console warns him.
 *    Section lead images still link last week's events (stretch, R8 §0).
 * Never schedules or sends: the MCP cannot, and the editor publishes from beehiiv.
 *
 * Token store: Neon `service_tokens` (runner) when DATABASE_URL is set, else ../../beehiiv_oauth.env (laptop).
 */
const fs = require('fs'), path = require('path');
const { refresh } = require('./beehiivAuth.js');
const { connect } = require('./beehiivMcp.js');

const PUBLICATION = 'pub_ff7a12c2-7452-46da-9792-771ec6ece149'; // Vaughan Brief
const SECTION_HEADINGS = { 'For Families': 'For Families', 'For Couples': 'For Couples', 'For Golden Age Readers': 'For Golden Age Readers' };
const FILE_STORE = path.join(__dirname, '../../beehiiv_oauth.env');

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The editor's item markup (copied from his published issues): emoji, purple bold-italic-underlined title link,
// description, red CTA link to the same URL.
function itemHtml(b) {
  const link = (text, color) => `<a target="_blank" rel="noopener noreferrer nofollow" class="link" href="${esc(b.url)}" style="color: ${color};"><strong><em><u>${esc(text)}</u></em></strong></a>`;
  return `<ol${b.slot > 1 ? ` start="${b.slot}"` : ''}><li><p>${b.emoji ? `<span><strong>${esc(b.emoji)}</strong></span>` : ''}`
    + `${link(' ' + b.displayTitle, 'rgb(58, 20, 240)').replace('<strong><em><u> ', ' <strong><em><u>')}<br>${esc(b.description)}<br>`
    + `${link(b.cta, '#E80C0C')}</p></li></ol>`;
}

// Finds each section's item lists in the draft body: { 'For Families': { 1: olId, 2: olId, ... }, ... }.
// Sections are the top-level blocks carrying data-node-hash; an item's slot is its <ol start>, or 1.
function locateItems(body) {
  const blocks = body.split(/(?=<div[^>]*data-type="section"[^>]*data-node-hash=)/);
  const found = {};
  for (const block of blocks) {
    const h = /<h3[^>]*>([\s\S]*?)<\/h3>/.exec(block);
    const heading = h && h[1].replace(/<[^>]+>/g, '').trim();
    if (!heading || !SECTION_HEADINGS[heading]) continue;
    const slots = {};
    for (const m of block.matchAll(/<ol data-id="([^"]+)"(?: start="(\d+)")?/g)) slots[Number(m[2] || 1)] = m[1];
    found[heading] = slots;
  }
  return found;
}

function buildOperations(body, blurbs) {
  const where = locateItems(body);
  const missing = [];
  for (const s of Object.keys(SECTION_HEADINGS)) {
    const slots = where[s] || {};
    for (let n = 1; n <= 5; n++) if (!slots[n]) missing.push(`${s} item ${n}`);
  }
  if (missing.length) throw new Error(`The duplicated issue does not have the expected layout (missing: ${missing.join(', ')}). Nothing edited.`);
  return blurbs.map(b => ({ type: 'replace', target: where[b.section][b.slot], content: itemHtml(b) }));
}

function fileStore() {
  return {
    async load() {
      const env = Object.fromEntries(fs.readFileSync(FILE_STORE, 'utf8').trim().split('\n').map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
      return { client_id: env.BEEHIIV_CLIENT_ID, refresh_token: env.BEEHIIV_REFRESH_TOKEN };
    },
    async save({ client_id, refresh_token }) {
      fs.writeFileSync(FILE_STORE, `BEEHIIV_CLIENT_ID=${client_id}\nBEEHIIV_REFRESH_TOKEN=${refresh_token}\n`, { mode: 0o600 });
    },
  };
}

function neonStore(url) {
  const sql = require('@neondatabase/serverless').neon(url);
  return {
    async load() {
      const [r] = await sql.query("SELECT client_id, refresh_token FROM service_tokens WHERE name = 'beehiiv'");
      if (!r) throw new Error('No beehiiv token in service_tokens: run beehiivAuth.js login, then seed it.');
      return r;
    },
    save: ({ client_id, refresh_token }) => sql.query(
      `INSERT INTO service_tokens (name, client_id, refresh_token) VALUES ('beehiiv', $1, $2)
       ON CONFLICT (name) DO UPDATE SET client_id = $1, refresh_token = $2, updated_at = now()`, [client_id, refresh_token]),
  };
}

async function signIn(store) {
  const cur = await store.load();
  const t = await refresh(cur);
  await store.save({ client_id: cur.client_id, refresh_token: t.refresh_token });
  return connect(t.access_token);
}

async function fillDraft(blurbs, { log = console.log, store, mcp } = {}) {
  store ||= process.env.DATABASE_URL ? neonStore(process.env.DATABASE_URL) : fileStore();
  const m = mcp || await signIn(store);
  const list = await m.call('list_posts', { publication_id: PUBLICATION, status: 'published', per_page: 1, order_by: 'newest_first' });
  const source = list.posts?.[0];
  if (!source) throw new Error('No published issue to duplicate.');
  const draft = await m.call('duplicate_post', { post_id: source.id });
  log(`Duplicated "${source.title}" → draft ${draft.id}`);
  const { body } = await m.call('get_post_content', { post_id: draft.id, format: 'editor_html' });
  const operations = buildOperations(body, blurbs);
  await m.call('edit_post_content', { publication_id: PUBLICATION, post_id: draft.id, operations });
  log(`Replaced ${operations.length} items. Editor link: ${draft.editor_url}`);
  return draft.id;
}

module.exports = { fillDraft, itemHtml, locateItems, buildOperations, PUBLICATION };
