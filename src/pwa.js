let installPrompt=null;
export function installPWA(){if(installPrompt){const p=installPrompt;installPrompt=null;return p.prompt().then(()=>p.userChoice).catch(()=>null);}return null;}
export function standalone(){return typeof window!=='undefined'&&(window.matchMedia?.('(display-mode: standalone)').matches||window.navigator?.standalone===true);}
export function startPWA(){
 if(typeof window==='undefined'||!window.addEventListener)return;
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
 window.addEventListener('appinstalled',()=>{installPrompt=null;});
 if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(console.warn);
}
