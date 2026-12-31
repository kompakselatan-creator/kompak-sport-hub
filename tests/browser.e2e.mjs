/* Run in GitHub Actions with Playwright installed, or on a computer with Chromium.
   No data or credentials are sent to Supabase. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const server=spawn(process.execPath,['scripts/server.mjs'],{stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<30;i++){try{if((await fetch('http://127.0.0.1:5173')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(ready);
 browser=await chromium.launch({headless:true,...(process.env.KSH_BROWSER_EXECUTABLE?{executablePath:process.env.KSH_BROWSER_EXECUTABLE}:{})});
 const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept(d.type()==='prompt'?'Pemeriksaan CI':undefined));
 await page.goto('http://127.0.0.1:5173');await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
 // V2.0.3: use small CSS viewports to reproduce 100% zoom on smaller displays.
 const guide=page.locator('.nav-guide [data-id="guide"]');
 const scrollNav=page.locator('.nav-scroll');
 const checkGuideVisible=async()=>{const b=await guide.boundingBox(),vp=page.viewportSize();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=vp.width+1&&b.y+b.height<=vp.height+1,'Guide shortcut must fit in the viewport without scrolling');};
 await page.setViewportSize({width:1366,height:650});
 await checkGuideVisible();
 assert.ok(await scrollNav.evaluate(e=>e.scrollHeight>e.clientHeight),'Desktop menu must be vertically scrollable');
 await scrollNav.evaluate(e=>{e.scrollTop=e.scrollHeight;});
 const oldTop=await scrollNav.evaluate(e=>e.scrollTop);assert.ok(oldTop>0);
 await scrollNav.locator('[data-id="settings"]').click();
 await checkGuideVisible();
 assert.ok(await scrollNav.evaluate(e=>e.scrollTop>0),'Scroll position is retained on re-render');
 await guide.click();await page.getByRole('heading',{name:'Panduan Aplikasi',exact:true}).waitFor();await checkGuideVisible();
 await page.setViewportSize({width:780,height:500});await checkGuideVisible();
 await page.setViewportSize({width:1366,height:900});
 await scrollNav.locator('[data-id="dashboard"]').click();
 await page.getByRole('button',{name:'+ Buat event',exact:true}).click();
 assert.equal(await page.locator('dialog select[name=sport]').count(),0);
 assert.equal(await page.locator('dialog select[name=bestOf]').count(),0);
 assert.equal(await page.locator('dialog input[name=maxOutside]').getAttribute('max'),'3');
 await page.getByRole('button',{name:'Batal',exact:true}).click();
 await page.getByRole('button',{name:'Pendaftaran',exact:true}).click();
 for(let n=1;n<=2;n++){
  await page.getByRole('button',{name:'+ Daftar tim'}).click();await page.getByRole('button',{name:'Download tata tertib (PDF)',exact:true}).waitFor();assert.match(await page.locator('#roster-count').innerText(),/5 \/ 14 pemain/);await page.locator('input[name=team]').fill('CI Team '+n);await page.locator('input[name=manager]').fill('CI Manager '+n);await page.locator('input[name=teamOrigin]').fill('Kedamin');await page.locator('input[name=person_coach_0]').fill('CI Coach '+n);await page.locator('input[name=person_medical_0]').fill('CI Medic '+n);const jersey=page.locator('input[name=playerNumber]');for(let i=0;i<await jersey.count();i++)await jersey.nth(i).fill(String(i+1));
  const names=page.locator('input[name=playerName]');for(let i=0;i<await names.count();i++)await names.nth(i).fill('CI Player '+n+'-'+i);
  for(const f of await page.locator('input[name=playerRegion]').all())await f.fill('Kedamin');
  await page.locator('input[name=consent]').check();await page.getByRole('button',{name:'Simpan pendaftaran'}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});
  const row=page.locator('tr').filter({hasText:'CI Team '+n});await row.getByRole('button',{name:'Detail'}).click();await page.getByRole('button',{name:'Edit data tim / roster'}).click();await page.getByRole('button',{name:'Download tata tertib (PDF)',exact:true}).waitFor();await page.getByRole('button',{name:'Batal',exact:true}).click();await row.getByRole('button',{name:'Detail'}).click();await page.getByRole('button',{name:'Setujui pemain'}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});
  await row.getByRole('button',{name:'Detail'}).click();await page.getByRole('button',{name:'Tandai lunas'}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});await row.getByRole('button',{name:'Detail'}).click();await page.getByRole('button',{name:'Daftar susunan tim / DSP'}).click();assert.match(await page.locator('.document-page').innerText(),/CI Coach/);await page.getByRole('button',{name:'ID Card',exact:true}).click();assert.equal(await page.locator('.id-card').count(),8);await page.getByRole('button',{name:'← Kembali'}).click();
 }
 await page.locator('.nav').getByRole('button',{name:'Cetak & Dokumen',exact:false}).click();
 await page.locator('#print-scope').selectOption('all');await page.getByRole('button',{name:'Pratinjau nametag'}).click();
 assert.equal(await page.locator('.card-sheet .id-card').count(),16);
 assert.equal(await page.locator('.card-sheet').count(),2);
 let bounds=await page.locator('.card-sheet .id-card').first().boundingBox();assert.ok(Math.abs(bounds.width-90*96/25.4)<1);assert.ok(Math.abs(bounds.height-60*96/25.4)<1);
 await page.getByRole('button',{name:'← Cetak & Dokumen'}).click();await page.locator('#print-scope').selectOption('person');await page.locator('#print-format').selectOption('portrait');await page.getByRole('button',{name:'Pratinjau nametag'}).click();
 assert.equal(await page.locator('.card-sheet .id-card').count(),1);
 bounds=await page.locator('.card-sheet .id-card').first().boundingBox();assert.ok(Math.abs(bounds.height-120*96/25.4)<1);
 await page.emulateMedia({media:'print'});assert.equal(await page.locator('.card-preview .document-toolbar').isVisible(),false);
 const generated=await page.pdf({preferCSSPageSize:true,printBackground:true});assert.ok(generated.length>1000);await page.emulateMedia({media:'screen'});
 await page.getByRole('button',{name:'← Cetak & Dokumen'}).click();await page.locator('.nav').getByRole('button',{name:'Panduan aplikasi',exact:false}).click();
 await page.getByRole('button',{name:'Alur kerja',exact:true}).click();assert.equal(await page.locator('.workflow-step').count(),12);await page.locator('#workflow-stage').selectOption('Persiapan');assert.equal(await page.locator('.workflow-step').count(),4);await page.locator('#workflow-stage').selectOption('');await page.getByRole('searchbox').fill('nametag');await page.getByRole('button',{name:'Cari',exact:true}).click();assert.ok(await page.getByRole('heading',{name:'Cetak nametag dan kontrol hari pertandingan'}).count()>0);
 await page.getByRole('button',{name:'Hapus pencarian'}).click();
 await page.getByRole('button',{name:'SOP turnamen',exact:true}).click();
 assert.equal(await page.locator('.manual-procedure').count(),16);
 await page.getByRole('button',{name:'Checklist operasional',exact:true}).click();
 await page.locator('#manual-item-i1').check();assert.match(await page.locator('.manual-progress').innerText(),/1\/5 diperiksa/);
 await page.locator('#manual-checklist-select').selectOption('CL-02');assert.match(await page.locator('.manual-progress').innerText(),/0\/5 diperiksa/);
 await page.locator('#manual-checklist-select').selectOption('CL-01');assert.match(await page.locator('.manual-progress').innerText(),/1\/5 diperiksa/);
 await page.emulateMedia({media:'print'});assert.equal(await page.locator('.manual-print-mark').first().isVisible(),true);assert.equal(await page.locator('.manual-tabs').isVisible(),false);assert.ok((await page.pdf({preferCSSPageSize:true})).length>1000);await page.emulateMedia({media:'screen'});
 await page.getByRole('button',{name:'Reset centang',exact:true}).click();assert.match(await page.locator('.manual-progress').innerText(),/0\/5 diperiksa/);
 await page.getByRole('button',{name:'Panduan penggunaan',exact:true}).click();
 await page.getByRole('button',{name:'Event futsal',exact:true}).click();await page.getByRole('button',{name:'Pendaftaran tutup',exact:true}).click();
 await page.getByRole('button',{name:'Drawing & bagan',exact:true}).click();await page.getByRole('button',{name:'Mulai drawing'}).click();await page.getByRole('button',{name:'Kunci drawing'}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Skor',exact:true}).click();assert.equal(await page.locator('textarea[name=sets]').count(),0);await page.locator('input[name=scoreA]').fill('3');await page.locator('input[name=scoreB]').fill('1');await page.locator('select[name=final]').selectOption('true');await page.getByRole('button',{name:'Simpan',exact:true}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Laporan & arsip',exact:true}).click();assert.match(await page.locator('.summaryline').filter({hasText:'Juara I'}).first().innerText(),/CI Team/);
 await page.getByRole('button',{name:'Keuangan & sponsor',exact:true}).click();await page.getByRole('button',{name:'+ Catat transaksi'}).click();await page.locator('input[name=amount]').fill('100000');await page.locator('textarea[name=description]').fill('Biaya simulasi');await page.getByRole('button',{name:'Simpan',exact:true}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});assert.equal(await page.getByText('Biaya simulasi',{exact:true}).count(),1);
 await page.locator('#role-select').selectOption('operator');assert.equal(await page.getByRole('button',{name:'Keuangan & sponsor',exact:true}).count(),0);
 await page.getByRole('button',{name:'Portal publik',exact:true}).click();await page.getByRole('button',{name:'Lihat event',exact:true}).last().click();assert.ok(await page.getByText('CI Team',{exact:false}).count()>0);
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await mobile.goto('http://127.0.0.1:5173');await mobile.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 const mobileGuide=mobile.locator('.nav-guide [data-id="guide"]');const gb=await mobileGuide.boundingBox();assert.ok(gb&&gb.x>=0&&gb.x+gb.width<=390+1&&gb.y+gb.height<=844+1);
 assert.ok(await mobile.locator('.nav-scroll').evaluate(e=>e.scrollWidth>e.clientWidth));
 await mobileGuide.click();await mobile.getByRole('heading',{name:'Panduan Aplikasi',exact:true}).waitFor();assert.ok(await mobile.locator('.workflow-step').count());assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 assert.deepEqual(errors,[]);console.log('Browser E2E PASS');
}finally{await browser?.close();server.kill();}
