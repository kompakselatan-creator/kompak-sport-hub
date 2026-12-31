import test from 'node:test';
import assert from 'node:assert/strict';
import {LIVE_TOPIC,liveURL,joinFrame,heartbeatFrame,isSignal,shouldRefresh,retryDelay,conflictMessage,createLiveConnection} from '../src/live-sync.js';
test('Realtime wire protocol uses publishable key only and accepts only generic invalidation',()=>{
 const u=liveURL('https://fictional.supabase.co','sb_publishable_FICTIONAL_TEST_KEY');
 assert.match(u,/^wss:\/\/fictional\.supabase\.co\/realtime\/v1\/websocket\?apikey=/);assert.match(u,/vsn=2\.0\.0$/);
 assert.equal(liveURL('https://fictional.supabase.co','sb_secret_never'), '');
 assert.equal(liveURL('https://evil.example','sb_publishable_FICTIONAL_TEST_KEY'),'');
 const frame=joinFrame('1');assert.equal(frame[2],LIVE_TOPIC);assert.deepEqual(frame[4].config.postgres_changes,[]);assert.equal(frame[4].config.private,false);
 assert.deepEqual(heartbeatFrame('2'),[null,'2','phoenix','heartbeat',{}]);
 assert.equal(isSignal(['1',null,LIVE_TOPIC,'broadcast',{event:'invalidate',payload:{changed:true}}]),true);
 assert.equal(isSignal(['1',null,'realtime:other','broadcast',{event:'invalidate',payload:{changed:true}}]),false);
 assert.equal(isSignal(['1',null,LIVE_TOPIC,'postgres_changes',{event:'invalidate',payload:{changed:true}}]),false);
});
test('connect, acknowledge, deliver invalidation, ignore malformed data, disconnect and resume',()=>{
 const sockets=[],statuses=[];let signals=0;
 class FakeSocket{constructor(url){this.url=url;this.readyState=1;this.frames=[];sockets.push(this);}send(s){this.frames.push(JSON.parse(s));}close(){this.closed=true;}receive(f){this.onmessage?.({data:JSON.stringify(f)});}}
 const c=createLiveConnection({url:'wss://fictional.invalid',WebSocketImpl:FakeSocket,onStatus:x=>statuses.push(x),onSignal:()=>signals++});
 try{
  c.start();assert.equal(sockets.length,1);const w=sockets[0];w.onopen();assert.deepEqual(w.frames[0],joinFrame('1'));
  w.receive(['1','1',LIVE_TOPIC,'phx_reply',{status:'ok'}]);assert.equal(c.connected,true);assert.equal(signals,1);
  w.receive(['1',null,LIVE_TOPIC,'broadcast',{event:'invalidate',payload:{changed:true,ignored:'not applied'}}]);assert.equal(signals,2);
  w.onmessage({data:'invalid'});w.receive(['1',null,'other','broadcast',{event:'invalidate',payload:{changed:true}}]);assert.equal(signals,2);
  c.setOnline(true);assert.equal(sockets.length,1);
  c.setOnline(false);assert.equal(c.connected,false);assert.equal(w.closed,true);
  c.setOnline(true);assert.equal(sockets.length,2);assert.ok(statuses.includes('live'));assert.ok(statuses.includes('offline'));
 }finally{c.stop();}
});
test('editing, hidden page, mutations and print previews defer automatic data refresh',()=>{
 for(const flag of ['busy','dialog','hidden','editing'])assert.equal(shouldRefresh({view:'registrations',[flag]:true}),false);
 for(const view of ['registrations','master','matches','matchday','public','tracking','finance'])assert.equal(shouldRefresh({view}),true);
 for(const view of ['document','print-preview','card-preview'])assert.equal(shouldRefresh({view}),false);
 assert.equal(retryDelay(0,false,()=>0),9000);assert.equal(retryDelay(0,true,()=>0),30000);assert.ok(retryDelay(3,false,()=>0)>retryDelay(1,false,()=>0));
 assert.match(conflictMessage({message:'Tata tertib diubah perangkat lain.'}),/Isian tidak dihapus/);
});
