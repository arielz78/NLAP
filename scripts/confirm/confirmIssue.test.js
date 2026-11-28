const test = require('node:test');
const assert = require('node:assert');
const { checkBlurb, writeBlurbs, itemsFromSubmission, run } = require('./confirmIssue.js');

const cand = (id, title) => ({ id, title, description: 'An event.', city: 'Vaughan', venue: 'Hall', sourceUrl: `https://x.test/${id}`, startsAt: '2026-12-05T10:00:00-05:00' });
const ok = { emoji: '🎭', displayTitle: 'Big Laughs Little Puppets', description: 'Bring the whole crew for a giggle at the library today.', cta: 'Check Puppet Showtime' };

test('checkBlurb: in range passes', () => {
  assert.deepStrictEqual(checkBlurb(ok), []);
});

test('checkBlurb: title over 6, description outside 9-11, CTA outside 2-3 each named', () => {
  const bad = { ...ok, displayTitle: 'One Two Three Four Five Six Seven', description: 'Too short here.', cta: 'Go' };
  assert.deepStrictEqual(checkBlurb(bad), ['title 7 words', 'description 3 words', 'CTA 1 word']);
});

test('checkBlurb: an emoji in the title is not counted as a word', () => {
  assert.deepStrictEqual(checkBlurb({ ...ok, displayTitle: '🎭 One Two Three Four Five Six' }), []);
});

test('writeBlurbs: a miss is regenerated once; a second miss ships with a warning', async () => {
  const items = [{ section: 'For Families', slot: 3, title: 'A', description: 'd', city: 'c', url: 'u' }];
  let calls = 0;
  const model = async () => { calls++; return { ...ok, displayTitle: 'One Two Three Four Five Six Seven Eight' }; };
  const { blurbs, warnings } = await writeBlurbs(items, model);
  assert.strictEqual(calls, 2);
  assert.strictEqual(blurbs.length, 1);
  assert.deepStrictEqual(warnings, ['Families slot 3: title 8 words']);
});

test('writeBlurbs: a miss fixed on the retry ships with no warning', async () => {
  const items = [{ section: 'For Couples', slot: 1, title: 'A', description: 'd', city: 'c', url: 'u' }];
  let calls = 0;
  const model = async () => (++calls === 1 ? { ...ok, cta: 'Go' } : ok);
  const { warnings } = await writeBlurbs(items, model);
  assert.strictEqual(calls, 2);
  assert.deepStrictEqual(warnings, []);
});

test('writeBlurbs: CTAs already used are passed to the next call', async () => {
  const items = [1, 2].map(slot => ({ section: 'For Families', slot, title: 'A', description: 'd', city: 'c', url: 'u' }));
  const seen = [];
  const model = async (item, used) => { seen.push([...used]); return ok; };
  await writeBlurbs(items, model);
  assert.deepStrictEqual(seen, [[], ['Check Puppet Showtime']]);
});

const snapshot = () => ({
  issueDate: '2026-12-03',
  finalSelections: {
    families: [cand('recAAAAAAAAAAAAAA1', 'Fam 1'), cand('recAAAAAAAAAAAAAA2', 'Fam 2')],
    couples: [cand('recBBBBBBBBBBBBBB1', 'Cou 1')],
    'golden-age': [],
  },
  selfFilledSlots: [
    { sectionId: 'families', slotIndex: 1, event: { title: 'His Own Event', url: 'https://own.test', date: '2026-12-06' } },
    { sectionId: 'couples', slotIndex: 0 },
  ],
});

test('itemsFromSubmission: picks and typed self-filled events become items; an empty self-filled slot is a warning', () => {
  const { items, warnings } = itemsFromSubmission(snapshot());
  assert.deepStrictEqual(items.map(i => [i.section, i.slot, i.title]), [
    ['For Families', 1, 'Fam 1'],
    ['For Families', 2, 'His Own Event'],
  ]);
  assert.deepStrictEqual(warnings, ["Couples slot 1: self-filled with no event typed in; replace last week's item in the draft"]);
});

function fakeDb(receipts = []) {
  const rows = receipts.map((r, i) => ({ ...r, recorded_at: new Date(2026, 0, 1, 0, i).toISOString() }));
  return {
    rows,
    readSubmission: async () => ({ id: 'pk-1', submissionId: 'sub-1', snapshot: snapshot(), draftIsCurrent: true }),
    readReceipts: async () => rows,
    addReceipt: async (status, details) => { rows.push({ status, details, recorded_at: new Date().toISOString() }); },
  };
}

test('run: blurbs are saved before the draft is filled, then a success receipt names the post', async () => {
  const db = fakeDb();
  const order = [];
  await run('2026-12-03', { db, model: async () => ok, fill: async (b) => { order.push(['fill', db.rows.length]); return 'post_1'; } });
  assert.deepStrictEqual(db.rows.map(r => [r.status, r.details.step]), [['started', 'blurbs_saved'], ['succeeded', 'draft_filled']]);
  assert.deepStrictEqual(order, [['fill', 1]]);
  assert.strictEqual(db.rows[1].details.beehiivPostId, 'post_1');
});

test('run: a rerun after a failed fill reuses the saved blurbs and makes no model call', async () => {
  const db = fakeDb([{ status: 'started', details: { step: 'blurbs_saved', blurbs: [{ section: 'For Families', slot: 1 }], warnings: [] } },
                     { status: 'failed', details: { step: 'blurbs_saved', error: 'beehiiv down' } }]);
  let modelCalls = 0, filled;
  await run('2026-12-03', { db, model: async () => { modelCalls++; return ok; }, fill: async (b) => { filled = b; return 'post_2'; } });
  assert.strictEqual(modelCalls, 0);
  assert.deepStrictEqual(filled, [{ section: 'For Families', slot: 1 }]);
  assert.strictEqual(db.rows.at(-1).status, 'succeeded');
});

test('run: a submission that already has a filled draft is refused', async () => {
  const db = fakeDb([{ status: 'succeeded', details: { step: 'draft_filled', beehiivPostId: 'post_0' } }]);
  await assert.rejects(run('2026-12-03', { db, model: async () => ok, fill: async () => 'x' }), /already has a draft.*post_0/);
});

test('run: a failed fill appends a failed receipt and rethrows', async () => {
  const db = fakeDb();
  await assert.rejects(run('2026-12-03', { db, model: async () => ok, fill: async () => { throw new Error('token expired'); } }), /token expired/);
  assert.deepStrictEqual(db.rows.at(-1).status, 'failed');
  assert.match(db.rows.at(-1).details.error, /token expired/);
});

test('run: a submission the editor reopened is refused before anything is written', async () => {
  const db = fakeDb();
  db.readSubmission = async () => ({ id: 'pk-1', submissionId: 'sub-1', snapshot: snapshot(), draftIsCurrent: false });
  await assert.rejects(run('2026-12-03', { db, model: async () => ok, fill: async () => 'x' }), /reopened/);
  assert.strictEqual(db.rows.length, 0);
});
