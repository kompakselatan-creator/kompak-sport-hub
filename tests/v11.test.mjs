import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {normalizePhone,normalizeOtp} from '../src/phone.js';
import {registrationURL,qrSvg} from '../src/qr.js';

test('phone normalization uses E.164, OTP validates digits without losing leading zero',()=>{
 for(const input of ['0812-3456-7890','6281234567890','+62 (812) 3456 7890'])assert.equal(normalizePhone(input),'+6281234567890');
 assert.equal(normalizePhone('+12025550101'),'+12025550101');
 for(const input of ['','1234','abcdef','0812x3456','+1234567890123456'])assert.throws(()=>normalizePhone(input));
 assert.equal(normalizeOtp('001234'),'001234');assert.throws(()=>normalizeOtp('x12345'));
});
test('direct event link and QR SVG are local, deterministic, with quiet zone',()=>{
 const url=registrationURL('event-test','https://kompak.example');
 assert.equal(url,'https://kompak.example/?register=event-test');
 const a=qrSvg(url);
 assert.match(a,/viewBox="0 0 \d+ \d+"/);assert.match(a,/<path d="M4 4h1v1h-1z/);assert.equal(a,qrSvg(url));assert.notEqual(a,qrSvg(registrationURL('other','https://kompak.example')));
 assert.throws(()=>qrSvg('javascript:alert(1)'));
});
test('manifest icons are correct sizes; service worker never intercepts APIs or POSTs',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../src/manifest.webmanifest',import.meta.url),'utf8'));assert.equal(manifest.display,'standalone');
 for(const icon of manifest.icons){
  const png=await readFile(new URL('../src'+icon.src,import.meta.url));
  assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
 }
 const handlers={},cacheKeys=['kompak-sport-hub-offline-old','other-app'],deleted=[];
 const self={location:{origin:'https://example.invalid'},addEventListener:(n,fn)=>handlers[n]=fn,skipWaiting:()=>Promise.resolve(),clients:{claim:()=>Promise.resolve()}};
 const caches={open:async()=>({addAll:async urls=>{assert.ok(urls.includes('/offline.html'));assert.ok(!urls.includes('/config.js'));}}),keys:async()=>cacheKeys,delete:async k=>deleted.push(k),match:async url=>url};
 vm.runInNewContext(await readFile(new URL('../src/sw.js',import.meta.url),'utf8'),{self,caches,URL,fetch:async()=>{throw Error('offline')}});
 for(const key of ['install','activate']){let task;handlers[key]({waitUntil:p=>task=p});await task;}
 assert.deepEqual(deleted,['kompak-sport-hub-offline-old']);
 const respond=async (url,method='GET',mode='cors')=>{let response;handlers.fetch({request:{url,method,mode},respondWith:p=>response=p});return response;};
 assert.equal(await respond('https://example.invalid/?register=event','GET','navigate'),'/offline.html');
 assert.equal(await respond('https://example.invalid/style.css'),'/style.css');
 assert.equal(await respond('https://example.invalid/config.js'),undefined);
 assert.equal(await respond('https://project.supabase.co/rest/v1/rpc/ksh_state','POST'),undefined);
 assert.equal(await respond('https://project.supabase.co/storage/v1/object/private.pdf'),undefined);
});
test('WhatsApp OTP REST requests use genuine Supabase endpoints and confirm server state; email link preserves account',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ksh-test-'));let restore={fetch:globalThis.fetch,location:globalThis.location,sessionStorage:globalThis.sessionStorage};
 try{
  for(const f of ['api.js','phone.js','engine.js'])await cp(new URL('../src/'+f,import.meta.url),join(dir,f));
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await writeFile(join(dir,'config.js'),"export default {mode:'cloud',url:'https://fictional.supabase.co',key:'sb_publishable_FAKE'}");
  globalThis.location={hash:'',origin:'https://kompak.example',pathname:'/',search:''};
  const store=new Map();globalThis.sessionStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const calls=[];let verified=null,phoneToVerify=null,bad=false,userId='existing-user';
  const json=x=>new Response(JSON.stringify(x),{status:200});
  globalThis.fetch=async (url,opt)=>{
   const path=new URL(url).pathname,body=JSON.parse(opt.body),auth=opt.headers.Authorization;calls.push({path,body,method:opt.method,auth});
   if(path==='/auth/v1/otp'||path==='/auth/v1/user'){phoneToVerify=body.phone;return json({});}
   if(path==='/auth/v1/verify'){
    if(bad)return new Response(JSON.stringify({message:'Kode tidak valid'}),{status:400});
    assert.equal(body.phone,phoneToVerify);verified=body.phone;return json({access_token:'fakejwt',refresh_token:'faker',expires_in:3600});
   }
   if(path==='/rest/v1/rpc/ksh_state')return json({role:auth?'participant':'public',userId:auth?userId:null,verifiedPhone:auth?verified:null,schemaVersion:'1.1'});
   throw Error('Unexpected endpoint '+path);
  };
  const api=await import(pathToFileURL(join(dir,'api.js')).href);
  assert.equal(await api.sendWhatsAppOtp('081234567890','login','captcha-test'),'+6281234567890');
  assert.deepEqual(calls[0].body,{phone:'+6281234567890',channel:'whatsapp',create_user:true,gotrue_meta_security:{captcha_token:'captcha-test'}});
  bad=true;await assert.rejects(api.verifyWhatsAppOtp('+6281234567890','000001'),/Kode tidak valid/);bad=false;
  assert.equal((await api.verifyWhatsAppOtp('+6281234567890','000001')).verifiedPhone,'+6281234567890');
  assert.equal(calls.find(c=>c.path==='/auth/v1/verify').body.type,'sms');
  await api.sendWhatsAppOtp('081111111111','link');const change=calls.find(c=>c.path==='/auth/v1/user');assert.equal(change.method,'PUT');assert.equal(change.auth,'Bearer fakejwt');assert.equal(change.body.channel,'whatsapp');
  assert.equal((await api.verifyWhatsAppOtp('+6281111111111','123456','link')).userId,userId);
  assert.equal(calls.filter(c=>c.path==='/auth/v1/verify').at(-1).body.type,'phone_change');
 }finally{Object.assign(globalThis,restore);await rm(dir,{recursive:true,force:true});}
});
