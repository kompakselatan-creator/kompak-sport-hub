// UI mirrors V1.6 server policy; it never grants authority on its own.
export const revisionTime=e=>e?.revisionDeadline||e?.registrationDeadline||'';
export function rosterLock(e,r,{manage=false,demo=false,now=Date.now(),hasDrawing=false}={}){
 if(!manage)return 'Hanya official tim atau Admin Utama yang dapat mengubah data.';
 if(!r||!e)return 'Tim atau event tidak tersedia.';
 if(r.eligibility==='withdrawn')return 'Pendaftaran telah ditarik.';
 if(hasDrawing||!['open','closed'].includes(e.status))return 'Roster terkunci oleh status event/drawing.';
 if(r.eligibility==='approved')return 'Pemain sudah disetujui. Minta Admin Utama membuka revisi khusus.';
 if(r.revisionUntil&&Date.parse(r.revisionUntil)>now)return '';
 if(e.revisionDeadline&&Date.parse(e.revisionDeadline)>now)return '';
 if(!e.revisionDeadline&&(e.status==='open'||e.closedAutomatically)&&(demo||Date.parse(e.registrationDeadline)>now))return '';
 return 'Batas waktu revisi telah berakhir atau belum ditetapkan.';
}
export const canEditRoster=(e,r,options)=>!rosterLock(e,r,options);
export const targetSlot=(r,role,name)=>r?.personSlots?.find(s=>s.role===role&&String(s.name).trim().toLowerCase()===String(name).trim().toLowerCase());
export const slotForPlayer=(r,p)=>r?.personSlots?.find(s=>s.role==='player'&&s.athleteId===p.athleteId);
export const PHOTO_ACCEPT='image/*,.jpg,.jpeg,.png,.webp,.heic,.heif';
export async function normalizePortrait(file){
 if(!file?.size)throw Error('Pilih foto yang tidak kosong.');
 if(file.size>25*1024*1024)throw Error('Foto asli maksimal 25 MB.');
 if(!/^image\/(jpeg|jpg|png|webp|heic|heif|avif|heic-sequence|heif-sequence)$/i.test(file.type||'')&&!/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name||''))throw Error('Pilih foto JPG/PNG/WebP atau format foto kamera.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Foto tidak bisa dibaca. Pilih JPG/PNG atau ubah format kamera ke Most Compatible.'));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>80000000)throw Error('Resolusi foto tidak didukung.');
  const ratio=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(img.naturalWidth*ratio));c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',0.82));
  if(!blob||blob.size>1024*1024)throw Error('Foto gagal dikompresi.');
  return blob;
 }finally{URL.revokeObjectURL(url);}
}
