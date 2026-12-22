import test from 'node:test';
import assert from 'node:assert/strict';
import {PROCEDURES,AUTHORITY,ROLE_COLUMNS,ROLE_DUTIES,MAINTENANCE,CHECKLISTS,visibleProcedures,visibleMaintenance,visibleChecklists,createChecklistSession,MANUAL_TABS} from '../src/operational-manual.js';
test('SOP coverage, unique identifiers and complete control/evidence fields',()=>{
 assert.equal(MANUAL_TABS.length,5);
 assert.equal(PROCEDURES.length,16);
 assert.equal(new Set(PROCEDURES.map(x=>x.id)).size,16);
 for(const p of PROCEDURES){assert.ok(p.owner&&p.prereq&&p.gate&&p.output.length&&p.steps.length>=3);assert.ok(p.roles.every(r=>ROLE_COLUMNS.includes(r)));}
 assert.equal(visibleProcedures('admin').length,16);
 assert.ok(visibleProcedures('participant','nametag').some(p=>p.id==='SOP-08'));
 assert.ok(!visibleProcedures('operator').some(p=>p.id==='SOP-14'));
 assert.ok(visibleProcedures('public').every(p=>p.roles.includes('public')));
});
test('role matrix restricts privileged functions and includes handoff for every role',()=>{
 for(const r of ROLE_COLUMNS){assert.ok(ROLE_DUTIES[r].responsibilities.length);assert.ok(ROLE_DUTIES[r].handoff);}
 for(const row of AUTHORITY){assert.equal(row.cells.length,ROLE_COLUMNS.length);assert.ok(row.cells.every(c=>['K','T','R','S','–'].includes(c)));}
 for(const id of ['users','finance'])assert.deepEqual(AUTHORITY.find(r=>r.id===id).cells,['K','–','–','–','–']);
 assert.equal(AUTHORITY.find(r=>r.id==='pay').cells.filter(c=>c==='K').length,1);
});
test('role-aware maintenance separates admin recovery and account handover from public guidance',()=>{
 assert.equal(visibleMaintenance('admin').length,7);
 assert.deepEqual(visibleMaintenance('public').map(x=>x.id),['M-03']);
 assert.ok(!visibleMaintenance('participant').some(x=>x.id==='M-06'));
 assert.ok(visibleMaintenance('admin','cadangan').some(x=>x.id==='M-02'));
});
test('checklists filter individual items, search, and isolate temporary session by event/account/role',()=>{
 assert.equal(CHECKLISTS.length,10);
 for(const c of CHECKLISTS){assert.equal(new Set(c.items.map(i=>i.id)).size,c.items.length);assert.ok(c.items.every(i=>i.roles.every(r=>c.roles.includes(r))));}
 const list=visibleChecklists('admin').find(c=>c.id==='CL-01'),panitia=visibleChecklists('panitia').find(c=>c.id==='CL-01');
 assert.equal(list.items.length,5);assert.equal(panitia.items.length,4);
 assert.ok(!visibleChecklists('participant').some(c=>c.id==='CL-10'));
 assert.ok(visibleChecklists('admin','refund').length>0);
 const s=createChecklistSession(),a=['user1','admin','admin','event1'],b=['user1','admin','admin','event2'],c=['user2','admin','admin','event1'],d=['user1','admin','panitia','event1'];
 assert.equal(s.set(a,list,'invalid',true),false);assert.equal(s.set(a,list,'i1',true),true);
 assert.equal(s.count(a,list),1);assert.equal(s.count(b,list),0);assert.equal(s.count(c,list),0);assert.equal(s.count(d,panitia),0);
 assert.equal(s.set(d,panitia,'i4',true),false);
 s.reset(a,list);assert.equal(s.count(a,list),0);
 s.set(a,list,'i1',true);assert.equal(createChecklistSession().count(a,list),0);s.clear();assert.equal(s.count(a,list),0);
});
