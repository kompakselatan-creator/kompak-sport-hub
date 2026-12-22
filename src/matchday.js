import {reduce} from './engine.js';
import {archived,paused,frozen} from './event-lifecycle.js';
export const V20_BRAND_ID='00000000-0000-4000-8000-000000000001';
export const SETTINGS=Object.freeze({duration:30,gap:10,rest:20,yellowLimit:2});
export const PHASES={first:'Babak pertama',break:'Jeda',second:'Babak kedua',extra:'Perpanjangan',penalty:'Adu penalti',final:'Selesai'};
export const INCIDENTS={goal:'Gol',own_goal:'Gol bunuh diri',yellow:'Kartu kuning',red:'Kartu merah'};
export const ready=(s,demo=false)=>demo||s?.matchdayVersion==='2.0';
export const eventOps=(s,id)=>(s.eventOps||[]).find(x=>x.eventId===id)||{eventId:id,revision:0};
export const settings=(s,id)=>({...SETTINGS,...eventOps(s,id).settings});
export const profile=(s,id)=>(s.teamProfiles||[]).find(x=>x.registrationId===id)||{registrationId:id,revision:0};
export const matchOps=(s,id)=>(s.matchOps||[]).find(x=>x.matchId===id)||{matchId:id,revision:0};
export const roster=(s,id)=>(s.rosterDirectory||[]).find(x=>x.registrationId===id)?.players||(s.registrations.find(r=>r.id===id)?.players||[]).filter(p=>p.athleteId).map(p=>({id:p.athleteId,name:p.name,jersey:p.jerseyNumber,position:p.position}));
export const decisions=(s,rid,pid)=>(s.discipline||[]).find(x=>x.registrationId===rid&&x.playerId===pid);
export const activeEvent=e=>!!e&&!frozen(e)&&!paused(e)&&e.status==='running';
export const timeline=(s,mid,includeVoided=false)=>(s.incidents||[]).filter(i=>i.matchId===mid&&(includeVoided||!i.voidedAt)).sort((a,b)=>Number(a.minute)-Number(b.minute)||String(a.createdAt).localeCompare(String(b.createdAt)));
export function scoreFromEvents(s,m){
 let scoreA=0,scoreB=0;
 for(const i of timeline(s,m.id)){if(!['goal','own_goal'].includes(i.kind))continue;const side=i.registrationId===m.a?'a':i.registrationId===m.b?'b':null;if(!side)continue;
  if((side==='a')===(i.kind==='goal'))scoreA++;else scoreB++;
 }
 return {scoreA,scoreB};
}
export function statistics(s,eid,{finalOnly=true}={}){
 const ms=new Map(s.matches.filter(m=>m.eventId===eid&&(!finalOnly||m.status==='final')&&!m.walkover).map(m=>[m.id,m]));
 const rows=new Map();
 for(const i of s.incidents||[]){if(i.voidedAt||i.eventId!==eid||!ms.has(i.matchId))continue;const k=i.playerKey||i.registrationId+':'+i.playerId;let p=rows.get(k);
  if(!p){p={playerKey:k,playerId:i.playerId,playerName:i.playerName,jersey:i.jersey,registrationId:i.registrationId,goals:0,ownGoals:0,yellow:0,red:0};rows.set(k,p);}
  p[{goal:'goals',own_goal:'ownGoals',yellow:'yellow',red:'red'}[i.kind]]++;
 }
 return [...rows.values()].sort((a,b)=>b.goals-a.goals||b.red-a.red||b.yellow-a.yellow||String(a.jersey).localeCompare(String(b.jersey),'id',{numeric:true}));
}
const asUTC=v=>{if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v||''))throw Error('Tanggal dan jam WIB wajib diisi.');const n=Date.parse(v+'Z');if(!Number.isFinite(n))throw Error('Tanggal tidak sah.');return n;};
const labelTime=n=>new Date(n).toISOString().slice(0,16);
export function generateSchedule(s,e,{start,courts,duration,gap,rest}){
 if(!activeEvent(e))throw Error('Drawing harus selesai dan event aktif.');
 const config=settings(s,e.id);duration=Number(duration??config.duration);gap=Number(gap??config.gap);rest=Number(rest??config.rest);
 if(!Number.isInteger(duration)||duration<5||duration>180||!Number.isInteger(gap)||gap<0||gap>120||!Number.isInteger(rest)||rest<0||rest>240)throw Error('Durasi atau jeda tidak sah.');
 const venues=[...new Set((Array.isArray(courts)?courts:String(courts||'').split('\n')).map(x=>x.trim()).filter(Boolean))];
 if(!venues.length||venues.length>8||venues.some(x=>x.length>150)||new Set(venues.map(x=>x.toLowerCase())).size!==venues.length)throw Error('Isi 1–8 nama lapangan berbeda.');
 let at=asUTC(start);const ms=s.matches.filter(m=>m.eventId===e.id&&m.status!=='bye');const pending=ms.filter(m=>m.status==='pending').sort((a,b)=>a.round-b.round||a.slot-b.slot||a.kind.localeCompare(b.kind));
 if(!pending.length)throw Error('Tidak ada laga yang belum dimulai.');
 // Do not shift already played/live matches; begin after the latest existing one.
 for(const m of ms.filter(x=>x.status!=='pending'&&x.scheduled)){at=Math.max(at,asUTC(m.scheduled)+(Number(m.duration||config.duration)+Math.max(gap,rest))*60000);}
 const rows=[];
 for(const round of [...new Set(pending.map(m=>m.round))]){
  const group=pending.filter(m=>m.round===round);let lastFinish=at;
  for(let i=0;i<group.length;i++){
   const m=group[i],time=at+Math.floor(i/venues.length)*(duration+gap)*60000,end=time+duration*60000;
   if(e.start&&labelTime(time).slice(0,10)<e.start||e.end&&labelTime(end).slice(0,10)>e.end)throw Error('Rencana jadwal melewati tanggal event. Tambah lapangan atau perpanjang tanggal event.');
   rows.push({id:m.id,expectedVersion:Number(m.version||0),scheduled:labelTime(time),venue:venues[i%venues.length],duration});lastFinish=Math.max(lastFinish,end);
  }
  at=lastFinish+Math.max(gap,rest)*60000;
 }
 return rows;
}
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
function replace(list,key,value,obj){const n=list.findIndex(x=>x[key]===value);if(n<0)list.push(obj);else list[n]=obj;}
export function demoMatchday(source,act,p){
 let s=structuredClone(source);
 for(const k of ['eventOps','teamProfiles','matchOps','incidents','discipline'])s[k]??=[];
 const a=s.role==='admin',staff=a||s.role==='panitia',op=staff||s.role==='operator';
 const m=s.matches.find(m=>m.id===p.id),r=s.registrations.find(r=>r.id===p.id),e=s.events.find(e=>e.id===(p.eventId||m?.eventId||r?.eventId));
 const expected=obj=>assert(Number(p.expectedRevision)===Number(obj.revision||0),'Data berubah perangkat lain. Muat ulang.');
 if(act==='brand_save'){assert(a,'Hanya admin.');s.brand??={revision:0,palette:'green'};expected(s.brand);assert(['green','navy','maroon'].includes(p.palette),'Palet tidak sah');s.brand={...s.brand,palette:p.palette,revision:s.brand.revision+1};return s;}
 if(act==='media_attach')throw Error('Unggah gambar memerlukan Supabase terhubung.');
 assert(e&&!archived(e)&&e.status!=='cancelled'&&(e.status!=='finished'||act==='award_save'),'Event terkunci.');
 if(['settings_save','meeting_save','attendance_save','award_save'].includes(act)){
  assert(staff,'Akses panitia diperlukan.');let d={...eventOps(s,e.id)};expected(d);
  if(act==='settings_save'){assert(a&&[p.duration,p.gap,p.rest,p.yellowLimit].every(Number.isInteger),'Pengaturan tidak sah.');d.settings={duration:p.duration,gap:p.gap,rest:p.rest,yellowLimit:p.yellowLimit};}
  else if(act==='meeting_save')d.meeting={scheduled:p.scheduled,venue:p.venue,agenda:p.agenda,decisions:p.decisions};
  else if(act==='attendance_save'){assert(s.registrations.some(r=>r.id===p.registrationId&&r.eventId===e.id&&r.eligibility==='approved'&&r.payment==='paid'),'Tim belum resmi.');d.attendance={...d.attendance,[p.registrationId]:{status:p.attendance,representative:p.representative}};}
  else{assert(a&&e.status==='finished','Penghargaan tersedia setelah event selesai.');d.awards={bestPlayer:p.bestPlayer,bestKeeper:p.bestKeeper,fairPlay:p.fairPlay};}
  d.revision++;replace(s.eventOps,'eventId',e.id,d);
 }else if(act==='schedule_batch'){
  assert(staff&&activeEvent(e),'Event tidak aktif.');for(const row of p.rows){const x=s.matches.find(m=>m.id===row.id&&m.eventId===e.id);assert(x&&x.status==='pending'&&Number(x.version||0)===row.expectedVersion,'Jadwal berubah.');Object.assign(x,{scheduled:row.scheduled,venue:row.venue,duration:row.duration,version:Number(x.version||0)+1});}
 }else if(act==='discipline_save'){
  assert(staff&&r&&roster(s,r.id).some(x=>x.id===p.playerId)&&String(p.note).trim().length>=5,'Keputusan tidak sah.');
  const d=decisions(s,r.id,p.playerId)||{revision:0};expected(d);s.discipline=s.discipline.filter(x=>x.registrationId!==r.id||x.playerId!==p.playerId);s.discipline.push({registrationId:r.id,playerId:p.playerId,eventId:e.id,suspended:p.suspended,reason:p.note,revision:d.revision+1});
 }else{
  assert(m&&activeEvent(e)&&['pending','live'].includes(m.status),'Laga terkunci.');let d={...matchOps(s,m.id),eventId:e.id};const duplicate=s.incidents.find(i=>i.id===p.incidentId);
  if(act==='incident_add'&&duplicate){assert(op&&!duplicate.voidedAt&&duplicate.matchId===m.id&&duplicate.registrationId===p.registrationId&&duplicate.playerId===p.playerId&&duplicate.kind===p.kind&&duplicate.minute===p.minute,'ID kejadian sudah digunakan.');return s;}
  expected(d);
  if(act==='assign_match'){assert(staff,'Hanya panitia.');d.assignment={referee1:p.referee1,referee2:p.referee2,supervisor:p.supervisor,desk:p.desk};}
  else if(act==='lineup_save'){const rid=p.registrationId;assert(m.status==='pending'&&[m.a,m.b].includes(rid)&&(op||s.role==='participant'),'DSP terkunci.');assert(p.lineup.length>=Math.min(5,e.minPlayers)&&p.lineup.filter(x=>x.starter).length===Math.min(5,p.lineup.length)&&new Set(p.lineup.map(x=>x.playerId)).size===p.lineup.length&&p.lineup.every(x=>roster(s,rid).some(q=>q.id===x.playerId)&&!decisions(s,rid,x.playerId)?.suspended),'DSP tidak sah.');d.lineups={...d.lineups,[rid]:p.lineup};d.checked={...d.checked,[rid]:[]};}
  else if(act==='checkin'){const rid=p.registrationId;assert(op&&m.status==='pending'&&d.lineups?.[rid]?.some(x=>x.playerId===p.playerId)&&!decisions(s,rid,p.playerId)?.suspended,'Pemain tidak sah.');const old=d.checked?.[rid]||[];d.checked={...d.checked,[rid]:p.present?[...new Set([...old,p.playerId])]:old.filter(x=>x!==p.playerId)};}
  else{
   assert(op&&m.a&&m.b,'Akses operator diperlukan.');
   if(act==='match_start'){
    assert(m.status==='pending'&&d.assignment?.referee1&&[m.a,m.b].every(rid=>d.lineups?.[rid]?.length>=Math.min(5,e.minPlayers)&&d.lineups[rid].every(x=>d.checked?.[rid]?.includes(x.playerId)&&!decisions(s,rid,x.playerId)?.suspended)),'Lengkapi wasit, DSP dan verifikasi.');d.mode='detailed';d.phase='first';
   }else{
    assert(d.mode==='detailed'&&m.status==='live','Mulai Match Center.');
    if(act==='match_phase'){assert(PHASES[p.phase]&&p.phase!=='final','Fase tidak sah.');d.phase=p.phase;}
    else if(act==='incident_add'){
     const rid=p.registrationId,pl=roster(s,rid).find(x=>x.id===p.playerId);
     assert([m.a,m.b].includes(rid)&&pl&&d.checked?.[rid]?.includes(pl.id)&&INCIDENTS[p.kind]&&Number.isInteger(p.minute)&&p.minute>=0&&p.minute<=180,'Kejadian tidak sah.');
     assert(!timeline(s,m.id).some(i=>i.registrationId===rid&&i.playerId===pl.id&&i.kind==='red'),'Pemain terkena kartu merah.');
     assert(!(['break','penalty'].includes(d.phase)&&['goal','own_goal'].includes(p.kind)),'Gol tidak dicatat saat jeda/penalti.');
     s.incidents.push({id:p.incidentId,eventId:e.id,matchId:m.id,registrationId:rid,playerId:pl.id,playerName:pl.name,jersey:pl.jersey,kind:p.kind,minute:p.minute,createdAt:new Date().toISOString()});
    }else if(act==='incident_void'){const i=s.incidents.find(i=>i.id===p.incidentId&&i.matchId===m.id&&!i.voidedAt);assert(i&&String(p.note).trim().length>=5,'Koreksi tidak sah.');i.voidedAt=new Date().toISOString();i.voidReason=p.note;}
    else if(act==='match_finalize')d.phase='final';else throw Error('Tindakan tidak sah.');
   }
   if(['match_start','incident_add','incident_void','match_finalize'].includes(act))s=reduce(s,'score',{id:m.id,...scoreFromEvents(s,m),penA:act==='match_finalize'?p.penA:0,penB:act==='match_finalize'?p.penB:0,expectedVersion:Number(m.version||0),sets:[],final:act==='match_finalize'});
  }
  d.revision++;replace(s.matchOps,'matchId',m.id,d);
 }
 s.audit.unshift({eventId:e.id,action:'v20_'+act,at:new Date().toISOString(),details:{registrationId:p.registrationId,matchId:m?.id,note:p.note}});
 return s;
}
export function verificationURL(rid,pid,origin=location.origin){const u=new URL('/',origin);u.searchParams.set('verify',rid);u.searchParams.set('player',pid);return u.href;}
