// Same-origin proxy for deliberately published media only. Never serves player identity/payment objects.
import buildConfig from '../_shared/public-config.js';
const fail=status=>new Response(null,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const validPath=p=>typeof p==='string'&&/^[0-9a-f-]{36}\/(brand|poster|logo|team-photo)\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(p);
const trim=x=>typeof x==='string'?x.trim():'';
const validBase=s=>/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(s);
const validPublic=s=>/^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(s);
function kind(s){
 if(/^sb_secret_[A-Za-z0-9_-]+$/.test(s))return 'secret';
 try{if(/^[\w-]+\.[\w-]+\.[\w-]+$/.test(s)&&JSON.parse(atob(s.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='service_role')return 'legacy';}catch{}
 return null;
}
export async function onRequestGet({request,env={}}){
 try{
  const u=new URL(request.url),p=u.searchParams.get('path');if(!validPath(p)||u.searchParams.getAll('path').length!==1)return fail(400);
  const envBase=trim(env.SUPABASE_URL).replace(/\/+$/,''),envKey=trim(env.SUPABASE_PUBLISHABLE_KEY),base=buildConfig.mode==='cloud'?buildConfig.url:envBase,key=buildConfig.mode==='cloud'?buildConfig.key:envKey;
  if(!validBase(base)||!validPublic(key)||(envBase&&envBase!==base)||(envKey&&envKey!==key))return fail(503);
  // Anonymous RPC must approve this exact path. No service-role request before the check.
  const check=await fetch(base+'/rest/v1/rpc/ksh_v20_media_public',{method:'POST',redirect:'manual',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_name:p})});
  if(!check.ok)return fail(check.status===429?429:502);
  if(await check.json()!==true)return fail(404);
  const secret=trim(env.SUPABASE_SERVICE_ROLE_KEY)||trim(env.SUPABASE_SECRET_KEY),type=kind(secret);
  if(!type)return fail(503);
  const headers={apikey:secret};if(type==='legacy')headers.Authorization='Bearer '+secret;
  const r=await fetch(base+'/storage/v1/object/authenticated/ksh-public-media/'+p.split('/').map(encodeURIComponent).join('/'),{headers,redirect:'manual'});
  if(!r.ok)return fail(r.status===404?404:502);
  const mime=(r.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(!['image/jpeg','image/png','image/webp'].includes(mime)||Number(r.headers.get('content-length')||0)>2097152)return fail(415);
  const body=await r.arrayBuffer();if(body.byteLength>2097152||!body.byteLength)return fail(415);
  return new Response(body,{status:200,headers:{'Content-Type':mime,'Content-Length':String(body.byteLength),'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
 }catch{return fail(502);}
}
