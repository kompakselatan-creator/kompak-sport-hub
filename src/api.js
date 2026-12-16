import config from './config.js';import {normalizePhone,normalizeOtp} from './phone.js';import {blank,reduce,id} from './engine.js';
export const demo=config.mode==='demo';export const captchaSiteKey=config.captchaSiteKey||'';const STORE='ksh-demo-v1rc',SESSION='ksh-session-v1';let token=null,refreshToken=null,expires=0,refreshPromise=null;export let recovery=false;
function seed(){const s=blank();s.events=[{id:id(),name:'KOMPAK Futsal Cup',sport:'futsal',category:'Putra',status:'open',region:'Wilayah lokal (contoh)',fee:300000,quota:32,minPlayers:5,maxPlayers:14,maxOutside:3,bestOf:3,third:true,start:'2027-01-16',end:'2027-01-18',venue:'Lapangan Kedamin (contoh)',paymentInstructions:'Simulasi pembayaran, jangan transfer.',description:'Event simulasi. Silakan ubah aturan sesuai keputusan panitia.'}];return s;}
function local(){try{const val=localStorage.getItem(STORE);if(val)return JSON.parse(val);}catch{}const s=seed();localStorage.setItem(STORE,JSON.stringify(s));return s;}
function session(d){token=d.access_token||null;refreshToken=d.refresh_token||null;expires=Date.now()+(Number(d.expires_in)||3600)*1000;try{if(token)sessionStorage.setItem(SESSION,JSON.stringify({access_token:token,refresh_token:refreshToken,expires}));else sessionStorage.removeItem(SESSION);}catch{}}
if(!demo){try{const h=new URLSearchParams(location.hash.slice(1));if(h.get('access_token')&&h.get('refresh_token')){recovery=h.get('type')==='recovery';session(Object.fromEntries(h));history.replaceState(null,'',location.pathname+location.search);}else{const d=JSON.parse(sessionStorage.getItem(SESSION)||'null');if(d){token=d.access_token;refreshToken=d.refresh_token;expires=d.expires;}}}catch{}}
function headers(auth=true,extra={}){const h={'apikey':config.key,...extra};if(auth&&token)h.Authorization='Bearer '+token;return h;}
async function parse(r){const data=await r.json().catch(()=>null);if(!r.ok){const err=Error(data?.message||data?.msg||data?.error_description||data?.error||'Server error '+r.status);err.status=r.status;throw err;}return data;}
async function request(path,body,auth=true,method='POST'){return parse(await fetch(config.url+path,{method,headers:headers(auth,{'Content-Type':'application/json'}),body:JSON.stringify(body)}));}
async function ensure(){if(token&&Date.now()>expires-60000&&refreshToken){if(!refreshPromise)refreshPromise=request('/auth/v1/token?grant_type=refresh_token',{refresh_token:refreshToken},false).then(session).catch(e=>{if([400,401,403].includes(e.status))session({});throw e;}).finally(()=>{refreshPromise=null;});await refreshPromise;}}
export async function login(email,password,captchaToken=''){const d=await request('/auth/v1/token?grant_type=password',{email,password,...captchaPayload(captchaToken)},false);session(d);return state();}
export async function signup(email,password,captchaToken=''){const redirect=encodeURIComponent(location.origin+'/');const d=await request('/auth/v1/signup?redirect_to='+redirect,{email,password,...captchaPayload(captchaToken)},false);if(d?.access_token)session(d);return !!token;}
export async function recover(email,captchaToken=''){return request('/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+'/'),{email,...captchaPayload(captchaToken)},false);}
const captchaPayload=t=>t?{gotrue_meta_security:{captcha_token:t}}:{};
export async function sendWhatsAppOtp(raw,mode='login',captchaToken=''){
 if(demo)throw Error('OTP nyata hanya tersedia setelah Supabase dan Twilio dikonfigurasi.');
 const phone=normalizePhone(raw);
 if(mode==='link'){
  await ensure();if(!token)throw Error('Masuk kembali terlebih dahulu.');
  await request('/auth/v1/user',{phone,channel:'whatsapp'},true,'PUT');
 }else if(mode==='login'){
  await request('/auth/v1/otp',{phone,channel:'whatsapp',create_user:true,...captchaPayload(captchaToken)},false);
 }else throw Error('Mode verifikasi tidak sah.');
 return phone;
}
export async function verifyWhatsAppOtp(raw,rawOtp,mode='login',captchaToken=''){
 if(demo)throw Error('OTP nyata tidak tersedia di mode simulasi.');
 if(!['login','link'].includes(mode))throw Error('Mode verifikasi tidak sah.');
 const phone=normalizePhone(raw),code=normalizeOtp(rawOtp),link=mode==='link';
 let linkedUser=null;
 if(link){await ensure();if(!token)throw Error('Masuk kembali terlebih dahulu.');linkedUser=(await state()).userId;if(!linkedUser)throw Error('Masuk kembali terlebih dahulu.');}
 const d=await request('/auth/v1/verify',{phone,token:code,type:link?'phone_change':'sms',...captchaPayload(captchaToken)},link);
 if(d?.access_token)session(d);
 else if(!link)throw Error('Kode belum menghasilkan sesi login.');
 const next=await state();
 if(link&&next.userId!==linkedUser){session({});throw Error('Sesi akun berubah. Masuk kembali dengan akun lama.');}
 if(next.verifiedPhone!==phone)throw Error('Nomor belum terverifikasi oleh database. Periksa kode atau migrasi V1.1.');
 return next;
}
export async function updatePassword(password){await ensure();await request('/auth/v1/user',{password},true,'PUT');recovery=false;}
export async function logout(){if(token){try{await request('/auth/v1/logout',{},true);}catch{} }session({});recovery=false;return state();}
export async function state(){if(demo)return local();try{await ensure();return await request('/rest/v1/rpc/ksh_state',{});}catch(e){if(e.status===401||(!token&&e.status===400)){session({});return request('/rest/v1/rpc/ksh_state',{},false);}throw e;}}
export async function action(name,p,role){if(demo){let s=local();s.role=role||'admin';s=reduce(s,name,p);s.role='admin';localStorage.setItem(STORE,JSON.stringify(s));return s;}await ensure();await request('/rest/v1/rpc/ksh_action',{p_action:name,p_payload:p});return state();}
const fileTypes={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const fileURL=(bucket,path)=>config.url+'/storage/v1/object/'+bucket+'/'+path.split('/').map(encodeURIComponent).join('/');
export async function uploadDocument(regId,kind,file){if(demo)throw Error('Unggah dokumen hanya tersedia pada database terhubung.');if(!file||!fileTypes[file.type]||file.size<=0||file.size>5*1024*1024)throw Error('Pilih PDF/JPG/PNG/WebP maksimal 5 MB.');await ensure();const path=regId+'/'+kind+'/'+id()+'.'+fileTypes[file.type];await parse(await fetch(fileURL('ksh-documents',path),{method:'POST',headers:headers(true,{'Content-Type':file.type,'x-upsert':'false'}),body:file}));return path;}
export async function downloadDocument(path){if(demo)throw Error('Dokumen hanya tersedia di mode cloud.');await ensure();const r=await fetch(config.url+'/storage/v1/object/authenticated/ksh-documents/'+path.split('/').map(encodeURIComponent).join('/'),{headers:headers()});if(!r.ok)throw Error('Dokumen tidak dapat diunduh.');const blob=await r.blob();const uri=URL.createObjectURL(blob),a=document.createElement('a');a.href=uri;a.download='KOMPAK-'+path.split('/').at(-1);a.click();setTimeout(()=>URL.revokeObjectURL(uri),1000);}
export function reset(){localStorage.removeItem(STORE);return local();}
