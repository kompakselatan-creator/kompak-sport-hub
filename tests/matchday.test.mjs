import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,draw} from '../src/engine.js';
import {demoMatchday,generateSchedule,matchOps,scoreFromEvents,statistics,verificationURL} from '../src/matchday.js';
const e={id:'event',name:'Cup',sport:'futsal',status:'running',start:'2030-01-01',end:'2030-01-02',minPlayers:1,maxPlayers:14,fee:0,bestOf:3};
const regs=n=>Array.from({length:n},(_,i)=>({id:'r'+i,eventId:e.id,team:'Tim '+i,eligibility:'approved',payment:'paid',players:[{athleteId:'p'+i,name:'Pemain '+i,jerseyNumber:i+1}]}));
function fixture(n=2){const s=blank();s.events=[e];s.registrations=regs(n);s.matches=draw(e.id,s.registrations,true);return s;}
test('schedule groups rounds, separates courts, rejects date overflow',()=>{const s=fixture(8);let rows=generateSchedule(s,e,{start:'2030-01-01T08:00',courts:['A','B']});assert.equal(rows.length,s.matches.filter(m=>m.status!=='bye').length);assert.equal(rows[0].scheduled,rows[1].scheduled);assert.notEqual(rows[0].venue,rows[1].venue);let first=rows.filter(r=>s.matches.find(m=>m.id===r.id).round===1),second=rows.filter(r=>s.matches.find(m=>m.id===r.id).round===2);assert.ok(Date.parse(second[0].scheduled+'Z')-Date.parse(first.at(-1).scheduled+'Z')>=50*60000);assert.throws(()=>generateSchedule(s,e,{start:'2030-01-02T23:50',courts:['A']}),/tanggal event/i);});
test('detailed match: DSP, presence, stale operations, own goal, correction, idempotent event, final score',()=>{
 let s=fixture(),m=s.matches[0],mid=m.id;
 function act(a,p={}){s=demoMatchday(s,a,{id:mid,expectedRevision:matchOps(s,mid).revision,...p});}
 assert.throws(()=>act('match_start'),/Lengkapi/);
 act('assign_match',{referee1:'Wasit A'});
 for(const rid of [m.a,m.b]){const pid=s.registrations.find(r=>r.id===rid).players[0].athleteId;act('lineup_save',{registrationId:rid,lineup:[{playerId:pid,starter:true}]});act('checkin',{registrationId:rid,playerId:pid,present:true});}
 act('match_start');
 const rid=m.a,pid=s.registrations.find(r=>r.id===rid).players[0].athleteId;let goal={incidentId:'g1',registrationId:rid,playerId:pid,minute:1,kind:'goal'};
 const old=matchOps(s,mid).revision;act('incident_add',goal);act('incident_add',{...goal,expectedRevision:old});assert.equal(s.incidents.length,1);
 assert.throws(()=>act('match_phase',{phase:'second',expectedRevision:old}),/perangkat lain/);
 act('incident_add',{...goal,incidentId:'g2',kind:'own_goal',minute:2});assert.deepEqual(scoreFromEvents(s,m),{scoreA:1,scoreB:1});
 act('incident_void',{incidentId:'g2',note:'Koreksi hasil wasit'});assert.equal(s.matches[0].scoreB,0);
 act('match_finalize',{penA:0,penB:0});assert.equal(s.matches[0].winner,m.a);assert.equal(s.matches[0].status,'final');assert.equal(statistics(s,e.id)[0].goals,1);assert.equal(statistics(s,e.id)[0].ownGoals,0);
});
test('public statistics group by pseudonymous key, exclude void and unfinished matches',()=>{const s=fixture(),mid=s.matches[0].id;s.matches[0].status='final';const i={eventId:e.id,matchId:mid,registrationId:'r0',playerKey:'hash',jersey:'7',kind:'goal',minute:1};s.incidents=[i,{...i,kind:'yellow'},{...i,voidedAt:'now'}];const [r]=statistics(s,e.id);assert.equal(r.goals,1);assert.equal(r.yellow,1);assert.equal(r.playerName,undefined);s.matches[0].status='live';assert.equal(statistics(s,e.id).length,0);});
test('QR contains only registration/player identifiers, not a bearer credential',()=>{const u=new URL(verificationURL('r','p','https://example.test'));assert.equal(u.searchParams.get('verify'),'r');assert.equal(u.searchParams.get('player'),'p');assert.equal(u.hash,'');});
