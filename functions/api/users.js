// Only an already-authorized Admin Utama can create internal staff.
// Never send the service role key to the browser. Auth admin requests are server-side.
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export async function onRequestPost({request,env}){
 try{
  const origin=request.headers.get('Origin');
  if(origin&&origin!==new URL(request.url).origin)return reply({message:'Origin tidak diizinkan.'},403);
  const auth=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(auth))return reply({message:'Login Admin Utama diperlukan.'},401);
  const base=env.SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY,secret=env.SUPABASE_SERVICE_ROLE_KEY;
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base||'')||!key||!secret)return reply({message:'Konfigurasi server manajemen pengguna belum lengkap.'},503);
  const rpc=(name,body)=>fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const checked=await rpc('ksh_admin_check',{});
  if(!checked.ok||await checked.json()!==true)return reply({message:'Akses Admin Utama diperlukan.'},403);
  const raw=await request.text();if(raw.length>4096)return reply({message:'Permintaan terlalu besar.'},413);
  let body;try{body=JSON.parse(raw);}catch{return reply({message:'Permintaan tidak valid.'},400);}
  const {name,email,password,role,eventId}=body||{};
  if(typeof name!=='string'||!name.trim()||name.length>100||typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<12||password.length>128||!['panitia','operator'].includes(role)||(eventId&&!uuid(eventId)))return reply({message:'Periksa nama, email, password minimal 12 karakter, peran dan event.'},400);
  // Validate assignment before creating an Auth user.
  if(eventId){const st=await rpc('ksh_state',{});if(!st.ok||!(await st.json()).events?.some(e=>e.id===eventId))return reply({message:'Event tidak ditemukan.'},400);}
  const adminHeaders={apikey:secret,'Content-Type':'application/json'};
  // Legacy service_role JWT is supported. New secret keys use apikey only.
  if(!secret.startsWith('sb_secret_'))adminHeaders.Authorization='Bearer '+secret;
  const created=await fetch(base+'/auth/v1/admin/users',{method:'POST',headers:adminHeaders,body:JSON.stringify({email:email.trim().toLowerCase(),password,email_confirm:true,user_metadata:{name:name.trim()}})});
  if(!created.ok)return reply({message:'Akun tidak dapat dibuat. Periksa email terdaftar, aturan password, atau konfigurasi Supabase.'},400);
  const user=await created.json(),uid=user.id||user.user?.id;
  if(!uuid(uid))return reply({message:'Auth tidak mengembalikan identitas akun. Periksa dashboard Supabase.'},502);
  const saved=await rpc('ksh_user_manage',{p_action:'add',p_payload:{userId:uid,name:name.trim(),role,eventId:eventId||null}});
  if(!saved.ok){
   // No automatic deletion on an uncertain response; admin-only recovery can add the verified UID.
   return reply({message:'Akun Auth dibuat, tetapi penugasan belum tersimpan. Hubungi admin teknis dengan UUID ini: '+uid},409);
  }
  return reply({ok:true,userId:uid},201);
 }catch{return reply({message:'Layanan manajemen pengguna sementara tidak tersedia.'},502);}
}
export function onRequestGet(){return reply({message:'Metode tidak didukung.'},405);}
