import {test} from 'node:test';
import assert from 'node:assert/strict';
import {restorableDuelRoom,suspendDuelRoom} from '../lib/client/pet-room-state';
import {duelRoomNow,openDuelRoom,resumeDuelRoom,subscribeDuelRoom} from '../lib/client/pet-duel';

function memory(){const values=new Map<string,string>();return {values,getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v)},removeItem:(k:string)=>{values.delete(k)}}}

test('约战房间：匹配后打开房间时页面刷新（网站刚更新），回来后房间自动重新打开；约战结束或自己关掉后不再打开',()=>{
 const store=memory();(globalThis as {sessionStorage?:unknown}).sessionStorage=store;
 let told=0;const stop=subscribeDuelRoom(()=>{told++});
 try{
  openDuelRoom('d1');assert.equal(store.values.get('yulin-duel-room'),'d1','kept for the tab');
  suspendDuelRoom();assert.equal(duelRoomNow(),null);
  assert.equal(restorableDuelRoom('d1',store),'d1','离开游戏页不会删去本标签房间');
  assert.equal(restorableDuelRoom('d2',store),null,'新账号或不匹配的房间不续战');
  assert.equal(restorableDuelRoom(undefined,store),null);
  assert.equal(store.values.get('yulin-duel-room'),'d1');
  // the page reloads: nothing is open in it yet, the club data says d1 is under way
  openDuelRoomAfterReload();
  resumeDuelRoom('d1',store);assert.equal(duelRoomNow(),'d1','opened again');assert.ok(told>0);
  resumeDuelRoom('d1',store);assert.equal(duelRoomNow(),'d1','once is enough');
  // the duel is over: forgotten, and a later duel is not opened by itself
  resumeDuelRoom(undefined,store);assert.equal(store.values.has('yulin-duel-room'),false);
  openDuelRoomAfterReload();resumeDuelRoom('d2',store);assert.equal(duelRoomNow(),null,'a duel this tab never opened stays closed');
  // closed on purpose: not opened again
  openDuelRoom('d3');openDuelRoom(null);resumeDuelRoom('d3',store);assert.equal(duelRoomNow(),null);
 }finally{stop();delete (globalThis as {sessionStorage?:unknown}).sessionStorage}
 // a fresh page: what was open is gone, only the tab's storage remains
 function openDuelRoomAfterReload(){const kept=store.values.get('yulin-duel-room');openDuelRoom(null);if(kept)store.values.set('yulin-duel-room',kept)}
});
