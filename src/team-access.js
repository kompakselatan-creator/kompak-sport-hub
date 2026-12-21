// Team management is a distinct bearer capability. The status link is never accepted.
export const TEAM_ACCESS_VERSION='1.5';
export const validTeamId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const validTeamKey=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
export function managementURL(id,key,origin=location.origin){
 if(!validTeamId(id)||!validTeamKey(key))throw Error('Tautan pengelolaan tidak sah.');
 const u=new URL('/',origin);u.searchParams.set('manage',id);u.hash='key='+key;return u.href;
}
export function parseManagementURL(value,origin=location.origin){
 try{
  const u=new URL(String(value).trim(),origin);
  if(u.origin!==origin||u.pathname!=='/'||u.username||u.password)return null;
  const id=u.searchParams.get('manage'),key=new URLSearchParams(u.hash.slice(1)).get('key');
  return validTeamId(id)&&validTeamKey(key)?{id,key}:null;
 }catch{return null;}
}
const links=new Map();
export function rememberManagement(id,key){
 if(!validTeamId(id)||!validTeamKey(key))return;
 links.set(id,key);try{sessionStorage.setItem('ksh-management-'+id,key);}catch{}
}
export function rememberedManagement(id){
 try{const key=sessionStorage.getItem('ksh-management-'+id);if(validTeamKey(key))return key;}catch{}
 return links.get(id)||'';
}
export function clearManagement(id){links.delete(id);try{sessionStorage.removeItem('ksh-management-'+id);}catch{}}
export function canManageRecord(r,userId){
 return !!(r&&userId&&Array.isArray(r.players)&&(r.canManage===true||r.owner===userId));
}
export function chooseMyEvent(registrations,events,userId,preferred=''){
 const mine=registrations.filter(r=>canManageRecord(r,userId));
 const ids=new Set(mine.map(r=>r.eventId));
 if(ids.has(preferred)&&events.some(e=>e.id===preferred))return preferred;
 return events.find(e=>ids.has(e.id))?.id||'';
}
