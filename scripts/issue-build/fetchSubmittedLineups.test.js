// Inline rows only: no database. Run: node --test scripts/issue-build/fetchSubmittedLineups.test.js
'use strict';
const assert=require('node:assert/strict'), {test}=require('node:test');
const {lineupOf,fetchLineups,QUERY}=require('./fetchSubmittedLineups.js');
const row=(over={})=>({issue_date:'2026-12-31',submission_id:'s1',submitted_at:'2026-12-28T23:40:38.802Z',
  snapshot:{finalSelections:{families:[{title:'Parade',startsAt:'2027-01-02'},{title:'Skating',startsAt:'2027-01-03T10:00'}],couples:[{title:'Jazz Night',startsAt:'2027-01-09'}]},...over}});

test('reads every pick with its section and date-only date',()=>{
  assert.deepEqual(lineupOf(row()).events.map(e=>[e.section,e.title,e.date]),
    [['families','Parade','2027-01-02'],['families','Skating','2027-01-03'],['couples','Jazz Night','2027-01-09']]);
});
test('a slot the editor filled himself counts his event, not the pick underneath',()=>{
  const events=lineupOf(row({selfFilledSlots:[{sectionId:'families',slotIndex:0,event:{title:'Own Event',date:'2027-01-05',url:'https://x.test'}},{sectionId:'couples',slotIndex:0}]})).events;
  assert.deepEqual(events.map(e=>[e.title,e.self_filled]),[['Own Event',true],['Skating',false]]);
});
test('asks only for issues before the one being built',async()=>{
  let asked;const out=await fetchLineups('2027-01-07',async(text,params)=>{asked={text,params};return [row()];});
  assert.deepEqual(asked,{text:QUERY,params:['2027-01-07']});assert.match(QUERY,/issue_date < \$1/);
  assert.equal(out.issue_date,'2027-01-07');assert.equal(out.lineups.length,1);
});
