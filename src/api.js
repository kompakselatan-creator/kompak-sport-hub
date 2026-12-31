import {demoMatchday,matchOps,scoreFromEvents} from './matchday.js';
import {isMediaPath,normalizePublicImage} from './public-media.js';
import {demoLifecycle,frozen,paused} from './event-lifecycle.js';
import {measured,retryExact} from './diagnostics.js';
import {validTeamId,validTeamKey} from './team-access.js';
import {normalizeDocument} from './proof-file.js';
import config from './config.js';import {blank,reduce,id} from './engine.js';
import {scopeState,isFutsal} from './edition.js';
import {normalizeRoster,readLimits} from './personnel.js';
export const demo=config.mode==='demo';export const captchaSiteKey=config.captchaSiteKey||'';const STORE='ksh-demo-v1rc',SESSION='ksh-session-v1';let token=null,refreshToken=null,expires=0,refreshPromise=null;export let recovery=false;
function seed(){const s=blank();s.events=[{id:id(),name:'KOMPAK Futsal Cup',sport:'futsal',category:'Putra',status:'open',region:'Wilayah lokal (contoh)',fee:300000,quota:32,minPlayers:5,maxPlayers:14,maxOutside:3,bestOf:3,third:true,start:'2027-01-16',end:'2027-01-18',venue:'Lapangan Kedamin (contoh)',paymentInstructions:'Simulasi pembayaran, jangan transfer.',description:'Event simulasi. Silakan ubah aturan sesuai keputusan panitia.'}];return s;}
function local(){try{const val=localStorage.getItem(STORE);if(val)return JSON.parse(val);}catch{}const s=seed();localStorage.setItem(STORE,JSON.stringify(s));return s;}
function session(d){token=d.access_token||null;refreshToken=d.refresh_token||null;expires=Date.now()+(Number(d.expires_in)||3600)*1000;try{if(token)sessionStorage.setItem(SESSION,JSON.stringify({access_token:token,refresh_token:refreshToken,expires}));else sessionStorage.removeItem(SESSION);}catch{}}
if(!demo){try{const h=new URLSearchParams(location.hash.slice(1));if(h.get('access_token')&&h.get('refresh_token')){recovery=h.get('type')==='recovery';session(Object.fromEntries(h));history.replaceState(null,'',location.pathname+location.search);}else{const d=JSON.parse(sessionStorage.getItem(SESSION)||'null');if(d){token=d.access_token;refreshToken=d.refresh_token;expires=d.expires;}}}catch{}}
function headers(auth=true,extra={}){const h={'apikey':config.key,...extra};if(auth&&token)h.Authorization='Bearer '+token;return h;}
async function parse(r){const data=await r.json().catch(()=>null);if(!r.ok){const err=Error(data?.message||data?.msg||data?.error_description||data?.error||'Server error '+r.status);err.status=r.status;err.code=data?.error_code||data?.code||'';throw err;}return data;}
// Prevent requests from hanging indefinitely on unstable mobile connections.
async function fetchBounded(url,opts,ms=20000){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
 try{return await fetch(url,{...opts,signal:ctrl.signal});}catch(cause){const err=Error('Koneksi terputus atau waktu koneksi habis.');err.code='KSH_NETWORK';throw err;}finally{clearTimeout(timer);}
}
async function request(path,body,auth=true,method='POST'){return measured(async()=>parse(await fetchBounded(config.url+path,{method,headers:headers(auth,{'Content-Type':'application/json'}),body:JSON.stringify(body)})));}
async function ensure(){if(token&&Date.now()>expires-60000&&refreshToken){if(!refreshPromise)refreshPromise=request('/auth/v1/token?grant_type=refresh_token',{refresh_token:refreshToken},false).then(session).catch(e=>{if([400,401,403].includes(e.status))session({});throw e;}).finally(()=>{refreshPromise=null;});await refreshPromise;}}
export async function login(email,password,captchaToken=''){const d=await request('/auth/v1/token?grant_type=password',{email,password,...captchaPayload(captchaToken)},false);session(d);const next=await state();if(next.role==='public'){session({});throw Error('Akun tidak aktif atau sesi login tidak tersedia.');}return next;}
export async function signup(email,password,captchaToken=''){const redirect=encodeURIComponent(location.origin+'/');const d=await request('/auth/v1/signup?redirect_to='+redirect,{email,password,...captchaPayload(captchaToken)},false);if(d?.access_token)session(d);return !!token;}
export async function recover(email,captchaToken=''){return request('/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+'/'),{email,...captchaPayload(captchaToken)},false);}
const captchaPayload=t=>t?{gotrue_meta_security:{captcha_token:t}}:{};
// Invisible guest session, no email/phone/password/OTP. Supabase applies Auth rate limits and CAPTCHA.
export async function ensureGuest(captchaToken=''){
 if(demo)return state();
 const current=await state();
 if(current.guest)return current;
 if(current.role!=='public')throw Error('Gunakan portal publik tanpa akun petugas.');
 const d=await request('/auth/v1/signup',{data:{source:'kompak_public_registration'},...captchaPayload(captchaToken)},false);
 if(!d?.access_token)throw Error('Pendaftaran publik belum aktif. Hubungi Admin Utama.');
 session(d);
 const next=await state();if(!next.guest){session({});throw Error('Sesi publik tidak dapat dibuat.');}return next;
}
export async function trackRegistration(registrationId,receiptToken){
 if(demo)throw Error('Pelacakan privat tersedia di mode cloud.');
 return request('/rest/v1/rpc/ksh_guest_status',{p_id:registrationId,p_token:receiptToken},false);
}
// Manage links are scoped to one registration by Supabase; no service role key in browser.
export async function claimTeamAccess(registrationId,key,captcha=''){
 if(demo)throw Error('Tautan pengelolaan tersedia hanya di mode cloud.');
 if(!validTeamId(registrationId)||!validTeamKey(key))throw Error('Tautan pengelolaan tidak sah.');
 const session=await ensureGuest(captcha);
 if(session.teamAccessVersion!=='1.5')throw Error('Database belum mendukung Team Self-Service V1.5. Hubungi Admin Utama.');
 await request('/rest/v1/rpc/ksh_team_claim',{p_id:registrationId,p_token:key});
 const next=await state();
 if(!next.registrations.some(r=>r.id===registrationId&&r.canManage===true))throw Error('Akses tim belum tersedia. Buka kembali tautan.');
 return next;
}
export async function issueTeamLink(registrationId,key,note=''){
 if(demo||!validTeamId(registrationId)||!validTeamKey(key))throw Error('Tautan pengelolaan tidak sah.');
 await ensure();return request('/rest/v1/rpc/ksh_team_link',{p_id:registrationId,p_mode:'issue',p_token:key,p_note:note||null});
}
export async function revokeTeamLink(registrationId,note){
 if(demo||!validTeamId(registrationId))throw Error('Tim tidak sah.');
 await ensure();return request('/rest/v1/rpc/ksh_team_link',{p_id:registrationId,p_mode:'revoke',p_token:null,p_note:note});
}
export async function createStaff(payload){
 if(demo)throw Error('Pembuatan akun nyata hanya tersedia dalam mode cloud.');
 await ensure();if(!token)throw Error('Masuk sebagai Admin Utama.');
 const response=await fetch('/api/users',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('API manajemen pengguna tidak terpasang atau deployment lama. Periksa /api/users dan deploy root repository dengan folder functions.');
 return parse(response);
}
export async function manageStaff(name,payload){
 if(demo)throw Error('Manajemen akun nyata hanya tersedia dalam mode cloud.');
 await ensure();await request('/rest/v1/rpc/ksh_user_manage',{p_action:name,p_payload:payload});return state();
}
export async function updatePassword(password){await ensure();await request('/auth/v1/user',{password},true,'PUT');recovery=false;}
export async function logout(){if(token){try{await request('/auth/v1/logout',{},true);}catch{} }session({});recovery=false;return state();}
export async function publicPulse(){return request('/rest/v1/rpc/ksh_public_pulse',{},false);}
export async function state(){if(demo)return scopeState(local());try{await ensure();return scopeState(await request('/rest/v1/rpc/ksh_state',{}));}catch(e){if(e.status===401||/Akun petugas nonaktif/.test(e.message)||(!token&&e.status===400)){session({});return scopeState(await request('/rest/v1/rpc/ksh_state',{},false));}throw e;}}
export async function action(name,p,role){if(name.startsWith('v20:')){const act=name.slice(4);if(demo){let s=local();s.role=role||'admin';s=demoMatchday(s,act,p);s.role='admin';localStorage.setItem(STORE,JSON.stringify(s));return scopeState(s);}await ensure();const send=()=>request('/rest/v1/rpc/ksh_v20_action',{p_action:act,p_payload:p});await (['incident_add','media_attach'].includes(act)?retryExact(send):send());return state();}if(name==='event_save'&&!isFutsal(p))throw Error('Edisi ini hanya mendukung event futsal.');if(demo){let s=local();s.role=role||'admin';
 if(name==='event_save'){const old=s.events.find(e=>e.id===p.id);const limits=p.personnelLimits||readLimits({},old);if(old&&s.registrations.some(r=>r.eventId===p.id)&&JSON.stringify(readLimits({},old))!==JSON.stringify(limits))throw Error('Batas personel terkunci setelah pendaftaran.');p={...p,personnelLimits:limits};}
 if(['register','registration_update'].includes(name)){const e=s.events.find(e=>e.id===p.eventId);if(e?.sport==='futsal')p={...p,...normalizeRoster(p,e)};}
 const r=s.registrations.find(r=>r.id===p.id),m=s.matches.find(m=>m.id===p.id),e=s.events.find(e=>e.id=== (p.eventId||r?.eventId||m?.eventId||p.id));
 if(name==='score'&&m&&matchOps(s,m.id).mode==='detailed')throw Error('Gunakan Match Center.');if(name==='walkover'&&m&&matchOps(s,m.id).mode==='detailed'&&(s.incidents||[]).some(i=>i.matchId===m.id&&!i.voidedAt))throw Error('Koreksi kejadian sebelum walkover.');if(['event_lifecycle','refund_add','refund_void'].includes(name)){if(name==='event_lifecycle'&&p.mode==='delete'&&(s.eventOps||[]).some(x=>x.eventId===p.id))throw Error('Draf memiliki data V2.0.');s=demoLifecycle(s,name,p);}else{if((frozen(e)||name==='event_save'&&paused(e))&&!['finance_add','finance_delete','report_save','publication_save','publication_delete','staff_set'].includes(name))throw Error('Event terkunci.');if(name==='draw'&&paused(e))throw Error('Aktifkan kembali event.');s=reduce(s,name,p);if(name==='score_reopen'&&m&&matchOps(s,m.id).mode==='detailed'){const current=s.matches.find(x=>x.id===m.id);s=reduce(s,'score',{id:m.id,...scoreFromEvents(s,current),expectedVersion:Number(current.version||0),penA:0,penB:0,final:false,sets:[]});const o=s.matchOps.find(x=>x.matchId===m.id);o.phase='second';o.revision++;}}s.role='admin';localStorage.setItem(STORE,JSON.stringify(s));return scopeState(s);}await ensure();const send=()=>request('/rest/v1/rpc/ksh_action',{p_action:name,p_payload:p});await (['refund_add','document_attach'].includes(name)?retryExact(send):send());return state();}
const fileURL=(bucket,path)=>config.url+'/storage/v1/object/'+bucket+'/'+path.split('/').map(encodeURIComponent).join('/');
export async function uploadDocument(regId,kind,file){if(demo)throw Error('Unggah dokumen hanya tersedia pada database terhubung.');const normalized=normalizeDocument(file,kind);await ensure();const path=regId+'/'+kind+'/'+id()+'.'+normalized.extension;file=normalized.file;await parse(await fetchBounded(fileURL('ksh-documents',path),{method:'POST',headers:headers(true,{'Content-Type':file.type,'x-upsert':'false'}),body:file},30000));return path;}
export async function downloadDocument(path){if(demo)throw Error('Dokumen hanya tersedia di mode cloud.');await ensure();const r=await fetch(config.url+'/storage/v1/object/authenticated/ksh-documents/'+path.split('/').map(encodeURIComponent).join('/'),{headers:headers()});if(!r.ok)throw Error('Dokumen tidak dapat diunduh.');const blob=await r.blob();const uri=URL.createObjectURL(blob),a=document.createElement('a');a.href=uri;a.download='KOMPAK-'+path.split('/').at(-1);a.click();setTimeout(()=>URL.revokeObjectURL(uri),1000);}
export function reset(){localStorage.removeItem(STORE);return scopeState(local());}

// V1.6: asset writes are scoped per registration/person and validated again when attached.
export async function setTeamRevision(regId,until,note,revision){
 if(demo)throw Error('Revisi khusus tersedia pada mode cloud.');
 await ensure();await request('/rest/v1/rpc/ksh_team_revision',{p_id:regId,p_until:until||null,p_note:note,p_revision:revision});return state();
}
export async function uploadPersonAsset(regId,personKey,kind,file,revision){
 if(demo||!validTeamId(regId)||!/^[a-f0-9]{32}$/.test(personKey)||!['photo','identity'].includes(kind))throw Error('Identitas personel tidak sah.');
 let body,extension;
 if(kind==='photo'){const {normalizePortrait}=await import('./player-identity.js');body=await normalizePortrait(file);extension='jpg';}
 else{const n=normalizeDocument(file,'identity');body=n.file;extension=n.extension;}
 await ensure();
 const path=regId+'/'+personKey+'/'+kind+'/'+id()+'.'+extension;
 await parse(await fetchBounded(fileURL('ksh-person-assets',path),{method:'POST',headers:headers(true,{'Content-Type':body.type,'x-upsert':'false'}),body},30000));
 await retryExact(()=>request('/rest/v1/rpc/ksh_person_asset_attach',{p_id:regId,p_path:path,p_revision:revision}));
 return state();
}
export async function fetchPersonAsset(path){
 if(demo||!/^[-a-f0-9]{36}\/[a-f0-9]{32}\/(photo|identity)\/[-a-f0-9]{36}\.(jpg|png|webp|pdf)$/.test(path))throw Error('Dokumen tidak tersedia.');
 await ensure();const response=await fetchBounded(config.url+'/storage/v1/object/authenticated/ksh-person-assets/'+path.split('/').map(encodeURIComponent).join('/'),{headers:headers()},20000);
 if(!response.ok)throw Error('Dokumen tidak dapat dibuka atau akses sudah berubah.');
 return response.blob();
}
export async function downloadPersonAsset(path){
 const blob=await fetchPersonAsset(path),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='KOMPAK-'+path.split('/').at(-1);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function publicMediaURL(path){
 if(!isMediaPath(path)||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url||''))return '';
 return '/api/media?path='+encodeURIComponent(path);
}
export async function uploadPublicMedia(target,kind,file,expectedRevision){
 if(demo||!validTeamId(target)||!['brand','poster','logo','team-photo'].includes(kind))throw Error('Unggah gambar memerlukan database terhubung.');
 const {body,extension}=await normalizePublicImage(file,kind);await ensure();
 const path=target+'/'+kind+'/'+id()+'.'+extension;
 await parse(await fetchBounded(fileURL('ksh-public-media',path),{method:'POST',headers:headers(true,{'Content-Type':body.type,'x-upsert':'false'}),body},30000));
 await retryExact(()=>request('/rest/v1/rpc/ksh_v20_action',{p_action:'media_attach',p_payload:{id:target,eventId:kind==='poster'?target:null,kind,path,expectedRevision,consent:true}}));
 return state();
}

// V2.1: Realtime readiness and event-scoped PDF rules. Auth remains in existing REST RPC.
export const syncConfig=()=>({url:config.url,key:config.key});
export async function syncStatus(){if(demo)return {version:'2.1',rules:false,broadcast:false};return request('/rest/v1/rpc/ksh_v21_status',{},false);}
export async function rulesMeta(eventId){
 if(demo)return {available:false,revision:0,title:''};
 if(!validTeamId(eventId))throw Error('Event tidak sah.');
 await ensure();return request('/rest/v1/rpc/ksh_v21_rules_meta',{p_event:eventId});
}
export async function saveEventRules(eventId,file,title,expectedRevision,remove=false){
 if(demo)throw Error('Pengelolaan PDF resmi tersedia pada mode cloud.');
 if(!validTeamId(eventId)||!Number.isInteger(expectedRevision)||expectedRevision<0)throw Error('Event atau versi dokumen tidak sah.');
 await ensure();if(!token)throw Error('Masuk sebagai Admin Utama.');
 let path=null;
 if(!remove){
  const {validateRulesPDF}=await import('./event-rules.js');await validateRulesPDF(file);
  title=String(title||'').trim();if(!title||title.length>120)throw Error('Isi judul dokumen (1–120 karakter).');
  path=eventId.toLowerCase()+'/'+id()+'.pdf';
  await parse(await fetchBounded(fileURL('ksh-event-rules',path),{method:'POST',headers:headers(true,{'Content-Type':'application/pdf','x-upsert':'false'}),body:file},45000));
 }
 // Old or partial uploads are not published until this revision-checked RPC succeeds.
 return request('/rest/v1/rpc/ksh_v21_rules_save',{p_event:eventId,p_path:path,p_title:title||'',p_revision:expectedRevision});
}
export async function downloadEventRules(eventId){
 const {rulesFilename,validateRulesPDF}=await import('./event-rules.js');
 if(demo)throw Error('Mode simulasi: PDF resmi tersedia setelah panitia mengunggah di mode cloud.');
 if(!validTeamId(eventId))throw Error('Event tidak sah.');
 await ensure();
 const h=token?{Authorization:'Bearer '+token}:{};
 const r=await fetchBounded('/api/rules?event='+encodeURIComponent(eventId),{headers:h,cache:'no-store'},30000);
 if(!r.ok){const msg=await r.json().catch(()=>null);throw Error(msg?.message||(r.status===404?'Tata tertib belum diunggah panitia.':'Tata tertib belum dapat diunduh. Hubungi panitia.'));}
 if(!/^application\/pdf(?:;|$)/i.test(r.headers.get('content-type')||''))throw Error('Respons dokumen tidak valid.');
 const blob=await r.blob();await validateRulesPDF(blob);
 const uri=URL.createObjectURL(blob),a=document.createElement('a');a.href=uri;a.download=rulesFilename(eventId);a.rel='noopener';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(uri),60000);
}
