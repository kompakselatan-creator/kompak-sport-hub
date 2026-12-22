import {isOfficial} from './engine.js';
import {archived,frozen,paused} from './event-lifecycle.js';
import {teamPersons,roleLabel,positionLabel} from './personnel.js';
import {targetSlot,slotForPlayer} from './player-identity.js';

// Fixed physical sizes on A4 with 12 mm margins; never scale to fit automatically.
export const CARD_FORMATS=Object.freeze({
 standard:{label:'Standar · 90 × 60 mm',width:90,height:60,perSheet:8},
 id1:{label:'Kartu dompet · 85,6 × 54 mm',width:85.6,height:54,perSheet:8},
 portrait:{label:'Nametag gantung · 90 × 120 mm',width:90,height:120,perSheet:4}
});
export const BATCH_SIZE=80;
export const cardEventOpen=e=>!!e&&['open','closed','running','finished'].includes(e.status)&&!frozen(e)&&!paused(e)&&!archived(e);
export function eventTeams(e,records,canRead){
 return e?records.filter(r=>r.eventId===e.id&&r.eligibility!=='withdrawn'&&canRead(r)).sort((a,b)=>String(a.team).localeCompare(String(b.team),'id')||String(a.id).localeCompare(String(b.id))):[];
}
export function officialTeams(e,records,canRead){return cardEventOpen(e)?eventTeams(e,records,canRead).filter(isOfficial):[];}
export function teamCards(r){
 const ps=(r.players||[]).map((p,i)=>({key:'p:'+i+':'+(p.athleteId||p.name),role:'Pemain',name:p.name,athleteId:p.athleteId,number:p.jerseyNumber??'—',details:positionLabel(p.position),slot:slotForPlayer(r,p)}));
 const people=teamPersons(r).map((p,i)=>({key:'s:'+i+':'+p.role+':'+p.name,role:roleLabel(p.role),name:p.name,number:'',details:'',slot:targetSlot(r,p.role,p.name)}));
 return [...ps,...people].map((p,i)=>({...p,rid:r.id,team:r.team,teamOrigin:r.teamOrigin,cardNumber:i+1}));
}
export function selectCards(e,records,canRead,options={},massAllowed=false){
 const ts=officialTeams(e,records,canRead),format=Object.hasOwn(CARD_FORMATS,options.format)?options.format:'standard',scope=options.scope||'team';
 // No silent fallback to another team/person: a revoked or stale selection produces no cards.
 const selected=scope==='all'&&massAllowed?ts:scope==='team'||scope==='person'?ts.filter(r=>r.id===options.teamId):[];
 let cards=selected.flatMap(teamCards);
 if(scope==='person')cards=cards.filter(p=>p.key===options.personKey);
 const count=cards.length,batches=Math.max(1,Math.ceil(count/BATCH_SIZE));
 const batch=Number.isInteger(options.batch)&&options.batch>=0&&options.batch<batches?options.batch:0;
 const part=cards.slice(batch*BATCH_SIZE,(batch+1)*BATCH_SIZE),sheets=[];
 const per=CARD_FORMATS[format].perSheet;
 for(let i=0;i<part.length;i+=per)sheets.push(part.slice(i,i+per));
 return {format,scope,total:count,batch,batches,part,sheets,teamCount:selected.length};
}
export function selectionSignature(e,result,brand,profiles=[]){
 const wanted=new Set(result.part.map(p=>p.rid));
 return JSON.stringify([e?.id,e?.revision,e?.name,e?.category,e?.status,e?.start,e?.end,e?.archivedAt,e?.lifecyclePhase,brand?.logo,brand?.palette,result.format,result.total,result.batch,result.part,profiles.filter(x=>wanted.has(x.registrationId)).map(x=>[x.registrationId,x.logo]).sort()]);
}
