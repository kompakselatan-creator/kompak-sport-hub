// Receive only a content-free notification. Never apply realtime payloads to UI state.
export const LIVE_TOPIC='realtime:ksh-live-v21';
export const LIVE_EVENT='invalidate';
export function liveURL(base,publicKey){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base||'')||!/^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(publicKey||''))return '';
 return base.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(publicKey)+'&vsn=2.0.0';
}
export const joinFrame=ref=>[ref,ref,LIVE_TOPIC,'phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[],private:false}}];
export const heartbeatFrame=ref=>[null,ref,'phoenix','heartbeat',{}];
export const isSignal=frame=>Array.isArray(frame)&&frame.length===5&&frame[2]===LIVE_TOPIC&&frame[3]==='broadcast'&&frame[4]?.event===LIVE_EVENT&&frame[4]?.payload?.changed===true;
export function shouldRefresh({busy,dialog,hidden,editing,view}){
 return !busy&&!dialog&&!hidden&&!editing&&['public','dashboard','events','registrations','master','drawing','matches','meeting','matchday','stats','publications','finance','reports','settings','users','print-center','verify','tracking','guide'].includes(view);
}
export const retryDelay=(failures=0,realtime=false,random=Math.random)=>failures?Math.min(120000,10000*2**Math.min(failures,3)+Math.floor(random()*3000)):(realtime?30000:9000)+Math.floor(random()*3000);
export function conflictMessage(error){
 const s=String(error?.message||'');
 return /diubah perangkat lain|berubah di perangkat lain|diubah operator lain|jadwal berubah|revisi.*(berubah|lain)|ubah.*muat ulang/i.test(s)?s+' Isian tidak dihapus. Salin perubahan penting, tutup formulir, lalu buka data terbaru; jangan menimpa perubahan perangkat lain.':s;
}
export function createLiveConnection({url,WebSocketImpl=globalThis.WebSocket,onSignal=()=>{},onStatus=()=>{},clock=Date.now,random=Math.random}){
 let socket=null,wanted=false,online=true,joined=false,serial=0,joinRef='',awaiting='',lastBeat=0,ticker=null,retry=null,failures=0;
 const clear=()=>{clearInterval(ticker);clearTimeout(retry);ticker=retry=null;};
 function report(s){onStatus(s);}
 function send(frame){try{if(socket?.readyState===1)socket.send(JSON.stringify(frame));}catch{socket?.close();}}
 function dispose(){const old=socket;socket=null;joined=false;awaiting='';clear();if(old){old.onopen=old.onmessage=old.onerror=old.onclose=null;try{old.close();}catch{}}}
 function reconnect(){dispose();if(!wanted||!online)return;report('fallback');retry=setTimeout(connect,Math.min(60000,2000*2**Math.min(failures++,5)+Math.floor(random()*1000)));}
 function connect(){
  if(!wanted||!online||socket||!url||!WebSocketImpl)return;
  report('connecting');
  let ws;try{ws=new WebSocketImpl(url);}catch{reconnect();return;}socket=ws;
  let opened=clock();joinRef=String(++serial);
  ws.onopen=()=>{if(socket!==ws)return;opened=clock();send(joinFrame(joinRef));};
  ws.onmessage=ev=>{
   if(socket!==ws||typeof ev.data!=='string'||ev.data.length>16000)return;
   let f;try{f=JSON.parse(ev.data);}catch{return;}if(!Array.isArray(f)||f.length!==5)return;
   if(f[3]==='phx_reply'&&f[2]===LIVE_TOPIC&&f[1]===joinRef){if(f[4]?.status!=='ok'){reconnect();return;}joined=true;failures=0;lastBeat=clock();report('live');onSignal();return;}
   if(f[3]==='phx_reply'&&f[2]==='phoenix'&&f[1]===awaiting){awaiting='';return;}
   if(f[2]===LIVE_TOPIC&&['phx_error','phx_close'].includes(f[3])){reconnect();return;}
   if(joined&&isSignal(f))onSignal();
  };
  ws.onerror=()=>{if(socket===ws)reconnect();};ws.onclose=()=>{if(socket===ws)reconnect();};
  ticker=setInterval(()=>{if(socket!==ws)return;const t=clock();
   if(!joined&&t-opened>15000){reconnect();return;}
   if(joined&&awaiting&&t-lastBeat>25000){reconnect();return;}
   if(joined&&!awaiting&&t-lastBeat>=20000){awaiting=String(++serial);lastBeat=t;send(heartbeatFrame(awaiting));}
  },5000);
 }
 return {
  start(){wanted=true;if(!url||!WebSocketImpl){report('fallback');return;}if(online&&!socket&&!retry)connect();},
  stop(){wanted=false;dispose();report('fallback');},
  setOnline(value){const previous=online;online=!!value;if(!online){dispose();report('offline');}else if(wanted&&!previous){dispose();connect();}},
  get connected(){return joined;}
 };
}
