import test from 'node:test';import assert from 'node:assert/strict';
import {blank} from '../src/engine.js';
test('render dashboard and main pages in demo; finance hidden for operator',async()=>{
 const handlers={},root={innerHTML:''},toast={textContent:'',className:''},data=new Map();
 const initial=blank();initial.events=[{id:'e1',name:'CI Futsal <test>',sport:'futsal',category:'Putra',status:'open',region:'Kapuas Hulu',fee:100,paymentInstructions:'Test',quota:32,minPlayers:2,maxPlayers:10,maxOutside:3,bestOf:3,third:true,start:'2027-01-01',end:'2027-01-02',venue:'Lapangan',description:'Test'}];data.set('ksh-demo-v1rc',JSON.stringify(initial));
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 globalThis.document={querySelector:s=>s==='#app'?root:s==='#toast'?toast:null,addEventListener:(name,fn)=>handlers[name]=fn,hidden:false};
 globalThis.window={scrollTo:()=>{}};
 globalThis.location={search:'',hash:'',origin:'https://example.invalid',pathname:'/'};
 globalThis.history={replaceState(){},pushState(){}};
 const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
 try{
  await import('../src/app.js');assert.match(root.innerHTML,/<h1>Dashboard<\/h1>/);assert.match(root.innerHTML,/CI Futsal &lt;test&gt;/);
  for(const [page,title] of [['events','Event olahraga'],['registrations','Pendaftaran peserta'],['master','Tim &amp; atlet'],['drawing','Drawing &amp; bagan'],['matches','Pertandingan &amp; live score'],['publications','Pengumuman'],['finance','Keuangan &amp; sponsorship'],['reports','Laporan &amp; arsip'],['settings','Pengaturan']]){
   await handlers.click({target:{closest:()=>({dataset:{do:'nav',id:page}})}});
   assert.ok(root.innerHTML.includes('<h1>'+title+'</h1>'),page);
  }
  handlers.change({target:{id:'role-select',value:'operator'}});assert.doesNotMatch(root.innerHTML,/data-id="finance"/);
  await handlers.click({target:{closest:()=>({dataset:{do:'public'}})}});assert.match(root.innerHTML,/Semangat Pemuda/);assert.doesNotMatch(root.innerHTML,/PRIVATE/);
 }finally{globalThis.setInterval=interval;}
});
