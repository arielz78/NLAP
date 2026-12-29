// Lineups the editor submitted for earlier issues, read from the console's database (read-only, one query).
// The build runs before the previous issue is published, so the publication history cannot show that issue's
// events; these lineups can. issueBuild.js finalize uses them for the repeat rule (Decision_Log §119).
// Use: node scripts/issue-build/fetchSubmittedLineups.js --issue YYYY-MM-DD --out <file>
// DATABASE_URL comes from the environment, then from the console's .env.local, as in applySubmission.js.
'use strict';
const fs=require('node:fs'), path=require('node:path');
const CONSOLE_ENV=path.resolve(__dirname,'../../apps/editor-console/.env.local');
const SCHEMA='submitted-lineups/1';
// The latest submission of each issue before the one being built.
const QUERY=`
  SELECT DISTINCT ON (b.issue_date) b.issue_date::text AS issue_date, s.submission_id, s.submitted_at, s.snapshot
  FROM submissions s JOIN issue_builds b ON b.id = s.issue_build_id
  WHERE b.issue_date < $1::date
  ORDER BY b.issue_date, s.submitted_at DESC`;

// What ran in each slot. In a slot the editor filled himself the pick underneath did not run; his own event did.
function lineupOf(row){
  const own=new Map((row.snapshot.selfFilledSlots||[]).map(s=>[s.sectionId+':'+s.slotIndex,s.event]));
  const events=Object.entries(row.snapshot.finalSelections).flatMap(([section,picks])=>picks.map((pick,i)=>{
    const key=section+':'+i;
    if(!own.has(key))return {section,title:pick.title,date:String(pick.startsAt).slice(0,10),self_filled:false};
    const event=own.get(key);return event&&{section,title:event.title,date:event.date,self_filled:true};
  })).filter(Boolean);
  return {issue_date:row.issue_date,submission_id:row.submission_id,submitted_at:new Date(row.submitted_at).toISOString(),events};
}
async function fetchLineups(issue,query){return {schema_version:SCHEMA,issue_date:issue,lineups:(await query(QUERY,[issue])).map(lineupOf)};}

async function main(argv){
  const value=flag=>{const i=argv.indexOf(flag);return i<0?undefined:argv[i+1];};
  const issue=value('--issue'),out=value('--out');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(issue||'')||!out)throw new Error('Use: fetchSubmittedLineups.js --issue YYYY-MM-DD --out <file>');
  const url=process.env.DATABASE_URL?.trim()||(fs.existsSync(CONSOLE_ENV)&&require('dotenv').parse(fs.readFileSync(CONSOLE_ENV)).DATABASE_URL?.trim());
  if(!url)throw new Error('DATABASE_URL is not set in the environment or in the console\'s .env.local');
  const sql=require('@neondatabase/serverless').neon(url);
  const result=await fetchLineups(issue,(text,params)=>sql.query(text,params));
  fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log('Submitted lineups before '+issue+': '+result.lineups.length+' (latest '+(result.lineups.at(-1)?.issue_date||'none')+')');
}
module.exports={SCHEMA,QUERY,lineupOf,fetchLineups};
// A driver error can quote the connection string, so it is hidden before printing.
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error('Submitted lineups not read: '+String(e.message).replace(/postgres(?:ql)?:\/\/\S+/gi,'[connection string hidden]'));process.exitCode=1;});
