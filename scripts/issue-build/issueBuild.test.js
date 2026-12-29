// Acceptance cases for the weekly issue build; no API calls, page fetches, Airtable traffic or writes.
// Every fixture date is an offset from the issue date, and the allocation cases run for several issue
// dates (including a month and a year boundary), so no date here is ever moved by hand.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), child = require('node:child_process');
const d = require('./issueBuild.js');
const {repair, isFormUrl, quoteMatch} = require('./repair.js');
const [F,C,G] = d.SECTIONS;
const GUIDANCE = {first_demo_issue:'2026-09-10', reviewed_demo_issues:['2026-09-10','2026-09-17','2026-09-24']};
// Not included: an issue whose window spans the March clock change (e.g. 2027-03-04). buildIssues.js
// measures the window in 24-hour blocks, so in a DST timezone it admits IssueDate+11 on those weeks and the
// out-of-window case below would fail. Reported, not fixed here: buildIssues.js is not this producer's to edit.
const ISSUES = ['2026-10-01','2026-10-08','2026-10-29','2026-12-31','2027-01-07'];
let ISSUE = ISSUES[0];
const candidate = (id, venue, title=id, date=d.addDays(ISSUE,3), url='https://example.com/events/'+id) => ({record_id:id,
  snapshot_fields:{'Event Title':title,'Start Date':date,URL:url,
    LocationName:venue,Status:'New',DescriptionRaw:null},
  r7:{record_id:id,start_date:date,p_include:0.8,section_probabilities:{[F]:0.2,[C]:0.4,[G]:0.4}}});
const offer = id => ({id,reason:'A suitable activity.',evidence_quote:'',warnings:[],history_refs:[],flex_reason:'',same_outing_as:''});
const pool = (f=[],c=[],g=[]) => ({sections:d.SECTIONS.map((section,i)=>({section,ordered:[f,c,g][i].map(offer)})), exclusions:[],notes:[]});
const week = (issue=ISSUE, opts) => ({...d.weekContext(issue,GUIDANCE,opts), snapshotLabel:'October 4', recent_issues:[-7,-14,-21].map(n=>d.addDays(issue,n))});
const packetOf = rows => ({candidates:rows, history:[], coverage:{all_candidates:rows.length, click_history_through:null}});
// Ten distinct-venue records per section: enough for 5 picks + 5 replaceable alternatives everywhere.
const fullRows = () => ['f','c','g'].flatMap(k=>Array.from({length:10},(_,i)=>candidate(k+i,k.toUpperCase()+i)));
const fullPool = rows => pool(...['f','c','g'].map(k=>rows.filter(x=>x.record_id[0]===k).map(x=>x.record_id)));
let cases = 0;
function test(name, fn) {fn(); cases++; console.log('PASS '+name);}

for (const issue of ISSUES) { ISSUE = issue; const at = ' ['+issue+']';
test('identity does not merge identical titles at different venues'+at,()=>{
 assert.equal(d.sameOpportunity(candidate('a','A','Yoga'),candidate('b','B','Yoga')),false);
 assert.equal(d.sameOpportunity(candidate('a','A','Yoga'),candidate('b','A','Yoga')),true);
});
test('scarce section can use flex before a full section takes it'+at,()=>{
 const rows=[...Array.from({length:6},(_,i)=>candidate('c'+i,'C'+i)),...Array.from({length:4},(_,i)=>candidate('g'+i,'G'+i)),candidate('flex','X')];
 const result=d.allocate(ISSUE,rows,pool([],['flex',...rows.filter(x=>x.record_id[0]==='c').map(x=>x.record_id)],['flex','g0','g1','g2','g3']));
 assert.equal(result.picks.filter(x=>x.Section===G).length,5);
 assert.equal(result.picks.find(x=>x.ItemID==='flex').Section,G);
 assert.equal(new Set(result.picks.map(x=>x.ItemID)).size,result.picks.length);
});
test('venue constraint backfills, locks occupy slots, input status stays New'+at,()=>{
 const rows=[candidate('a','Same'),candidate('b','Same'),candidate('c','Other')];
 const locks=[{IssueDate:ISSUE,ItemID:'a',Section:F,Slot:1}];
 const result=d.allocate(ISSUE,rows,pool(['b','c']),locks);
 assert.equal(result.picks.find(x=>x.ItemID==='c').Slot,2);
 assert.ok(!result.picks.some(x=>x.ItemID==='b'));
 assert.ok(rows.every(x=>x.snapshot_fields.Status==='New'));
});
test('insufficient supply is explicit and out-of-window records cannot fill'+at,()=>{
 // Window is IssueDate+1..+10 inclusive: +10 fills, +11 and the issue day itself do not.
 const rows=[candidate('a','A'),candidate('b','B','b',d.addDays(ISSUE,11)),candidate('c','C','c',ISSUE),candidate('e','E','e',d.addDays(ISSUE,10))];
 const result=d.allocate(ISSUE,rows,pool(['a','b','c','e']));
 assert.deepEqual(result.picks.map(x=>x.ItemID),['a','e']); assert.equal(result.shortfalls[F],3);
});
test('stable ordering and cross-section identity survive reversed source order'+at,()=>{
 const rows=[candidate('a','A'),candidate('b','B'),candidate('c','C')];
 assert.deepEqual(d.allocate(ISSUE,rows,pool([],['a','b'],['a','c'])),d.allocate(ISSUE,[...rows].reverse(),pool([],['a','b'],['a','c'])));
});
test('alternatives are checked against each actual replacement slot'+at,()=>{
 const rows=[candidate('a','Same'),candidate('b','B'),candidate('c','C'),candidate('e','E'),candidate('f','F'),candidate('alt','Same')];
 const ranked=pool(['a','b','c','e','f','alt']); const r=d.allocate(ISSUE,rows,ranked);
 const alternatives=d.alternatives(ISSUE,rows,ranked,r.picks);
 assert.deepEqual(alternatives[F][0].replaceable_slots,[1]);
});
test('a full pool builds a slate and renders both previews'+at,()=>{
 const rows=fullRows(), built=d.buildSlate(week(),packetOf(rows),fullPool(rows));
 assert.equal(built.result.picks.length,15); assert.ok(Object.values(built.checks).every(Boolean));
 assert.ok(built.output.html.includes(week().windowLabel)&&built.output.md.includes('## '+G));
});
test('thin supply stops before render and names the section and the count'+at,()=>{
 // Deliberately thin: Golden Age has 3 usable records, Couples has 5 picks but only 2 alternatives.
 const rows=[...Array.from({length:10},(_,i)=>candidate('f'+i,'F'+i)),...Array.from({length:7},(_,i)=>candidate('c'+i,'C'+i)),...Array.from({length:3},(_,i)=>candidate('g'+i,'G'+i))];
 assert.throws(()=>d.buildSlate(week(),packetOf(rows),fullPool(rows)),e=>{
  assert.ok(e instanceof d.ThinSupplyError);
  assert.match(e.message,/For Golden Age Readers: 3 of 5 picks filled/);
  assert.match(e.message,/For Couples: 2 of 5 replaceable alternatives/);
  assert.doesNotMatch(e.message,/For Families/);
  assert.equal(e.detail.checks.filled_sections,false); assert.equal(e.detail.output,undefined);
  return true;});
});
}

ISSUE = '2026-10-08';
test('URL identity preserves occurrence query and removes tracking only',()=>{
 assert.notEqual(d.urlKey('https://x.com/p?select=2026-10-03'),d.urlKey('https://x.com/p?select=2026-09-26'));
 assert.equal(d.urlKey('https://x.com/p?utm_source=a'),d.urlKey('https://x.com/p'));
});
test('unknown IDs, duplicate ranks, missing sections and invented quotes fail',()=>{
 const rows=[candidate('a','A')]; const p=pool(['a']); d.validateRanking(p,rows,[]);
 assert.throws(()=>d.validateRanking(pool(['wrong']),rows,[]));
 assert.throws(()=>d.validateRanking(pool(['a','a']),rows,[]));
 assert.throws(()=>d.validateRanking({sections:[],exclusions:[],notes:[]},rows,[]));
 const bad=pool(['a']); bad.sections[0].ordered[0].evidence_quote='made up';
 assert.throws(()=>d.validateRanking(bad,rows,[]));
});
test('missing evidence remains null and is not described as zero history',()=>{
 const row=candidate('a','A'); const ev=d.historyFor(row,[],[]);
 assert.equal(ev.exact_url_publications,null); assert.equal(ev.exact_url_clicks,null);
 assert.equal(row.snapshot_fields.DescriptionRaw,null);
});
test('request identity changes when prompt, model, input or code changes',()=>{
 const base={model:'m',input:'a',instructions:'b'};
 for(const changed of [{...base,model:'n'},{...base,input:'z'},{...base,instructions:'z'}]) assert.notEqual(d.requestKey(base,'v1'),d.requestKey(changed,'v1'));
 assert.notEqual(d.requestKey(base,'v1'),d.requestKey(base,'v2'));
});

// ---- Week context: the values the per-run scripts hard-coded. ----
test('labels, window and season are derived from the issue date',()=>{
 const w=d.weekContext('2026-10-08',GUIDANCE);
 assert.deepEqual([w.issueLabel,w.windowLabel,w.windowStart,w.windowEnd,w.version,w.seasonPrefix],['October 8','October 9 – 18, 2026','2026-10-09','2026-10-18','v5','2025-10']);
 assert.equal(w.demoIntro,'This is the fifth demonstration. The editor reviewed the September 10, September 17 and September 24 demonstrations (none was recorded on October 1)');
 const v=d.weekContext('2026-10-01',GUIDANCE,{version:'v4b'});
 assert.deepEqual([v.windowLabel,v.version,v.demoNumber,v.unreviewedNote],['October 2 – 11, 2026','v4b',4,'']);
 assert.equal(d.weekContext('2026-10-29',GUIDANCE).windowLabel,'October 30 – November 8, 2026');
 assert.equal(d.weekContext('2026-12-31',GUIDANCE).windowLabel,'January 1 – 10, 2027');
 assert.equal(d.weekContext('2026-12-24',GUIDANCE).windowLabel,'December 25, 2026 – January 3, 2027');
 assert.match(d.weekContext('2026-10-15',GUIDANCE).demoIntro,/sixth demonstration.*\(none was recorded on October 1 or October 8\)$/);
 assert.throws(()=>d.weekContext('2026-10-32',GUIDANCE)); assert.throws(()=>d.weekContext('2026-09-17',GUIDANCE));
});
test('recency dates come from the publication history and a stale history is flagged',()=>{
 const issues=n=>({published_issues:Array.from({length:n},(_,i)=>({date:d.addDays('2026-10-08',-7*(i+1))}))});
 const fresh=d.recentIssues(issues(5),week('2026-10-08'));
 assert.deepEqual(fresh.recent_issues,['2026-10-01','2026-09-24','2026-09-17']); assert.equal(fresh.history_warning,null);
 assert.match(d.recentIssues(issues(5),week('2026-10-15')).history_warning,/2026-10-01, not 2026-10-08/);
 assert.equal(d.recentIssues(issues(5),week('2026-10-15'),['2026-10-08','2026-10-01','2026-09-24']).recent_issues[0],'2026-10-08');
});
test('both templates fill completely for any week and an unknown placeholder fails',()=>{
 // The real templates are gitignored, so a fresh clone has only the example copies; check whichever exist.
 const present=name=>[d.TEMPLATES[name],d.EXAMPLES[name]].filter(f=>fs.existsSync(path.join(__dirname,f)));
 for(const issue of ISSUES) for(const name of ['prompt','rules']) for(const file of present(name)){
  const text=d.fill(fs.readFileSync(path.join(__dirname,file),'utf8'),d.templateValues(week(issue)));
  assert.ok(!text.includes('{{')); assert.ok(text.includes(d.weekContext(issue,GUIDANCE).issueLabel));
 }
 for(const name of ['prompt','rules','guidance']) assert.ok(fs.existsSync(path.join(__dirname,d.EXAMPLES[name])));
 assert.throws(()=>d.fill('{{NOPE}}',{}));
});

// ---- Decision_Log §101: form links never reach the shortlist. ----
test('a form-linked candidate is excluded from the shortlist and recorded',()=>{
 assert.ok(isFormUrl('https://forms.gle/VWKdVSznq4vG45QA7')&&isFormUrl('https://docs.google.com/forms/d/e/abc/viewform')&&isFormUrl('HTTPS://DOCS.GOOGLE.COM/forms/x'));
 assert.ok(!isFormUrl('https://docs.google.com/document/d/abc')&&!isFormUrl('https://example.com/events/forms')&&!isFormUrl(null));
 const rows=[candidate('a','A'),candidate('gle','B','Walking Tour',undefined,'https://forms.gle/abc123'),candidate('gdoc','C','Sign Up',undefined,'https://docs.google.com/forms/d/e/xyz/viewform'),candidate('z','Z')];
 // The form records score highest, so only the rule can keep them out.
 rows[1].r7.p_include=rows[2].r7.p_include=0.99;
 const input={candidates:rows}, picked=d.shortlist(input);
 assert.deepEqual(picked.map(c=>c.record_id),['a','z']);
 assert.equal(picked.filter(c=>isFormUrl(c.snapshot_fields.URL)).length,0);
 assert.deepEqual(d.formLinked(input).map(c=>c.record_id),['gle','gdoc']);
 assert.equal(input.candidates.length,4); // the record stays a candidate; only the shortlist drops it
});
test('a replayed response that ranks a form-linked record is repaired with a receipt',()=>{
 const ranking=pool(['a','gle'],['gle','b']); ranking.exclusions=[];
 const {ranking:out,receipt}=repair(ranking,{responseSha:'s',formExcluded:[{record_id:'gle',title:'Walking Tour',url:'https://forms.gle/abc123'}],knownIds:['a','b']});
 assert.deepEqual(out.sections.map(s=>s.ordered.map(o=>o.id)),[['a'],['b'],[]]);
 assert.deepEqual(receipt.automatic[0].removed_from,[{section:F,rank:2},{section:C,rank:1}]);
 assert.equal(receipt.changed,true); assert.equal(ranking.sections[0].ordered.length,2); // input not mutated
 assert.equal(repair(pool(['a']),{responseSha:'s',formExcluded:[{record_id:'gle'}],knownIds:['a']}).receipt.changed,false);
});

// ---- Repair receipt: hand corrections are data, applied only when their precondition holds. ----
test('correction ops apply, are recorded, and refuse a failed precondition or another response',()=>{
 const ranking=pool(['a','typo'],['b','a'],['c']); ranking.sections.push(JSON.parse(JSON.stringify(ranking.sections[2])));
 ranking.sections[0].ordered[0].evidence_quote='one space';
 const file={source_response_sha256:'s',corrections:[
  {defect:'D1',op:'drop_duplicate_section',section:G},{defect:'D2',op:'remap_id',section:F,from:'typo',to:'real'},
  {defect:'D3',op:'drop_row',section:C,id:'a'},{defect:'D4',op:'set_quote',id:'a',from:'one space',to:'one  space'},{defect:'D5',op:'drop_everywhere',id:'c'}]};
 const {ranking:out,receipt}=repair(ranking,{responseSha:'s',corrections:file,knownIds:['a','b','c','real']});
 assert.deepEqual(out.sections.map(s=>s.ordered.map(o=>o.id)),[['a','real'],['b'],[]]);
 assert.equal(out.sections[0].ordered[0].evidence_quote,'one  space');
 assert.equal(receipt.hand_corrections.length,5); assert.ok(receipt.hand_corrections.every(c=>c.effect));
 assert.deepEqual(receipt.rows_before.sections.map(s=>s.ordered),[2,2,1,1]); assert.deepEqual(receipt.rows_after.sections.map(s=>s.ordered),[2,1,0]);
 const run=corrections=>()=>repair(pool(['a']),{responseSha:'s',corrections:{source_response_sha256:'s',corrections},knownIds:['a']});
 assert.throws(run([{op:'drop_row',section:F,id:'missing'}]),/precondition failed/);
 assert.throws(run([{op:'remap_id',section:F,from:'a',to:'not-shortlisted'}]),/precondition failed/);
 assert.throws(run([{op:'invent'}]),/unknown op/);
 assert.throws(()=>repair(pool(['a']),{responseSha:'other',corrections:file,knownIds:['a']}),/another response/);
});
test('an empty repeated section is dropped; a populated repeat or a lone empty section is refused',()=>{
 const fix=ranking=>repair(ranking,{responseSha:'s',corrections:{source_response_sha256:'s',corrections:[{op:'drop_empty_section',section:F}]},knownIds:['a','b','c']});
 const ranking=pool(['a'],['b'],['c']); ranking.sections.push({section:F,ordered:[]});
 assert.deepEqual(fix(ranking).ranking.sections.map(s=>[s.section,s.ordered.length]),[[F,1],[C,1],[G,1]]);
 const populated=pool(['a'],['b'],['c']); populated.sections.push(JSON.parse(JSON.stringify(populated.sections[0])));
 assert.throws(()=>fix(populated),/precondition failed/);
 assert.throws(()=>fix(pool([],['b'],['c'])),/precondition failed/);
});
test('a ranked record is removed from the exclusions; an unranked or unexcluded one is refused',()=>{
 const fix=(ranking,id)=>repair(ranking,{responseSha:'s',corrections:{source_response_sha256:'s',corrections:[{op:'drop_exclusion',id}]},knownIds:['a','b','c']});
 const ranking=pool(['a'],['b'],['c']); ranking.exclusions=[{id:'a',reason:'note'},{id:'z',reason:'out'}];
 const out=fix(ranking,'a').ranking;
 assert.deepEqual(out.exclusions.map(o=>o.id),['z']); assert.deepEqual(out.sections[0].ordered.map(o=>o.id),['a']);
 assert.throws(()=>fix(ranking,'z'),/precondition failed/);
 assert.throws(()=>fix(ranking,'b'),/precondition failed/);
});

// ---- Console bundle inputs (ship-plan item 10a): build version and displayed descriptions. ----
test('build version is a per-issue number that rises with every finished build',()=>{
 const first=d.nextBuildVersion(ISSUE,[]); assert.equal(first,1);
 const second=d.nextBuildVersion(ISSUE,[{issue_date:ISSUE,build_version:first}]);
 assert.ok(Number.isSafeInteger(second)&&second>first);
 assert.equal(d.nextBuildVersion(ISSUE,[{issue_date:ISSUE,build_version:first},{issue_date:ISSUE,build_version:second}]),3);
 // Another issue's builds do not count. A run finished before the field existed counts as one build.
 assert.equal(d.nextBuildVersion(ISSUE,[{issue_date:d.addDays(ISSUE,7),build_version:9}]),1);
 assert.equal(d.nextBuildVersion(ISSUE,[{issue_date:ISSUE}]),2);
 assert.equal(d.nextBuildVersion(ISSUE,[{issue_date:ISSUE},{issue_date:ISSUE,build_version:2}]),3);
 assert.equal(d.nextBuildVersion(ISSUE,[{issue_date:ISSUE,build_version:4}]),5);
 // From disk: only folders holding a run manifest are finished builds, and the folder being built is not its own sibling.
 const root=path.resolve(__dirname,'../../data/tracking/issue_build'),at=(...p)=>path.join(root,...p);
 const files=new Map([[at('v5_a','run_manifest.json'),JSON.stringify({issue_date:ISSUE,build_version:1})],
  [at('v5_stopped','ranked_pool.json'),'{}'],[at('v6_a','run_manifest.json'),JSON.stringify({issue_date:d.addDays(ISSUE,7),build_version:1})],
  [at('v5_b','run_manifest.json'),JSON.stringify({issue_date:ISSUE,build_version:7})]]);
 const io={existsSync:p=>p===root||files.has(p),readdirSync:()=>['v5_a','v5_stopped','v6_a','v5_b'],readFileSync:p=>files.get(p)};
 const found=d.finishedManifests(at('v5_b'),io);
 assert.deepEqual(found.map(m=>m.build_version),[1,1]);
 assert.equal(d.nextBuildVersion(ISSUE,found),2);
});
test('every displayed event carries a description and a fallback is marked as one',()=>{
 const rows=fullRows(); rows[0].snapshot_fields.DescriptionRaw='From the source.'; rows[1].snapshot_fields.DescriptionRaw='   ';
 Object.assign(rows[2].snapshot_fields,{City:'Vaughan',Source:'Library'});
 const built=d.buildSlate(week(),packetOf(rows),fullPool(rows)), events=built.displayed.events;
 const shown=[...new Set([...built.result.picks.map(p=>p.ItemID),
  ...d.SECTIONS.flatMap(s=>built.alts[s].filter(a=>a.replaceable_slots.length).slice(0,5).map(a=>a.id))])].sort();
 assert.equal(shown.length,30); assert.deepEqual(events.map(e=>e.id),shown);
 assert.ok(events.every(e=>e.description.trim().length>0&&['source','fallback'].includes(e.description_source)));
 const byId=new Map(events.map(e=>[e.id,e]));
 assert.deepEqual(byId.get('f0'),{id:'f0',series_id:d.seriesId(rows[0]),classification:'classified',description:'From the source.',description_source:'source'});
 // Same title is one series whatever the venue or time; a blank title falls back to the record id.
 assert.equal(d.seriesId({record_id:'a',snapshot_fields:{'Event Title':' Little  Explorers STORYTIME',LocationName:'Maple Library'}}),'little explorers storytime');
 assert.equal(d.seriesId({record_id:'b',snapshot_fields:{'Event Title':'Little Explorers Storytime',LocationName:'Carrville Library'}}),'little explorers storytime');
 assert.equal(d.seriesId({record_id:'c',snapshot_fields:{'Event Title':'  '}}),'id:c');
 assert.ok(events.every(e=>e.classification==='classified'&&e.series_id));
 // Whitespace is not a description. The fallback uses only the candidate's own fields.
 assert.equal(byId.get('f1').description_source,'fallback');
 assert.equal(byId.get('f1').description,d.fallbackDescription(rows[1].snapshot_fields));
 assert.equal(d.fallbackDescription({'Event Title':'Family Day!','Start Date':'2026-10-17T11:30:00-04:00',LocationName:'Library',City:'Vaughan',Source:'VPL'}),
  'Family Day! October 17, 2026 at Library, Vaughan. No description was supplied by the source (VPL).');
 assert.equal(d.fallbackDescription({'Event Title':'Yoga',LocationName:null}),'Yoga. No description was supplied by the source.');
 assert.ok(byId.get('f2').description.includes('at F2, Vaughan.')&&byId.get('f2').description.endsWith('(Library).'));
 assert.equal(events.filter(e=>e.description_source==='fallback').length,29);
 assert.equal(built.displayed.issue_date,ISSUE); assert.ok(byId.get('f1').description.startsWith('f1. '));
 assert.deepEqual(d.buildSlate(week(),packetOf(rows),fullPool(rows)).displayed,built.displayed);
});

// ---- Receipt and exit status. ----
test('the run receipt carries the human-review line with a place for who and when',()=>{
 const manifest={mode:'replay',replay:{source:'x/response.json'},git:{sha:'abc',producer_paths_uncommitted:[]},prompt_template_sha256:'t',
  form_url_exclusions:[],shortlist_form_url_matches:0,supply:Object.fromEntries(d.SECTIONS.map(s=>[s,{picks:5,replaceable_alternatives:5}])),
  repair_receipt:{automatic:[],hand_corrections:[]}};
 const text=d.receiptText(week(),manifest);
 assert.ok(text.includes(d.HUMAN_REVIEW)); assert.match(d.HUMAN_REVIEW,/HUMAN REVIEW REQUIRED/);
 assert.match(text,/Reviewed by: _+\s+Reviewed at: _+/); assert.ok(text.includes('Git SHA: abc')&&text.includes('Prompt template sha256: t'));
});
test('thin pool stops before a request is prepared',()=>{
 const thin={candidates:[...Array.from({length:14},(_,i)=>candidate('a'+i,'A'+i)),candidate('form','V','Form',undefined,'https://forms.gle/x')]};
 assert.throws(()=>d.assertPoolSupply(thin),e=>e instanceof d.ThinSupplyError&&/14 usable candidate\(s\); 15 are needed/.test(e.message));
 d.assertPoolSupply({candidates:Array.from({length:15},(_,i)=>candidate('a'+i,'A'+i))});
});
test('thin supply exits non-zero (2); other failures exit 1; replay path loads no credentials',()=>{
 const run=body=>child.spawnSync(process.execPath,['-e','const d=require('+JSON.stringify(path.join(__dirname,'issueBuild.js'))+');'+body],{encoding:'utf8'});
 const thin=run("d.runGuarded(()=>{throw new d.ThinSupplyError('Thin supply: For Couples: 4 of 5 picks filled');});");
 assert.equal(thin.status,2); assert.match(thin.stderr,/Issue build stopped: Thin supply: For Couples: 4 of 5 picks filled/);
 assert.equal(run("d.runGuarded(()=>{throw new Error('broken');});").status,1);
 const loaded=run("d.runGuarded(()=>{});console.log(Object.keys(require.cache).filter(k=>/dotenv/.test(k)).length);");
 assert.equal(loaded.status,0); assert.equal(loaded.stdout.trim(),'0');
});
// ---- Ship-plan item 16a: mechanical repairs, run end to end through finalize. ----
// Each fixture is a saved response with one defect injected. The defect shapes are the ones hand-repaired
// on #133: dropped/extra id character (v4b, v5, v6), whitespace/case/curly-quote misquotes (v1, v2b, v4b,
// v6, v6b), repeated sections (v4b identical copy, v6b empty copies), a history-ref year typo (v3). The
// event text is synthetic; only the shape of each defect is copied.
{
 const os = require('node:os'), crypto = require('node:crypto');
 const sha = x => crypto.createHash('sha256').update(x).digest('hex');
 const rid = s => 'rec'+crypto.createHash('sha256').update(s).digest('base64').replace(/[^A-Za-z0-9]/g,'').slice(0,14);
 const rec = (key, venue, extra={}) => {
  const c = candidate(rid(key), venue, 'Event '+key);
  c.snapshot_fields.DescriptionRaw = 'An afternoon programme number '+key+' with hands-on activities for everyone.';
  Object.assign(c.snapshot_fields, extra);
  return {...c, page:null, exact_url_publication_refs:null, weak_lexical_comparable_refs:[]};
 };
 const KEYS = ['f','c','g'].flatMap(k=>Array.from({length:10},(_,i)=>k+i));
 const rows = () => KEYS.map(k=>rec(k, 'Venue '+k));
 const id = k => rid(k);
 // fullPool groups by the first letter of the id, so build the pool from the keys instead.
 const poolOf = () => pool(...['f','c','g'].map(s=>KEYS.filter(k=>k[0]===s).map(id)));
 const rowOf = (ranking, k) => ranking.sections.flatMap(s=>s.ordered).find(o=>o.id===id(k));
 // A prepared run folder holding exactly what finalize reads, with the response written as the provider would return it.
 function runFinalize(ranking, packetRows=rows(), history=[]){
  const parent = fs.mkdtempSync(path.join(os.tmpdir(),'issue-build-16a-')), dir = path.join(parent,'run'); fs.mkdirSync(dir);
  const write = (n,x) => fs.writeFileSync(path.join(dir,n), typeof x==='string'?x:JSON.stringify(x,null,2)+'\n');
  const evidence = {issue_date:ISSUE, candidates:packetRows.map(c=>{const text='r7 text '+c.record_id;
   return {record_id:c.record_id, snapshot_fields:c.snapshot_fields, r7:{...c.r7, title:c.snapshot_fields['Event Title'], url:c.snapshot_fields.URL, text, text_sha256:sha(text)}};}),
   issueitems_snapshot:{records:[]}};
  write('evidence_inputs.json', evidence);
  write('preparation_manifest.json', {inputs:{}, evidence_inputs_sha256:sha(fs.readFileSync(path.join(dir,'evidence_inputs.json')))});
  write('week.json', {...week(), snapshot:'2026-10-04_1222', history_warning:null});
  write('ranking_packet.json', {...packetOf(packetRows), history});
  const request = {model:'fixture'}; write('request.json', request);
  write('request_manifest.json', {request_key:d.requestKey(request,'fixture-code'), code_sha256:'fixture-code',
   packet_sha256:sha(fs.readFileSync(path.join(dir,'ranking_packet.json'))), form_url_exclusions:[], shortlist_form_url_matches:0, page_evidence:'none', pricing_source:'fixture'});
  write('response.json', {status:'completed', id:'resp_fixture', model:'fixture', usage:{input_tokens:1000, output_tokens:100},
   output:[{type:'message', content:[{type:'output_text', text:JSON.stringify(ranking)}]}]});
  try { d.finalize(dir);
   const manifest = JSON.parse(fs.readFileSync(path.join(dir,'run_manifest.json'),'utf8'));
   return {manifest, receipt:manifest.repair_receipt, text:fs.readFileSync(path.join(dir,'RECEIPT.md'),'utf8'),
    pool:JSON.parse(fs.readFileSync(path.join(dir,'ranked_pool.json'),'utf8'))};
  } catch (e) { e.rendered = fs.existsSync(path.join(dir,'editor_preview.html')); throw e; }
  finally { fs.rmSync(parent,{recursive:true,force:true}); }
 }
 const stops = (fn, pattern) => assert.throws(fn, e => {
  assert.match(e.message, /failed validation after repair/); assert.match(e.message, pattern); assert.equal(e.rendered, false); return true;});
 const mechanical = (receipt, type) => receipt.automatic.filter(a=>a.type===type);

 test('16a: a clean response finalizes with no mechanical repair recorded',()=>{
  const out = runFinalize(poolOf());
  assert.equal(out.receipt.automatic.length, 0); assert.equal(out.receipt.changed, false);
  assert.match(out.text, /Repairs to the model response: 0 automatic, 0 from the corrections file/);
 });

 // ---- Record-id typo ----
 test('16a: a record id with one dropped or extra character is remapped when its quote is in that record',()=>{
  const ranking = poolOf(), row = rowOf(ranking,'c3'), real = id('c3');
  row.id = real.slice(0,3)+real.slice(4); // dropped character after "rec" (v4b, v5 shape)
  row.evidence_quote = 'programme number c3 with hands-on';
  const extra = poolOf(), row2 = rowOf(extra,'g7'); row2.id = id('g7')+'W'; row2.evidence_quote = 'programme number g7'; // extra trailing character (v6 shape)
  for (const [r, from, to, section] of [[ranking,row.id,real,C],[extra,row2.id,id('g7'),G]]) {
   const out = runFinalize(r), hits = mechanical(out.receipt,'record_id_typo');
   assert.equal(hits.length, 1); assert.deepEqual([hits[0].from, hits[0].to, hits[0].section], [from, to, section]);
   assert.ok(out.pool.sections.find(s=>s.section===section).ordered.some(o=>o.id===to));
   assert.match(out.text, new RegExp('record_id_typo .*'+from)); assert.match(out.text, /1 automatic/);
  }
 });
 test('16a: a record id typo stops the run when two real ids are one edit away',()=>{
  // Two listings of one series whose ids differ in the last character, both carrying the quoted text.
  const base = 'recAbCdEfGhIjKlM', twins = [rec('t1','Venue t1'), rec('t2','Venue t2')];
  twins.forEach((t,i)=>{t.record_id = t.r7.record_id = base+(i+1);});
  for (const t of twins) t.snapshot_fields.DescriptionRaw = 'Weekly series: watercolour basics for adults.';
  const ranking = poolOf(), row = rowOf(ranking,'f2'); row.id = base; row.evidence_quote = 'watercolour basics';
  stops(()=>runFinalize(ranking, [...rows(), ...twins]), new RegExp('Unknown candidate '+base));
 });
 test('16a: a record id typo stops the run when the quote is not in the one near id, or there is no quote',()=>{
  const wrongQuote = poolOf(), a = rowOf(wrongQuote,'c3'); a.id = id('c3').slice(0,3)+id('c3').slice(4);
  a.evidence_quote = 'programme number g5 with hands-on'; // text of another record: possibly the wrong real record
  stops(()=>runFinalize(wrongQuote), /Unknown candidate/);
  const noQuote = poolOf(), b = rowOf(noQuote,'c3'); b.id = id('c3').slice(0,3)+id('c3').slice(4); b.evidence_quote = '';
  stops(()=>runFinalize(noQuote), /Unknown candidate/);
  const twoEdits = poolOf(), e = rowOf(twoEdits,'c3'); e.id = id('c3').slice(0,3)+id('c3').slice(5); e.evidence_quote = 'programme number c3';
  stops(()=>runFinalize(twoEdits), /Unknown candidate/);
 });

 // ---- Misquoted text ----
 test('16a: a quote that differs from the source only in whitespace, case or typographic quotes is replaced with the source text',()=>{
  const packetRows = rows(), by = k => packetRows.find(r=>r.record_id===id(k));
  by('f1').snapshot_fields.DescriptionRaw = 'Pancake breakfast. Adults $12.00 \n Children (Under 12) $5.00'; // v6 newline shape
  by('c1').snapshot_fields['Event Title'] = 'Classic Albums Night:  Side Two';                       // v4b double space
  by('g1').snapshot_fields.DescriptionRaw = 'Come and "weave" connections with other thread-minded seniors'; // v2b curly quotes
  by('g2').snapshot_fields.DescriptionRaw = 'Your own individual pasta-making station.';              // v1 case
  const ranking = poolOf(), q = (k,quote) => { rowOf(ranking,k).evidence_quote = quote; };
  q('f1','Adults $12.00 Children (Under 12) $5.00'); q('c1','Classic Albums Night: Side Two');
  q('g1','“weave” connections with other thread-minded seniors'); q('g2','your own individual pasta-making station');
  const out = runFinalize(ranking, packetRows), hits = mechanical(out.receipt,'quote_text_mismatch');
  assert.equal(hits.length, 4);
  const to = Object.fromEntries(hits.map(h=>[h.record_id,h.to]));
  assert.deepEqual(to, {[id('f1')]:'Adults $12.00 \n Children (Under 12) $5.00', [id('c1')]:'Classic Albums Night:  Side Two',
   [id('g1')]:'"weave" connections with other thread-minded seniors', [id('g2')]:'Your own individual pasta-making station'});
  assert.equal(rowOf(out.pool,'c1').evidence_quote, 'Classic Albums Night:  Side Two');
  assert.match(out.text, /quote_text_mismatch/); assert.match(out.text, /4 automatic/);
 });
 test('a quote with an added word, an invented quote, or one that matches two source spans is marked in the warnings; the run finishes and every rank stays (Decision_Log §102, amended 2026-11-11)',()=>{
  const packetRows = rows(), by = k => packetRows.find(r=>r.record_id===id(k));
  by('f1').snapshot_fields['Event Title'] = 'Storytelling and Creative Writing (Grades 3-4)';
  by('c2').snapshot_fields.DescriptionRaw = 'Free entry. FREE parking.';
  for (const [key, quote] of [['f1','For Grades 3-4'], ['f1','a three-hour class'], ['c2','free']]) {
   const ranking = poolOf(); rowOf(ranking,key).evidence_quote = quote;
   const out = runFinalize(ranking, packetRows), hits = mechanical(out.receipt,'quote_marked_unverified');
   assert.equal(hits.length, 1); assert.equal(hits[0].quote, quote);
   assert.equal(rowOf(out.pool,key).evidence_quote, '');
   assert.ok(rowOf(out.pool,key).warnings.some(w=>w.includes(quote)));
   assert.deepEqual(out.pool.sections.map(s=>s.ordered.map(o=>o.id)), ranking.sections.map(s=>s.ordered.map(o=>o.id)));
  }
 });
 test('16a: a quote after an emoji maps back to the right source text, and 10² never matches 102 (Codex, 2026-10-15)',()=>{
  assert.deepEqual(quoteMatch('Tickets $10', '🎟 Show\ntickets $100 each.'), {to:'tickets $10'}); // was 'ickets $100'
  assert.deepEqual(quoteMatch('Tickets $100', '🎟 Show\ntickets $100 each.'), {to:'tickets $100'});
  assert.deepEqual(quoteMatch('family   fun day', '🎃🎃 Family fun day'), {to:'Family fun day'});
  assert.deepEqual(quoteMatch('Fee 102 dollars', 'Fee 10² dollars'), {none:true});
 });

 // ---- Repeated section ----
 test('16a: a repeated section is dropped when the copies are identical or all but one are empty',()=>{
  const identical = poolOf(); identical.sections.push(JSON.parse(JSON.stringify(identical.sections[1]))); // v4b shape
  const a = runFinalize(identical), hitsA = mechanical(a.receipt,'repeated_section');
  assert.equal(hitsA.length, 1); assert.equal(hitsA[0].section, C); assert.equal(hitsA[0].copies, 2);
  assert.match(a.text, /repeated_section · For Couples/);
  const empties = poolOf(); empties.sections.push(...d.SECTIONS.map(section=>({section,ordered:[]}))); // v6b shape
  empties.sections = [empties.sections[3], empties.sections[0], empties.sections[4], empties.sections[1], empties.sections[2], empties.sections[5]];
  const b = runFinalize(empties);
  assert.deepEqual(mechanical(b.receipt,'repeated_section').map(h=>h.section), d.SECTIONS);
  assert.deepEqual(b.pool.sections.map(s=>[s.section,s.ordered.length]), d.SECTIONS.map(s=>[s,10]));
 });
 test('16a: two populated copies of a section that differ stop the run',()=>{
  const ranking = poolOf(), copy = JSON.parse(JSON.stringify(ranking.sections[0])); copy.ordered.reverse(); ranking.sections.push(copy);
  stops(()=>runFinalize(ranking), /Missing\/duplicate section/);
 });

 // ---- History-ref typo ----
 const hist = ref => {const [date,section,slot] = ref.split('|'); return {ref, date, section, slot:Number(slot), url:'https://example.com/past/'+ref, displayTitle:'Past '+ref, description:null, description_truncated:false, click_observation:null};};
 const OFFERED = '2025-08-28|For Couples|3|7', NEAR = '2026-08-27|For Couples|3|7', TYPO = '2026-08-28|For Couples|3|7';
 test('16a: a history ref one character from exactly one ref offered for that record is remapped (v3 year typo)',()=>{
  const packetRows = rows(); packetRows.find(r=>r.record_id===id('c4')).weak_lexical_comparable_refs = [OFFERED];
  const ranking = poolOf(); rowOf(ranking,'c4').history_refs = [TYPO];
  // NEAR is also one character away but is not offered for this record, so it does not compete.
  const out = runFinalize(ranking, packetRows, [hist(OFFERED), hist(NEAR)]), hits = mechanical(out.receipt,'history_ref_typo');
  assert.equal(hits.length, 1); assert.deepEqual([hits[0].record_id, hits[0].from, hits[0].to], [id('c4'), TYPO, OFFERED]);
  assert.deepEqual(rowOf(out.pool,'c4').history_refs, [OFFERED]); assert.match(out.text, /history_ref_typo/);
 });
 test('a history ref with no single repair is removed and named in the receipt; the row and every rank stay (two offered refs close, or none offered)',()=>{
  const both = rows(); both.find(r=>r.record_id===id('c4')).weak_lexical_comparable_refs = [OFFERED, NEAR];
  for (const packetRows of [both, rows()]) {
   const ranking = poolOf(); rowOf(ranking,'c4').history_refs = [TYPO];
   const out = runFinalize(ranking, packetRows, [hist(OFFERED), hist(NEAR)]), hits = mechanical(out.receipt,'history_ref_removed');
   assert.equal(hits.length, 1); assert.deepEqual([hits[0].record_id, hits[0].removed], [id('c4'), TYPO]);
   assert.deepEqual(rowOf(out.pool,'c4').history_refs, []); assert.match(out.text, /history_ref_removed/);
   assert.deepEqual(out.pool.sections.map(s=>s.ordered.map(o=>o.id)), ranking.sections.map(s=>s.ordered.map(o=>o.id)));
  }
 });
 test('removing an unresolvable history ref leaves a real ref on the same row',()=>{
  const ranking = poolOf(); rowOf(ranking,'c4').history_refs = [NEAR, TYPO];
  const out = runFinalize(ranking, rows(), [hist(OFFERED), hist(NEAR)]);
  assert.deepEqual(rowOf(out.pool,'c4').history_refs, [NEAR]);
 });
 test('an exclusion naming no record in the packet is removed and named; every rank stays and the run finishes (v11 11-19 mistyped id)',()=>{
  const ranking = poolOf(); ranking.exclusions = [{id:'recNOTINPACKET0', reason:'mistyped id'}];
  const out = runFinalize(ranking), hits = mechanical(out.receipt,'unknown_exclusion_removed');
  assert.equal(hits.length, 1); assert.equal(hits[0].removed, 'recNOTINPACKET0');
  assert.deepEqual(out.pool.sections.map(s=>s.ordered.map(o=>o.id)), ranking.sections.map(s=>s.ordered.map(o=>o.id)));
  // With a corrections file too: exclusions feed no pick, so the removal still applies.
  const {ranking:fixed, receipt} = repair(ranking,{responseSha:'s',corrections:{source_response_sha256:'s',corrections:[]},knownIds:KEYS.map(id),records:rows()});
  assert.deepEqual(fixed.exclusions, []); assert.equal(receipt.automatic.filter(a=>a.type==='unknown_exclusion_removed').length, 1);
 });
 test('a ranked record that is also excluded keeps its ranking; the exclusion is removed and its reason named (v6b, v11)',()=>{
  const ranking = poolOf(), picked = ranking.sections[0].ordered[2].id;
  ranking.exclusions = [{id:picked, reason:'Not excluded; retained in Families.'}];
  const out = runFinalize(ranking), hits = mechanical(out.receipt,'ranked_exclusion_removed');
  assert.equal(hits.length, 1); assert.equal(hits[0].removed, picked); assert.match(hits[0].check, /retained in Families/);
  assert.deepEqual(out.pool.sections.map(s=>s.ordered.map(o=>o.id)), ranking.sections.map(s=>s.ordered.map(o=>o.id)));
 });
 test('an unresolvable history ref still stops the run when a corrections file exists (a person owns that response)',()=>{
  const ranking = poolOf(); rowOf(ranking,'c4').history_refs = [TYPO];
  const {ranking:out, receipt} = repair(ranking,{responseSha:'s',corrections:{source_response_sha256:'s',corrections:[]},knownIds:KEYS.map(id),records:rows(),historyRefs:[OFFERED,NEAR]});
  assert.equal(receipt.automatic.length, 0); assert.deepEqual(rowOf(out,'c4').history_refs, [TYPO]);
 });
 test('16a: hand corrections apply first and leave nothing for the automatic repair to do',()=>{
  const ranking = poolOf(); ranking.sections.push(JSON.parse(JSON.stringify(ranking.sections[1])));
  const {receipt} = repair(ranking,{responseSha:'s',corrections:{source_response_sha256:'s',corrections:[{op:'drop_duplicate_section',section:C}]},knownIds:KEYS.map(id),records:rows()});
  assert.equal(receipt.hand_corrections.length, 1); assert.equal(receipt.automatic.length, 0);
 });
 test('16a: a person\'s set_quote is never rewritten by the automatic quote repair (Codex, 2026-10-15)',()=>{
  const packetRows = rows(); packetRows.find(r=>r.record_id===id('c2')).snapshot_fields.DescriptionRaw = 'Free entry for all.';
  const ranking = poolOf(), row = rowOf(ranking,'c2'); row.evidence_quote = 'free entry!';
  const {ranking:out, receipt} = repair(ranking,{responseSha:'s',corrections:{source_response_sha256:'s',
   corrections:[{op:'set_quote',id:id('c2'),from:'free entry!',to:'FREE ENTRY'}]},knownIds:KEYS.map(id),records:packetRows});
  assert.equal(receipt.automatic.length, 0);
  assert.equal(rowOf(out,'c2').evidence_quote, 'FREE ENTRY');
 });
}
// ---- Same outing: one per section, the highest-ranked stays, the rest go to the bench. ----
{
 ISSUE = ISSUES[0];
 const marked = (ordered, marks) => {
  const ranked = pool(ordered);
  for (const [id, target] of Object.entries(marks)) ranked.sections[0].ordered.find(o=>o.id===id).same_outing_as = target;
  return ranked;
 };
 const familyRows = ids => ids.map(id=>candidate(id,'Venue '+id));
 const pickIds = result => result.picks.filter(p=>p.Section===F).map(p=>p.ItemID);

 test('same outing: the higher-ranked event stays and the next distinct event fills the slot',()=>{
  const ids=['a','b','c','poke1','poke2','e','f'], rows=familyRows(ids);
  const r=d.allocate(ISSUE,rows,marked(ids,{poke2:'poke1'}));
  assert.deepEqual(pickIds(r),['a','b','c','poke1','e']);
  assert.deepEqual(r.same_outing_held,[{section:F,id:'poke2',kept:'poke1'}]);
 });
 test('same outing: no marks gives the same picks as before and holds nothing',()=>{
  const ids=['a','b','c','e','f','g'], rows=familyRows(ids);
  const r=d.allocate(ISSUE,rows,pool(ids));
  assert.deepEqual(pickIds(r),['a','b','c','e','f']); assert.deepEqual(r.same_outing_held,[]);
 });
 test('same outing: a mark pointing down the list and a chain of three both form one group',()=>{
  const ids=['x','a','b','y','z','e','f'], rows=familyRows(ids);
  assert.deepEqual(pickIds(d.allocate(ISSUE,rows,marked(ids,{x:'y'}))),['x','a','b','z','e']);
  const chain=d.allocate(ISSUE,rows,marked(ids,{a:'x',b:'a'}));
  assert.deepEqual(pickIds(chain),['x','y','z','e','f']);
  assert.deepEqual(chain.same_outing_held.map(h=>[h.id,h.kept]),[['a','x'],['b','x']]);
 });
 test('same outing: when the top event cannot run, the next one in its group takes its place',()=>{
  const ids=['late','next','a','b','c','e'];
  const rows=ids.map(id=>id==='late'?candidate(id,'Venue late',id,d.addDays(ISSUE,11)):candidate(id,'Venue '+id));
  const r=d.allocate(ISSUE,rows,marked(ids,{next:'late'}));
  assert.deepEqual(pickIds(r),['next','a','b','c','e']); assert.deepEqual(r.same_outing_held,[]);
 });
 test('same outing: a locked event blocks the rest of its group',()=>{
  const ids=['poke1','poke2','a','b','c','e'], rows=familyRows(ids);
  const r=d.allocate(ISSUE,rows,marked(['poke2','a','b','c','e'],{}),[{IssueDate:ISSUE,ItemID:'poke1',Section:F,Slot:1}]);
  assert.ok(r.picks.some(p=>p.ItemID==='poke2')); // no mark, no limit
  const ranked=pool(['poke1','poke2','a','b','c','e']); ranked.sections[0].ordered[1].same_outing_as='poke1';
  const locked=d.allocate(ISSUE,rows,ranked,[{IssueDate:ISSUE,ItemID:'poke1',Section:F,Slot:1}]);
  assert.ok(!locked.picks.some(p=>p.ItemID==='poke2'));
 });
 test('same outing: a benched event can replace only its own group\'s pick',()=>{
  const ids=['a','b','c','poke1','poke2','e','f'], rows=familyRows(ids), ranked=marked(ids,{poke2:'poke1'});
  const r=d.allocate(ISSUE,rows,ranked), alts=d.alternatives(ISSUE,rows,ranked,r.picks);
  assert.deepEqual(alts[F].find(a=>a.id==='poke2').replaceable_slots,[r.picks.find(p=>p.ItemID==='poke1').Slot]);
  assert.equal(alts[F].find(a=>a.id==='f').replaceable_slots.length,5);
 });
 test('same outing: the same record in another section is not limited',()=>{
  const rows=familyRows(['a','b','c']);
  const ranked=pool(['a','b'],['c']); ranked.sections[0].ordered[1].same_outing_as='a';
  const r=d.allocate(ISSUE,rows,ranked);
  assert.ok(r.picks.some(p=>p.ItemID==='a'&&p.Section===F)&&r.picks.some(p=>p.ItemID==='c'&&p.Section===C)&&!r.picks.some(p=>p.ItemID==='b'));
 });
 test('same outing: a saved response without the field still repairs, validates and builds',()=>{
  const rows=fullRows(), old=fullPool(rows);
  for (const s of old.sections) for (const row of s.ordered) delete row.same_outing_as;
  const {ranking,receipt}=repair(old,{responseSha:'s',knownIds:rows.map(x=>x.record_id),records:rows});
  assert.ok(ranking.sections.every(s=>s.ordered.every(o=>o.same_outing_as==='')));
  assert.equal(receipt.automatic.length,0); assert.equal(receipt.changed,false);
  assert.equal(d.buildSlate(week(),packetOf(rows),ranking).result.picks.length,15);
 });
 test('same outing: a mark that names nothing usable is removed and named; the row and its rank stay',()=>{
  const rows=familyRows(['a','b','c','e']);
  const bad=pool(['a','b','c'],['e']);
  bad.sections[0].ordered[1].same_outing_as='nope';  // unknown id
  bad.sections[0].ordered[2].same_outing_as='e';     // lives in another section
  bad.sections[1].ordered[0].same_outing_as='e';     // itself
  const {ranking,receipt}=repair(bad,{responseSha:'s',knownIds:rows.map(x=>x.record_id),records:rows});
  assert.deepEqual(ranking.sections[0].ordered.map(o=>o.id),['a','b','c']);
  assert.ok(ranking.sections.flatMap(s=>s.ordered).every(o=>o.same_outing_as===''));
  assert.equal(receipt.automatic.filter(x=>x.type==='same_outing_mark_removed').length,3);
 });
 test('same outing: a mark left dangling by a hand correction is removed even with a corrections file',()=>{
  const rows=familyRows(['a','b']);
  const ranking=pool(['a','b']); ranking.sections[0].ordered[1].same_outing_as='a';
  const {ranking:out,receipt}=repair(ranking,{responseSha:'s',corrections:{source_response_sha256:'s',corrections:[{op:'drop_row',section:F,id:'a'}]},knownIds:['a','b'],records:rows});
  assert.equal(out.sections[0].ordered[0].same_outing_as,'');
  assert.equal(receipt.automatic.filter(x=>x.type==='same_outing_mark_removed').length,1);
 });
 test('same outing: validation refuses a mark outside the section',()=>{
  const rows=familyRows(['a','b','c']), ranked=pool(['a','b'],['c']);
  ranked.sections[0].ordered[1].same_outing_as='c';
  assert.throws(()=>d.validateRanking(ranked,rows,[]),/same_outing_as/);
 });
 test('same outing: the request schema requires the field and the receipt names who was held',()=>{
  const rows=fullRows(), ranked=fullPool(rows); ranked.sections[0].ordered[1].same_outing_as='f0';
  const built=d.buildSlate(week(),packetOf(rows),ranked);
  assert.deepEqual(built.result.same_outing_held,[{section:F,id:'f1',kept:'f0'}]);
  assert.ok(!built.result.picks.some(p=>p.ItemID==='f1'));
  const text=d.receiptText(week(),{mode:'live',git:{sha:'x'},prompt_template_sha256:'p',form_url_exclusions:[],shortlist_form_url_matches:0,
   supply:built.supply,repair_receipt:{automatic:[],hand_corrections:[]},same_outing_held:built.result.same_outing_held});
  assert.match(text,/Same outing: 1 event.*f1 \(kept f0\)/s);
 });
}
// ---- Repeats of an earlier issue (Decision_Log §119). ----
{
 ISSUE = ISSUES[0];
 const SAME = d.addDays(ISSUE,3), previous = d.addDays(ISSUE,-7), older = d.addDays(ISSUE,-14);
 const lineup = (issue_date, ...events) => ({issue_date, events:events.map(([title,date])=>({section:'families',title,date}))});
 const slate = lineups => d.buildSlate(week(), packetOf(fullRows()), fullPool(fullRows()), lineups);
 const ids = (built,section=F) => built.result.picks.filter(p=>p.Section===section).map(p=>p.ItemID);
 const label = (built,id) => built.displayed.events.find(e=>e.id===id)?.previous_run;

 test('repeat: same event and date is never picked, the next event fills the slot, and it leads the alternatives with a label',()=>{
  const built = slate([lineup(previous,[' F0 ',SAME])]);
  assert.deepEqual(ids(built),['f1','f2','f3','f4','f5']);
  assert.deepEqual(label(built,'f0'),{issue_date:previous,same_date:true});
  assert.equal(built.alts[F][0].id,'f0'); assert.equal(built.alts[F][0].replaceable_slots.length,5);
  assert.deepEqual(built.result.repeats_benched,[{section:F,id:'f0',issue_date:previous}]);
 });
 test('repeat: it stays out of every section, whichever section it ran in',()=>{
  assert.ok(!ids(slate([lineup(previous,['c0',SAME])]),C).includes('c0'));
 });
 test('repeat: the same event on a new date can still be picked and names the latest issue it ran in',()=>{
  const built = slate([lineup(older,['f0',d.addDays(ISSUE,-12)]),lineup(previous,['f0',d.addDays(ISSUE,-4)])]);
  assert.ok(ids(built).includes('f0')); assert.deepEqual(label(built,'f0'),{issue_date:previous,same_date:false});
  assert.deepEqual(built.result.repeats_benched,[]);
 });
 test('repeat: no earlier lineup gives the same slate as before, with no labels',()=>{
  assert.deepEqual(ids(slate([])),['f0','f1','f2','f3','f4']);
  assert.ok(slate([]).displayed.events.every(e=>!('previous_run' in e)));
 });
 test('repeat: two events that share only a URL are not the same event',()=>{
  const rows=[candidate('a','A','Yoga',SAME,'https://x.test/events'),candidate('b','B','Chess',SAME,'https://x.test/events')];
  assert.deepEqual([...d.previousRuns(rows,[lineup(previous,['Yoga',SAME])]).keys()],['a']);
 });
}
console.log(cases+' acceptance cases passed.');
