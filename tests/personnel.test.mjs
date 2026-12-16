import test from 'node:test';import assert from 'node:assert/strict';
import {readLimits,normalizeRoster,teamPersons,teamCounts,canReadRoster,rosterCSVRows,csvEncode} from '../src/personnel.js';
const event={id:'event',personnelLimits:{coach:1,assistant:1,medical:1}};
const players=[{name:'P1',region:'Kedamin',type:'local',jerseyNumber:10,position:'kiper'},{name:'P2',region:'Luar',type:'outside',jerseyNumber:11,position:'pivot'}];
const input={teamOrigin:' Kedamin ',personnel:[{role:'coach',name:' Coach '},{role:'medical',name:'Medic'},{role:'assistant',name:''}],players};
test('event limits support 0–3 each with default one, personnel outside count separate',()=>{
 assert.deepEqual(readLimits({},{}),{coach:1,assistant:1,medical:1});
 assert.deepEqual(readLimits({limit_coach:'2',limit_assistant:'0',limit_medical:'3'},event),{coach:2,assistant:0,medical:3});
 assert.throws(()=>readLimits({limit_medical:'4'},event),/0–3/);
 const p=normalizeRoster(input,event);
 assert.equal(p.registrationFormat,'1.4');assert.equal(p.teamOrigin,'Kedamin');
 assert.deepEqual(p.personnel,[{role:'coach',name:'Coach'},{role:'medical',name:'Medic'}]);
 const r={...p,manager:'Official'};
 assert.deepEqual(teamCounts(r),{players:2,outside:1,official:1,coach:1,assistant:0,medical:1,total:5});
 assert.equal(teamPersons(r)[0].role,'official');
});
test('invalid or duplicate numbers, excess and disabled roles, missing origin rejected',()=>{
 assert.throws(()=>normalizeRoster({...input,teamOrigin:''},event),/Asal tim/);
 assert.throws(()=>normalizeRoster({...input,players:[...players,{...players[0],name:'P3'}]},event),/ganda/);
 assert.throws(()=>normalizeRoster({...input,players:[{...players[0],jerseyNumber:0}]},event),/1–99/);
 assert.throws(()=>normalizeRoster({...input,personnel:[{role:'coach',name:'A'},{role:'coach',name:'B'}]},event),/melebihi/);
 assert.throws(()=>normalizeRoster(input,{personnelLimits:{coach:0,assistant:0,medical:0}}),/melebihi/);
 assert.throws(()=>normalizeRoster({...input,personnel:[{role:'coach',name:'A'},{role:'coach',name:'a'}]},{personnelLimits:{coach:2,assistant:0,medical:0}}),/ganda/);
 assert.throws(()=>normalizeRoster({...input,players:[{...players[0],position:'x'}]},event),/Posisi/);
});
test('only admin, owner or assigned panitia can render private roster; operator/public denied',()=>{
 const r={id:'r',eventId:'event',owner:'owner',players,manager:'Official'};
 const state={events:[event],staff:[{userId:'committee',eventId:'event',role:'panitia'},{userId:'op',eventId:'event',role:'operator'}]};
 assert.equal(canReadRoster(r,{...state,role:'admin',userId:'admin'}),true);
 assert.equal(canReadRoster(r,{...state,role:'participant',userId:'owner'}),true);
 assert.equal(canReadRoster(r,{...state,role:'panitia',userId:'committee'}),true);
 assert.equal(canReadRoster(r,{...state,role:'panitia',userId:'unassigned'}),false);
 assert.equal(canReadRoster(r,{...state,role:'operator',userId:'op'}),false);
 assert.equal(canReadRoster(r,{...state,role:'public',userId:null}),false);
 assert.equal(canReadRoster({...r,players:undefined},{...state,role:'participant',userId:'owner'}),false);
});
test('SIMO export retains roles, jersey, origin and verification; prevents CSV formula injection',()=>{
 const r={...normalizeRoster(input,event),team:'CI Team',manager:'Official',eligibility:'approved',payment:'paid'};
 const rows=rosterCSVRows([r,{...r,team:'Withdrawn',eligibility:'withdrawn'}]);
 assert.equal(rows.length,6);assert.equal(rows[2][2],'Pelatih');assert.equal(rows[3][2],'Medis tim');assert.equal(rows[4][4],10);assert.equal(rows[4][7],'Lokal');
 assert.match(csvEncode([['=2+2','a"b']]),/"'=2\+2";"a""b"/);
 assert.doesNotMatch(csvEncode(rows),/Withdrawn/);
});
