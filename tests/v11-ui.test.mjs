import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {blank} from '../src/engine.js';
test('direct registration link: anonymous official -> WhatsApp OTP -> target event registration form',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ksh-ui-'));const names=['fetch','document','window','location','history','sessionStorage','FormData','setInterval','setTimeout','clearTimeout'];const restore=Object.fromEntries(names.map(k=>[k,globalThis[k]]));
 try{
  await cp(new URL('../src',import.meta.url),join(dir,'src'),{recursive:true});
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await writeFile(join(dir,'src','config.js'),"export default {mode:'cloud',url:'https://fictional.supabase.co',key:'sb_publishable_FAKE'}");
  const handlers={},root={innerHTML:''},toast={textContent:'',className:''},data=new Map();let dialog=null,verified=false,calls=[];
  const initial=blank();initial.events=[{id:'target-event',name:'Turnamen Target',sport:'futsal',category:'Putra',status:'open',region:'Kapuas Hulu',fee:100,paymentInstructions:'Test',quota:32,minPlayers:2,maxPlayers:10,maxOutside:3,bestOf:3,third:true,start:'2027-01-01',end:'2027-01-02',venue:'Lapangan',description:'Test'}];
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  globalThis.sessionStorage=globalThis.localStorage;
  globalThis.document={
   querySelector:s=>s==='#app'?root:s==='#toast'?toast:s==='dialog'?dialog:s==='dialog[open]'&&dialog?.open?dialog:null,
   addEventListener:(name,fn)=>handlers[name]=fn,hidden:false,
   createElement(tag){
    assert.equal(tag,'dialog');const form={dataset:{},querySelector:()=>null,closest:()=>d};const d={open:false,html:'',querySelector:s=>s==='form'?form:null,
      set innerHTML(html){this.html=html;form.dataset.kind=html.match(/data-kind="([^"]+)"/)?.[1];form.dataset.mode=html.match(/data-mode="([^"]+)"/)?.[1];},
      get innerHTML(){return this.html;},showModal(){this.open=true;},close(){this.open=false;},remove(){if(dialog===this)dialog=null;},addEventListener(){}};
    return d;
   },
   body:{append:d=>dialog=d}
  };
  globalThis.window={scrollTo:()=>{}};
  globalThis.location={search:'?register=target-event',hash:'',origin:'https://kompak.example',pathname:'/'};
  globalThis.history={replaceState(a,b,value){globalThis.location.search=value.startsWith('?')?value:'';}};
  globalThis.FormData=class {constructor(f){return Object.entries(f.fields||{});}};
  globalThis.setInterval=()=>0;globalThis.setTimeout=()=>0;globalThis.clearTimeout=()=>{};
  globalThis.fetch=async(url,opt)=>{
   const path=new URL(url).pathname;calls.push(path);const json=x=>new Response(JSON.stringify(x),{status:200});
   if(path==='/rest/v1/rpc/ksh_state')return json({...initial,role:verified?'participant':'public',userId:verified?'official-user':null,schemaVersion:'1.1',verifiedPhone:verified?'+6281234567890':null});
   if(path==='/auth/v1/otp'){assert.equal(JSON.parse(opt.body).channel,'whatsapp');return json({});}
   if(path==='/auth/v1/verify'){assert.equal(JSON.parse(opt.body).token,'123456');verified=true;return json({access_token:'fake-jwt',refresh_token:'fake-r',expires_in:3600});}
   throw Error('unexpected request '+path);
  };
  await import(pathToFileURL(join(dir,'src','app.js')).href);
  assert.match(root.innerHTML,/Turnamen Target/);
  assert.match(dialog.innerHTML,/Masuk dengan WhatsApp/);
  const submit=async fields=>{const f=dialog.querySelector('form');f.fields=fields;await handlers.submit({target:f,preventDefault(){}});};
  await submit({phone:'081234567890'});assert.match(dialog.innerHTML,/Masukkan kode OTP/);
  await submit({otp:'123456'});assert.match(dialog.innerHTML,/Pendaftaran tim/);
  assert.match(dialog.innerHTML,/Nomor WhatsApp terverifikasi/);assert.match(dialog.innerHTML,/value="\+6281234567890" readonly/);
  assert.match(dialog.innerHTML,/data-id="target-event"/);
  assert.match(root.innerHTML,/Pendaftaran peserta/);assert.match(root.innerHTML,/Turnamen Target/);
  assert.ok(calls.includes('/auth/v1/verify'));
 }finally{Object.assign(globalThis,restore);await rm(dir,{recursive:true,force:true});}
});
