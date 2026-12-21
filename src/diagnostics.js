// Only per-device aggregates, never request payload, token, filename or participant information.
const counts={requests:0,ok:0,network:0,rateLimit:0,server:0,conflict:0,other:0,lastLatency:0,lastSuccessAt:null,lastFailureAt:null};
export async function measured(fn){
 const started=Date.now();counts.requests++;
 try{const value=await fn();counts.ok++;counts.lastSuccessAt=new Date().toISOString();return value;}
 catch(e){const k=e.code==='KSH_NETWORK'?'network':e.status===429?'rateLimit':e.status>=500?'server':/perangkat lain|sudah diubah|telah berubah|muat ulang/i.test(e.message)?'conflict':'other';counts[k]++;counts.lastFailureAt=new Date().toISOString();throw e;}
 finally{counts.lastLatency=Date.now()-started;}
}
export const diagnostics=()=>({...counts});
export async function retryExact(fn){
 try{return await fn();}catch(e){if(e.code!=='KSH_NETWORK'&&![502,503,504].includes(e.status))throw e;return fn();}
}
