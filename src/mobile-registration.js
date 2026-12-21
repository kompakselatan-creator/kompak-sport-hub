// Mobile-safe feedback and optional proof handling. Never store personal roster data locally.
import {normalizeDocument,PAYMENT_FORMATS} from './proof-file.js';
export function paymentProof(file){
 if(!file||!file.size)return {file:null,warning:''};
 try{return {file:normalizeDocument(file,'payment').file,warning:''};}
 catch(error){return {file:null,warning:error.message+' Bukti belum dilampirkan. Tim tetap dapat mendaftar; unggah bukti '+PAYMENT_FORMATS+' maks. 5 MB kemudian.'};}
}
export function registrationError(err){
 const code=String(err?.code||'').toLowerCase(), message=String(err?.message||'').trim();
 if(code==='anonymous_provider_disabled'||/anonymous sign.?ins?.*(disabled|not enabled)|anonymous_provider_disabled/i.test(message))
  return 'KSH-REG-AUTH: Pendaftaran publik belum diaktifkan di Supabase. Hubungi panitia.';
 if(err?.status===429||/rate.limit|too many requests|over_request_rate_limit/i.test(message))
  return 'KSH-REG-LIMIT: Terlalu banyak percobaan pendaftaran. Tunggu beberapa menit, jangan tekan Kirim berulang. Hubungi panitia bila mendekati batas daftar.';
 if(/captcha/i.test(code)||/captcha|turnstile|pemeriksaan keamanan/i.test(message))
  return 'KSH-REG-CAPTCHA: Pemeriksaan keamanan belum berhasil. Tunggu pemeriksaan, lalu coba kembali. Jika tetap gagal, buka link di Safari atau Chrome.';
 if(code==='KSH_NETWORK'.toLowerCase()||/Failed to fetch|Load failed|NetworkError|network request failed|koneksi terputus|waktu koneksi habis/i.test(message))
  return 'KSH-REG-NET: Koneksi terputus atau lambat. Jangan tutup formulir. Coba kirim lagi dari koneksi stabil; sistem memeriksa tanda terima untuk mencegah pendaftaran ganda.';
 return message||'KSH-REG: Pendaftaran belum dapat dipastikan. Hubungi panitia.';
}
export function setFormFeedback(form,message,error=false){
 const box=form?.querySelector?.('[data-form-feedback]');
 if(!box)return false;
 box.hidden=!message;box.textContent=message||'';box.className='form-feedback'+(error?' error':'');
 box.setAttribute?.('role',error?'alert':'status');
 return true;
}
export function setSubmitBusy(form,active){
 const submit=form?.querySelector?.('button[type=submit]');
 if(submit){if(active){submit.dataset.label=submit.textContent;submit.textContent='Mengirim…';}else if(submit.dataset.label){submit.textContent=submit.dataset.label;delete submit.dataset.label;}submit.disabled=active;}
 form?.setAttribute?.('aria-busy',String(active));
}
export function fieldError(field){
 const label=field.closest?.('label')?.textContent?.trim()?.split('\n')[0]||field.name||'Kolom';
 const rows=field.closest?.('.playerrow')?.parentElement?.querySelectorAll?.('.playerrow');
 const row=field.closest?.('.playerrow');const index=rows&&row?Array.from(rows).indexOf(row)+1:0;
 return (index?'Pemain '+index+' — ':'')+(field.name==='consent'?'Centang persetujuan penggunaan data sebelum mengirim.':label+': '+(field.validationMessage||'Periksa isian yang wajib.'));
}
