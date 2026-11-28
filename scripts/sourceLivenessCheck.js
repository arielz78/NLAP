// Source liveness check (ship-plan item 18, #158/#128). Read-only: reads one Candidates snapshot.
//
// "This run" = rows whose Last Auto Update is within runWindowHours of the newest one in the snapshot. R1's upsert
// sets that field on every row a source returns, new or matched, so a count of 0 means the source did not answer.
// Rule (Ariel, 2026-11-28): flag an expected source at 0, or a required field blank on more than blankShareLimit
// of a source's rows. Known-quiet sources are reported, never flagged, so a known break does not train you to
// ignore the alert. The output names sources and counts only: it lands in a public issue.
//
// CLI: node scripts/sourceLivenessCheck.js [--snapshot <candidates_*.json>] [--out <issue body .md>]
// Exit 0 clean, 2 flagged (body written to --out), 1 the check itself failed.
const fs = require('fs'), path = require('path');

function check(snapshot, cfg) {
  const recs = snapshot.records || [];
  const times = recs.map(r => Date.parse(r.fields['Last Auto Update'] || '')).filter(t => !isNaN(t));
  if (!times.length) return { flags: [{ kind: 'no-run' }], counts: {}, quiet: [], unlisted: [], runAt: null };
  const max = Math.max(...times), win = cfg.runWindowHours * 3600e3;
  const by = {};
  for (const r of recs) {
    const t = Date.parse(r.fields['Last Auto Update'] || '');
    if (isNaN(t) || max - t > win) continue;
    (by[r.fields.Source || '(blank)'] ||= []).push(r.fields);
  }
  const counts = Object.fromEntries(Object.entries(by).map(([s, rows]) => [s, rows.length]));
  const flags = [];
  for (const s of cfg.expected) {
    const rows = by[s] || [];
    if (!rows.length) { flags.push({ source: s, kind: 'zero' }); continue; }
    for (const f of cfg.requiredFields) {
      const blank = rows.filter(x => !x[f]).length;
      if (blank / rows.length > cfg.blankShareLimit) flags.push({ source: s, kind: 'blank', field: f, blank, of: rows.length });
    }
  }
  const quiet = Object.entries(cfg.knownQuiet).map(([s, note]) => ({ source: s, count: counts[s] || 0, note }));
  const listed = new Set([...cfg.expected, ...Object.keys(cfg.knownQuiet)]);
  const unlisted = Object.keys(counts).filter(s => !listed.has(s)).sort();
  return { flags, counts, quiet, unlisted, runAt: new Date(max).toISOString() };
}

function report(r, cfg, file) {
  const lines = [`Source liveness check on \`${path.basename(file)}\` (R1 run at ${r.runAt || 'unknown'}).`, ''];
  if (r.flags.length) {
    lines.push('**Flagged:**');
    for (const f of r.flags) lines.push(f.kind === 'zero' ? `- ${f.source}: 0 rows this run`
      : f.kind === 'blank' ? `- ${f.source}: ${f.field} blank on ${f.blank} of ${f.of} rows`
      : '- No row in the snapshot has a run timestamp');
    lines.push('');
  }
  lines.push('| Source | Rows this run |', '|---|---|');
  for (const s of cfg.expected) lines.push(`| ${s} | ${r.counts[s] || 0} |`);
  for (const q of r.quiet) lines.push(`| ${q.source} (known quiet: ${q.note}) | ${q.count} |`);
  for (const s of r.unlisted) lines.push(`| ${s} (not in sourceLivenessCheck.json) | ${r.counts[s]} |`);
  return lines.join('\n') + '\n';
}

if (require.main === module) {
  try {
    const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'sourceLivenessCheck.json'), 'utf8'));
    const dir = path.join(__dirname, '..', 'data', 'tracking', 'snapshots');
    const file = arg('--snapshot') || path.join(dir, fs.readdirSync(dir).filter(n => /^candidates_.*\.json$/.test(n)).sort().at(-1));
    const r = check(JSON.parse(fs.readFileSync(file, 'utf8')), cfg);
    const body = report(r, cfg, file);
    console.log(body);
    if (r.flags.length) { if (arg('--out')) fs.writeFileSync(arg('--out'), body); process.exit(2); }
  } catch (e) { console.error('Source liveness check failed: ' + e.message); process.exit(1); }
}

module.exports = { check, report };
