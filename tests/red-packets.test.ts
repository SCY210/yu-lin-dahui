import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {applyTreasure,treasureBalance} from '../lib/domain/treasure-shop';
import {cutRedPacket,redPacketGrab,redPacketRules,redPacketSend,redPacketView} from '../lib/domain/red-packets';
import {historyNeutral} from '../lib/history-key';

function club(){
 const s=emptyState();s.settings.ownerAccountId='owner';
 s.accounts=[{id:'owner',role:'admin',playerId:'o',email:''},{id:'admin',role:'admin',playerId:'d',email:''},{id:'m1',role:'member',playerId:'a',email:''},{id:'m2',role:'member',playerId:'b',email:''},{id:'m3',role:'member',playerId:'c',email:''}];
 s.players=s.accounts.map(a=>({id:a.playerId,ownerId:a.id,name:'Fictional '+a.playerId,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 return s;
}
const acct=(s:ReturnType<typeof club>,id:string)=>s.accounts.find(a=>a.id===id)!;
const sum=(xs:number[])=>xs.reduce((a,b)=>a+b,0);

test('宗主红包：拼手气分份，每份至少 1 羽币，加起来等于总额',()=>{
 for(const [total,count] of [[1,1],[3,3],[10,3],[100,10],[100000,200],[7,6]] as const){
  for(const random of [()=>0,()=>0.9999999,Math.random]){
   const shares=cutRedPacket(total,count,random);
   assert.equal(shares.length,count);assert.equal(sum(shares),total);
   assert.ok(shares.every(x=>Number.isInteger(x)&&x>=1),JSON.stringify(shares));
  }
 }
});

test('宗主红包：宗主发出，其他球友各抢一次，抢到的羽币进囊中，抢完为止',()=>{
 const s=club(),owner=acct(s,'owner'),requestId=crypto.randomUUID();
 const packet=redPacketSend(s,owner,{title:'Fictional packet',total:10,count:3,message:'Fictional wish',requestId},1000,()=>0.5);
 assert.equal(sum(packet.shares),10);assert.equal(packet.until,1000+redPacketRules.hours*3600000);
 // a retried send changes nothing
 const once=structuredClone(s);assert.equal(redPacketSend(s,owner,{title:'x',total:99,count:2,requestId},1001).id,requestId);assert.deepEqual(s,once);
 assert.equal(s.audits.filter(x=>x.action==='treasureRedPacket').length,1);
 // the owner sees it but cannot open it; members can
 assert.equal(redPacketView(s,owner,1002)[0].canGrab,false);
 assert.equal(redPacketView(s,acct(s,'m1'),1002)[0].canGrab,true);
 assert.throws(()=>redPacketGrab(s,owner,{packetId:requestId,requestId:crypto.randomUUID()},1003),/自己发的/);
 const first=redPacketGrab(s,acct(s,'m1'),{packetId:requestId,requestId:crypto.randomUUID()},1004);
 assert.equal(first.coins,packet.shares[0]);assert.equal(treasureBalance(s,'a'),packet.shares[0]);
 assert.match(s.treasureLedger[0].reason,/抢到宗主红包「Fictional packet」/);
 // opening again gives the same share and no second record
 assert.deepEqual(redPacketGrab(s,acct(s,'m1'),{packetId:requestId,requestId:crypto.randomUUID()},1005),first);assert.equal(s.treasureLedger.length,1);
 const view=redPacketView(s,acct(s,'m1'),1006)[0];assert.equal(view.mine,first.coins);assert.equal(view.canGrab,false);assert.equal(view.left,2);
 assert.equal('shares' in view,false,'unopened shares stay on the server');
 redPacketGrab(s,acct(s,'admin'),{packetId:requestId,requestId:crypto.randomUUID()},1007);
 redPacketGrab(s,acct(s,'m2'),{packetId:requestId,requestId:crypto.randomUUID()},1008);
 assert.equal(sum(['a','d','b'].map(id=>treasureBalance(s,id))),10);
 assert.throws(()=>redPacketGrab(s,acct(s,'m3'),{packetId:requestId,requestId:crypto.randomUUID()},1009),/抢完/);
 const done=redPacketView(s,acct(s,'m3'),1010)[0];assert.equal(done.left,0);assert.equal(done.open,false);assert.equal(done.canGrab,false);assert.equal(done.grabs.length,3);
});

test('宗主红包：只有宗主能发，份数不能多于能抢的人，过期和停用的人抢不到',()=>{
 const s=club();
 for(const id of ['admin','m1'])assert.throws(()=>redPacketSend(s,acct(s,id),{total:10,count:2,requestId:crypto.randomUUID()},1),/403/);
 assert.throws(()=>redPacketSend(s,acct(s,'owner'),{total:2,count:3,requestId:crypto.randomUUID()},1),/份数不能多于羽币数/);
 assert.throws(()=>redPacketSend(s,acct(s,'owner'),{total:10,count:5,requestId:crypto.randomUUID()},1),/只有 4 位球友/);
 const id=crypto.randomUUID();
 applyTreasure(s,acct(s,'owner'),'treasureRedPacket',{total:8,count:4,requestId:id},1);
 assert.equal(s.settings.redPackets![0].title,'宗主红包');
 s.players.find(p=>p.id==='c')!.enabled=false;
 assert.throws(()=>redPacketGrab(s,acct(s,'m3'),{packetId:id,requestId:crypto.randomUUID()},2),/正式球友/);
 assert.throws(()=>redPacketGrab(s,acct(s,'m1'),{packetId:id,requestId:crypto.randomUUID()},1+redPacketRules.hours*3600000),/过期/);
 assert.equal(redPacketView(s,acct(s,'m1'),1+redPacketRules.hours*3600000)[0].canGrab,false);
 applyTreasure(s,acct(s,'m1'),'treasureRedPacketGrab',{packetId:id,requestId:crypto.randomUUID()},3);
 assert.equal(s.settings.redPackets![0].grabs.length,1);
 // old packets drop off the page after a few days and the list keeps only the latest
 assert.deepEqual(redPacketView(s,acct(s,'m1'),1+redPacketRules.showDays*86400000),[]);
 for(let i=0;i<redPacketRules.keep+3;i++)redPacketSend(s,acct(s,'owner'),{total:1,count:1,requestId:crypto.randomUUID()},10+i);
 assert.equal(s.settings.redPackets!.length,redPacketRules.keep);
});

test('宗主红包：发红包和抢红包不改历史版本（排行、修为不用重算）',()=>{
 const s=club(),before=JSON.stringify(s.settings);
 redPacketSend(s,acct(s,'owner'),{total:5,count:2,requestId:crypto.randomUUID()},1);
 assert.equal(historyNeutral('settings',before,JSON.stringify(s.settings)),true);
 assert.equal(historyNeutral('audits',undefined,JSON.stringify(s.audits[0])),true);
 redPacketGrab(s,acct(s,'m1'),{packetId:s.settings.redPackets![0].id,requestId:crypto.randomUUID()},2);
 assert.equal(historyNeutral('treasureLedger',undefined,JSON.stringify(s.treasureLedger[0])),true);
 // anything else in the settings still counts
 assert.equal(historyNeutral('settings',before,JSON.stringify({...s.settings,name:'Fictional other'})),false);
});

test('灵兽币红包（2026-12-15 宗主）：抢到的进灵兽币，羽币不变；文字写灵兽币',()=>{
 const s=club(),owner=acct(s,'owner');
 const packet=redPacketSend(s,owner,{title:'Fictional pet packet',currency:'pet',total:9,count:3,requestId:crypto.randomUUID()},1000,()=>0.5);
 assert.equal(packet.currency,'pet');assert.match(s.audits.at(-1)!.reason!,/9 灵兽币分 3 份/);
 const grab=redPacketGrab(s,acct(s,'m1'),{packetId:packet.id,requestId:crypto.randomUUID()},2000);
 assert.equal(treasureBalance(s,'a','pet'),grab.coins);assert.equal(treasureBalance(s,'a'),0);
 assert.equal(redPacketView(s,acct(s,'m2'),2000)[0].currency,'pet');
 assert.equal(redPacketView(s,acct(s,'m2'),2000)[0].canGrab,true);
});
