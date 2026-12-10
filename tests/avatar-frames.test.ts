import test from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../lib/domain/commands';
import {avatarFrames,frameBase,frameBoxes,frameBoxPrice,frameDraw,frameDrawBatch,frameDrawKeep,frameDrawPartId,frameDrawOdds,frameDrawPity,frameDrawTotalWeight,frameEquip,framePrizeCoins,ownedFrames,frameSell,frameSellPrice,frameSwap,frameUpgrade,frameUpgradeFor,framesInBox,openFrameBoxes,rollFramePrize,wornFrame} from '../lib/domain/avatar-frames';
import {treasureBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {coinEpoch as at,coinFixture} from './helpers/automatic-coins-fixture';
import {talismanUse} from '../lib/domain/talismans';
import type {State} from '../lib/domain/types';

const owner=(s:State)=>s.accounts[0],member=(s:State)=>s.accounts[1],classic=framesInBox('classic');
function funded(coins:number){const s=coinFixture();treasureGrant(s,owner(s),{playerId:'p1',amount:coins,reason:'Fictional grant',requestId:crypto.randomUUID()},at);return s}
/** The first roll picks the prize tier (0 lands on gold); later rolls pick the frame. */
const gold=(pickAt:()=>number=()=>0)=>{let first=true;return()=>first?(first=false,0):pickAt()};
const draw=(s:State,random?:()=>number,requestId:string=crypto.randomUUID())=>frameDraw(s,member(s),{expectedPrice:frameBoxPrice,requestId},at,gold(random))?.frameId;
const sell=(s:State,frameId:string,requestId:string=crypto.randomUUID(),expectedPrice=frameSellPrice)=>frameSell(s,member(s),{frameId,expectedPrice,requestId},at);

test('each draw costs 150 coins, wears the new frame and never repeats one, so six draws complete the set',()=>{
 const s=funded(frameBoxPrice*classic.length+10),p=s.players.find(p=>p.id==='p1')!,got:string[]=[];
 for(let i=0;i<classic.length;i++){const id=draw(s,()=>0.999)!;got.push(id);assert.equal(p.avatarFrame,id);assert.equal(wornFrame(p),id)}
 assert.equal(new Set(got).size,classic.length);
 assert.equal(treasureBalance(s,'p1'),10);
 assert.throws(()=>draw(s),/已全部集齐/);assert.equal(treasureBalance(s,'p1'),10);
 const spends=s.treasureLedger.filter(r=>r.playerId==='p1'&&r.kind==='redeem');assert.equal(spends.length,6);assert.ok(spends.every(r=>r.delta===-frameBoxPrice&&r.reason.startsWith('机缘匣')));
});

test('a draw needs enough coins and the current price, and a repeated request is not charged twice',()=>{
 const poor=funded(frameBoxPrice-1);assert.throws(()=>draw(poor),/囊中羽币不足/);assert.equal(poor.players[1].avatarFrames,undefined);
 const s=funded(frameBoxPrice*2);
 assert.throws(()=>frameDraw(s,member(s),{expectedPrice:frameBoxPrice-1,requestId:crypto.randomUUID()},at),/409/);
 const requestId=crypto.randomUUID(),first=draw(s,()=>0,requestId),again=draw(s,()=>0.9,requestId);
 assert.equal(again,first);assert.equal(treasureBalance(s,'p1'),frameBoxPrice);assert.equal(s.players[1].avatarFrames?.length,1);
});

test('members wear only frames they own and can take a frame off',()=>{
 const s=funded(frameBoxPrice),id=draw(s,()=>0)!,other=classic.find(f=>f.id!==id)!.id,p=s.players[1];
 assert.throws(()=>frameEquip(s,member(s),{frameId:other}),/还没有抽到/);
 frameEquip(s,member(s),{frameId:null});assert.equal(p.avatarFrame,undefined);assert.equal(wornFrame(p),undefined);
 frameEquip(s,member(s),{frameId:id});assert.equal(wornFrame(p),id);
 assert.equal(wornFrame({avatarFrame:other,avatarFrames:[{id}]}),undefined,'an unowned id never shows');
});

test('members reach the blind box through the ordinary command path; guests and disabled players cannot draw',async()=>{
 const s=funded(frameBoxPrice);
 await apply(s,member(s),'frameDraw',{expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at);
 const [drawn]=s.players[1].frameDraws!;assert.equal(drawn.tier==='gold',s.players[1].avatarFrames?.length===1,'a frame only on gold');assert.equal(treasureBalance(s,'p1'),drawn.coins??0);
 const off=funded(frameBoxPrice);off.players[1].enabled=false;
 assert.throws(()=>draw(off),/正式球友/);
});

test('selling a frame pays 50 coins once, takes it off and lets the box draw it again',()=>{
 const s=funded(frameBoxPrice*2),p=s.players[1],first=draw(s,()=>0)!,second=draw(s,()=>0)!;
 assert.equal(p.avatarFrame,second);assert.equal(treasureBalance(s,'p1'),0);
 const requestId=crypto.randomUUID();
 assert.equal(sell(s,second,requestId),second);
 assert.equal(treasureBalance(s,'p1'),frameSellPrice);assert.equal(p.avatarFrame,undefined,'a worn frame is taken off when sold');assert.equal(wornFrame(p),undefined);
 assert.deepEqual(p.avatarFrames?.map(f=>f.id),[first]);
 const row=s.treasureLedger.at(-1)!;assert.equal(row.kind,'refund');assert.equal(row.delta,frameSellPrice);assert.equal(row.reason,`出售灵环「${avatarFrames.find(f=>f.id===second)!.name}」`);
 assert.equal(s.audits.at(-1)?.action,'frameSell');
 assert.equal(sell(s,second,requestId),second);assert.equal(treasureBalance(s,'p1'),frameSellPrice,'a resent sale is not paid twice');
 assert.equal(s.treasureLedger.filter(r=>r.kind==='refund'&&r.playerId==='p1').length,1);
 assert.throws(()=>sell(s,first,requestId),/已经用于其他操作/);
 assert.throws(()=>frameDraw(s,member(s),{expectedPrice:frameBoxPrice,requestId},at),/已经用于其他操作/);
 frameEquip(s,member(s),{frameId:null});sell(s,first);assert.equal(p.avatarFrames?.length,0);assert.equal(treasureBalance(s,'p1'),frameSellPrice*2);
 treasureGrant(s,owner(s),{playerId:'p1',amount:frameBoxPrice,reason:'Fictional grant',requestId:crypto.randomUUID()},at);
 const again=draw(s,()=>(classic.findIndex(f=>f.id===second)+0.5)/classic.length);assert.equal(again,second,'a sold frame can be drawn again');
});

test('only owned frames sell, at the current price, and only by members',async()=>{
 const s=funded(frameBoxPrice),id=draw(s,()=>0)!,other=classic.find(f=>f.id!==id)!.id;
 assert.throws(()=>sell(s,other),/没有这款灵环/);
 assert.throws(()=>sell(s,id,crypto.randomUUID(),frameSellPrice+1),/409/);
 assert.throws(()=>frameSell(s,owner(s),{frameId:id,expectedPrice:frameSellPrice,requestId:crypto.randomUUID()},at),/没有这款灵环/,"nobody can sell another member's frame");
 assert.throws(()=>frameSell(s,member(s),{frameId:id,expectedPrice:frameSellPrice,requestId:crypto.randomUUID(),playerId:'p0'},at),'the payload is strict');
 assert.equal(treasureBalance(s,'p1'),0);assert.equal(s.players[1].avatarFrames?.length,1);
 await apply(s,member(s),'frameSell',{frameId:id,expectedPrice:frameSellPrice,requestId:crypto.randomUUID()},at);
 assert.equal(s.players[1].avatarFrames?.length,0);assert.equal(treasureBalance(s,'p1'),frameSellPrice);
 const off=funded(frameBoxPrice),frame=draw(off,()=>0)!;off.players[1].enabled=false;
 assert.throws(()=>sell(off,frame),/正式球友/);
});

test('blind boxes are separate: a draw names its box, only draws from it, and a box without frames is not on sale',()=>{
 assert.deepEqual(frameBoxes.map(b=>b.id),['classic','xmas','newyear','zodiac','star']);
 assert.ok(avatarFrames.every(f=>frameBoxes.some(b=>b.id===f.box)));
 assert.deepEqual(openFrameBoxes().map(b=>b.id),frameBoxes.filter(b=>framesInBox(b.id).length).map(b=>b.id));
 const s=funded(frameBoxPrice*2),classic=framesInBox('classic').map(f=>f.id) as string[];
 const id=frameDraw(s,member(s),{box:'classic',expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at,gold(()=>0.99))!.frameId!;
 assert.ok(classic.includes(id));assert.equal(s.players[1].avatarFrame,id);
 assert.throws(()=>frameDraw(s,member(s),{box:'moon',expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at));
 for(const b of frameBoxes.filter(b=>!framesInBox(b.id).length)){
  assert.throws(()=>frameDraw(s,member(s),{box:b.id,expectedPrice:b.price,requestId:crypto.randomUUID()},at),/还没有开放/);
 }
 assert.equal(treasureBalance(s,'p1'),frameBoxPrice);
});

test('宗主 swaps a member frame for another and puts it on, without touching coins; others cannot',()=>{
 const s=funded(frameBoxPrice),p=s.players.find(p=>p.id==='p1')!,drawn=draw(s,()=>0)!,target=avatarFrames.find(f=>f.id!==drawn)!.id,balance=treasureBalance(s,'p1');
 assert.throws(()=>frameSwap(s,member(s),{playerId:'p1',from:drawn,to:target},at),/只有宗主/);
 assert.throws(()=>frameSwap(s,owner(s),{playerId:'p1',from:target,to:drawn},at),/没有/);
 assert.throws(()=>frameSwap(s,owner(s),{playerId:'p1',from:drawn,to:drawn},at),/同一款/);
 assert.throws(()=>frameSwap(s,owner(s),{playerId:'p1',from:'',to:drawn},at),/已经有/);
 assert.throws(()=>frameSwap(s,owner(s),{playerId:'missing',from:'',to:target},at),/找不到/);
 apply(s,owner(s),'frameSwap',{playerId:'p1',from:drawn,to:target},at);
 assert.deepEqual(p.avatarFrames!.map(f=>f.id),[target]);assert.equal(p.avatarFrame,target);assert.equal(treasureBalance(s,'p1'),balance);
 const audit=s.audits.at(-1)!;assert.equal(audit.action,'frameSwap');assert.deepEqual(audit.changes,{playerId:'p1',from:drawn,to:target});
 // '' adds a frame without taking one away; swapping into an owned one does not duplicate it.
 const third=avatarFrames.find(f=>f.id!==drawn&&f.id!==target)!.id;
 frameSwap(s,owner(s),{playerId:'p1',from:'',to:drawn},at);assert.deepEqual(p.avatarFrames!.map(f=>f.id),[target,drawn]);assert.equal(p.avatarFrame,drawn);
 frameSwap(s,owner(s),{playerId:'p1',from:target,to:drawn},at);assert.deepEqual(p.avatarFrames!.map(f=>f.id),[drawn]);
 frameSwap(s,owner(s),{playerId:'p1',from:drawn,to:third},at);assert.deepEqual(p.avatarFrames!.map(f=>f.id),[third]);
});

test('海神三叉戟 upgrades to 沧溟神戟 for 150 coins: the old frame is replaced in place and the new one is worn',()=>{
 const up=frameUpgradeFor('sea-trident')!;assert.deepEqual(up,{to:'abyss-trident',name:'沧溟神戟',price:150});
 assert.equal(frameUpgradeFor('ink-feather'),undefined);assert.equal(frameBase('abyss-trident'),'sea-trident');assert.equal(frameBase('sea-trident'),'sea-trident');
 assert.ok(!framesInBox('classic').some(f=>f.id==='abyss-trident'),'the upgrade is never in a blind box');
 const s=funded(up.price*2),p=s.players.find(p=>p.id==='p1')!;
 const upgrade=(frameId:string,requestId:string=crypto.randomUUID(),expectedPrice=up.price)=>frameUpgrade(s,member(s),{frameId,expectedPrice,requestId},at);
 assert.throws(()=>upgrade('sea-trident'),/还没有/);
 p.avatarFrames=[{id:'ink-feather',at:1,requestId:'r1'},{id:'sea-trident',at:2,requestId:'r2'},{id:'moon-mountain',at:3,requestId:'r3'}];p.avatarFrame='ink-feather';
 assert.throws(()=>upgrade('ink-feather'),/没有升级款/);
 assert.throws(()=>upgrade('sea-trident',crypto.randomUUID(),up.price+1),/409/);
 assert.throws(()=>frameUpgrade(s,owner(s),{frameId:'sea-trident',expectedPrice:up.price,requestId:crypto.randomUUID()},at),/还没有|正式球友/,"nobody upgrades another member's frame");
 const requestId=crypto.randomUUID();
 apply(s,member(s),'frameUpgrade',{frameId:'sea-trident',expectedPrice:up.price,requestId},at);
 assert.deepEqual(p.avatarFrames!.map(f=>f.id),['ink-feather','abyss-trident','moon-mountain']);assert.equal(wornFrame(p),'abyss-trident');
 assert.equal(treasureBalance(s,'p1'),up.price);
 const spend=s.treasureLedger.at(-1)!;assert.equal(spend.kind,'redeem');assert.equal(spend.delta,-up.price);assert.equal(spend.reason,'灵环升级：「海神三叉戟」升级为「沧溟神戟」');
 assert.deepEqual(s.audits.at(-1)!.changes,{playerId:'p1',from:'sea-trident',to:'abyss-trident',price:up.price});
 assert.equal(upgrade('sea-trident',requestId),'abyss-trident');assert.equal(treasureBalance(s,'p1'),up.price,'a resent upgrade is not charged twice');
 p.avatarFrames!.push({id:'sea-trident',at:4,requestId:'r4'});assert.throws(()=>upgrade('sea-trident'),/已经有/);
});

test('an upgrade needs enough coins, and holding 沧溟神戟 counts as holding 海神三叉戟 in the 常驻 box',()=>{
 const poor=funded(149),pp=poor.players.find(p=>p.id==='p1')!;pp.avatarFrames=[{id:'sea-trident',at:1,requestId:'r1'}];
 assert.throws(()=>frameUpgrade(poor,member(poor),{frameId:'sea-trident',expectedPrice:150,requestId:crypto.randomUUID()},at),/囊中羽币不足/);
 assert.deepEqual(pp.avatarFrames!.map(f=>f.id),['sea-trident']);
 const s=funded(frameBoxPrice*classic.length),p=s.players.find(p=>p.id==='p1')!;p.avatarFrames=[{id:'abyss-trident',at:1,requestId:'r1'}];
 const got=new Set<string>();for(let i=0;i<classic.length-1;i++)got.add(draw(s,()=>0.999)!);
 assert.ok(!got.has('sea-trident'),'the upgraded frame is never drawn again');assert.equal(got.size,classic.length-1);
 assert.throws(()=>draw(s),/已全部集齐/);
});

/** A roll that lands in the middle of the named odds entry. */
const rollFor=(match:(o:typeof frameDrawOdds[number])=>boolean)=>{let from=0;for(const o of frameDrawOdds){if(match(o))return (from+o.weight/2)/frameDrawTotalWeight;from+=o.weight}throw new Error('no such odds')};
const open=(s:State,roll:number,box:'classic'|'xmas'='classic',requestId:string=crypto.randomUUID())=>frameDraw(s,member(s),{box,expectedPrice:frameBoxes.find(b=>b.id===box)!.price,requestId},at,()=>roll)!;

test('the prize pool: gold is a frame, purple a talisman in the ring, and the coin tiers pay back a share of the price',()=>{
 assert.equal(frameDrawTotalWeight,1000);
 assert.deepEqual(frameDrawOdds.filter(o=>o.tier==='gold').map(o=>o.weight),[50],'a frame is 5%');
 assert.deepEqual(frameDrawOdds.filter(o=>o.tier==='none').map(o=>o.weight),[300],'空空如也 is 30%');
 assert.deepEqual(frameBoxes.map(b=>b.price),[30,30,30,30,30],'every box is 30 coins a draw');
 const s=funded(frameBoxPrice*4),p=s.players[1];
 const talisman=open(s,rollFor(o=>o.tier==='purple'&&o.talisman==='shield'));
 assert.equal(talisman.tier,'purple');assert.equal(talisman.talisman,'shield');assert.equal(p.avatarFrames,undefined,'no frame this time');
 assert.deepEqual(p.talismans?.map(t=>[t.kind,t.usedAt]),[['shield',undefined]],'the talisman waits in the ring, unused');
 assert.equal(s.treasureLedger.at(-1)!.reason,'机缘匣：开出金钟符');
 const blue=open(s,rollFor(o=>o.tier==='blue'));assert.equal(blue.coins,20);
 assert.equal(treasureBalance(s,'p1'),frameBoxPrice*2+20);
 const [spend,prize]=s.treasureLedger.slice(-2);
 assert.deepEqual([spend.kind,spend.delta,spend.reason],['redeem',-frameBoxPrice,'机缘匣：开出 20 羽币']);
 assert.deepEqual([prize.kind,prize.delta,prize.reason],['prize',20,'机缘匣奖励：20 羽币']);
 assert.deepEqual(['green','white'].map(tier=>framePrizeCoins(frameBoxPrice,(frameDrawOdds.find(o=>o.tier===tier) as {share:number}).share)),[10,5]);
 assert.deepEqual(['blue','green','white'].map(tier=>framePrizeCoins(100,(frameDrawOdds.find(o=>o.tier===tier) as {share:number}).share)),[65,35,15],'a 100-coin box pays back the same shares');
 const frame=open(s,rollFor(o=>o.tier==='gold'));assert.equal(frame.tier,'gold');assert.equal(p.avatarFrame,frame.frameId);
 assert.deepEqual(p.frameDraws?.map(d=>d.tier),['purple','blue','gold']);
 assert.deepEqual(s.audits.filter(a=>a.action==='frameDraw').map(a=>(a.changes as {tier:string}).tier),['purple','blue','gold']);
});

test('灵宠丹药 in the pool: 还魂丹 4%, 回春丹 6%, kept with the bought ones, past the buying limit too',()=>{
 assert.deepEqual(frameDrawOdds.filter(o=>'potion' in o).map(o=>[o.tier,(o as {potion:string}).potion,o.weight]),[['blue','revive',40],['green','heal',60]]);
 assert.deepEqual(frameDrawOdds.filter(o=>o.tier==='white').map(o=>o.weight),[50],'the 5-coin tier gave up the 10%');
 const s=funded(frameBoxPrice*3),p=s.players[1];
 const revive=open(s,rollFor(o=>'potion' in o&&o.potion==='revive'));
 assert.deepEqual([revive.tier,revive.potion,revive.coins],['blue','revive',undefined]);
 assert.deepEqual(p.pets?.potions,{revive:1},'a member with no pet yet keeps it too');
 assert.equal(s.treasureLedger.at(-1)!.reason,'机缘匣：开出还魂丹');assert.equal(treasureBalance(s,'p1'),frameBoxPrice*2,'no coin prize');
 p.pets!.potions={revive:1,heal:20};
 assert.equal(open(s,rollFor(o=>'potion' in o&&o.potion==='heal')).potion,'heal');assert.deepEqual(p.pets?.potions,{revive:1,heal:21});
 assert.deepEqual((s.audits.filter(a=>a.action==='frameDraw').at(-1)!.changes as {potion:string}).potion,'heal');
});

test('pity: after nine draws without a frame the tenth is a frame, then the count starts again, per box',()=>{
 assert.equal(frameDrawPity,10);
 const s=funded(frameBoxPrice*30),p=s.players[1],white=rollFor(o=>o.tier==='white');
 for(let i=0;i<9;i++)assert.equal(open(s,white).tier,'white');
 assert.equal(p.frameLuck?.classic,9);
 assert.equal(open(s,white,'xmas').tier,'white','another box keeps its own count');assert.equal(p.frameLuck?.xmas,1);
 const tenth=open(s,white);assert.equal(tenth.tier,'gold','the tenth draw is a frame whatever the roll');assert.ok(tenth.frameId);
 assert.equal(p.frameLuck?.classic,0);assert.equal(open(s,white).tier,'white');assert.equal(p.frameLuck?.classic,1);
 assert.equal(rollFramePrize(frameDrawPity-1,()=>0.99).tier,'gold');assert.equal(rollFramePrize(0,()=>0.99).tier,'none');
});

test('a resent draw returns the same prize without paying or charging again, and other members never see pity or draws',()=>{
 const s=funded(frameBoxPrice),requestId=crypto.randomUUID(),blue=rollFor(o=>o.tier==='blue');
 const first=open(s,blue,'classic',requestId),again=open(s,rollFor(o=>o.tier==='gold'),'classic',requestId);
 assert.deepEqual(again,first);assert.equal(treasureBalance(s,'p1'),20);assert.equal(s.players[1].frameDraws?.length,1);assert.equal(s.players[1].frameLuck?.classic,1);
 assert.equal(s.treasureLedger.filter(r=>r.kind==='prize').length,1);
 const kept=funded(frameBoxPrice*(frameDrawKeep+2));for(let i=0;i<frameDrawKeep+2;i++)open(kept,rollFor(o=>o.tier==='white'));
 assert.equal(kept.players[1].frameDraws?.length,frameDrawKeep,'only the latest draws are kept');
});

test('空空如也 gives nothing: no coins, no talisman, no frame, but the pity count still goes up',()=>{
 const s=funded(frameBoxPrice),p=s.players[1],ledger=s.treasureLedger.length;
 const empty=open(s,rollFor(o=>o.tier==='none'));
 assert.equal(empty.tier,'none');assert.equal(empty.coins,undefined);assert.equal(empty.talisman,undefined);assert.equal(empty.frameId,undefined);
 assert.equal(treasureBalance(s,'p1'),0);assert.equal(p.avatarFrames,undefined);assert.equal(p.talismans,undefined);
 assert.deepEqual(s.treasureLedger.slice(ledger).map(r=>[r.kind,r.delta,r.reason]),[['redeem',-frameBoxPrice,'机缘匣：空空如也']]);
 assert.equal(p.frameLuck?.classic,1);
 assert.deepEqual(p.frameEmpty,{count:1,at:[at]},'多谢惠顾 keeps its own count');
});

test('a talisman drawn from the 机缘匣 waits in the ring and is used like any other',()=>{
 const s=funded(frameBoxPrice),p=s.players[1];
 assert.equal(open(s,rollFor(o=>o.tier==='purple'&&o.talisman==='shield')).talisman,'shield');
 talismanUse(s,member(s),{kind:'shield'},at+1000);
 assert.equal(p.talismans?.[0].usedAt,at+1000);
});

/** Hands out the given rolls in order (the last one repeats). A rolled tier takes one roll; a frame pick takes one more;
 * the pity frame takes only the pick. */
const rolls=(...values:number[])=>{let i=0;return()=>values[Math.min(i++,values.length-1)]};
const ten=(s:State,random:()=>number,requestId:string=crypto.randomUUID(),box:'classic'|'xmas'|'zodiac'='classic',extra:Record<string,unknown>={})=>frameDrawBatch(s,member(s),{box,count:10,expectedPrice:frameBoxes.find(b=>b.id===box)!.price,requestId,...extra},at,random);

test('十连启匣 draws ten times in one command at ten times the price, each by the single-draw rules, and a resend charges nothing',()=>{
 const s=funded(frameBoxPrice*10),p=s.players[1],requestId=crypto.randomUUID(),white=rollFor(o=>o.tier==='white');
 const ledger=s.treasureLedger.length,got=ten(s,()=>white,requestId);
 assert.equal(got.length,10);
 assert.deepEqual(got.map(d=>d.requestId),Array.from({length:10},(_,i)=>frameDrawPartId(requestId,i)));
 assert.deepEqual(got.map(d=>d.requestId).slice(0,3),[requestId,requestId+':2',requestId+':3'],'the first draw keeps the request id, the rest add :2 … :10');
 assert.ok(got.every(d=>d.batch===requestId&&d.box==='classic'));
 assert.deepEqual(got.map(d=>d.tier),[...Array(9).fill('white'),'gold'],'nine misses, then the pity frame');
 const rows=s.treasureLedger.slice(ledger);
 assert.deepEqual(rows.filter(r=>r.kind==='redeem').map(r=>r.delta),Array(10).fill(-frameBoxPrice),'ten charges at the box price, no discount');
 assert.deepEqual(rows.filter(r=>r.kind==='prize').map(r=>r.delta),Array(9).fill(5));
 assert.equal(new Set(rows.map(r=>r.requestId)).size,rows.length,'every ledger row has its own request id');
 assert.equal(rows[0].reason,'机缘匣（十连 1/10）：开出 5 羽币');assert.ok(rows.at(-1)!.reason.startsWith('机缘匣（十连 10/10）：抽中「'));
 assert.equal(treasureBalance(s,'p1'),45);
 assert.equal(p.frameDraws?.length,10);assert.equal(p.frameLuck?.classic,0);assert.equal(p.avatarFrame,got[9].frameId);
 assert.equal(s.audits.filter(a=>a.action==='frameDraw').length,10);
 // The same request again: the same ten, nothing charged, paid or drawn.
 const audits=s.audits.length,again=ten(s,()=>rollFor(o=>o.tier==='gold'),requestId);
 assert.deepEqual(again,got);assert.equal(treasureBalance(s,'p1'),45);assert.equal(s.treasureLedger.length,ledger+19);assert.equal(p.frameDraws?.length,10);assert.equal(s.audits.length,audits);
 assert.deepEqual(frameDraw(s,member(s),{count:10,expectedPrice:frameBoxPrice,requestId},at),got[9],'frameDraw answers with the last of the ten');
});

test('十连 keeps the pity count running from where it was, and a full ten always holds a frame',()=>{
 const s=funded(frameBoxPrice*20),p=s.players[1],white=rollFor(o=>o.tier==='white');
 p.frameLuck={classic:6};
 const got=ten(s,()=>white);
 assert.deepEqual(got.map(d=>d.tier),['white','white','white','gold','white','white','white','white','white','white'],'three more misses, the pity frame, then counting again');
 assert.equal(p.frameLuck?.classic,6);
 // From any count, ten draws reach the pity frame.
 for(let luck=0;luck<frameDrawPity;luck++){const t=funded(frameBoxPrice*10);t.players[1].frameLuck={classic:luck};assert.ok(ten(t,()=>white).some(d=>d.tier==='gold'),'luck '+luck)}
 // The newest frame drawn is the one worn.
 const two=funded(frameBoxPrice*10),gold=rollFor(o=>o.tier==='gold');
 const both=ten(two,rolls(gold,0,...Array(8).fill(white),gold,0.99));
 assert.deepEqual(both.filter(d=>d.frameId).map(d=>d.frameId),[classic[0].id,classic.at(-1)!.id]);
 assert.equal(two.players[1].avatarFrame,classic.at(-1)!.id,'the last new frame is worn');assert.equal(two.players[1].avatarFrames?.length,2);
});

test('十连 stops when the box is complete and charges only the draws made',()=>{
 const s=funded(frameBoxPrice*10),p=s.players[1],xmas=framesInBox('xmas');
 p.avatarFrames=[{id:xmas[0].id,at,requestId:'fixture-a'}];
 const got=ten(s,()=>0,crypto.randomUUID(),'xmas');
 assert.deepEqual(got.map(d=>d.tier),['gold','gold'],'two frames left, two draws');
 assert.equal(treasureBalance(s,'p1'),frameBoxPrice*8,'only two draws are paid');
 assert.equal(s.treasureLedger.filter(r=>r.kind==='redeem').length,2);
 assert.deepEqual(new Set(ownedFrames(p)),new Set(xmas.map(f=>f.id)));
 assert.throws(()=>ten(s,()=>0,crypto.randomUUID(),'xmas'),/已全部集齐/);
});

test('十连 needs coins for all ten up front and never draws part of it for lack of coins',()=>{
 const s=funded(frameBoxPrice*10-1),p=s.players[1];
 assert.throws(()=>ten(s,()=>0),/囊中羽币不足：十连启匣需要 300 羽币，囊中只有 299 羽币/);
 assert.equal(treasureBalance(s,'p1'),frameBoxPrice*10-1);assert.equal(p.frameDraws,undefined);assert.equal(p.avatarFrames,undefined);
 assert.equal(open(s,rollFor(o=>o.tier==='none')).tier,'none','one draw is still possible');
 assert.throws(()=>frameDrawBatch(s,member(s),{count:5,expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at),'only 1 or 10');
});

test('older clients without count draw once, exactly as before',async()=>{
 const s=funded(frameBoxPrice*2),p=s.players[1],ledger=s.treasureLedger.length;
 const once=frameDrawBatch(s,member(s),{expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at,()=>rollFor(o=>o.tier==='green'&&'share' in o));
 assert.equal(once.length,1);assert.equal(once[0].batch,undefined);assert.equal(once[0].coins,10);
 assert.deepEqual(s.treasureLedger.slice(ledger).map(r=>[r.kind,r.delta,r.reason]),[['redeem',-frameBoxPrice,'机缘匣：开出 10 羽币'],['prize',10,'机缘匣奖励：10 羽币']]);
 assert.equal(frameDrawBatch(s,member(s),{count:1,expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at,()=>rollFor(o=>o.tier==='none')).length,1);
 assert.equal(p.frameDraws?.length,2);
 // Through the command path too.
 const rich=funded(frameBoxPrice*10);
 await apply(rich,member(rich),'frameDraw',{box:'zodiac',count:10,expectedPrice:frameBoxPrice,requestId:crypto.randomUUID()},at);
 assert.equal(rich.players[1].frameDraws?.length,10);assert.equal(rich.treasureLedger.filter(r=>r.kind==='redeem').length,10);
 assert.ok(rich.players[1].frameDraws!.some(d=>d.tier==='gold'));
});
