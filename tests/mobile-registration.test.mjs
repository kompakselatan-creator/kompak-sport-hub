import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentProof,registrationError,setFormFeedback,setSubmitBusy,fieldError} from '../src/mobile-registration.js';
import {id} from '../src/engine.js';
import {normalizeDocument} from '../src/proof-file.js';
import {readFile} from 'node:fs/promises';

test('mobile proof: common formats and HEIC are accepted, unsupported and large files do not block optional registration',()=>{
 const heic=new File(['photo'],'IMG_1234.HEIC',{type:'image/heic'});
 const large=new File([new Uint8Array(5*1024*1024+1)],'IMG.JPG',{type:'image/jpeg'});
 assert.equal(paymentProof(heic).file.type,'image/heic');assert.equal(paymentProof(heic).warning,'');
 for(const proof of [new File(['bad'],'bad.svg',{type:'image/svg+xml'}),large]){const r=paymentProof(proof);assert.equal(r.file,null);assert.match(r.warning,/tetap dapat mendaftar/);}
 assert.equal(paymentProof(null).warning,'');
});
test('mobile proof: missing MIME uses a supported extension; valid original remains unchanged',()=>{
 const f=new File(['image bytes'],'screenshot.PNG');
 const normalized=paymentProof(f);
 assert.equal(normalized.file.type,'image/png');assert.equal(normalized.warning,'');assert.equal(normalized.file.size,f.size);
 const jpg=new File(['image bytes'],'photo.jpg',{type:'image/jpeg'});
 assert.equal(paymentProof(jpg).file,jpg);
 assert.equal(paymentProof(new File(['other'],'unknown.exe')).file,null);
});
test('auth, rate limit, network and CAPTCHA errors have actionable labels',()=>{
 for(const [e,code] of [
  [{code:'anonymous_provider_disabled'},'AUTH'],
  [{status:429},'LIMIT'],
  [{code:'KSH_NETWORK'},'NET'],
  [{code:'captcha_failed'},'CAPTCHA']
 ]) assert.match(registrationError(e),new RegExp('KSH-REG-'+code));
 assert.equal(registrationError(Error('Kuota penuh.')),'Kuota penuh.');
});
test('inline error remains in dialog, form indicates busy and prevents repeated submits',()=>{
 const attrs={},feedback={hidden:true,textContent:'',setAttribute(k,v){attrs[k]=v;}},btn={textContent:'Kirim pendaftaran',dataset:{},disabled:false};
 const form={querySelector:s=>s==='[data-form-feedback]'?feedback:btn,setAttribute(k,v){attrs[k]=v;}};
 assert.equal(setFormFeedback(form,'Periksa nomor WA.',true),true);assert.equal(attrs.role,'alert');assert.equal(feedback.hidden,false);
 setSubmitBusy(form,true);assert.equal(btn.disabled,true);assert.equal(btn.textContent,'Mengirim…');assert.equal(attrs['aria-busy'],'true');
 setSubmitBusy(form,false);assert.equal(btn.disabled,false);assert.equal(btn.textContent,'Kirim pendaftaran');
 assert.match(fieldError({name:'consent'}),/Centang persetujuan/);
});
test('cryptographic UUID fallback is valid on browsers without randomUUID',()=>{
 const original=globalThis.crypto;try{
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues:original.getRandomValues.bind(original)}});
 const ids=Array.from({length:10},()=>id());
 ids.forEach(value=>assert.match(value,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));assert.equal(new Set(ids).size,10);
 }finally{Object.defineProperty(globalThis,'crypto',{configurable:true,value:original});}
});

test('all common payment formats map to safe stored suffixes; identity restrictions unchanged',()=>{
 for(const [name,mime,ext] of [
  ['payment.heic','image/heic','heic'],['payment.HEIF','','heif'],
  ['payment.gif','image/gif','gif'],['payment.bmp','image/x-ms-bmp','bmp'],
  ['payment.avif','image/avif','avif'],['payment.tif','application/octet-stream','tiff'],
  ['payment.jpeg','image/jpg','jpg'],['payment.png','','png'],
  ['payment.pdf','application/pdf','pdf'],['payment.webp','image/webp','webp']
 ]){
  const result=normalizeDocument(new File(['document'],name,{type:mime}),'payment');assert.equal(result.extension,ext);
  if(!['jpg','png','pdf','webp'].includes(ext))assert.throws(()=>normalizeDocument(new File(['document'],name,{type:mime}),'identity'));
 }
 for(const [name,mime] of [['x.exe','application/x-msdownload'],['x.svg','image/svg+xml'],['x.jpg','text/html'],['x.zip','application/zip']])assert.throws(()=>normalizeDocument(new File(['invalid'],name,{type:mime}),'payment'));
});
test('storage upgrade preserves private access and restricts suffix expansion to payment',async()=>{
 const sql=await readFile(new URL('../supabase/migrations/202612210005_v144_payment_formats.sql',import.meta.url),'utf8');
 const regex=sql.match(/p_name !~ '([^']+)'/)[1];
 const path='12345678-1234-1234-1234-123456789012/',file='12345678-1234-1234-1234-123456789013.';
 const allowed=new RegExp(regex);
 for(const ext of ['jpg','pdf','png','webp','heic','heif','avif','gif','bmp','tiff'])assert.ok(allowed.test(path+'payment/'+file+ext));
 for(const ext of ['heic','gif','tiff'])assert.equal(allowed.test(path+'identity/'+file+ext),false);
 for(const ext of ['zip','exe','svg','html'])assert.equal(allowed.test(path+'payment/'+file+ext),false);
 assert.match(sql,/where id='ksh-documents' and public=false/);
 assert.match(sql,/ksh.is_admin\(u\) or x.owner_id=u/);
 assert.match(sql,/revoke all on function public.ksh_document_access/);
});
