export const isMediaPath=p=>typeof p==='string'&&/^[0-9a-f-]{36}\/(brand|poster|logo|team-photo)\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(p);
// Re-encode through canvas to strip EXIF metadata and limit upload cost.
export async function normalizePublicImage(file,kind){
 if(!file?.size||file.size>25*1024*1024)throw Error('Pilih gambar, maksimal 25 MB sebelum kompresi.');
 if(!/^image\/(jpeg|jpg|png|webp|heic|heif|avif|heic-sequence|heif-sequence)$/i.test(file.type||'')&&!/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name||''))throw Error('Gunakan gambar JPG, PNG, WebP atau foto kamera yang dapat dibaca.');
 const logo=['brand','logo'].includes(kind),limit=logo?640:1400,url=URL.createObjectURL(file);
 try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Gambar tidak bisa dibaca. Pilih JPG/PNG atau ubah kamera iPhone ke Most Compatible.'));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>80000000)throw Error('Resolusi gambar tidak didukung.');
  const ratio=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
  const ctx=canvas.getContext('2d');if(!logo){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const body=await new Promise(resolve=>canvas.toBlob(resolve,logo?'image/png':'image/jpeg',0.82));if(!body||body.size>2097152)throw Error('Gambar hasil kompresi melebihi 2 MB.');
  return {body,extension:logo?'png':'jpg'};
 }finally{URL.revokeObjectURL(url);}
}
