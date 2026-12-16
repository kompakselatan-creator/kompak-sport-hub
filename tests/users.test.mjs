import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost} from '../functions/api/users.js';
test('management endpoint checks admin before privileged request; never exposes the service key',async()=>{
 const save=globalThis.fetch,calls=[];
 const env={SUPABASE_URL:'https://fake.supabase.co',SUPABASE_PUBLISHABLE_KEY:'public',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_FAKE'};
 const request=(token='testtoken12345678901234567890')=>new Request('https://kompak.example/api/users',{method:'POST',headers:{Authorization:'Bearer '+token,Origin:'https://kompak.example','Content-Type':'application/json'},body:JSON.stringify({name:'CI Operator',email:'ci@example.invalid',password:'random-CI-Password!',role:'operator',eventId:''})});
 try{
  let allowed=false;
  globalThis.fetch=async(url,options)=>{calls.push({url,options});const path=new URL(url).pathname;
   if(path.endsWith('/ksh_admin_check'))return Response.json(allowed);
   if(path.endsWith('/admin/users')){assert.equal(options.headers.apikey,env.SUPABASE_SERVICE_ROLE_KEY);return Response.json({id:'11111111-2222-4333-8444-555555555555'});}
   if(path.endsWith('/ksh_user_manage')){assert.equal(options.headers.apikey,'public');assert.doesNotMatch(options.body,/random-CI-Password/);return Response.json({ok:true});}
   throw Error('unexpected');
  };
  let r=await onRequestPost({request:request(),env});assert.equal(r.status,403);assert.equal(calls.length,1);
  allowed=true;r=await onRequestPost({request:request(),env});assert.equal(r.status,201);const body=await r.text();assert.doesNotMatch(body,/sb_secret|Password/);assert.match(body,/11111111/);
 }finally{globalThis.fetch=save;}
});
