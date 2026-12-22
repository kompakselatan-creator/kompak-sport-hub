import test from 'node:test';
import assert from 'node:assert/strict';
import {CARD_FORMATS,BATCH_SIZE,cardEventOpen,eventTeams,officialTeams,teamCards,selectCards,selectionSignature} from '../src/print-center.js';
import {filterGuide,filterFAQ} from '../src/help-center.js';
const event={id:'e',status:'open',sport:'futsal',name:'CI Cup',category:'Putra',start:'2030-01-01'};
const reg=(id,extra={})=>({id,eventId:'e',team:'Team '+id,teamOrigin:'Kedamin',owner:'u'+id,manager:'Manager '+id,eligibility:'approved',payment:'paid',players:[{name:'Player '+id,athleteId:'ath-'+id,jerseyNumber:7,position:'kiper'}],personnel:[{role:'coach',name:'Coach '+id},{role:'assistant',name:'Assistant '+id},{role:'medical',name:'Medic '+id}],personSlots:[{role:'player',athleteId:'ath-'+id,name:'Player '+id,photoPath:'private/photo.jpg'}],...extra});
test('cards include all registered roles, only player carries match QR identity',()=>{const cards=teamCards(reg('1'));assert.equal(cards.length,5);assert.deepEqual(cards.map(p=>p.role),['Pemain','Official / manajer','Pelatih','Asisten pelatih','Medis tim']);assert.equal(cards[0].slot.photoPath,'private/photo.jpg');assert.equal(cards[0].athleteId,'ath-1');assert.ok(cards.slice(1).every(x=>!x.athleteId));assert.equal(new Set(cards.map(x=>x.key)).size,5);});
test('only active event and official authorized teams can print',()=>{
 const rows=[reg('ok'),reg('pending',{eligibility:'pending'}),reg('unpaid',{payment:'pending'}),reg('foreign',{eventId:'other'}),reg('withdrawn',{eligibility:'withdrawn'}),reg('private')];
 const can=r=>r.id!=='private';
 assert.equal(eventTeams(event,rows,can).length,3);
 assert.deepEqual(officialTeams(event,rows,can).map(r=>r.id),['ok']);
 assert.equal(selectCards(event,rows,can,{scope:'all'},true).total,5);
 assert.equal(selectCards(event,rows,can,{scope:'all'},false).total,0);
 assert.equal(selectCards(event,rows,can,{scope:'team',teamId:'private'}).total,0);
 assert.equal(selectCards(event,rows,can,{scope:'team',teamId:'pending'}).total,0);
 for(const patch of [{status:'draft'},{status:'cancelled'},{status:'postponed'},{lifecyclePhase:'postponed'},{archivedAt:'now'}]){
  const e={...event,...patch};assert.equal(cardEventOpen(e),false);assert.equal(selectCards(e,rows,can,{scope:'all'},true).total,0);
 }
});
test('one person selection never falls back to another user',()=>{
 const r=reg('1'),key=teamCards(r)[4].key;
 const p=selectCards(event,[r],()=>true,{scope:'person',teamId:r.id,personKey:key,format:'portrait'});
 assert.equal(p.total,1);assert.equal(p.part[0].name,'Medic 1');
 assert.equal(selectCards(event,[r],()=>true,{scope:'person',teamId:r.id,personKey:'stale'}).total,0);
 assert.equal(selectCards(event,[r],()=>true,{scope:'team',teamId:'missing'}).total,0);
});
test('mass pages partition without dropped or duplicate records and physical sizes fit A4',()=>{
 const rows=Array.from({length:64},(_,i)=>reg(String(i).padStart(2,'0')));
 for(const [format,preset] of Object.entries(CARD_FORMATS)){
  const all=[],first=selectCards(event,rows,()=>true,{scope:'all',format},true);assert.equal(first.total,320);assert.equal(first.batches,4);
  for(let batch=0;batch<first.batches;batch++){
   const part=selectCards(event,rows,()=>true,{scope:'all',format,batch},true);
   assert.equal(part.part.length,BATCH_SIZE);assert.ok(part.sheets.every(s=>s.length<=preset.perSheet));all.push(...part.part.map(p=>p.rid+':'+p.key));
  }
  assert.equal(new Set(all).size,320);
  assert.ok(2*preset.width+4<=210-24);
  assert.ok(preset.perSheet/2*preset.height+(preset.perSheet/2-1)*4<=297-24);
 }
});
test('signature detects status, scope, branding and identity changes without DB writes',()=>{
 const r=reg('1'),build=(e,rows)=>selectCards(e,rows,()=>true,{scope:'team',teamId:'1'});
 const sig=selectionSignature(event,build(event,[r]),{palette:'green'});
 assert.notEqual(sig,selectionSignature({...event,status:'cancelled'},build({...event,status:'cancelled'},[r]),{palette:'green'}));
 assert.notEqual(sig,selectionSignature(event,build(event,[reg('1',{manager:'Other'})]),{palette:'green'}));
 assert.notEqual(sig,selectionSignature(event,build(event,[r]),{palette:'navy'}));
 assert.notEqual(sig,selectionSignature(event,build(event,[r]),{palette:'green'},[{registrationId:'1',logo:'new'}]));
});
test('role-aware help search includes V2.0.1 topics and hides admin infrastructure FAQ for official/public',()=>{
 assert.ok(filterGuide('admin','2.0.1').length>0);
 assert.ok(filterGuide('participant','nametag').length>0);
 assert.ok(filterGuide('operator','match center').length>0);
 assert.equal(filterGuide('public','secret').length,0);
 assert.equal(filterFAQ('participant','secret').length,0);
 assert.ok(filterFAQ('admin','secret').length>0);
 assert.equal(filterGuide('admin','not-a-guide-topic-1234').length,0);
});
