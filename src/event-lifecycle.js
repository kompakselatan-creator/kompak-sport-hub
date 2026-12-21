export const paused=e=>e?.lifecyclePhase==='postponed'||e?.status==='postponed';
export const archived=e=>!!e?.archivedAt;
export const frozen=e=>archived(e)||['postponed','cancelled'].includes(e?.status);
export const lifecycleReady=(s,demo)=>demo||s?.lifecycleVersion==='1.7';
export const eventActions=(e,hasMatches=false,hasDependencies=false)=>{
 if(!e)return [];
 if(archived(e))return ['unarchive'];
 if(['finished','cancelled'].includes(e.status))return ['archive'];
 if(paused(e))return ['resume','cancel'];
 if(e.status==='draft')return ['cancel',...(!hasDependencies&&!hasMatches?['delete']:[])];
 return ['postpone','cancel'];
};
export const refundTotal=(rows=[],eventId)=>rows.filter(f=>f.eventId===eventId&&!f.voidedAt).reduce((n,f)=>n+Number(f.amount),0);
export const refundRemaining=(e,r)=>r.payment==='paid'&&r.eligibility!=='withdrawn'?Math.max(0,Number(e.fee)-Number(r.refundAmount||0)):0;
export function pollDelay(failures=0,random=Math.random){return Math.min(120000,(failures?25000*2**Math.min(failures,3):27000)+Math.floor(random()*13000));}
function assert(ok,msg){if(!ok)throw Error(msg);}
export function demoLifecycle(s,act,p){
 s=structuredClone(s);s.refunds??=[];
 assert(s.role==='admin','Hanya Admin Utama.');
 const r=s.registrations.find(r=>r.id===p.id),old=s.refunds.find(f=>f.id===p.id);
 const e=s.events.find(e=>e.id===(act==='event_lifecycle'?p.id:act==='refund_add'?r?.eventId:old?.eventId));
 assert(e,'Event tidak ditemukan.');
 const note=String(p.note||'').trim(),now=new Date().toISOString();
 assert(note.length>=5&&note.length<=500,'Isi alasan/catatan 5–500 karakter.');
 if(act==='event_lifecycle'){
  const deps=['registrations','matches','staff','finance','publications','reports','refunds'].some(k=>s[k]?.some(x=>x.eventId===e.id));
  const drawn=s.matches.some(m=>m.eventId===e.id);
  assert(Number(p.expectedRevision)===Number(e.revision||0),'Event diubah perangkat lain. Muat ulang.');
  assert(eventActions(e,drawn,deps).includes(p.mode),'Tindakan tidak tersedia.');
  const before=e.status;
  if(p.mode==='delete'){s.events=s.events.filter(x=>x.id!==e.id);for(const a of s.audit.filter(a=>a.eventId===e.id)){a.eventId=null;a.details={...a.details,deletedEventId:e.id,deletedEventName:e.name};}}
  else if(p.mode==='archive')e.archivedAt=now;
  else if(p.mode==='unarchive')delete e.archivedAt;
  else if(p.mode==='cancel'){e.status='cancelled';e.lifecyclePhase='cancelled';e.lifecycleNotice={type:'cancelled',reason:note,at:now};}
  else{
   const resume=p.mode==='resume';
   assert((!!p.start===!!p.end)&&(!p.start||p.start<=p.end)&&(!resume||p.start),'Tanggal mulai/selesai tidak sah.');
   assert(!p.keepRegistrationOpen||!drawn,'Drawing sudah dikunci.');
   const target=resume?p.resumeStatus:p.keepRegistrationOpen?'open':'postponed';
   assert(!resume||(drawn?target==='running':['open','closed'].includes(target)),'Status lanjutan tidak sah.');
   if(target==='open')assert(Date.parse(p.registrationDeadline)>Date.now()&&(!p.revisionDeadline||Date.parse(p.revisionDeadline)>=Date.parse(p.registrationDeadline)),'Batas daftar/revisi tidak sah.');
   if(!resume)e.statusBeforePostpone=before;else delete e.statusBeforePostpone;
   Object.assign(e,{status:target,lifecyclePhase:resume?'active':'postponed',registrationDeadline:p.registrationDeadline||null,revisionDeadline:p.revisionDeadline||null,lifecycleNotice:{type:resume?'resumed':'postponed',reason:note,at:now,newStart:p.start||null,newEnd:p.end||null}});
   if(p.start)Object.assign(e,{start:p.start,end:p.end});
  }
  e.revision=Number(e.revision||0)+1;
  s.audit.unshift({eventId:p.mode==='delete'?null:e.id,at:now,action:'event_'+p.mode,details:{note,beforeStatus:before,afterStatus:e.status,deletedEventId:p.mode==='delete'?e.id:undefined}});
 }else{
  assert(e.status==='cancelled','Pengembalian hanya untuk event dibatalkan.');
  if(act==='refund_void'){assert(old&&!old.voidedAt,'Catatan sudah dikoreksi.');old.voidedAt=now;old.voidReason=note;}
  else{
   const duplicate=s.refunds.find(f=>f.id===p.refundId);
   if(duplicate){assert(!duplicate.voidedAt&&duplicate.registrationId===r.id&&duplicate.amount===p.amount&&duplicate.date===p.date&&duplicate.reference===p.reference&&duplicate.note===note,'ID transaksi sudah digunakan.');return s;}
   assert(!s.refunds.some(f=>f.registrationId===r.id&&!f.voidedAt&&f.reference.toLowerCase()===p.reference?.toLowerCase()),'Referensi pengembalian sudah tercatat.');
   assert(Number.isSafeInteger(p.amount)&&p.amount>0&&p.amount<=refundRemaining(e,r)&&p.reference?.trim()&&p.date,'Nominal atau referensi tidak sah.');
   s.refunds.unshift({id:p.refundId,eventId:e.id,registrationId:r.id,amount:p.amount,date:p.date,reference:p.reference,note});
  }
  const rid=act==='refund_add'?r.id:old.registrationId;
  s.registrations.find(r=>r.id===rid).refundAmount=s.refunds.filter(f=>f.registrationId===rid&&!f.voidedAt).reduce((n,f)=>n+f.amount,0);
  s.audit.unshift({eventId:e.id,at:now,action:act,details:{note,registrationId:rid}});
 }
 return s;
}
