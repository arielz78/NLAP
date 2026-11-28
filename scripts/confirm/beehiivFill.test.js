const test = require('node:test');
const assert = require('node:assert');
const { itemHtml, locateItems, buildOperations, fillDraft } = require('./beehiivFill.js');

const section = (h, ids) => `<div data-type="section" class="node-section" data-node-hash="h${h.length}"><h3 data-id="x"><strong>${h}</strong></h3>`
  + ids.map((id, i) => `<ol data-id="${id}"${i ? ` start="${i + 1}"` : ''}><li><p>old</p></li></ol>`).join('<p></p>') + '</div>';
const ids = p => [1, 2, 3, 4, 5].map(n => `${p}${n}`);
const BODY = '<h5 data-node-hash="top">VB</h5>' + section('For Families', ids('f')) + section('For Couples', ids('c'))
  + section('For Golden Age Readers ', ids('g')) + '<div data-type="section" data-node-hash="la"><p>Local Aroma</p><ol data-id="la1"></ol></div>';
const blurb = (section, slot) => ({ section, slot, url: 'https://e.test/x?a=1&b=2', emoji: '🎄', displayTitle: 'A <b> Title', description: 'Desc.', cta: 'See It' });

test('locateItems: each event section maps slot → list id; other sections ignored', () => {
  const w = locateItems(BODY);
  assert.deepStrictEqual(Object.keys(w), ['For Families', 'For Couples', 'For Golden Age Readers']);
  assert.deepStrictEqual(w['For Couples'], { 1: 'c1', 2: 'c2', 3: 'c3', 4: 'c4', 5: 'c5' });
});

test('buildOperations: one replace per blurb, on that slot\'s list', () => {
  const ops = buildOperations(BODY, [blurb('For Families', 2), blurb('For Golden Age Readers', 5)]);
  assert.deepStrictEqual(ops.map(o => [o.type, o.target]), [['replace', 'f2'], ['replace', 'g5']]);
});

test('buildOperations: a layout missing an item stops before any edit', () => {
  assert.throws(() => buildOperations(BODY.replace('data-id="c4"', 'data-id="c4" data-x'), [blurb('For Families', 1)]), /expected layout.*For Couples item 4/);
});

test('itemHtml: text and URLs are escaped; slot 1 has no start attribute', () => {
  const h = itemHtml(blurb('For Families', 1));
  assert.match(h, /^<ol><li>/);
  assert.match(h, /href="https:\/\/e\.test\/x\?a=1&amp;b=2"/);
  assert.match(h, /A &lt;b&gt; Title/);
  assert.match(itemHtml(blurb('For Families', 3)), /^<ol start="3">/);
});

test('fillDraft: duplicates the newest published issue, then edits only the duplicate', async () => {
  const calls = [];
  const mcp = { async call(name, args) {
    calls.push([name, args.post_id]);
    if (name === 'list_posts') return { posts: [{ id: 'post_pub', title: 'Last week' }] };
    if (name === 'duplicate_post') return { id: 'post_new', editor_url: 'u' };
    if (name === 'get_post_content') return { body: BODY };
    return {};
  } };
  const id = await fillDraft([blurb('For Families', 1)], { mcp, log: () => {} });
  assert.strictEqual(id, 'post_new');
  assert.deepStrictEqual(calls, [['list_posts', undefined], ['duplicate_post', 'post_pub'], ['get_post_content', 'post_new'], ['edit_post_content', 'post_new']]);
});
