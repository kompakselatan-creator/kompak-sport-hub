// Release checkpoint: do not auto-stamp approval. Review source changes and documentation first.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {EDITION} from '../src/edition.js';
import {MANUAL_VERSION,MANUAL_TABS} from '../src/operational-manual.js';
import {GUIDE_RELEASE,WORKFLOWS} from '../src/role-workflows.js';
import {guideRoles,guideData} from '../src/help-center.js';
import {manualContent,manualPath} from './manual-content.mjs';
const record='docs/guide-review.json';
const normalized=s=>s.replace(/\r\n/g,'\n');
const sorted=a=>a.sort((x,y)=>x<y?-1:x>y?1:0);
async function walk(dir){
 const entries=(await readdir(dir,{withFileTypes:true})).filter(e=>!e.name.startsWith('.')&&e.name!=='Thumbs.db');
 const nested=await Promise.all(entries.map(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]));
 return nested.flat();
}
export async function fingerprint(){
 const roots=await Promise.all(['src','functions','supabase/migrations','scripts'].map(walk));
 const tracked=roots.flat().filter(p=>!['src/config.js','functions/_shared/public-config.js'].includes(p));
 const names=sorted([...tracked,'package.json','package-lock.json','README.md','docs/PEDOMAN_RILIS_PANDUAN.md','docs/UPGRADE_V'+GUIDE_RELEASE.version+'.md']);
 const h=createHash('sha256'),files={};for(const p of names){
  const b=await readFile(p),content=/\.(png|jpe?g|gif|ico|webp|woff2?|ttf|pdf)$/i.test(p)?b:normalized(b.toString('utf8'));
  files[p]=createHash('sha256').update(content).digest('hex');
  h.update(p+'\0'+files[p]+'\0');
 }return {sha256:h.digest('hex'),files};
}
export async function checkVersion(){
 const pkg=JSON.parse(await readFile('package.json','utf8')),lock=JSON.parse(await readFile('package-lock.json','utf8'));
 if([pkg.version,lock.version,lock.packages?.['']?.version,EDITION.version,MANUAL_VERSION,GUIDE_RELEASE.version].some(v=>v!==pkg.version))throw Error('Versi panduan dan aplikasi berbeda. Tinjau semua peran lalu set GUIDE_RELEASE.version ke versi rilis.');
 if(Object.keys(guideRoles).some(r=>!WORKFLOWS[r]?.length||!guideData[r]?.length)||GUIDE_RELEASE.changes.length<2||!MANUAL_TABS.some(([k])=>k==='workflow'))throw Error('Alur kerja/panduan seluruh peran dan catatan pembaruan wajib lengkap.');
 return pkg.version;
}
export async function checkManual(){
 const version=await checkVersion();
 let prior;try{prior=JSON.parse(await readFile(record,'utf8'));}catch{throw Error('Catatan peninjauan panduan tidak ditemukan. Tinjau panduan dan jalankan npm run manual:review -- --confirmed.');}
 const current=await fingerprint();
 if(prior.version!==version||prior.sourceSha256!==current.sha256){
  const previous=prior.files||{},affected=[...new Set([...Object.keys(previous),...Object.keys(current.files)])].filter(p=>previous[p]!==current.files[p]);
  throw Error('Kode aplikasi atau rilis berubah setelah tinjauan panduan. '+(affected.length?'Periksa file: '+affected.slice(0,8).join(', ')+(affected.length>8?' dan lainnya. ':'. '):'')+'Tinjau panduan untuk semua peran, SOP, FAQ dan checklist, lalu npm run manual:review -- --confirmed.');
 }
 let exported;try{exported=await readFile(manualPath(),'utf8');}catch{throw Error('Ekspor pedoman versi saat ini belum ada.');}
 if(normalized(exported)!==manualContent())throw Error('Pedoman ekspor tidak sinkron dengan panduan aplikasi. Jalankan npm run manual:export dan tinjau sebelum rilis.');
 return version;
}
async function review(){
 if(!process.argv.includes('--confirmed'))throw Error('Tinjau panduan untuk seluruh peran terlebih dahulu. Setelah setuju jalankan npm run manual:review -- --confirmed.');
 const version=await checkVersion();
 await writeFile(manualPath(),manualContent());
 const source=await fingerprint();
 await writeFile(record,JSON.stringify({version,sourceSha256:source.sha256,files:source.files,review:'Alur kerja 5 peran, SOP, checklist, FAQ, hak akses dan catatan versi ditinjau; export disinkronkan.'},null,2)+'\n');
 console.log('Checkpoint peninjauan panduan dicatat untuk V'+version);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{if(process.argv.includes('--review'))await review();else console.log('Panduan dan aplikasi sinkron: V'+await checkManual());}
 catch(e){console.error(e.message);process.exitCode=1;}
}
