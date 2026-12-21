import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {blank} from '../src/engine.js';
test('direct registration link opens form without login; anonymous signup occurs only after submit; failures and uncertain response recover visibly',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ksh-ui-'));const names=['fetch','document','window','location','history','sessionStorage','FormData','setInterval','setTimeout','clearTimeout'];const restore=Object.fromEntries(names.map(k=>[k,globalThis[k]]));
 try{
  await cp(new URL('../src',import.meta.url),join(dir,'src'),{recursive:true});
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await writeFile(join(dir,'src','config.js'),"export default {mode:'cloud',url:'https://fictional.supabase.co',key:'sb_publishable_FAKE'}");
  const handlers={},root={innerHTML:''},toast={textContent:'',className:''},data=new Map();let dialog=null,verified=false,calls=[],reg=null,signupFailure=true;const feedback={hidden:true,textContent:"",setAttribute(){}};
  const initial=blank();initial.events=[{id:'target-event',name:'Turnamen Target',sport:'futsal',category:'Putra',status:'open',registrationDeadline:'2027-12-31T10:00:00Z',region:'Kapuas Hulu',fee:100,paymentInstructions:'Test',quota:32,minPlayers:2,maxPlayers:10,maxOutside:3,bestOf:3,third:true,start:'2027-01-01',end:'2027-01-02',venue:'Lapangan',description:'Test'}];
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  globalThis.sessionStorage=globalThis.localStorage;
  globalThis.document={
   querySelector:s=>s==='#app'?root:s==='#toast'?toast:s==='dialog'?dialog:s==='dialog[open]'&&dialog?.open?dialog:null,
   addEventListener:(name,fn)=>handlers[name]=fn,hidden:false,
   createElement(tag){
    assert.equal(tag,'dialog');const form={dataset:{},querySelector:s=>s==='[data-form-feedback]'&&d.html.includes('data-form-feedback')?feedback:null,querySelectorAll:()=>[{querySelector:s=>({value:s.includes('Name')?'Player A':s.includes('Region')?'Kedamin':s.includes('Number')?'10':s.includes('Position')?'kiper':'local'})},{querySelector:s=>({value:s.includes('Name')?'Player B':s.includes('Region')?'Kedamin':s.includes('Number')?'11':s.includes('Position')?'pivot':'local'})}],closest:()=>d};const d={open:false,html:'',querySelector:s=>s==='form'?form:null,
      set innerHTML(html){this.html=html;form.dataset.kind=html.match(/data-kind="([^"]+)"/)?.[1];form.dataset.mode=html.match(/data-mode="([^"]+)"/)?.[1];for(const key of ['id','registration','revision','guest'])form.dataset[key]=html.match(new RegExp('data-'+key+'="([^"]*)"'))?.[1];},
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
   if(path==='/rest/v1/rpc/ksh_state')return json({...initial,role:verified?'participant':'public',userId:verified?'official-user':null,schemaVersion:'1.2',rosterVersion:'1.4',teamAccessVersion:'1.5',guest:verified,registrations:reg?[reg]:[]});
   if(path==='/auth/v1/signup'){assert.ok(!JSON.parse(opt.body).phone);if(signupFailure)return new Response(JSON.stringify({error_code:'anonymous_provider_disabled',message:'Anonymous sign-ins are disabled'}),{status:422});verified=true;return json({access_token:'fake-jwt',refresh_token:'fake-r',expires_in:3600});}
   if(path==='/rest/v1/rpc/ksh_action'){const {p_action,p_payload}=JSON.parse(opt.body);if(p_action==='registration_update'){assert.equal(p_payload.id,reg.id);reg={...reg,...p_payload};return json({ok:true});}assert.equal(p_action,'guest_register');assert.equal(p_payload.contact,'+6281234567890');assert.equal(p_payload.teamOrigin,'Kedamin');assert.deepEqual(p_payload.personnel,[{role:'coach',name:'CI Coach'},{role:'medical',name:'CI Medic'}]);assert.equal(p_payload.players[0].jerseyNumber,10);assert.match(p_payload.receiptToken,/^[0-9a-f]{64}$/);assert.match(p_payload.manageToken,/^[0-9a-f]{64}$/);assert.notEqual(p_payload.receiptToken,p_payload.manageToken);const {receiptToken,manageToken,...payload}=p_payload;reg={...payload,owner:'official-user',canManage:true,managementIssued:true,managementActive:true,eligibility:'pending',payment:'pending'};throw Error('Failed to fetch');}
   if(path==='/rest/v1/rpc/ksh_guest_status')return json(reg?{id:reg.id,team:reg.team,eligibility:reg.eligibility,payment:reg.payment}:null);
   throw Error('unexpected request '+path);
  };
  await import(pathToFileURL(join(dir,'src','app.js')).href);
  assert.match(root.innerHTML,/Turnamen Target/);
  assert.match(dialog.innerHTML,/Pendaftaran tim/);
  assert.match(dialog.innerHTML,/Tidak perlu akun/);assert.match(dialog.innerHTML,/Personel pendamping/);assert.match(dialog.innerHTML,/No. punggung/);
  assert.ok(!calls.includes('/auth/v1/signup'));
  const submit=async fields=>{const f=dialog.querySelector('form');f.fields=fields;await handlers.submit({target:f,preventDefault(){}});};
  const fields={team:'CI Team',teamOrigin:'Kedamin',manager:'CI Official',person_coach_0:'CI Coach',person_medical_0:'CI Medic',contact:'081234567890',paymentRef:'',consent:'on'};
  await submit(fields);
  assert.match(dialog.innerHTML,/Pendaftaran tim/);assert.match(feedback.textContent,/KSH-REG-AUTH/);assert.equal(feedback.hidden,false);assert.ok(!calls.includes('/rest/v1/rpc/ksh_action'));
  signupFailure=false;await submit(fields);
  assert.equal(calls.filter(x=>x==='/rest/v1/rpc/ksh_action').length,1);assert.ok(calls.includes('/rest/v1/rpc/ksh_guest_status'));
  assert.match(dialog.innerHTML,/Pendaftaran berhasil/);assert.match(dialog.innerHTML,/Link pelacakan privat/);assert.match(dialog.innerHTML,/Tautan pengelolaan privat/);assert.match(dialog.innerHTML,/\?manage=[0-9a-f-]+#key=[0-9a-f]{64}/);
  assert.match(root.innerHTML,/Pendaftaran peserta/);assert.match(root.innerHTML,/Turnamen Target/);
  assert.ok(calls.includes('/auth/v1/signup'));assert.ok(calls.includes('/rest/v1/rpc/ksh_action'));assert.ok(!calls.includes('/auth/v1/otp'));
  const click=(cmd,id)=>handlers.click({target:{closest:()=>({dataset:{do:cmd,id}})}});
  await click('reg-detail',reg.id);assert.match(dialog.innerHTML,/CI Coach/);assert.match(dialog.innerHTML,/CI Medic/);assert.match(dialog.innerHTML,/Edit data tim/);
  await click('reg-edit',reg.id);assert.match(dialog.innerHTML,/Perbaiki pendaftaran/);await submit({...fields,manager:'CI Official Revisi'});assert.equal(reg.manager,'CI Official Revisi');
  await click('reg-detail',reg.id);assert.match(dialog.innerHTML,/CI Official Revisi/);
  await click('doc-team',reg.id);assert.match(root.innerHTML,/Daftar Susunan Tim \/ DSP/);assert.match(root.innerHTML,/CI Coach/);assert.match(root.innerHTML,/BELUM RESMI/);
  await click('doc-ids',reg.id);assert.match(toast.textContent,/Tim belum resmi/);
  // Mock approval/payment by admin on server, refresh, then owner can print cards.
  reg.eligibility='approved';reg.payment='paid';await click('doc-back');await click('reload');
  await click('doc-ids',reg.id);assert.match(root.innerHTML,/ID Card Peserta/);assert.match(root.innerHTML,/CI Medic/);assert.equal((root.innerHTML.match(/class="id-card"/g)||[]).length,5);
  await click('doc-back');await click('public');assert.doesNotMatch(root.innerHTML,/CI Coach|CI Medic|Player A/);
 
 }finally{Object.assign(globalThis,restore);await rm(dir,{recursive:true,force:true});}
});
