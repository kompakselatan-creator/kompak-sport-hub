export const RULES_MAX=10*1024*1024;
export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validRulesPath(eventId,path){
 return typeof eventId==='string'&&UUID.test(eventId)&&typeof path==='string'&&path.startsWith(eventId.toLowerCase()+'/')&&UUID.test(path.slice(37,-4))&&path.endsWith('.pdf')&&path.length===77;
}
export function rulesFilename(eventId){return 'KOMPAK-Tata-Tertib-'+eventId+'.pdf';}
export async function validateRulesPDF(file){
 if(!file||!Number.isFinite(file.size)||file.size<5||file.size>RULES_MAX)throw Error('Pilih PDF tata tertib maksimal 10 MB.');
 const head=new Uint8Array(await file.slice(0,5).arrayBuffer());
 if(String.fromCharCode(...head)!=='%PDF-')throw Error('Berkas harus berupa PDF yang valid.');
 return file;
}
