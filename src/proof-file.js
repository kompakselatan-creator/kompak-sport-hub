// A single allowlist for form selection, normalized MIME and Storage paths.
// Payment accepts common raster photo formats and PDF, never executable or active content.
export const MAX_DOCUMENT_SIZE=5*1024*1024;
const identity={pdf:'application/pdf',jpg:'image/jpeg',png:'image/png',webp:'image/webp'};
const payment={...identity,heic:'image/heic',heif:'image/heif',avif:'image/avif',gif:'image/gif',bmp:'image/bmp',tiff:'image/tiff'};
const aliases={jpeg:'jpg',tif:'tiff'};
const mimeAliases={'image/jpg':'image/jpeg','image/x-ms-bmp':'image/bmp','image/x-bmp':'image/bmp','image/x-tiff':'image/tiff','image/heic-sequence':'image/heic','image/heif-sequence':'image/heif'};
export const PAYMENT_ACCEPT='image/*,application/pdf,.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.avif,.gif,.bmp,.tif,.tiff';
export const IDENTITY_ACCEPT='.pdf,.jpg,.jpeg,.png,.webp';
export const PAYMENT_FORMATS='JPG/PNG/HEIC/HEIF/WebP/AVIF/GIF/BMP/TIFF/PDF';
export function normalizeDocument(file,kind='identity'){
 if(!['payment','identity'].includes(kind))throw Error('Jenis dokumen tidak sah.');
 const types=kind==='payment'?payment:identity;
 if(!file||!file.size)throw Error('Pilih dokumen yang tidak kosong.');
 if(file.size>MAX_DOCUMENT_SIZE)throw Error('Ukuran file maksimal 5 MB.');
 const received=String(file.type||'').toLowerCase();
 const ext=String(file.name||'').split('.').pop().toLowerCase();
 const suffix=aliases[ext]||ext;
 const type=received&&received!=='application/octet-stream'?(mimeAliases[received]||received):types[suffix];
 const extension=Object.keys(types).find(k=>types[k]===type);
 if(!extension)throw Error(kind==='payment'?'Format belum didukung. Gunakan foto umum atau PDF; file HTML, SVG, ZIP, dan aplikasi tidak diterima.':'Pilih PDF/JPG/PNG/WebP.');
 return {file:file.type===type?file:file.slice(0,file.size,type),extension,type};
}
