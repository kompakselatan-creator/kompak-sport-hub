// Current product edition. The shared engine and database remain extensible.
export const EDITION = Object.freeze({version:'2.0.2',sport:'futsal',label:'Futsal',maxOutside:3});
const list = x => Array.isArray(x) ? x : [];
export const isFutsal = e => e?.sport === EDITION.sport;
export function scopeState(source) {
 if (!source || typeof source !== 'object') return source;
 const events = list(source.events).filter(isFutsal);
 const eventIds = new Set(events.map(e=>e.id));
 const registrations = list(source.registrations).filter(r=>eventIds.has(r.eventId));
 const regIds = new Set(registrations.map(r=>r.id));
 const teamIds = new Set(registrations.map(r=>r.teamId).filter(Boolean));
 const athleteIds = new Set(registrations.flatMap(r=>list(r.players).map(p=>p.athleteId)).filter(Boolean));
 const scoped={...source,events,registrations};
 for(const name of ['matches','finance','staff','publications','reports','refunds','eventOps','teamProfiles','matchOps','incidents','discipline','rosterDirectory'])
  scoped[name]=list(source[name]).filter(x=>eventIds.has(x.eventId));
 scoped.audit=list(source.audit).filter(a=>!a.eventId||eventIds.has(a.eventId));
 scoped.documents=list(source.documents).filter(d=>regIds.has(d.registrationId));
 // Master records are shared in the underlying schema. Display only records
 // actually used by futsal registrations; never delete or rewrite the source.
 scoped.teams=list(source.teams).filter(t=>teamIds.has(t.id));
 scoped.athletes=list(source.athletes).filter(a=>athleteIds.has(a.id));
 return scoped;
}
export function prepareEvent(form,previous) {
 if(previous && !isFutsal(previous))throw Error('Edisi ini hanya mengelola event futsal.');
 const p={...form,sport:EDITION.sport,bestOf:previous?.bestOf??3};
 for(const k of ['fee','quota','minPlayers','maxPlayers','maxOutside'])p[k]=Number(p[k]);
 if(!Number.isSafeInteger(p.fee)||p.fee<0||!Number.isInteger(p.quota)||p.quota<2||p.quota>128||
 !Number.isInteger(p.minPlayers)||!Number.isInteger(p.maxPlayers)||p.minPlayers<1||p.maxPlayers<p.minPlayers||p.maxPlayers>99||
 !Number.isInteger(p.maxOutside)||p.maxOutside<0||p.maxOutside>EDITION.maxOutside||p.maxOutside>p.maxPlayers)
   throw Error('Periksa kuota (2–128 tim), biaya, jumlah pemain, dan maksimal 3 pemain luar daerah.');
 p.third=p.third===true||p.third==='true';
 return p;
}
export function rosterSummary(players,event) {
 const count=list(players).length, outside=list(players).filter(p=>p.type==='outside').length;
 return {count,outside,valid:count>=event.minPlayers&&count<=event.maxPlayers&&outside<=event.maxOutside};
}
// A link opens WhatsApp only when a staff member chooses it. This is not OTP
// or proof that the number is owned by the registrant.
export function whatsappURL(normalized) {
 return /^\+[1-9][0-9]{7,14}$/.test(normalized||'')?'https://wa.me/'+normalized.slice(1):'';
}
