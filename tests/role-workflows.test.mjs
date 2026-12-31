import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,rm,appendFile,copyFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {WORKFLOWS,GUIDE_RELEASE,filterWorkflow,workflowFocus} from '../src/role-workflows.js';
import {guideRoles,guideData,filterFAQ} from '../src/help-center.js';
import {EDITION} from '../src/edition.js';
import {MANUAL_VERSION} from '../src/operational-manual.js';
import {manualContent} from '../scripts/manual-content.mjs';
import {checkManual} from '../scripts/manual-check.mjs';
test('all five workflows include sequential jobs, actual menu paths, prerequisites, outcomes, handoff and guardrails',()=>{
 assert.deepEqual(Object.keys(WORKFLOWS),Object.keys(guideRoles));
 assert.equal(Object.values(WORKFLOWS).flat().length,38);
 const ids=new Set();
 const permitted={admin:['settings','events','users','registrations','meeting','print-center','matchday','reports','finance'],panitia:['dashboard','registrations','meeting','drawing','matchday','print-center','reports'],operator:['dashboard','matchday','print-center','matches'],participant:['events','registrations','master','print-center','matchday'],public:[null]};
 for(const [role,steps] of Object.entries(WORKFLOWS)){
  assert.ok(guideData[role].length);
  for(const s of steps){
   assert.ok(!ids.has(s.id));ids.add(s.id);
   assert.ok(s.stage&&s.title&&s.path&&s.ready&&s.result&&s.stop&&s.handoff&&s.steps.length>=2);
   assert.ok(permitted[role].includes(s.menu),role+': '+s.menu);
  }
  assert.deepEqual(filterWorkflow(role).map(s=>s.sequence),steps.map((_,i)=>i+1));
 }
});
test('workflow search filters role content without losing original order; all roles have current FAQ',()=>{
 assert.deepEqual(filterWorkflow('admin','Kelola tata tertib (PDF)').map(s=>s.id),['A03']);
 assert.ok(filterWorkflow('participant','Download tata tertib').some(x=>x.id==='F01'));
 assert.ok(filterWorkflow('operator','konflik').some(x=>x.id==='O06'));
 assert.equal(filterWorkflow('operator','LPJ').some(x=>x.menu==='finance'),false);
 assert.deepEqual(filterWorkflow('public','Kelola tata tertib (PDF)'),[]);
 for(const r of Object.keys(guideRoles)){assert.ok(filterFAQ(r,'tata tertib').length);assert.ok(filterFAQ(r,'otomatis').length);}
});
test('suggestion follows event phase without marking jobs complete or granting access',()=>{
 assert.equal(workflowFocus('admin',null).id,'A01');
 assert.equal(workflowFocus('admin',{status:'open'}).id,'A06');
 assert.equal(workflowFocus('admin',{status:'open',lifecyclePhase:'postponed'}).id,'A10');
 assert.equal(workflowFocus('admin',{status:'finished',archivedAt:'x'}).id,'A12');
 assert.equal(workflowFocus('panitia',{status:'closed'}).id,'P04');
 assert.equal(workflowFocus('operator',{status:'running'}).id,'O02');
 assert.equal(workflowFocus('participant',{status:'cancelled'}).id,'F08');
});
test('version-specific manual export contains every workflow job and release controls',async()=>{
 assert.equal(EDITION.version,GUIDE_RELEASE.version);
 assert.equal(MANUAL_VERSION,GUIDE_RELEASE.version);
 const md=manualContent();
 for(const s of Object.values(WORKFLOWS).flat())assert.ok(md.includes(s.title),s.title);
 assert.ok(md.includes('Pembaruan versi'));assert.ok(md.includes('SOP turnamen'));
 assert.equal(await checkManual(),GUIDE_RELEASE.version);
});
test('release gate rejects unreviewed code changes before build',async()=>{
 const temp=await mkdtemp(join(tmpdir(),'ksh-guide-gate-'));
 try{
  for(const p of ['src','functions','scripts','docs','supabase','.github'])await cp(p,join(temp,p),{recursive:true});
  for(const f of ['package.json','package-lock.json','README.md'])await copyFile(f,join(temp,f));
  const run=()=>spawnSync(process.execPath,['scripts/manual-check.mjs'],{cwd:temp,encoding:'utf8'});
  assert.equal(run().status,0);
  await appendFile(join(temp,'src/app.js'),'\n// simulated unreviewed application change\n');
  const failed=run();assert.notEqual(failed.status,0);assert.match(failed.stderr,/berubah setelah tinjauan/);
 }finally{await rm(temp,{recursive:true,force:true});}
});
