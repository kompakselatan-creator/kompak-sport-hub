import {checkManual} from './manual-check.mjs';
import {cp,mkdir,rm,writeFile,readFile} from 'node:fs/promises';
await checkManual();
let env={};try{for(const line of (await readFile('.env','utf8')).split(/\r?\n/)){const m=line.match(/^([A-Z_]+)=(.*)$/);if(m)env[m[1]]=m[2].trim();}}catch{}
const url=process.env.SUPABASE_URL||env.SUPABASE_URL||'',key=process.env.SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_PUBLISHABLE_KEY||'';
const captchaSiteKey=process.env.KSH_TURNSTILE_SITE_KEY||env.KSH_TURNSTILE_SITE_KEY||'';
const mode=process.argv.includes('--demo')?'demo':'cloud';
if(!['cloud','demo'].includes(mode))throw Error('KSH_MODE harus cloud atau demo');
if(mode==='cloud'&&(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(key)||url.includes('PROJECT_REF')))throw Error('Build produksi memerlukan Project URL dan publishable key Supabase asli. Gunakan npm run build:demo hanya untuk pengujian lokal.');
await rm('dist',{recursive:true,force:true});await mkdir('dist');await cp('src','dist',{recursive:true});await writeFile('dist/config.js','export default '+JSON.stringify({mode,url:mode==='cloud'?url:'',key:mode==='cloud'?key:'',captchaSiteKey:mode==='cloud'?captchaSiteKey:''})+';\n');// Bundle the SAME public config into Pages Functions. Runtime secret stays in context.env.
await mkdir('functions/_shared',{recursive:true});
await writeFile('functions/_shared/public-config.js','export default '+JSON.stringify({mode,url:mode==='cloud'?url:'',key:mode==='cloud'?key:''})+';\n');
console.log('Build selesai:',mode);
