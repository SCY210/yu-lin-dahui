import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {realmLedger} from '../lib/domain/realm-rating';
import {doublesQuarterlyLeaderboard} from '../lib/domain/ranking';
import {activeAvatarStreaks} from '../lib/domain/season-points';
import {apply} from '../lib/domain/commands';
import {treasureBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {activeTalismans,talismanBuy,talismanCatalog,talismanEffects,talismanNotForSale,talismanSettings,talismanUse,updateTalismanSettings,type TalismanKind} from '../lib/domain/talismans';
import {appendTreasureLedger} from '../lib/domain/treasure-ledger';
import {pointsBreakdown} from '../lib/client/ranking-breakdown';
import {projectClubState} from '../lib/club-view';
import {coinEpoch,coinEvent,coinFixture,coinMatch} from './helpers/automatic-coins-fixture';

const now=Date.parse('2027-01-01T00:00:00Z'),hour=3600000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C','D']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:'member',playerId:id})}
 return s;
}
function match(id:string,start:string,won=true):Match{
 const at=Date.parse(start);
 return {id,eventId:'event-'+id,roundId:'round-'+id,courtId:'court',a:['A','B'],b:['C','D'],status:'complete',start:at,end:at+60000,scoreA:won?21:10,scoreB:won?10:21,games:[{a:won?21:10,b:won?10:21}],monthly:true,elo:true,locked:false,enteredBy:'A'};
}
/** Player A used a talisman of this kind at this time. */
function used(s:State,kind:TalismanKind,at:string,playerId='A'){
 const p=s.players.find(p=>p.id===playerId)!,usedAt=Date.parse(at);
 p.talismans=[...(p.talismans??[]),{id:kind+'-'+usedAt,kind,at:usedAt-hour,requestId:crypto.randomUUID(),usedAt}];
}
const row=(s:State,id='A')=>doublesQuarterlyLeaderboard(s,'2026-Q4',now).find(r=>r.playerId===id)!;
const sum=(r:ReturnType<typeof row>)=>pointsBreakdown(r).reduce((n,line)=>n+line.points,0);

test('the catalog holds the four talismans at their prices, and the owner can change prices and the quarterly limit',()=>{
 assert.deepEqual(talismanCatalog.map(t=>[t.id,t.name,t.price]),[['double','聚灵符',200],['shield','金钟符',60],['streak','续脉符',120],['proxy','替死符',100]]);
 const s=coinFixture();assert.deepEqual(talismanSettings(s),{prices:{double:200,shield:60,streak:120,proxy:100},perQuarter:3});
 assert.throws(()=>updateTalismanSettings(s,s.accounts[1],{prices:{double:1,shield:1,streak:1,proxy:1},perQuarter:1},coinEpoch),/只有宗主/);
 updateTalismanSettings(s,s.accounts[0],{prices:{double:250,shield:60,streak:120,proxy:100},perQuarter:2},coinEpoch);
 assert.equal(talismanSettings(s).prices.double,250);assert.equal(talismanSettings(s).perQuarter,2);
});

test('聚灵符 doubles the wins of games that start within two hours of its use, and nothing else',()=>{
 const s=fixture();used(s,'double','2026-10-01T11:00:00Z');
 s.matches.push(match('before','2026-10-01T10:30:00Z'),match('win','2026-10-01T12:00:00Z'),match('loss','2026-10-01T12:30:00Z',false),match('late','2026-10-01T13:00:00Z'));
 const a=row(s);
 // before: 3; win: (3 + 1 streak) × 2 = 8; loss: −1; late (outside the window): 3.
 assert.deepEqual([a.points,a.talismanDoublePoints,a.streakPoints,a.wins,a.losses],[13,4,1,3,1]);
 assert.equal(sum(a),a.points,'the breakdown adds up, with its own 聚灵符 line');
 assert.ok(pointsBreakdown(a).some(line=>line.label==='聚灵符翻倍'&&line.points===4));
 assert.equal(row(s,'B').points,3+4+-1+3,'the partner is not doubled');
});

test('金钟符 cancels the next lost game after its use and is then spent',()=>{
 const s=fixture();used(s,'shield','2026-10-01T11:00:00Z');
 s.matches.push(match('early-loss','2026-10-01T10:00:00Z',false),match('win','2026-10-01T12:00:00Z'),match('loss-1','2026-10-01T13:00:00Z',false),match('loss-2','2026-10-01T14:00:00Z',false));
 const a=row(s);assert.deepEqual([a.points,a.talismanShieldPoints],[-1+3+0+-1,1]);assert.equal(sum(a),a.points);
 const effects=talismanEffects(s,realmLedger(s,now).games,now);
 assert.deepEqual(activeTalismans(s.players[0],effects,now),[],'spent once it covered a loss');
 const waiting=fixture();used(waiting,'shield','2026-10-01T11:00:00Z');waiting.matches.push(match('win','2026-10-01T12:00:00Z'));
 assert.deepEqual(activeTalismans(waiting.players[0],talismanEffects(waiting,realmLedger(waiting,now).games,now),now).map(t=>t.kind),['shield'],'it waits for a loss');
});

test('续脉符 keeps a winning streak of two or more through one loss, without sparing its point',()=>{
 const s=fixture();
 s.matches.push(match('w1','2026-10-01T10:00:00Z'),match('w2','2026-10-01T10:30:00Z'),match('w3','2026-10-01T11:00:00Z'));
 used(s,'streak','2026-10-01T11:30:00Z');
 s.matches.push(match('loss','2026-10-01T12:00:00Z',false),match('w4','2026-10-01T12:30:00Z'));
 const a=row(s);
 // 3 + 4 + 5, −1, then the fourth win in a row: 3 + 3.
 assert.deepEqual([a.points,a.streakPoints],[17,6]);assert.equal(sum(a),a.points);
 const games=realmLedger(s,now).games,effects=talismanEffects(s,games,now),matches=new Map(s.matches.map(m=>[m.id,m]));
 assert.equal(activeAvatarStreaks(games,matches,'2026-Q4',effects.kept).get('A')!.winningStreak.doubles,4,'the avatar keeps its streak sign');
 assert.equal(activeAvatarStreaks(games,matches,'2026-Q4').get('A')!.winningStreak.doubles,1);
 const off=fixture();off.matches.push(match('w1','2026-10-01T10:00:00Z'));used(off,'streak','2026-10-01T10:30:00Z');off.matches.push(match('loss','2026-10-01T11:00:00Z',false));
 assert.deepEqual(activeTalismans(off.players[0],talismanEffects(off,realmLedger(off,now).games,now),now).map(t=>t.kind),['streak'],'a loss without a streak of two does not spend it');
});

test('替死符 gives back the penalty of the next failed bounty accepted after its use',()=>{
 const s=coinFixture(),e=coinEvent(s,'bounty-night');coinMatch(s,e,'m1');
 const record=(playerId:string,at:number)=>({playerId,kind:'unbeaten' as const,status:'accepted' as const,at,coins:25,points:12,penalty:10});
 e.bounties=[record('p2',e.start+1000),record('p3',e.start+1000)];
 used(s,'proxy',new Date(e.start).toISOString(),'p2');used(s,'proxy',new Date(e.start+2000).toISOString(),'p3');
 const at=e.end+hour,rows=doublesQuarterlyLeaderboard(s,'2035-Q1',at),p2=rows.find(r=>r.playerId==='p2')!,p3=rows.find(r=>r.playerId==='p3')!;
 assert.deepEqual([p2.bountyLostPoints,p2.talismanProxyPoints,p2.bountyPoints],[-10,10,0]);assert.equal(sum(p2),p2.points);
 assert.deepEqual([p3.bountyLostPoints,p3.talismanProxyPoints],[-10,0],'a bounty accepted before the talisman is not covered');
});

/** A talisman waiting in the ring, as a 机缘匣 draw (or a purchase before 2026-12-10) left it. */
function hold(s:State,kind:TalismanKind,at:number,playerId='p1'){
 const p=s.players.find(p=>p.id===playerId)!;
 p.talismans=[...(p.talismans??[]),{id:crypto.randomUUID(),kind,at,requestId:crypto.randomUUID()}];
}

test('talismans are no longer sold: talismanBuy is refused and charges nothing, while held ones stay usable within the quarterly limit',async()=>{
 const s=coinFixture(),member=s.accounts[1],t0=coinEpoch;
 treasureGrant(s,s.accounts[0],{playerId:'p1',amount:1000,reason:'Fictional grant',requestId:crypto.randomUUID()},t0);
 const ledger=s.treasureLedger.length;
 assert.throws(()=>talismanBuy(s,member,{kind:'double',expectedPrice:200,requestId:crypto.randomUUID()}),new RegExp(talismanNotForSale));
 assert.equal(talismanNotForSale,'灵符只能从机缘匣抽到，宝阁不再出售');
 await assert.rejects(async()=>apply(s,member,'talismanBuy',{kind:'shield',expectedPrice:60,requestId:crypto.randomUUID()},t0),/灵符只能从机缘匣抽到/,'an old client cannot buy either');
 assert.equal(treasureBalance(s,'p1'),1000);assert.equal(s.treasureLedger.length,ledger);assert.equal(s.players[1].talismans,undefined);
 // A purchase made before the stop: its resend still answers with the same talisman and is never charged again.
 const requestId=crypto.randomUUID();
 appendTreasureLedger(s,{playerId:'p1',delta:-200,kind:'redeem',reason:'灵符：聚灵符',actor:member.id,at:t0,requestId});
 s.players[1].talismans=[{id:'bought-before',kind:'double',at:t0,requestId}];
 assert.equal(talismanBuy(s,member,{kind:'double',expectedPrice:200,requestId})?.id,'bought-before');
 assert.equal(treasureBalance(s,'p1'),800);assert.equal(s.players[1].talismans.length,1);
 // Held talismans are used as before: one at a time, at most the quarterly limit.
 hold(s,'double',t0);
 assert.throws(()=>talismanUse(s,member,{kind:'shield'},t0),/储物戒里没有/);
 talismanUse(s,member,{kind:'double'},t0);
 assert.throws(()=>talismanUse(s,member,{kind:'double'},t0+hour),/还在生效中/);
 await apply(s,member,'talismanUse',{kind:'double'},t0+2*hour);
 assert.equal(s.players[1].talismans!.filter(t=>t.usedAt!==undefined).length,2);
 // The owner sets only the quarterly limit now; the prices are left as they were.
 updateTalismanSettings(s,s.accounts[0],{perQuarter:2},t0);
 assert.deepEqual(talismanSettings(s),{prices:Object.fromEntries(talismanCatalog.map(t=>[t.id,t.price])),perQuarter:2});
 hold(s,'double',t0);
 assert.throws(()=>talismanUse(s,member,{kind:'double'},t0+5*hour),/已用满 2 张/);
 // An older settings form still sends prices; they are kept but charge nothing, and a later save without them keeps them.
 updateTalismanSettings(s,s.accounts[0],{prices:{double:250,shield:60,streak:120,proxy:100},perQuarter:3},t0);
 updateTalismanSettings(s,s.accounts[0],{perQuarter:3},t0);assert.equal(talismanSettings(s).prices.double,250);
 assert.throws(()=>talismanBuy(s,member,{kind:'double',expectedPrice:250,requestId:crypto.randomUUID()}),/灵符只能从机缘匣抽到/);
 assert.throws(()=>updateTalismanSettings(s,member,{perQuarter:5},t0),/403/);
 const off=coinFixture();off.players[1].enabled=false;assert.throws(()=>talismanBuy(off,off.accounts[1],{kind:'shield',expectedPrice:60,requestId:crypto.randomUUID()}),/正式球友/);
});

test('everyone sees which talismans are in force; only the member sees what they hold',()=>{
 const s=coinFixture(),t0=coinEpoch;
 treasureGrant(s,s.accounts[0],{playerId:'p1',amount:1000,reason:'Fictional grant',requestId:crypto.randomUUID()},t0);
 hold(s,'double',t0);hold(s,'shield',t0);
 talismanUse(s,s.accounts[1],{kind:'double'},t0);
 const other=projectClubState(structuredClone(s),s.accounts[2],'2035-01',2035,t0+hour),p1=other.players.find(p=>p.id==='p1')!;
 assert.deepEqual(p1.activeTalismans,[{kind:'double',usedAt:t0,until:t0+2*hour}]);
 assert.equal('talismans' in p1,false,'holdings never leave the member');
 assert.equal(other.treasureShop.talismans.items.find(t=>t.kind==='shield')!.held,0);
 const own=projectClubState(structuredClone(s),s.accounts[1],'2035-01',2035,t0+hour).treasureShop.talismans;
 assert.deepEqual(own.items.map(t=>[t.kind,t.held,t.used,!!t.active]),[['double',0,1,true],['shield',1,0,false],['streak',0,0,false],['proxy',0,0,false]]);
 assert.equal(projectClubState(structuredClone(s),s.accounts[2],'2035-01',2035,t0+3*hour).players.find(p=>p.id==='p1')!.activeTalismans,undefined,'the seal goes out with the window');
});
