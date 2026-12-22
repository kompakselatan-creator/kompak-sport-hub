import test from 'node:test';
import assert from 'node:assert/strict';
import {EDITION,scopeState,prepareEvent,rosterSummary,whatsappURL} from '../src/edition.js';
import {blank} from '../src/engine.js';

test('current edition scopes event and dependent data without modifying archived sports',()=>{
 const raw={...blank(),managedUsers:[{userId:'u',name:'Petugas'}],events:[{id:'f',sport:'futsal'},{id:'v',sport:'voli'}],
 registrations:[{id:'rf',eventId:'f',teamId:'tf',players:[{athleteId:'af'}]},{id:'rv',eventId:'v',teamId:'tv',players:[{athleteId:'av'}]}],
 documents:[{id:'df',registrationId:'rf'},{id:'dv',registrationId:'rv'}],
 teams:[{id:'tf'},{id:'tv'}],athletes:[{id:'af'},{id:'av'}],
 audit:[{id:'common',eventId:null},{id:'af',eventId:'f'},{id:'av',eventId:'v'}]};
 for(const key of ['matches','finance','staff','publications','reports'])raw[key]=[{id:key+'f',eventId:'f'},{id:key+'v',eventId:'v'}];
 const before=structuredClone(raw);
 const result=scopeState(raw);
 assert.deepEqual(raw,before);
 assert.deepEqual(result.events.map(e=>e.id),['f']);
 assert.deepEqual(result.registrations.map(e=>e.id),['rf']);
 assert.deepEqual(result.documents.map(e=>e.id),['df']);
 assert.deepEqual(result.teams.map(e=>e.id),['tf']);
 assert.deepEqual(result.athletes.map(e=>e.id),['af']);
 for(const key of ['matches','finance','staff','publications','reports'])assert.deepEqual(result[key].map(e=>e.id),[key+'f']);
 assert.deepEqual(result.audit.map(e=>e.id),['common','af']);
 assert.equal(result.managedUsers.length,1);
 assert.equal(EDITION.version,'2.0.1');
});
test('new event is always futsal, accepts 0–3 outside, retains compatibility field',()=>{
 const f={sport:'voli',fee:'250000',quota:'32',minPlayers:'5',maxPlayers:'14',maxOutside:'3',third:'true'};
 const p=prepareEvent(f);
 assert.equal(p.sport,'futsal');assert.equal(p.bestOf,3);assert.equal(p.maxOutside,3);assert.equal(p.third,true);
 assert.throws(()=>prepareEvent({...f,maxOutside:'4'}),/maksimal 3/);
 assert.throws(()=>prepareEvent({...f,minPlayers:'15'}));
 assert.throws(()=>prepareEvent({...f,quota:'129'}));
 assert.throws(()=>prepareEvent(f,{sport:'voli'}),/hanya mengelola/);
 assert.equal(prepareEvent(f,{sport:'futsal',bestOf:5}).bestOf,5);
});
test('roster counter and private WhatsApp shortcut validate limits and URL',()=>{
 const rules={minPlayers:5,maxPlayers:14,maxOutside:3};
 assert.deepEqual(rosterSummary([{type:'outside'}],rules),{count:1,outside:1,valid:false});
 const players=[...Array.from({length:3},()=>({type:'outside'})),...Array.from({length:2},()=>({type:'local'}))];
 assert.equal(rosterSummary(players,rules).valid,true);
 assert.equal(rosterSummary([...players,{type:'outside'}],rules).valid,false);
 assert.equal(whatsappURL('+6281234567890'),'https://wa.me/6281234567890');
 assert.equal(whatsappURL('javascript:alert(1)'),'');assert.equal(whatsappURL(''), '');
});
