// Serve only the current PDF approved by the existing role-aware metadata RPC.
import buildConfig from '../_shared/public-config.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limit=10485760;
const trim=s=>typeof s==='string'?s.trim():'';
const fail=(status,message)=>new Response(JSON.stringify({message}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function secretKind(s){
 if(/^sb_secret_[A-Za-z0-9_-]+$/.test(s))return 'secret';
 try{if(/^[\w-]+\.[\w-]+\.[\w-]+$/.test(s)&&JSON.parse(atob(s.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='service_role')return 'legacy';}catch{}
 return null;
}
export async function onRequestGet({request,env={}}){
 try{
  const u=new URL(request.url),raw=u.searchParams.get('event');if(!raw||!uuid.test(raw)||u.searchParams.getAll('event').length!==1)return fail(400,'Event tidak sah.');
  const event=raw.toLowerCase(),baseEnv=trim(env.SUPABASE_URL).replace(/\/+$/,''),keyEnv=trim(env.SUPABASE_PUBLISHABLE_KEY);
  const base=buildConfig.mode==='cloud'?buildConfig.url:baseEnv,key=buildConfig.mode==='cloud'?buildConfig.key:keyEnv;
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)||!/^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(key)||(baseEnv&&baseEnv!==base)||(keyEnv&&keyEnv!==key))return fail(503,'Konfigurasi server dokumen belum lengkap.');
  const auth=request.headers.get('Authorization')||'',h={apikey:key,'Content-Type':'application/json'};
  if(auth){if(!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(auth))return fail(401,'Sesi tidak valid.');h.Authorization=auth;}
  const meta=await fetch(base+'/rest/v1/rpc/ksh_v21_rules_meta',{method:'POST',redirect:'manual',headers:h,body:JSON.stringify({p_event:event})});
  if(!meta.ok)return fail(meta.status===401?401:503,'Dokumen belum tersedia. Periksa sesi atau migrasi V2.1.');
  const m=await meta.json(),path=m?.path;
  if(!m?.available||typeof path!=='string'||path.length!==77||!path.startsWith(event+'/')||!path.endsWith('.pdf')||!uuid.test(path.slice(37,-4)))return fail(404,'Tata tertib belum diunggah atau belum dipublikasikan panitia.');
  const secret=trim(env.SUPABASE_SERVICE_ROLE_KEY)||trim(env.SUPABASE_SECRET_KEY),kind=secretKind(secret);
  if(!kind)return fail(503,'Konfigurasi server dokumen belum lengkap.');
  const sh={apikey:secret};if(kind==='legacy')sh.Authorization='Bearer '+secret;
  const r=await fetch(base+'/storage/v1/object/authenticated/ksh-event-rules/'+path.split('/').map(encodeURIComponent).join('/'),{headers:sh,redirect:'manual'});
  if(!r.ok)return fail(r.status===404?404:502,'Berkas tata tertib tidak dapat dibuka.');
  if(!/^application\/pdf(?:;|$)/i.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length')||0)>limit)return fail(415,'Berkas bukan PDF yang valid.');
  // Bound memory even when upstream does not send Content-Length.
  const reader=r.body?.getReader();if(!reader)return fail(502,'Dokumen kosong.');
  const parts=[];let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return fail(413,'PDF terlalu besar.');}parts.push(value);}}finally{reader.releaseLock();}
  const blob=new Blob(parts,{type:'application/pdf'});
  if(total<5||await blob.slice(0,5).text()!=='%PDF-')return fail(415,'Berkas bukan PDF yang valid.');
  return new Response(blob,{headers:{'Content-Type':'application/pdf','Content-Length':String(total),'Content-Disposition':'attachment; filename="KOMPAK-Tata-Tertib-'+event+'.pdf"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
 }catch{return fail(502,'Layanan dokumen sementara tidak tersedia.');}
}
