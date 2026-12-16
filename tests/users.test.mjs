import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet,onRequestPost} from '../functions/api/users.js';
test('management endpoint checks admin before privileged request; never exposes the service key',async()=>{
 const save=globalThis.fetch,calls=[];
 const env={SUPABASE_URL:'https://fake.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_FAKE1234567890',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_FAKE'};
 const request=(token='testtoken12345678901234567890')=>new Request('https://kompak.example/api/users',{method:'POST',headers:{Authorization:'Bearer '+token,Origin:'https://kompak.example','Content-Type':'application/json'},body:JSON.stringify({name:'CI Operator',email:'ci@example.invalid',password:'random-CI-Password!',role:'operator',eventId:''})});
 try{
  let allowed=false;
  globalThis.fetch=async(url,options)=>{calls.push({url,options});const path=new URL(url).pathname;
   if(path.endsWith('/ksh_state'))return Response.json({schemaVersion:'1.2',rosterVersion:'1.4',managedUsers:[],events:[]});
   if(path.endsWith('/ksh_admin_check'))return Response.json(allowed);
   if(path.endsWith('/admin/users')){assert.equal(options.headers.apikey,env.SUPABASE_SERVICE_ROLE_KEY);return Response.json({id:'11111111-2222-4333-8444-555555555555'});}
   if(path.endsWith('/ksh_user_manage')){assert.equal(options.headers.apikey,'sb_publishable_FAKE1234567890');assert.doesNotMatch(options.body,/random-CI-Password/);return Response.json({ok:true});}
   throw Error('unexpected');
  };
  let r=await onRequestPost({request:request(),env});assert.equal(r.status,403);assert.equal(calls.length,1);
  allowed=true;r=await onRequestPost({request:request(),env});assert.equal(r.status,201);const body=await r.text();assert.doesNotMatch(body,/sb_secret|Password/);assert.match(body,/11111111/);
 }finally{globalThis.fetch=save;}
});

test('configuration fallback and actionable errors, with no privileged-key disclosure',async()=>{
 const old=globalThis.fetch;
 const base='https://fake.supabase.co';
 const key='sb_publishable_FAKE1234567890';
 const secret='sb_secret_FAKE1234567890';
 const uid='11111111-2222-4333-8444-555555555555';
 const publicEnv={SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEY:key};
 const request=()=>new Request('https://kompak.example/api/users',{method:'POST',headers:{Authorization:'Bearer testtoken12345678901234567890',Origin:'https://kompak.example','Content-Type':'application/json'},body:JSON.stringify({name:'CI Panitia',email:'ci@example.invalid',password:'random-CI-Password!',role:'panitia'})});
 const asset={fetch:async r=>{assert.equal(new URL(r.url).pathname,'/config.js');return new Response('export default '+JSON.stringify({mode:'cloud',url:base,key})+';\n');}};
 let allowed=true,status=201,calls=[];
 try {
  globalThis.fetch=async(url,options)=>{
   const path=new URL(url).pathname;calls.push(path);
   assert.equal(new URL(url).origin,base);
   if(path.endsWith('/ksh_state'))return Response.json({schemaVersion:'1.2',rosterVersion:'1.4',managedUsers:[],events:[]});
   if(path.endsWith('/ksh_admin_check')){assert.equal(options.headers.apikey,key);return Response.json(allowed);}
   if(path.endsWith('/admin/users')){
    assert.equal(options.headers.apikey,secret);
    assert.equal(options.headers.Authorization,undefined);
    return status===201?Response.json({id:uid}):Response.json({error_code:status===409?'email_exists':'rejected',message:secret},{status});
   }
   if(path.endsWith('/ksh_user_manage'))return Response.json({ok:true});
   throw Error('unexpected request');
  };
  async function check(env,expected,pattern){
   calls=[];
   const result=await onRequestPost({request:request(),env});
   assert.equal(result.status,expected);
   const raw=await result.text();
   assert.match(raw,pattern);
   assert.ok(!raw.includes(secret));
   assert.ok(!raw.includes(key));
   assert.ok(!raw.includes('random-CI-Password!'));
   return calls;
  }
  assert.deepEqual(await check(publicEnv,503,/SUPABASE_SERVICE_ROLE_KEY belum terbaca/),['/rest/v1/rpc/ksh_admin_check']);
  allowed=false;
  assert.deepEqual(await check(publicEnv,403,/Akses Admin Utama/),['/rest/v1/rpc/ksh_admin_check']);
  allowed=true;
  assert.deepEqual(await check({...publicEnv,SUPABASE_SERVICE_ROLE_KEY:key},503,/bukan publishable/),['/rest/v1/rpc/ksh_admin_check']);
  await check({SUPABASE_URL:base},503,/SUPABASE_PUBLISHABLE_KEY belum terbaca/);
  await check({SUPABASE_URL:'https://other.supabase.co',ASSETS:asset},503,/berbeda/);
  await check({ASSETS:asset,SUPABASE_SECRET_KEY:secret},201,/userId/);
  await check({SUPABASE_URL:base+'/',SUPABASE_PUBLISHABLE_KEY:' '+key+' ',SUPABASE_SERVICE_ROLE_KEY:' '+secret+' '},201,/userId/);
  status=403;
  await check({...publicEnv,SUPABASE_SERVICE_ROLE_KEY:secret},503,/Supabase menolak/);
  status=409;
  await check({...publicEnv,SUPABASE_SERVICE_ROLE_KEY:secret},409,/Email sudah terdaftar/);
 }finally{globalThis.fetch=old;}
});

test('legacy service_role JWT uses both headers; legacy anon JWT is rejected',async()=>{
 const old=globalThis.fetch,base='https://fake.supabase.co',key='sb_publishable_FAKE1234567890';
 const fakeJWT=role=>Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.fake_signature';
 const env={SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEY:key,SUPABASE_SERVICE_ROLE_KEY:fakeJWT('service_role')};
 const request=()=>new Request('https://kompak.example/api/users',{method:'POST',headers:{Authorization:'Bearer testtoken12345678901234567890','Content-Type':'application/json'},body:JSON.stringify({name:'CI Operator',email:'ci@example.invalid',password:'random-CI-Password!',role:'operator'})});
 let privileged=0;
 try{
  globalThis.fetch=async(url,options)=>{
   const path=new URL(url).pathname;
   if(path.endsWith('/ksh_state'))return Response.json({schemaVersion:'1.2',rosterVersion:'1.4',managedUsers:[],events:[]});
   if(path.endsWith('/ksh_admin_check'))return Response.json(true);
   if(path.endsWith('/admin/users')){privileged++;assert.equal(options.headers.apikey,env.SUPABASE_SERVICE_ROLE_KEY);assert.equal(options.headers.Authorization,'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY);return Response.json({id:'11111111-2222-4333-8444-555555555555'});}
   if(path.endsWith('/ksh_user_manage'))return Response.json({ok:true});
   throw Error('unexpected');
  };
  assert.equal((await onRequestPost({request:request(),env})).status,201);
  assert.equal(privileged,1);
  assert.equal((await onRequestPost({request:request(),env:{...env,SUPABASE_SERVICE_ROLE_KEY:fakeJWT('anon')}})).status,503);
  assert.equal(privileged,1);
 }finally{globalThis.fetch=old;}
});

test('public deployment marker identifies hotfix without disclosing bindings',async()=>{
 const r=onRequestGet({env:{SUPABASE_SERVICE_ROLE_KEY:'DO_NOT_DISCLOSE',SUPABASE_URL:'PRIVATE_MARKER'}});
 assert.equal(r.status,200);
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 const raw=await r.text();
 assert.deepEqual(JSON.parse(raw),{service:'KOMPAK Manajemen Pengguna',version:'1.4.1',edition:'futsal'});
 assert.doesNotMatch(raw,/DO_NOT_DISCLOSE|PRIVATE_MARKER|SUPABASE/);
});

test('admin-only readiness check does not create users or return Auth user details',async()=>{
 const old=globalThis.fetch,env={SUPABASE_URL:'https://fake.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_FAKE1234567890',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_FAKE1234567890'};
 const request=()=>new Request('https://kompak.example/api/users',{method:'POST',headers:{Authorization:'Bearer testtoken12345678901234567890','Content-Type':'application/json'},body:JSON.stringify({action:'check_configuration'})});
 let allowed=false,calls=[];
 try{
  globalThis.fetch=async(url,opt)=>{
   const path=new URL(url).pathname;calls.push([path,opt.method]);
   if(path.endsWith('/ksh_state'))return Response.json({schemaVersion:'1.2',rosterVersion:'1.4',managedUsers:[],events:[]});
   if(path.endsWith('/ksh_admin_check'))return Response.json(allowed);
   if(path.endsWith('/admin/users')){assert.equal(opt.method,'GET');assert.equal(opt.headers.apikey,env.SUPABASE_SERVICE_ROLE_KEY);return Response.json({users:[{email:'PRIVATE_EMAIL'}]});}
   throw Error('unexpected');
  };
  assert.equal((await onRequestPost({request:request(),env})).status,403);
  assert.equal(calls.length,1);allowed=true;
  const r=await onRequestPost({request:request(),env});
  assert.equal(r.status,200);
  assert.deepEqual(calls.at(-1),['/auth/v1/admin/users','GET']);
  const raw=await r.text();
  assert.match(raw,/Server manajemen pengguna siap/);
  assert.doesNotMatch(raw,/PRIVATE_EMAIL|sb_secret_/);
 }finally{globalThis.fetch=old;}
});

test('creation uses confirmed email, checks managed schema before creating and rejects duplicate staff',async()=>{
 const old=globalThis.fetch,env={SUPABASE_URL:'https://fake.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_FAKE1234567890',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_FAKE'};
 const uid='11111111-2222-4333-8444-555555555555';
 const payload={action:'create',name:'New Panitia',email:'staff@example.invalid',password:'random-CI-Password!',role:'panitia'};
 const request=()=>new Request('https://kompak.example/api/users',{method:'POST',headers:{Authorization:'Bearer testtoken12345678901234567890','Content-Type':'application/json'},body:JSON.stringify(payload)});
 let db={schemaVersion:'1.2',rosterVersion:'1.4',managedUsers:[],events:[]},created=0;
 try{
  globalThis.fetch=async(url,opt)=>{
   const path=new URL(url).pathname;
   if(path.endsWith('/ksh_admin_check'))return Response.json(true);
   if(path.endsWith('/ksh_state'))return Response.json(db);
   if(path.endsWith('/admin/users')){created++;const body=JSON.parse(opt.body);assert.equal(body.email_confirm,true);assert.equal(body.email,payload.email);return Response.json({id:uid});}
   if(path.endsWith('/ksh_user_manage'))return Response.json({ok:true});
   throw Error('unexpected');
  };
  assert.equal((await onRequestPost({request:request(),env})).status,201);
  db.managedUsers=[{email:payload.email}];
  assert.equal((await onRequestPost({request:request(),env})).status,409);
  db={schemaVersion:'1.0'};
  assert.equal((await onRequestPost({request:request(),env})).status,503);
  assert.equal(created,1);
 }finally{globalThis.fetch=old;}
});

test('link existing email retrieves only exact confirmed user and adds staff, no password or manual database access',async()=>{
 const old=globalThis.fetch,env={SUPABASE_URL:'https://fake.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_FAKE1234567890',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_FAKE'};
 const uid='11111111-2222-4333-8444-555555555555',payload={action:'link_existing',name:'Recovered Operator',email:'staff@example.invalid',role:'operator'};
 const request=()=>new Request('https://kompak.example/api/users',{method:'POST',headers:{Authorization:'Bearer testtoken12345678901234567890','Content-Type':'application/json'},body:JSON.stringify(payload)});
 let allowed=true,confirmed=true,linked=0,lookups=0;
 try{
  globalThis.fetch=async(url,opt)=>{
   const path=new URL(url).pathname;
   if(path.endsWith('/ksh_admin_check'))return Response.json(allowed);
   if(path.endsWith('/ksh_state'))return Response.json({schemaVersion:'1.2',rosterVersion:'1.4',managedUsers:[],events:[]});
   if(path.endsWith('/admin/users')){lookups++;assert.equal(opt.method,'GET');return Response.json({users:[{id:uid,email:'STAFF@example.invalid',email_confirmed_at:confirmed?'2026-12-16T00:00:00Z':null},{email:'OTHER_PRIVATE_EMAIL'}]});}
   if(path.endsWith('/ksh_user_manage')){linked++;assert.deepEqual(JSON.parse(opt.body),{p_action:'add',p_payload:{userId:uid,name:payload.name,role:'operator',eventId:null}});return Response.json({ok:true});}
   throw Error('unexpected');
  };
  allowed=false;assert.equal((await onRequestPost({request:request(),env})).status,403);assert.equal(lookups,0);
  allowed=true;confirmed=false;assert.equal((await onRequestPost({request:request(),env})).status,409);assert.equal(linked,0);
  confirmed=true;const result=await onRequestPost({request:request(),env});assert.equal(result.status,200);assert.equal(linked,1);assert.doesNotMatch(await result.text(),/OTHER_PRIVATE_EMAIL|sb_secret_/);
 }finally{globalThis.fetch=old;}
});
