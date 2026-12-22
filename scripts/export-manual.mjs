import {writeFile} from 'node:fs/promises';
import {guideData,guideRoles,guideFAQ} from '../src/help-center.js';
import {MANUAL_VERSION,MANUAL_NOTICE,PROCEDURES,ROLE_DUTIES,ROLE_COLUMNS,AUTHORITY,ACCESS_LABEL,MAINTENANCE,CHECKLISTS,REGISTERS} from '../src/operational-manual.js';
const list=a=>a.map((x,i)=>`${i+1}. ${x}`).join('\n');
const roles=a=>a.map(x=>guideRoles[x]).join(', ');
const lines=[`# KOMPAK Sport Hub V${MANUAL_VERSION} — Pedoman operasional digital`, 'Komunitas Pemuda Kedamin · Futsal',MANUAL_NOTICE,'**Tanggal penetapan:** __________ | **Disetujui:** __________','Dokumen referensi dari sumber panduan aplikasi yang sama. Isi bukti aktual dan tanda tangan secara terpisah.','## 1. Panduan aplikasi'];
for(const [key,topic] of Object.entries(guideData)){lines.push('### '+guideRoles[key]);for(const [title,,steps] of topic)lines.push('#### '+title,list(steps));}
lines.push('### FAQ');for(const [q,a,r] of guideFAQ)lines.push('**'+q+'** — '+roles(r),a);
lines.push('## 2. SOP turnamen');
for(const p of PROCEDURES)lines.push('### '+p.id+' · '+p.title,'**Tahap:** '+p.stage+' | **Peran terkait:** '+roles(p.roles),'**Penanggung jawab:** '+p.owner,'**Prasyarat:** '+p.prereq,list(p.steps),'**Keluaran / bukti:** '+p.output.join('; '),'**Titik kontrol:** '+p.gate);
lines.push('## 3. Tugas dan wewenang pengguna');
for(const key of ROLE_COLUMNS){const d=ROLE_DUTIES[key];lines.push('### '+d.title,list(d.responsibilities),'**Serah terima:** '+d.handoff);}
lines.push('### Matriks kewenangan',Object.entries(ACCESS_LABEL).map(([k,v])=>k+' = '+v).join(' · '),'Akses aktual mengikuti peran, event, penugasan, status dan kepemilikan di server.', ['| Kegiatan | '+roles(ROLE_COLUMNS).replaceAll(', ',' | ')+' | Ketentuan |','|---|---|---|---|---|---|---|',...AUTHORITY.map(r=>'| '+r.task+' | '+r.cells.join(' | ')+' | '+r.note+' |')].join('\n'));
lines.push('## 4. Checklist operasional','Centang di luar aplikasi atau cetak halaman checklist. Centang aplikasi sementara saja; tidak mengubah database atau menggantikan persetujuan.');
for(const c of CHECKLISTS)lines.push('### '+c.id+' · '+c.title,'**Tahap:** '+c.stage+' | **Peran:** '+roles(c.roles),'Event: __________ | Tanggal/WIB: __________',c.items.map(i=>'- [ ] '+i.text+(i.roles.length!==c.roles.length?' ('+roles(i.roles)+')':'')).join('\n'),'Petugas: __________ | Pemeriksa/paraf: __________','Referensi bukti dan tindak lanjut: ____________________');
lines.push('## 5. Pemeliharaan dan keberlanjutan');
for(const m of MAINTENANCE)lines.push('### '+m.id+' · '+m.title,'**Peran:** '+roles(m.roles),list(m.steps),'**Catatan/bukti:** '+m.record);
lines.push('### Format register','Simpan pada arsip terbatas, bukan di panduan publik.');
for(const r of REGISTERS)lines.push('#### '+r.title,['| '+r.fields.join(' | ')+' |','| '+r.fields.map(()=> '---').join(' | ')+' |','| '+r.fields.map(()=> ' ').join(' | ')+' |'].join('\n'));
await writeFile('docs/PEDOMAN_OPERASIONAL_V2.0.2.md',lines.join('\n\n')+'\n');
console.log('Pedoman diekspor dari sumber yang sama.');
