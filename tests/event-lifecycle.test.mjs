import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {blank} from '../src/engine.js';
import {demoLifecycle,eventActions,paused,frozen,refundTotal,refundRemaining,pollDelay} from '../src/event-lifecycle.js';
import {retryExact,diagnostics,measured} from '../src/diagnostics.js';
const fixture=()=>({...blank(),events:[{id:'e',status:'open',fee:300000,revision:1,sport:'futsal'}],registrations:[{id:'r',eventId:'e',payment:'paid',eligibility:'approved',team:'Tim'}]});
const transition=(s,mode,extra={})=>demoLifecycle(s,'event_lifecycle',{id:'e',mode,note:'Alasan uji',expectedRevision:s.events[0].revision,...extra});
test('postpone leaves team and payment intact, resume has explicit schedule and current revision',()=>{
 const s=fixture(),p=transition(s,'postpone');assert.equal(p.events[0].status,'postponed');assert.ok(frozen(p.events[0]));assert.ok(paused(p.events[0]));assert.deepEqual(p.registrations,s.registrations);
 assert.throws(()=>transition(p,'resume'),/Tanggal/);
 const resumed=transition(p,'resume',{start:'2030-01-02',end:'2030-01-03',resumeStatus:'closed'});
 assert.equal(resumed.events[0].status,'closed');assert.equal(paused(resumed.events[0]),false);assert.equal(resumed.events[0].revision,3);
 assert.throws(()=>demoLifecycle(resumed,'event_lifecycle',{id:'e',mode:'cancel',note:'Alasan uji',expectedRevision:1}),/perangkat lain/);
});
test('postponement may keep registration open but never allow further drawing after draw exists',()=>{
 const s=fixture();const p=transition(s,'postpone',{keepRegistrationOpen:true,registrationDeadline:new Date(Date.now()+86400000).toISOString()});
 assert.equal(p.events[0].status,'open');assert.ok(paused(p.events[0]));assert.equal(frozen(p.events[0]),false);
 s.matches.push({eventId:'e',id:'m'});assert.throws(()=>transition(s,'postpone',{keepRegistrationOpen:true}),/Drawing/);
});
test('cancellation is terminal, archives are reversible only as visibility, delete is draft empty only',()=>{
 const s=fixture(),c=transition(s,'cancel');assert.equal(c.events[0].status,'cancelled');assert.deepEqual(c.registrations,s.registrations);
 assert.throws(()=>transition(c,'resume'),/tidak tersedia/);
 const a=transition(c,'archive');assert.ok(a.events[0].archivedAt);assert.deepEqual(eventActions(a.events[0]),['unarchive']);
 const u=transition(a,'unarchive');assert.equal(u.events[0].status,'cancelled');
 s.events[0].status='draft';assert.throws(()=>transition(s,'delete'),/tidak tersedia/);s.registrations=[];
 const d=transition(s,'delete');assert.equal(d.events.length,0);assert.equal(d.audit[0].details.deletedEventId,'e');
});
test('refund ledger preserves original payment, caps amounts and supports exact retry / void',()=>{
 const s=transition(fixture(),'cancel');const payload={id:'r',refundId:'f1',amount:100000,date:'2026-12-21',reference:'REF-A',note:'Alasan uji'};
 const one=demoLifecycle(s,'refund_add',payload);assert.equal(refundTotal(one.refunds,'e'),100000);assert.equal(one.registrations[0].payment,'paid');assert.equal(refundRemaining(one.events[0],one.registrations[0]),200000);
 assert.equal(demoLifecycle(one,'refund_add',payload).refunds.length,1);
 assert.throws(()=>demoLifecycle(one,'refund_add',{...payload,refundId:'f2',reference:'REF-B',amount:200001}),/Nominal/);
 const full=demoLifecycle(one,'refund_add',{...payload,refundId:'f2',reference:'REF-B',amount:200000});assert.equal(refundTotal(full.refunds,'e'),300000);
 const v=demoLifecycle(full,'refund_void',{id:'f2',note:'Koreksi uji'});assert.equal(v.refunds.length,2);assert.equal(refundTotal(v.refunds,'e'),100000);
 assert.throws(()=>demoLifecycle({...s,role:'panitia'},'refund_add',payload),/Admin Utama/);
});
test('bounded polling jitter and single exact retry; counters contain no request payload',async()=>{
 assert.equal(pollDelay(0,()=>0),27000);assert.ok(pollDelay(0,()=>0.9)<41000);assert.equal(pollDelay(9,()=>0.9),120000);
 let attempts=0;const value=await retryExact(()=>measured(async()=>{if(++attempts===1)throw Object.assign(Error('timeout'),{code:'KSH_NETWORK'});return 1;}));
 assert.equal(value,1);assert.equal(attempts,2);
 await assert.rejects(()=>retryExact(()=>measured(async()=>{throw Error('Pendaftaran berubah di perangkat lain');})),/perangkat lain/);
 assert.ok(diagnostics().network>=1&&diagnostics().conflict>=1);
});
test('migration includes event locks, private refund ledger, tombstone and public-only pulse',async()=>{
 const sql=await readFile(new URL('../supabase/migrations/202612210008_v17_event_lifecycle.sql',import.meta.url),'utf8');
 for(const pattern of [/begin;/,/commit;/,/refunds enable row level security/,/revoke all on ksh.refunds/,/pg_advisory_xact_lock/,/event_deleted/,/lifecycleVersion','1.7'/,/ksh_public_pulse/,/total_refunded\+refund_amount>paid_amount/,/expectedRevision/,/ksh\.v16_can_edit/,/new_status:='postponed'/])assert.match(sql,pattern);
 assert.doesNotMatch(sql,/drop (table|schema)|truncate /i);
});
