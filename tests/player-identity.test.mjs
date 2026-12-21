import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {rosterLock,canEditRoster,targetSlot,slotForPlayer,normalizePortrait} from '../src/player-identity.js';
const now=Date.parse('2027-01-10T00:00:00Z'),past='2027-01-09T00:00:00Z',future='2027-01-11T00:00:00Z';
const reg={eligibility:'pending'};
const closed={status:'closed',registrationDeadline:past};
const opts={now,manage:true};
test('edit independent of registration cutoff and manual closure; default preserves prior behavior',()=>{
 assert.ok(rosterLock(closed,reg,opts));
 assert.equal(canEditRoster({...closed,revisionDeadline:future},reg,opts),true);
 assert.equal(canEditRoster({...closed,status:'open',registrationDeadline:future},reg,opts),true);
 assert.equal(canEditRoster({...closed,status:'open',registrationDeadline:future,revisionDeadline:past},reg,opts),false);
 assert.equal(canEditRoster({...closed,registrationDeadline:future},reg,opts),false);
});
test('specific revision extends only that team; approval/drawing/permission dominate dates',()=>{
 assert.equal(canEditRoster(closed,{...reg,revisionUntil:future},opts),true);
 assert.equal(canEditRoster(closed,{...reg,revisionUntil:past},opts),false);
 assert.equal(canEditRoster(closed,{...reg,revisionUntil:future},{...opts,manage:false}),false);
 assert.equal(canEditRoster(closed,{...reg,revisionUntil:future,eligibility:'approved'},opts),false);
 assert.equal(canEditRoster(closed,{...reg,revisionUntil:future,eligibility:'withdrawn'},opts),false);
 assert.equal(canEditRoster(closed,{...reg,revisionUntil:future},{...opts,hasDrawing:true}),false);
 assert.equal(canEditRoster({...closed,status:'running'},{...reg,revisionUntil:future},opts),false);
});
test('identity slots match current role and athlete; replaced person does not inherit photo',()=>{
 const r={personSlots:[{key:'a',role:'player',name:'Andi',athleteId:'athlete-old',photoPath:'private.jpg'},{key:'b',role:'coach',name:'Andi'}]};
 assert.equal(targetSlot(r,'coach',' andi ').key,'b');
 assert.equal(slotForPlayer(r,{athleteId:'athlete-old'}).photoPath,'private.jpg');
 assert.equal(slotForPlayer(r,{athleteId:'replacement'}),undefined);
 assert.equal(targetSlot(r,'official','Andi'),undefined);
});
test('portrait rejects empty, executable and oversized before decode',async()=>{
 await assert.rejects(()=>normalizePortrait(new File([],'x.jpg',{type:'image/jpeg'})),/tidak kosong/);
 await assert.rejects(()=>normalizePortrait(new File(['x'],'x.html',{type:'text/html'})),/Pilih foto/);
 await assert.rejects(()=>normalizePortrait({size:26*1024*1024,name:'huge.jpg',type:'image/jpeg'}),/25 MB/);
});
test('migration uses private bucket, per-person current attachment, lock and revision without destructive reset',async()=>{
 const sql=await readFile(new URL('../supabase/migrations/202612210007_v16_player_identity.sql',import.meta.url),'utf8');
 for(const pattern of [/begin;/,/commit;/,/team_revision_windows enable row level security/,/person_assets enable row level security/,/ksh-person-assets','ksh-person-assets',false/,/ksh\.v16_can_edit\(rid,u\)/,/a\.path=p_name/,/distinct from p_revision then raise exception/,/pg_advisory_xact_lock/,/identityVersion','1\.6'/,/registration_update.*v16_can_edit/,/registrationDeadline',deadline_value,'revisionDeadline',revision_deadline/])assert.match(sql,pattern);
 assert.doesNotMatch(sql,/drop\s+(table|schema)|truncate\s+ksh\./i);
});
test('portrait uses bounded JPEG canvas dimensions and strips original data',async()=>{
 const oldImage=globalThis.Image,oldDoc=globalThis.document;
 let canvas={width:0,height:0,getContext:()=>({fillRect(){},drawImage(){},fillStyle:''}),toBlob(callback,mime,quality){assert.equal(mime,'image/jpeg');assert.equal(quality,0.82);callback(new Blob(['test jpeg'],{type:mime}));}};
 try{
  globalThis.Image=class {naturalWidth=3000;naturalHeight=4000;set src(v){queueMicrotask(()=>this.onload());}};
  globalThis.document={createElement:name=>{assert.equal(name,'canvas');return canvas;}};
  const blob=await normalizePortrait(new File(['original image'],'camera.png',{type:'image/png'}));
  assert.equal(canvas.width,675);assert.equal(canvas.height,900);assert.equal(blob.type,'image/jpeg');assert.equal(await blob.text(),'test jpeg');
 }finally{globalThis.Image=oldImage;globalThis.document=oldDoc;}
});
