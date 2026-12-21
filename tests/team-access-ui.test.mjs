import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {blank} from '../src/engine.js';
test('fresh device opens management link after registration cutoff, master edit, private assets and DSP',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ksh-v15-ui-'));
 const names=['fetch','document','window','location','history','sessionStorage','FormData','setInterval','setTimeout','clearTimeout','localStorage'];const restore=Object.fromEntries(names.map(k=>[k,globalThis[k]]));
 try{
  await cp(new URL('../src',import.meta.url),join(dir,'src'),{recursive:true});
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await writeFile(join(dir,'src','config.js'),"export default {mode:'cloud',url:'https://fictional.supabase.co',key:'sb_publishable_FAKE'}");
  const id='35000000-0000-4000-8000-000000000001',key='a'.repeat(64),calls=[],initial=blank(),handlers={},root={innerHTML:''},toast={textContent:'',className:''},memory=new Map();let dialog=null,claimed=false,guest=false;
  const event={id:'event-b',name:'Event Tim Terpilih',sport:'futsal',category:'Putra',status:'closed',registrationDeadline:'2020-12-31T10:00:00Z',revisionDeadline:'2099-12-31T10:00:00Z',region:'Kapuas Hulu',fee:100,quota:32,minPlayers:2,maxPlayers:10,maxOutside:3,bestOf:3,third:true};
  initial.events=[{...event,id:'event-a',name:'Event Lain'},event];
  const r={id,eventId:event.id,team:'CI Recovered Team',manager:'CI Private Manager',teamOrigin:'Kedamin',contact:'+6281234567890',owner:null,canManage:true,managementIssued:true,managementActive:true,eligibility:'pending',payment:'pending',revision:1,players:[{name:'Private Player',region:'Kedamin',type:'local',jerseyNumber:1,athleteId:'athlete-a'}],personnel:[],personSlots:[{key:'a'.repeat(32),role:'player',name:'Private Player',athleteId:'athlete-a'}]};
  globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  globalThis.sessionStorage=globalThis.localStorage;
  globalThis.location={search:'?manage='+id,hash:'#key='+key,origin:'https://kompak.example',pathname:'/'};
  globalThis.history={replaceState(a,b,value){const u=new URL(value,location.origin);location.search=u.search;location.hash=u.hash;}};
  globalThis.window={scrollTo(){}};
  globalThis.setInterval=()=>0;globalThis.setTimeout=()=>0;globalThis.clearTimeout=()=>{};
  globalThis.FormData=class{constructor(f){return Object.entries(f.fields||{});}};
  globalThis.document={querySelector:s=>s==='#app'?root:s==='#toast'?toast:s==='dialog'?dialog:s==='dialog[open]'&&dialog?.open?dialog:null,hidden:false,addEventListener:(name,fn)=>handlers[name]=fn,
   createElement(){const feedback={setAttribute(){},hidden:true,textContent:''};const form={dataset:{},querySelector:s=>s==='[data-form-feedback]'?feedback:null,querySelectorAll:()=>[],closest:()=>d};const d={open:false,html:'',querySelector:s=>s==='form'?form:null,set innerHTML(html){this.html=html;for(const k of ['kind','id','mode','value','registration','revision','guest'])form.dataset[k]=html.match(new RegExp('data-'+k+'="([^"]*)"'))?.[1];},get innerHTML(){return this.html;},showModal(){this.open=true;},close(){this.open=false;},remove(){if(dialog===this)dialog=null;},addEventListener(){}};return d;},body:{append:d=>dialog=d}};
  globalThis.fetch=async(url,opt)=>{
   const path=new URL(url).pathname,body=JSON.parse(opt.body);calls.push({path,body});
   const json=x=>new Response(JSON.stringify(x),{status:200});
   if(path.endsWith('/ksh_state'))return json({...initial,role:guest?'participant':'public',guest,userId:guest?'new-device':null,schemaVersion:'1.2',rosterVersion:'1.4',teamAccessVersion:'1.5',identityVersion:'1.6',registrations:claimed?[r]:[]});
   if(path==='/auth/v1/signup'){guest=true;return json({access_token:'fake',refresh_token:'fake-r',expires_in:3600});}
   if(path.endsWith('/ksh_team_claim')){assert.equal(body.p_id,id);assert.equal(body.p_token,key);assert.equal(opt.headers.Authorization,'Bearer fake');claimed=true;return json({ok:true,eventId:event.id});}
   throw Error('Unexpected request '+path);
  };
  await import(pathToFileURL(join(dir,'src','app.js')).href);
  assert.match(root.innerHTML,/Pendaftaran saya/);assert.match(root.innerHTML,/Buka pengelolaan tim/);assert.ok(!calls.some(x=>x.path==='/auth/v1/signup'));
  const click=(cmd,id,value)=>handlers.click({target:{closest:()=>({dataset:{do:cmd,id,value}})}});
  await click('open-team-link');assert.match(dialog.innerHTML,/Tidak memerlukan akun atau OTP/);
  const form=dialog.querySelector('form');form.fields={};await handlers.submit({target:form,preventDefault(){}});
  assert.match(root.innerHTML,/Event Tim Terpilih/);assert.match(root.innerHTML,/CI Recovered Team/);
  assert.match(dialog.innerHTML,/Private Player/);assert.match(dialog.innerHTML,/Edit data tim/);assert.match(dialog.innerHTML,/Unggah dokumen pemain/);assert.match(dialog.innerHTML,/Unggah bukti pembayaran/);assert.match(dialog.innerHTML,/Daftar susunan tim/);
  assert.equal(location.search,'?team='+id);assert.equal(location.hash,'');assert.ok(!calls.some(x=>x.path.includes('/otp')));
  await click('team-link-show',id);assert.match(dialog.innerHTML,/#key=[a-f0-9]{64}/);
  await click('nav','master');assert.match(root.innerHTML,/Edit pemain/);assert.match(root.innerHTML,/Foto \/ dokumen/);assert.match(root.innerHTML,/Private Player/);await click('person-assets',id,'a'.repeat(32));assert.match(dialog.innerHTML,/Foto &amp; dokumen|Foto & dokumen/);assert.match(dialog.innerHTML,/name="portrait"/);await click('reg-detail',id);await click('doc-team',id);assert.match(root.innerHTML,/Daftar Susunan Tim/);assert.match(root.innerHTML,/Private Player/);
  // Simulate access revocation on the server. Printing must recheck state, not use stale private cache.
  claimed=false;await click('doc-team',id);assert.match(toast.textContent,/Akses dokumen tidak diizinkan/);assert.doesNotMatch(root.innerHTML,/Private Player/);
 }finally{Object.assign(globalThis,restore);await rm(dir,{recursive:true,force:true});}
});
