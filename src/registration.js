// Explicit WIB (Asia/Pontianak) handling, independent of device time zone.
export function deadlineFromWIB(value){
 if(!value)return '';
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Tanggal dan jam batas pendaftaran tidak sah.');
 const d=new Date(value+':00+07:00');
 if(Number.isNaN(d.getTime()))throw Error('Batas pendaftaran tidak sah.');
 return d.toISOString();
}
export function deadlineToWIB(value){
 if(!value)return '';
 const d=new Date(value);if(Number.isNaN(d.getTime()))return '';
 return new Date(d.getTime()+7*3600000).toISOString().slice(0,16);
}
export function deadlineLabel(value){
 if(!value)return 'Belum ditetapkan';
 return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Pontianak'}).format(new Date(value))+' WIB';
}
export function receiptToken(){return [...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export function receiptURL(registrationId,token,origin=location.origin){
 const u=new URL('/',origin);u.searchParams.set('track',registrationId);u.hash='receipt='+token;return u.href;
}
export function validReceipt(token){return typeof token==='string'&&/^[0-9a-f]{64}$/.test(token);}
