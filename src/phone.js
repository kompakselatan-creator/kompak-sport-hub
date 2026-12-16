// Indonesian mobile numbers by default; explicit +country code also accepted.
export function normalizePhone(raw){
 const cleaned=String(raw??'').trim().replace(/[\s().-]/g,'');
 let p=cleaned;
 if(/^08\d+$/.test(p))p='+62'+p.slice(1);
 else if(/^628\d+$/.test(p))p='+'+p;
 if(!/^\+[1-9]\d{7,14}$/.test(p))throw Error('Masukkan nomor WhatsApp yang valid, misalnya 08xxxxxxxxxx atau +628xxxxxxxxxx.');
 return p;
}
export function normalizeOtp(raw){
 const code=String(raw??'').trim();
 if(!/^\d{6,10}$/.test(code))throw Error('Masukkan kode OTP angka sesuai pesan WhatsApp.');
 return code;
}
