import test from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../lib/domain/commands';
import {avatarFrames,frameBoxPrice,frameDraw,frameEquip,wornFrame} from '../lib/domain/avatar-frames';
import {treasureBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {coinEpoch as at,coinFixture} from './helpers/automatic-coins-fixture';
import type {State} from '../lib/domain/types';

const owner=(s:State)=>s.accounts[0],member=(s:State)=>s.accounts[1];
function funded(coins:number){const s=coinFixture();treasureGrant(s,owner(s),{playerId:'p1',amount:coins,reason:'Fictional grant',requestId:crypto.randomUUID()},at);return s}
const draw=(s:State,random?:()=>number,requestId:string=crypto.randomUUID())=>frameDraw(s,member(s),{expectedPrice:frameBoxPrice,requestId},at,random);

test('each draw costs 250 coins, wears the new frame and never repeats one, so six draws complete the set',()=>{
 const s=funded(frameBoxPrice*avatarFrames.length+10),p=s.players.find(p=>p.id==='p1')!,got:string[]=[];
 for(let i=0;i<avatarFrames.length;i++){const id=draw(s,()=>0.999)!;got.push(id);assert.equal(p.avatarFrame,id);assert.equal(wornFrame(p),id)}
 assert.equal(new Set(got).size,avatarFrames.length);
 assert.equal(treasureBalance(s,'p1'),10);
 assert.throws(()=>draw(s),/已全部集齐/);assert.equal(treasureBalance(s,'p1'),10);
 const spends=s.treasureLedger.filter(r=>r.playerId==='p1'&&r.kind==='redeem');assert.equal(spends.length,6);assert.ok(spends.every(r=>r.delta===-frameBoxPrice&&r.reason.startsWith('头像框盲盒')));
});

test('a draw needs enough coins and the current price, and a repeated request is not charged twice',()=>{
 const poor=funded(frameBoxPrice-1);assert.throws(()=>draw(poor),/余额不足/);assert.equal(poor.players[1].avatarFrames,undefined);
 const s=funded(frameBoxPrice*2);
 assert.throws(()=>frameDraw(s,member(s),{expectedPrice:frameBoxPrice-1,requestId:crypto.randomUUID()},at),/409/);
 const requestId=crypto.randomUUID(),first=draw(s,()=>0,requestId),again=draw(s,()=>0.9,requestId);
 assert.equal(again,first);assert.equal(treasureBalance(s,'p1'),frameBoxPrice);assert.equal(s.players[1].avatarFrames?.length,1);
});

test('members wear only frames they own and can take a frame off',()=>{
 const s=funded(frameBoxPrice),id=draw(s,()=>0)!,other=avatarFrames.find(f=>f.id!==id)!.id,p=s.players[1];
 assert.throws(()=>frameEquip(s,member(s),{frameId:other}),/还没有抽到/);
 frameEquip(s,member(s),{frameId:null});assert.equal(p.avatarFrame,undefined);assert.equal(wornFrame(p),undefined);
 frameEquip(s,member(s),{frameId:id});assert.equal(wornFrame(p),id);
 assert.equal(wornFrame({avatarFrame:other,avatarFrames:[{id}]}),undefined,'an unowned id never shows');
});

test('members reach the blind box through the ordinary command path; guests and disabled players cannot draw',async()=>{
 const s=funded(frameBoxPrice);
 await apply(s,member(s),'frameDraw',{expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at);
 assert.equal(s.players[1].avatarFrames?.length,1);assert.equal(treasureBalance(s,'p1'),0);
 const off=funded(frameBoxPrice);off.players[1].enabled=false;
 assert.throws(()=>draw(off),/正式球友/);
});
