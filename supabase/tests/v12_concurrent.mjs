// Run on disposable CI PostgreSQL after v12_public.sql. Two simultaneous requests, one slot.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const run=sql=>new Promise(resolve=>{
 const child=spawn('psql',['-v','ON_ERROR_STOP=1','-Atc',sql]);let out='',err='';
 child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b);
 child.on('close',code=>resolve({code,out,err}));
});
const req=n=>{
 const user='12000000-0000-4000-8000-00000000000'+n;
 const p={id:'32000000-0000-4000-8000-00000000000'+n,eventId:'22000000-0000-4000-8000-000000000001',team:'Concurrent '+n,manager:'CI',contact:'+628000000000'+n,receiptToken:String(n).repeat(64),players:[{name:'A'+n,region:'Kedamin',type:'local'},{name:'B'+n,region:'Kedamin',type:'local'}],consent:true};
 return run("set role authenticated; select set_config('request.jwt.claim.sub','"+user+"',false); select public.ksh_action('guest_register','"+JSON.stringify(p)+"'::jsonb);");
};
const r=await Promise.all([req(2),req(3)]);
assert.equal(r.filter(x=>x.code===0).length,1,JSON.stringify(r));
assert.ok(r.find(x=>x.code!==0).err.includes('Kuota penuh'),JSON.stringify(r));
const count=await run("select count(*) from ksh.registrations where event_id='22000000-0000-4000-8000-000000000001' and data->>'eligibility'<>'withdrawn';");
assert.equal(count.code,0);assert.equal(count.out.trim(),'2');
console.log('Concurrent quota test PASS');
