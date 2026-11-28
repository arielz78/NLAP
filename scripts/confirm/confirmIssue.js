/**
 * confirmIssue.js — the Confirm job (ship-plan item 17, Decision_Log §117). Runs on the GitHub runner after the
 * editor submits: his submission (Neon) → blurbs to his copy rules → saved to Neon → the Beehiiv draft is filled.
 * Airtable is not touched.
 *
 * State is the console's append-only `submission_receipts` table, one row per step:
 *   started   {step:'blurbs_saved', blurbs, warnings}   the paid call is done and its output is saved
 *   succeeded {step:'draft_filled', beehiivPostId, warnings}
 *   failed    {step, error}
 * A rerun reuses saved blurbs (no second model call, the same copy) and refuses a submission that already has a
 * filled draft, so a resubmit or retry never makes two drafts.
 *
 * Copy rules (Ariel, 2026-11-28, §117 "Copy rules"): title target 5 / accept ≤6 · description target 10 / accept
 * 9–11 · CTA 3 words, verb + the event's own noun / accept 2–3. A miss is regenerated once; a second miss ships and
 * is listed for the editor in the console. Nothing is marked inside the draft.
 *
 * Usage: node scripts/confirm/confirmIssue.js --issue YYYY-MM-DD
 * Env: DATABASE_URL, OPENAI_API_KEY, and the Beehiiv fill's credentials (see ./beehiivFill.js).
 */
const SECTIONS = { families: 'For Families', couples: 'For Couples', 'golden-age': 'For Golden Age Readers' };
const SHORT = { 'For Families': 'Families', 'For Couples': 'Couples', 'For Golden Age Readers': 'Golden Age' };
const MODEL = 'gpt-5.4-nano';
const LIMITS = { title: [1, 6], description: [9, 11], cta: [2, 3] };

const EMOJI_RE = /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}️?\p{Emoji_Modifier}?(?:‍\p{Extended_Pictographic}️?\p{Emoji_Modifier}?)*/gu;
const words = s => String(s || '').replace(EMOJI_RE, ' ').trim().split(/\s+/).filter(Boolean).length;
const plural = n => `${n} word${n === 1 ? '' : 's'}`;

// Word-count check against the accepted ranges. Returns the misses, named the way the editor reads them.
function checkBlurb(b) {
  const out = [];
  const t = words(b.displayTitle), d = words(b.description), c = words(b.cta);
  if (t < LIMITS.title[0] || t > LIMITS.title[1]) out.push(`title ${plural(t)}`);
  if (d < LIMITS.description[0] || d > LIMITS.description[1]) out.push(`description ${plural(d)}`);
  if (c < LIMITS.cta[0] || c > LIMITS.cta[1]) out.push(`CTA ${plural(c)}`);
  return out;
}

// The prompt. Rules from §117; the examples are the editor's own published copy (issue of 2026-11-12).
const SYSTEM_PROMPT = `You write event copy for the Vaughan Brief, a warm local events newsletter for the Greater Toronto Area. Readers are mostly women aged 35-60.

For the one event given, write three parts:
1. displayTitle: 5 words, Title Case, no emoji. Say what the reader will do or see. Not the event name copied verbatim.
2. description: exactly 10 words, one sentence, speaking to the reader ("Take the kids...", "Bring the whole crew...").
3. cta: exactly 3 words: a verb plus this event's own noun, e.g. "See Pet Expo", "Check Puppet Showtime", "Explore Winter Market". Never generic urgency such as "Book Now", "Register Today", "Don't Miss Out". Different from every CTA already used.
Plus one emoji that fits the event, in the emoji field only.

Use only facts in the event text. Never invent a price, time, age, or detail that is not there. No hype, no superlatives.

Examples of the house style:
{"emoji":"🐾","displayTitle":"Canadian Pet Expo","description":"Take your animal lovers to a dog show and grooming competition.","cta":"See Pet Expo"}
{"emoji":"🎭","displayTitle":"Big Laughs, Little Puppets","description":"Bring the whole crew for a giggle at the library.","cta":"Check Puppet Showtime"}
{"emoji":"💡","displayTitle":"Make a Lamp Together","description":"Pick colours together, then bring home a lamp you made.","cta":"Check Lamp Workshop"}`;

const SCHEMA = {
  type: 'object',
  properties: { emoji: { type: 'string' }, displayTitle: { type: 'string' }, description: { type: 'string' }, cta: { type: 'string' } },
  required: ['emoji', 'displayTitle', 'description', 'cta'], additionalProperties: false,
};

function userPrompt(item, usedCtas, miss) {
  return [
    `SECTION: ${item.section}`, `TITLE: ${item.title}`, `CITY: ${item.city || ''}`,
    `EVENT TEXT: ${String(item.description || '').slice(0, 1200)}`,
    `CTAs already used in this issue: ${usedCtas.length ? usedCtas.map(c => `"${c}"`).join(', ') : 'none'}`,
    miss ? `Your last attempt broke the length rules (${miss.join(', ')}). Fix the lengths exactly.` : '',
  ].filter(Boolean).join('\n');
}

async function callOpenAI(item, usedCtas, miss) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, max_completion_tokens: 2500,
      response_format: { type: 'json_schema', json_schema: { name: 'blurb', strict: true, schema: SCHEMA } },
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: userPrompt(item, usedCtas, miss) }],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return JSON.parse((await res.json()).choices[0].message.content);
}

// One call per item, in order. A miss is retried once with the miss named; a second miss ships with a warning.
async function writeBlurbs(items, model = callOpenAI) {
  const blurbs = [], warnings = [], used = [];
  for (const item of items) {
    let b = await model(item, [...used]);
    let miss = checkBlurb(b);
    if (miss.length) { b = await model(item, [...used], miss); miss = checkBlurb(b); }
    if (miss.length) warnings.push(`${SHORT[item.section]} slot ${item.slot}: ${miss.join(', ')}`);
    used.push(b.cta);
    blurbs.push({ section: item.section, slot: item.slot, url: item.url,
      emoji: String(b.emoji || '').trim(), displayTitle: String(b.displayTitle).replace(EMOJI_RE, '').replace(/\s+/g, ' ').trim(),
      description: String(b.description).trim(), cta: String(b.cta).trim() });
  }
  return { blurbs, warnings };
}

// The lineup to write copy for: each slot's pick, or the event he typed into a self-filled slot. A self-filled slot
// with nothing typed has no copy; the duplicated draft would still hold last week's item there, so it is a warning.
function itemsFromSubmission(snap) {
  const items = [], warnings = [];
  const selfFilled = new Map((snap.selfFilledSlots || []).map(m => [`${m.sectionId}:${m.slotIndex}`, m]));
  for (const [id, section] of Object.entries(SECTIONS)) {
    (snap.finalSelections?.[id] || []).forEach((c, i) => {
      const slot = i + 1, marker = selfFilled.get(`${id}:${i}`);
      if (marker) {
        const e = marker.event;
        if (!e || !e.title) { warnings.push(`${SHORT[section]} slot ${slot}: self-filled with no event typed in; replace last week's item in the draft`); return; }
        items.push({ section, slot, title: e.title, description: e.description || '', city: '', url: e.url, date: e.date });
        return;
      }
      items.push({ section, slot, title: c.title, description: c.description, city: c.city, url: c.sourceUrl, date: String(c.startsAt || '').slice(0, 10) });
    });
  }
  return { items, warnings };
}

async function run(issueDate, { db, model = callOpenAI, fill, log = console.log }) {
  const sub = await db.readSubmission(issueDate);
  if (!sub) throw new Error(`No submission for ${issueDate}.`);
  if (!sub.draftIsCurrent) throw new Error(`Submission ${sub.submissionId} for ${issueDate}: the editor reopened the issue and has not resubmitted. Nothing written.`);
  const receipts = await db.readReceipts(sub.id);
  const done = receipts.find(r => r.status === 'succeeded');
  if (done) throw new Error(`Submission ${sub.submissionId} already has a draft (Beehiiv post ${done.details.beehiivPostId}). Nothing written.`);

  let saved = [...receipts].reverse().find(r => r.details?.step === 'blurbs_saved' && r.details.blurbs);
  let blurbs, warnings;
  if (saved) {
    ({ blurbs, warnings = [] } = saved.details);
    log(`Reusing ${blurbs.length} saved blurbs (no model call).`);
  } else {
    const { items, warnings: slotWarnings } = itemsFromSubmission(sub.snapshot);
    const out = await writeBlurbs(items, model);
    blurbs = out.blurbs; warnings = [...slotWarnings, ...out.warnings];
    await db.addReceipt('started', { step: 'blurbs_saved', blurbs, warnings });
    log(`Saved ${blurbs.length} blurbs, ${warnings.length} warning(s).`);
  }

  let postId;
  try { postId = await fill(blurbs, { issueDate, log }); }
  catch (e) { await db.addReceipt('failed', { step: 'blurbs_saved', error: e.message, warnings }); throw e; }
  await db.addReceipt('succeeded', { step: 'draft_filled', beehiivPostId: postId, warnings });
  log(`Draft filled: Beehiiv post ${postId}.`);
  return { postId, blurbs, warnings };
}

// ── Neon ─────────────────────────────────────────────────────────────────────
const SUBMISSION_QUERY = `
  SELECT s.id, s.submission_id, s.snapshot, d.is_current AS draft_is_current
  FROM submissions s JOIN issue_builds b ON b.id = s.issue_build_id JOIN drafts d ON d.id = s.draft_id
  WHERE b.issue_date = $1::date ORDER BY s.submitted_at DESC LIMIT 1`;

function neonDb(url) {
  const sql = require('@neondatabase/serverless').neon(url);
  let pk;
  return {
    async readSubmission(issueDate) {
      const [r] = await sql.query(SUBMISSION_QUERY, [issueDate]);
      if (!r) return null;
      pk = r.id;
      return { id: r.id, submissionId: r.submission_id, snapshot: r.snapshot, draftIsCurrent: r.draft_is_current };
    },
    readReceipts: (id) => sql.query('SELECT status, details, recorded_at FROM submission_receipts WHERE submission_id = $1 ORDER BY recorded_at', [id]),
    addReceipt: (status, details) => sql.query('INSERT INTO submission_receipts (submission_id, status, details) VALUES ($1, $2, $3::jsonb)', [pk, status, JSON.stringify(details)]),
  };
}

if (require.main === module) {
  (async () => {
    const i = process.argv.indexOf('--issue'), issue = i > 0 ? process.argv[i + 1] : null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issue || '')) throw new Error('Usage: node scripts/confirm/confirmIssue.js --issue YYYY-MM-DD');
    // --dry-run (laptop): reads the live submission, makes the model calls, prints the copy. Writes no receipt and
    // fills no draft. Keys come from the local env files, as applySubmission.js and generateBlurbs.js read them.
    const dry = process.argv.includes('--dry-run');
    if (dry) {
      const path = require('path');
      require('dotenv').config({ path: path.join(__dirname, '../../NLAP_Airtable.env'), quiet: true });
      const { resolveDatabaseUrl } = require('../applySubmission.js');
      process.env.DATABASE_URL ||= resolveDatabaseUrl(process.env, path.join(__dirname, '../../apps/editor-console/.env.local')) || '';
    }
    for (const k of ['DATABASE_URL', 'OPENAI_API_KEY']) if (!process.env[k]) throw new Error(`${k} is not set`);
    const db = neonDb(process.env.DATABASE_URL);
    if (dry) {
      db.readReceipts = async () => [];
      db.addReceipt = async () => {};
      const fill = async (blurbs) => {
        for (const b of blurbs) console.log(`${SHORT[b.section]} ${b.slot}: ${b.emoji} ${b.displayTitle} | ${b.description} | ${b.cta}`);
        return '(dry run: no draft)';
      };
      const r = await run(issue, { db, fill });
      console.log('Warnings:', r.warnings.length ? '\n  ' + r.warnings.join('\n  ') : 'none');
      return;
    }
    const { fillDraft } = require('./beehiivFill.js');
    await run(issue, { db, fill: fillDraft });
  })().catch(e => { console.error(e.message); process.exit(1); });
}

module.exports = { checkBlurb, writeBlurbs, itemsFromSubmission, run, SYSTEM_PROMPT };
