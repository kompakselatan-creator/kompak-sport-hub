import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRulesPDF,validRulesPath,RULES_MAX} from '../src/event-rules.js';
import {onRequestGet} from '../functions/api/rules.js';
const eid='22000000-0000-4000-8000-000000000010',fid='22000000-0000-4000-8000-000000000011',path=eid+'/'+fid+'.pdf';
const env={SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_FICTIONAL_TEST_KEY',SUPABASE_SECRET_KEY:'sb_secret_FICTIONAL_TEST_ONLY'};
const pdf='%PDF-1.7\nfixture\n%%EOF';
const req=(event=eid,auth='')=>new Request('https://fixture.pages.dev/api/rules?event='+event,{headers:auth?{Authorization:auth}:{}});
const metadata=(p=path)=>Response.json({available:true,path:p,revision:1});
const file=(body=pdf,headers={'content-type':'application/pdf'})=>new Response(body,{headers});
test('PDF file validation and event-specific immutable path',async()=>{
 assert.equal(validRulesPath(eid,path),true);assert.equal(validRulesPath(fid,path),false);assert.equal(validRulesPath(eid,eid+'/../x.pdf'),false);
 await validateRulesPDF(new Blob([pdf]));await assert.rejects(validateRulesPDF(new Blob(['not pdf'])),/PDF/);
 await assert.rejects(validateRulesPDF(new Blob([new Uint8Array(RULES_MAX+1)])),/10 MB/);
});
test('PDF proxy validates scoped metadata before accessing storage and serves no-store attachment',async()=>{
 const old=globalThis.fetch,calls=[];globalThis.fetch=async (u,o)=>{calls.push({u,o});return calls.length===1?metadata():file();};
 try{
  const auth='Bearer aaaabbbbcccc.ddddeeeeffff.gggghhhh';const r=await onRequestGet({request:req(eid,auth),env});
  assert.equal(r.status,200);assert.equal(await r.text(),pdf);assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('content-disposition'),/attachment/);
  assert.equal(calls[0].o.headers.Authorization,auth);assert.equal(calls[0].o.headers.apikey,env.SUPABASE_PUBLISHABLE_KEY);
  assert.equal(calls[1].o.headers.apikey,env.SUPABASE_SECRET_KEY);assert.equal(calls[1].o.headers.Authorization,undefined);assert.equal(calls[1].o.redirect,'manual');assert.match(calls[1].u,/\/object\/authenticated\/ksh-event-rules\//);
 }finally{globalThis.fetch=old;}
});
test('PDF proxy denies unpublished or cross-event paths before secret use',async()=>{
 const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;return metadata(fid+'/'+eid+'.pdf');};
 try{
  assert.equal((await onRequestGet({request:req('invalid'),env})).status,400);assert.equal(calls,0);
  assert.equal((await onRequestGet({request:req(),env})).status,404);assert.equal(calls,1);
  globalThis.fetch=async()=>{calls++;return Response.json(null);};
  assert.equal((await onRequestGet({request:req(),env})).status,404);assert.equal(calls,2);
 }finally{globalThis.fetch=old;}
});
test('PDF proxy rejects non-PDF, oversized and redirect responses',async()=>{
 const old=globalThis.fetch;try{
  for(const [res,expected] of [[file('invalid'),415],[file(pdf,{'content-type':'text/html'}),415],[file(pdf,{'content-type':'application/pdf','content-length':String(RULES_MAX+1)}),415],[new Response(null,{status:302,headers:{location:'https://evil.invalid'}}),502]]){
   let calls=0;globalThis.fetch=async()=>++calls===1?metadata():res;
   assert.equal((await onRequestGet({request:req(),env})).status,expected);
  }
 }finally{globalThis.fetch=old;}
});
