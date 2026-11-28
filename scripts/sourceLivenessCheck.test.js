const test = require('node:test');
const assert = require('node:assert');
const { check } = require('./sourceLivenessCheck.js');

const cfg = {
  expected: ['A', 'B'],
  knownQuiet: { Q: '#1' },
  requiredFields: ['Event Title', 'URL', 'Has Event Date'],
  blankShareLimit: 0.5,
  runWindowHours: 3,
};
const RUN = '2026-11-25T12:00:00.000Z', OLD = '2026-11-18T12:00:00.000Z';
const row = (Source, when = RUN, extra = {}) =>
  ({ fields: { Source, 'Last Auto Update': when, 'Event Title': 't', URL: 'u', 'Has Event Date': 1, ...extra } });

test('a clean run passes', () => {
  const r = check({ records: [row('A'), row('B')] }, cfg);
  assert.deepStrictEqual(r.flags, []);
  assert.deepStrictEqual(r.counts, { A: 1, B: 1 });
});

test('an expected source with no rows in this run is flagged', () => {
  const r = check({ records: [row('A'), row('B', OLD)] }, cfg);
  assert.deepStrictEqual(r.flags.map(f => [f.source, f.kind]), [['B', 'zero']]);
});

test('a known-quiet source at zero is reported, not flagged', () => {
  const r = check({ records: [row('A'), row('B'), row('Q', OLD)] }, cfg);
  assert.deepStrictEqual(r.flags, []);
  assert.deepStrictEqual(r.quiet, [{ source: 'Q', count: 0, note: '#1' }]);
});

test('a required field blank on more than half of a source\'s rows is flagged', () => {
  const r = check({ records: [row('A'), row('B', RUN, { URL: '' }), row('B', RUN, { URL: '' }), row('B')] }, cfg);
  assert.deepStrictEqual(r.flags.map(f => [f.source, f.kind, f.field]), [['B', 'blank', 'URL']]);
});

test('exactly half blank is not flagged', () => {
  const r = check({ records: [row('A'), row('B', RUN, { 'Has Event Date': 0 }), row('B')] }, cfg);
  assert.deepStrictEqual(r.flags, []);
});

test('a source not on either list is reported as new, not flagged', () => {
  const r = check({ records: [row('A'), row('B'), row('N')] }, cfg);
  assert.deepStrictEqual(r.flags, []);
  assert.deepStrictEqual(r.unlisted, ['N']);
});

test('a snapshot with no run timestamps is flagged, not passed', () => {
  const r = check({ records: [{ fields: { Source: 'A' } }] }, cfg);
  assert.deepStrictEqual(r.flags.map(f => f.kind), ['no-run']);
});
