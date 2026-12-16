// Cache only an offline landing page and public static icons/styles.
// Never cache application HTML, API responses, session/OTP, documents or config.
const CACHE='kompak-sport-hub-offline-v14.0';
const STATIC=['/offline.html','/style.css','/icon-192.png','/icon-512.png','/icon-180.png','/icon-maskable-512.png','/logo.svg','/manifest.webmanifest'];
self.addEventListener('install', event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kompak-sport-hub-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 if(req.mode==='navigate'){
  event.respondWith(fetch(req).catch(()=>caches.match('/offline.html')));
  return;
 }
 if(STATIC.includes(url.pathname)&&!url.search){
  event.respondWith(fetch(req).catch(()=>caches.match(url.pathname)));
 }
});
