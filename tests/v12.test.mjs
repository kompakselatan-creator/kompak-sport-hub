import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {normalizePhone} from '../src/phone.js';
import {registrationURL,qrSvg} from '../src/qr.js';
import {deadlineFromWIB,deadlineToWIB,receiptToken,receiptURL,validReceipt} from '../src/registration.js';

test('phone normalization uses E.164 for contact only',()=>{
 for(const input of ['0812-3456-7890','6281234567890','+62 (812) 3456 7890'])assert.equal(normalizePhone(input),'+6281234567890');
 assert.equal(normalizePhone('+12025550101'),'+12025550101');
 for(const input of ['','1234','abcdef','0812x3456','+1234567890123456'])assert.throws(()=>normalizePhone(input));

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
test('deadlines are WIB regardless of browser zone, receipt is high entropy and in fragment',()=>{
 assert.equal(deadlineFromWIB('2027-01-10T17:00'),'2027-01-10T10:00:00.000Z');
 assert.equal(deadlineToWIB('2027-01-10T10:00:00.000Z'),'2027-01-10T17:00');
 const a=receiptToken(),b=receiptToken();assert.ok(validReceipt(a));assert.notEqual(a,b);
 const url=new URL(receiptURL('registration-test',a,'https://kompak.example'));assert.equal(url.searchParams.get('track'),'registration-test');assert.equal(url.searchParams.has('receipt'),false);assert.equal(url.hash,'#receipt='+a);
});
test('guest REST session never sends phone, email, password, OTP; tracking does not require authentication',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ksh-test-'));let restore={fetch:globalThis.fetch,location:globalThis.location,sessionStorage:globalThis.sessionStorage};
 try{
  for(const f of ['api.js','engine.js','edition.js','personnel.js','proof-file.js','team-access.js','event-lifecycle.js','diagnostics.js','matchday.js','public-media.js'])await cp(new URL('../src/'+f,import.meta.url),join(dir,f));
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await writeFile(join(dir,'config.js'),"export default {mode:'cloud',url:'https://fictional.supabase.co',key:'sb_publishable_FAKE'}");
  globalThis.location={hash:'',origin:'https://kompak.example',pathname:'/',search:''};
  const store=new Map();globalThis.sessionStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const calls=[];const json=x=>new Response(JSON.stringify(x),{status:200});
  globalThis.fetch=async (url,opt)=>{
   const path=new URL(url).pathname,auth=opt.headers.Authorization;
   if(path.startsWith('/storage/v1/object/ksh-documents/')){calls.push({path,auth,type:opt.headers['Content-Type'],body:opt.body});return json({Key:path});}
   const body=JSON.parse(opt.body);calls.push({path,body,auth});
   if(path==='/auth/v1/signup')return json({access_token:'fakejwt',refresh_token:'faker',expires_in:3600});
   if(path==='/rest/v1/rpc/ksh_state')return json({role:auth?'participant':'public',userId:auth?'guest-id':null,guest:!!auth,schemaVersion:'1.2'});
   if(path==='/rest/v1/rpc/ksh_guest_status')return json({team:'CI team',payment:'pending'});
   throw Error('Unexpected endpoint '+path);
  };
  const api=await import(pathToFileURL(join(dir,'api.js')).href);
  assert.equal((await api.ensureGuest('captcha-test')).guest,true);
  const signup=calls.find(c=>c.path==='/auth/v1/signup');assert.deepEqual(signup.body,{data:{source:'kompak_public_registration'},gotrue_meta_security:{captcha_token:'captcha-test'}});
  await api.ensureGuest();assert.equal(calls.filter(c=>c.path==='/auth/v1/signup').length,1);
  assert.equal((await api.trackRegistration('test','a'.repeat(64))).team,'CI team');assert.equal(calls.at(-1).auth,undefined);
  const photo=new File(['photo bytes'],'IMG_1234.HEIC',{type:'application/octet-stream'});
  const stored=await api.uploadDocument('registration-id','payment',photo);
  assert.match(stored,/^registration-id\/payment\/.+\.heic$/);
  assert.equal(calls.at(-1).type,'image/heic');assert.equal(calls.at(-1).body.size,photo.size);assert.equal(calls.at(-1).auth,'Bearer fakejwt');
  await assert.rejects(()=>api.uploadDocument('registration-id','identity',photo));
 }finally{Object.assign(globalThis,restore);await rm(dir,{recursive:true,force:true});}
});
