import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {managementURL,parseManagementURL,canManageRecord,chooseMyEvent,validTeamKey} from '../src/team-access.js';
import {receiptURL,receiptToken} from '../src/registration.js';
import {canReadRoster} from '../src/personnel.js';
const origin='https://kompak.example';
const id='15000000-0000-4000-8000-000000000001',id2='15000000-0000-4000-8000-000000000002',key='a'.repeat(64),statusKey='b'.repeat(64);
test('private management links are distinct from status links, same-origin, secret only in fragment',()=>{
 const url=managementURL(id,key,origin),u=new URL(url);
 assert.equal(u.searchParams.get('manage'),id);assert.equal(u.searchParams.has('key'),false);
 assert.equal(u.hash,'#key='+key);assert.deepEqual(parseManagementURL(url,origin),{id,key});
 assert.equal(parseManagementURL(receiptURL(id,statusKey,origin),origin),null);
 assert.equal(parseManagementURL('https://evil.example/?manage='+id+'#key='+key,origin),null);
 assert.equal(parseManagementURL(origin+'/?manage='+id+'&key='+key,origin),null);
 assert.equal(parseManagementURL(origin+'/?manage=incorrect#key='+key,origin),null);
 assert.equal(parseManagementURL(origin+'/?manage='+id+'#key=short',origin),null);
 assert.throws(()=>managementURL(id,'bad',origin));
 const generated=receiptToken();assert.ok(validTeamKey(generated));assert.notEqual(generated,receiptToken());
});
test('delegate is authorized only for server-marked private roster, and default event follows owned team',()=>{
 const r={id,eventId:'event-b',owner:null,canManage:true,players:[{name:'Private'}]};
 const publicReg={id:id2,eventId:'event-a',team:'Public',payment:'paid'};
 assert.equal(canManageRecord(r,'guest'),true);assert.equal(canManageRecord(publicReg,'guest'),false);
 assert.equal(canManageRecord({...r,canManage:false},'guest'),false);
 const events=[{id:'event-a'},{id:'event-b'}];
 assert.equal(chooseMyEvent([publicReg,r],events,'guest'),'event-b');
 assert.equal(chooseMyEvent([publicReg,r],events,'guest','event-a'),'event-b');
 assert.equal(canReadRoster(r,{role:'participant',userId:'guest',events,staff:[]}),true);
 assert.equal(canReadRoster(publicReg,{role:'participant',userId:'guest',events,staff:[]}),false);
});
test('fresh device claims a team with anonymous session, attaches HEIC and uses original registration ID',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ksh-team-access-'));
 const saved={fetch:globalThis.fetch,location:globalThis.location,sessionStorage:globalThis.sessionStorage};
 try{
  await cp(new URL('../src',import.meta.url),join(dir,'src'),{recursive:true});
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await writeFile(join(dir,'src','config.js'),"export default {mode:'cloud',url:'https://fictional.supabase.co',key:'sb_publishable_FAKE'}");
  globalThis.location={origin,hash:'',pathname:'/',search:''};
  const memory=new Map();globalThis.sessionStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  let claimed=false;const calls=[];
  globalThis.fetch=async(url,opt)=>{
   const path=new URL(url).pathname,auth=opt.headers.Authorization;
   if(path.startsWith('/storage/')){calls.push({path,auth,mime:opt.headers['Content-Type']});assert.ok(claimed);return new Response('{}',{status:200});}
   const body=JSON.parse(opt.body);calls.push({path,auth,body});
   const json=(x,status=200)=>new Response(JSON.stringify(x),{status});
   if(path.endsWith('/ksh_state'))return json({role:auth?'participant':'public',guest:!!auth,userId:auth?'new-device':null,teamAccessVersion:'1.5',events:[{id:'e',sport:'futsal'}],registrations:claimed?[{id,eventId:'e',owner:null,canManage:true,players:[],revision:1}]:[]});
   if(path==='/auth/v1/signup'){assert.deepEqual(Object.keys(body).sort(),['data','gotrue_meta_security']);assert.equal(body.gotrue_meta_security.captcha_token,'captcha');return json({access_token:'guestjwt',refresh_token:'guestrefresh',expires_in:3600});}
   if(path.endsWith('/ksh_team_claim')){assert.equal(auth,'Bearer guestjwt');assert.equal(body.p_id,id);if(body.p_token!==key)return json({message:'Tautan tidak valid'},400);claimed=true;return json({ok:true,eventId:'e'});}
   if(path.endsWith('/ksh_action')){assert.ok(claimed);assert.equal(body.p_payload.id,id);return json({ok:true});}
   throw Error('Unexpected request '+path);
  };
  const api=await import(pathToFileURL(join(dir,'src/api.js')).href);
  await assert.rejects(()=>api.claimTeamAccess(id,'bad','captcha'));
  assert.equal(calls.length,0);
  await assert.rejects(()=>api.claimTeamAccess(id,statusKey,'captcha'),/Tautan tidak valid/);
  const data=await api.claimTeamAccess(id,key,'captcha');assert.equal(data.registrations[0].id,id);assert.equal(data.registrations[0].canManage,true);
  assert.equal(calls.filter(c=>c.path==='/auth/v1/signup').length,1);
  const file=new File(['image'],'IMG_999.HEIC',{type:'image/heic'});
  const path=await api.uploadDocument(id,'payment',file);assert.match(path,new RegExp('^'+id+'/payment/.*\\.heic$'));
  await api.action('document_attach',{id,path,label:'Bukti'},'participant');
  await api.action('registration_update',{id,expectedRevision:1},'participant');
  assert.ok(!calls.some(c=>c.path.includes('/otp')||c.path.includes('/token?grant_type=password')));
 }finally{Object.assign(globalThis,saved);await rm(dir,{recursive:true,force:true});}
});
test('migration maintains a strict private grant boundary, revocable generation and no impersonation',async()=>{
 const sql=await readFile(new URL('../supabase/migrations/202612210006_v15_team_self_service.sql',import.meta.url),'utf8');
 assert.match(sql,/ksh\.team_access_keys enable row level security/i);
 assert.match(sql,/ksh\.team_access_grants enable row level security/i);
 assert.match(sql,/ksh\.team_access_key_history enable row level security/i);
 assert.match(sql,/g\.generation=k\.generation and g\.expires_at>statement_timestamp\(\)/);
 assert.match(sql,/generation=k\.generation\+1/);
 assert.match(sql,/token_hash=null/);
 assert.match(sql,/ksh\.token_hash\(p_token\)/);
 assert.match(sql,/p:=p-'receiptToken'-'manageToken'/);
 assert.match(sql,/ksh\.can_manage_team\(u,objid\)/);
 assert.match(sql,/ksh\.can_manage_team\(u,rid\)/);
 assert.match(sql,/expectedRevision/);
 assert.match(sql,/pg_advisory_xact_lock/);
 assert.doesNotMatch(sql,/set_config\s*\(\s*'request\.jwt/i);
 assert.match(sql,/revoke all on function public\.ksh_team_claim\(uuid,text\) from public,anon,authenticated/);
 assert.match(sql,/where id='ksh-documents' and public=false/);
});
