import test from 'node:test';import assert from 'node:assert/strict';
import {blank} from '../src/engine.js';
test('render dashboard and main pages in demo; finance hidden for operator',async()=>{
 const handlers={},root={innerHTML:''},toast={textContent:'',className:''},data=new Map();
 const initial=blank();initial.events=[{id:'e1',name:'CI Futsal <test>',sport:'futsal',category:'Putra',status:'open',region:'Kapuas Hulu',fee:100,paymentInstructions:'Test',quota:32,minPlayers:2,maxPlayers:10,maxOutside:3,bestOf:3,third:true,start:'2027-01-01',end:'2027-01-02',venue:'Lapangan',description:'Test'}];initial.events.push({...initial.events[0],id:'hidden-event',sport:'voli',name:'ARCHIVED_NON_FUTSAL'});initial.registrations=[{id:'r1',eventId:'e1',owner:initial.userId,team:'CI Official Team',manager:'CI Manager',eligibility:'approved',payment:'paid',players:[{name:'CI Player',athleteId:'p1',jerseyNumber:7}],personnel:[{role:'medical',name:'CI Medic'}]},{id:'r2',eventId:'e1',owner:'other',team:'CI Pending Team',manager:'CI Pending',eligibility:'pending',payment:'pending',players:[{name:'CI Not Approved',athleteId:'p2',jerseyNumber:8}]}];data.set('ksh-demo-v1rc',JSON.stringify(initial));
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 globalThis.document={querySelector:s=>s==='#app'?root:s==='#toast'?toast:null,addEventListener:(name,fn)=>handlers[name]=fn,hidden:false};
 globalThis.window={scrollTo:()=>{}};
 globalThis.location={search:'',hash:'',origin:'https://example.invalid',pathname:'/'};
 globalThis.history={replaceState(){},pushState(){}};
 const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
 try{
  await import('../src/app.js');assert.match(root.innerHTML,/<h1>Dashboard<\/h1>/);assert.match(root.innerHTML,/<div class="nav-scroll">/);assert.match(root.innerHTML,/<div class="nav-guide"><button[^>]*data-id="guide"/);assert.equal((root.innerHTML.match(/data-id="guide"/g)||[]).length,1);assert.match(root.innerHTML,/CI Futsal &lt;test&gt;/);assert.doesNotMatch(root.innerHTML,/ARCHIVED_NON_FUTSAL/);assert.match(root.innerHTML,/V2\.1\.1/);
  for(const [page,title] of [['events','Event futsal'],['registrations','Pendaftaran peserta'],['master','Tim &amp; atlet'],['drawing','Drawing &amp; bagan'],['matches','Pertandingan &amp; live score'],['publications','Pengumuman'],['finance','Keuangan &amp; sponsorship'],['reports','Laporan &amp; arsip'],['settings','Pengaturan']]){
   await handlers.click({target:{closest:()=>({dataset:{do:'nav',id:page}})}});
   assert.ok(root.innerHTML.includes('<h1>'+title+'</h1>'),page);
  }
  const click=(cmd,id,value)=>handlers.click({target:{closest:()=>({dataset:{do:cmd,id,value}})}});
  await click('nav','print-center');assert.match(root.innerHTML,/<h1>Cetak &amp; Dokumen<\/h1>/);assert.match(root.innerHTML,/Seluruh tim resmi/);assert.match(root.innerHTML,/90 × 120 mm/);
  handlers.change({target:{id:'print-scope',value:'all'}});await click('cards-preview');assert.equal((root.innerHTML.match(/class="id-card"/g)||[]).length,3);assert.match(root.innerHTML,/CI Medic/);assert.doesNotMatch(root.innerHTML,/CI Not Approved/);
  await click('nav','print-center');handlers.change({target:{id:'print-scope',value:'person'}});handlers.change({target:{id:'print-format',value:'portrait'}});await click('cards-preview');assert.equal((root.innerHTML.match(/class="id-card"/g)||[]).length,1);assert.match(root.innerHTML,/format-portrait/);
  handlers.change({target:{id:'role-select',value:'operator'}});await click('nav','print-center');assert.doesNotMatch(root.innerHTML,/Pratinjau nametag|CI Medic/);
  handlers.change({target:{id:'role-select',value:'participant'}});await click('nav','print-center');assert.doesNotMatch(root.innerHTML,/Seluruh tim resmi|CI Pending Team/);
  handlers.change({target:{id:'role-select',value:'admin'}});
  await click('nav','guide');assert.match(root.innerHTML,/Alur kerja · Admin Utama/);assert.match(root.innerHTML,/Publikasikan PDF tata tertib/);assert.equal((root.innerHTML.match(/workflow-step/g)||[]).length,12);
  handlers.change({target:{id:'workflow-stage',value:'Persiapan'}});assert.equal((root.innerHTML.match(/workflow-step/g)||[]).length,4);assert.doesNotMatch(root.innerHTML,/Kontrol hasil, koreksi final/);
  handlers.change({target:{id:'workflow-stage',value:''}});await click('guide-tab',undefined,'sop');assert.match(root.innerHTML,/SOP-01/);assert.match(root.innerHTML,/SOP-16/);
  await click('guide-tab',undefined,'roles');assert.match(root.innerHTML,/Matriks kewenangan/);assert.match(root.innerHTML,/Anggaran, sponsor/);
  await click('guide-tab',undefined,'checklists');assert.match(root.innerHTML,/0\/5 diperiksa/);
  handlers.change({target:{id:'manual-item-i1',dataset:{manualItem:'i1'},checked:true}});assert.match(root.innerHTML,/1\/5 diperiksa/);
  handlers.change({target:{id:'manual-checklist-select',value:'CL-02'}});assert.match(root.innerHTML,/0\/5 diperiksa/);
  handlers.change({target:{id:'manual-checklist-select',value:'CL-01'}});assert.match(root.innerHTML,/1\/5 diperiksa/);
  await click('manual-reset');assert.match(root.innerHTML,/0\/5 diperiksa/);
  await click('guide-tab',undefined,'maintenance');assert.match(root.innerHTML,/M-06/);
  await click('guide-role',undefined,'operator');await click('guide-tab',undefined,'maintenance');assert.doesNotMatch(root.innerHTML,/M-06|M-01/);assert.match(root.innerHTML,/M-03/);
  await click('guide-role',undefined,'admin');await click('guide-tab',undefined,'workflow');
  for(const [key,title] of [['admin','Admin Utama'],['panitia','Panitia'],['operator','Operator pertandingan'],['participant','Official / manajer tim']]){
   handlers.change({target:{id:'role-select',value:key}});
   await click('nav','guide');assert.match(root.innerHTML,/<h1>Panduan Aplikasi<\/h1>/);
   assert.ok(root.innerHTML.includes('Alur kerja · '+title+'</h2>'));
   if(key==='admin'){
    assert.match(root.innerHTML,/Langkah berikutnya/);
    await click('guide-role',undefined,'operator');assert.match(root.innerHTML,/Mulai Match Center dan catat kejadian/);
   }else{
    assert.doesNotMatch(root.innerHTML,/Pilih jenis panduan/);
    assert.doesNotMatch(root.innerHTML,/data-id="finance"/);
   }
  }
  handlers.change({target:{id:'role-select',value:'operator'}});assert.doesNotMatch(root.innerHTML,/data-id="finance"/);
  await click('public');assert.match(root.innerHTML,/data-do="public-guide"/);
  await click('public-guide');assert.match(root.innerHTML,/<h1>Panduan Aplikasi<\/h1>/);assert.match(root.innerHTML,/Alur kerja · Official \/ manajer tim/);assert.doesNotMatch(root.innerHTML,/Realisasi keuangan, LPJ/);await click('public-guide-role',undefined,'public');assert.match(root.innerHTML,/Alur kerja · Pengunjung/);assert.doesNotMatch(root.innerHTML,/Tutup daftar, technical meeting dan drawing/);await click('public-guide-role',undefined,'participant');
  await click('guide-tab',undefined,'checklists');assert.match(root.innerHTML,/CL-03/);assert.doesNotMatch(root.innerHTML,/CL-10/);
  await click('guide-tab',undefined,'maintenance');assert.match(root.innerHTML,/M-03/);assert.doesNotMatch(root.innerHTML,/M-06|M-01/);
  await click('public-home');assert.match(root.innerHTML,/Semangat Pemuda/);
  await handlers.click({target:{closest:()=>({dataset:{do:'public'}})}});assert.match(root.innerHTML,/Semangat Pemuda/);assert.doesNotMatch(root.innerHTML,/PRIVATE|ARCHIVED_NON_FUTSAL/);
 }finally{globalThis.setInterval=interval;}
});
