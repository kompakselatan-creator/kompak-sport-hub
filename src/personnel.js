// V1.4: team personnel and roster-only data. No public identity documents.
export const PERSONNEL_ROLES=Object.freeze([
 {key:'coach',label:'Pelatih'},
 {key:'assistant',label:'Asisten pelatih'},
 {key:'medical',label:'Medis tim'}
]);
export const POSITIONS=Object.freeze([['','Belum ditentukan'],['kiper','Kiper'],['anchor','Anchor'],['flank','Flank'],['pivot','Pivot'],['universal','Universal']]);
export const DEFAULT_LIMITS=Object.freeze({coach:1,assistant:1,medical:1});
export const personnelLimits=e=>({...DEFAULT_LIMITS,...(e?.personnelLimits||{})});
export const roleLabel=key=>PERSONNEL_ROLES.find(x=>x.key===key)?.label||'Official / manajer';
export const positionLabel=key=>POSITIONS.find(x=>x[0]===key)?.[1]||'—';
export function readLimits(form,previous){
 const old=personnelLimits(previous), limits={};
 for(const {key} of PERSONNEL_ROLES){
  const val=form['limit_'+key];
  const num=val===undefined?old[key]:Number(val);
  if(!Number.isInteger(num)||num<0||num>3)throw Error('Batas '+roleLabel(key)+' harus 0–3 orang.');
  limits[key]=num;
 }
 return limits;
}
export function normalizeRoster(payload,event){
 const trim=x=>typeof x==='string'?x.trim():'';
 const teamOrigin=trim(payload.teamOrigin);
 if(!teamOrigin||teamOrigin.length>120)throw Error('Asal tim wajib diisi (maksimal 120 karakter).');
 const limits=personnelLimits(event), counts={coach:0,assistant:0,medical:0}, persons=[], seen=new Set();
 for(const item of payload.personnel||[]){
  const name=trim(item.name);if(!name)continue;
  if(!Object.prototype.hasOwnProperty.call(counts,item.role)||name.length>100)throw Error('Nama atau peran personel tidak sah.');
  if(++counts[item.role]>limits[item.role])throw Error('Jumlah '+roleLabel(item.role)+' melebihi ketentuan event.');
  const k=item.role+'|'+name.toLowerCase();if(seen.has(k))throw Error('Nama personel ganda pada peran yang sama.');
  seen.add(k);persons.push({role:item.role,name});
 }
 const numbers=new Set();
 const players=(payload.players||[]).map(p=>{
  const number=Number(p.jerseyNumber),position=trim(p.position);
  if(!Number.isInteger(number)||number<1||number>99)throw Error('Nomor punggung wajib diisi 1–99.');
  if(numbers.has(number))throw Error('Nomor punggung tidak boleh ganda dalam satu tim.');
  if(!POSITIONS.some(([key])=>key===position))throw Error('Posisi pemain tidak sah.');
  numbers.add(number);
  return {...p,jerseyNumber:number,position};
 });
 return {registrationFormat:'1.4',teamOrigin,personnel:persons,players};
}
export function teamPersons(r){
 return [...(r.manager?[{role:'official',name:r.manager}]:[]),...(Array.isArray(r.personnel)?r.personnel.filter(p=>PERSONNEL_ROLES.some(x=>x.key===p.role)&&p.name):[])];
}
export function teamCounts(r){
 const p=teamPersons(r), players=Array.isArray(r.players)?r.players:[];
 return {players:players.length,outside:players.filter(x=>x.type==='outside').length,official:p.filter(x=>x.role==='official').length,
  coach:p.filter(x=>x.role==='coach').length,assistant:p.filter(x=>x.role==='assistant').length,medical:p.filter(x=>x.role==='medical').length,total:p.length+players.length};
}
export function canReadRoster(r,{role,userId,events,staff}){
 if(!r||!Array.isArray(r.players)||!events?.some(e=>e.id===r.eventId))return false;
 if(role==='admin')return true;
 if(userId&&(r.owner===userId||r.canManage===true))return true;
 return !!(userId&&staff?.some(x=>x.userId===userId&&x.eventId===r.eventId&&x.role==='panitia'));
}
export function rosterCSVRows(registrations){
 const rows=[['Tim','Asal tim','Jenis','Nama','Nomor punggung','Posisi','Domisili','Lokal/Luar','Kelayakan','Pembayaran']];
 for(const r of registrations){
  if(r.eligibility==='withdrawn')continue;
  for(const p of teamPersons(r))rows.push([r.team,r.teamOrigin||'',roleLabel(p.role),p.name,'','','','',r.eligibility,r.payment]);
  for(const p of r.players||[])rows.push([r.team,r.teamOrigin||'','Pemain',p.name,p.jerseyNumber??'',positionLabel(p.position),p.region,p.type==='outside'?'Luar':'Lokal',r.eligibility,r.payment]);
 }
 return rows;
}
export function csvEncode(rows){
 const safe=v=>{let x=String(v??'');if(/^[=+@\-\t\r]|^\s+[=+@\-]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"';};
 return '\ufeff'+rows.map(row=>row.map(safe).join(';')).join('\r\n');
}
