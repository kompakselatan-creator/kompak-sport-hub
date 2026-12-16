import QRCode from './vendor/index.js';
import QRErrorCorrectLevel from './vendor/QRErrorCorrectLevel.js';
export function registrationURL(eventId,origin=location.origin){const url=new URL('/',origin);url.searchParams.set('register',eventId);return url.href;}
export function qrSvg(url){
 // URLs are ASCII after normal URL percent encoding.
 if(typeof url!=='string'||!/^https?:\/\//.test(url)||!/^[\x20-\x7E]+$/.test(url)||url.length>1000)throw Error('Tautan tidak dapat dijadikan QR.');
 const qr=new QRCode(-1,QRErrorCorrectLevel.M);qr.addData(url);qr.make();
 const n=qr.getModuleCount(),size=n+8;
 let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" width="280" height="280" role="img" aria-label="QR Code pendaftaran event" shape-rendering="crispEdges"><rect width="'+size+'" height="'+size+'" fill="white"/><path d="'+d+'" fill="black"/></svg>';
}
