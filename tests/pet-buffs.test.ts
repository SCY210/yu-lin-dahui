import test from 'node:test';
import assert from 'node:assert/strict';
import {activateAutomaticCoins,reconcileAutomaticCoins} from '../lib/domain/automatic-coins';
import {realmLedger} from '../lib/domain/realm-rating';
import {scoreSeasonGames,seasonGameScope} from '../lib/domain/season-points';
import {talismanEffects} from '../lib/domain/talismans';
import {bondPairs} from '../lib/domain/bonds';
import {carriedAt,madridWeek,shanhaiBonus,talentAt} from '../lib/domain/pet-buffs';
import {pointsBreakdown} from '../lib/client/ranking-breakdown';
import type {PetKind} from '../lib/domain/pet-catalog';
import type {Event,State} from '../lib/domain/types';
import {coinEpoch as at,coinEvent,coinFixture,coinMatch,coinSignup} from './helpers/automatic-coins-fixture';

const hour=3600000;
/** A pet carried since long before the activities, grown (and ascended) as asked. */
function give(s:State,playerId:string,kind:PetKind,stage:'baby'|'adult'|'ascend'){
 const p=s.players.find(x=>x.id===playerId)!,t=at-30*24*hour;
 p.pets={items:[{id:playerId+'-pet',kind,at:t,source:'draw',affinity:0,hatchedAt:t,...(stage!=='baby'?{grownAt:t}:{}),...(stage==='ascend'?{ascendedAt:t}:{})}],carry:[{petId:playerId+'-pet',at:t}]};
}
/** One activity for p0–p3; `results` are p0's games in order (true = p0 and p1 win). */
function activity(s:State,id:string,end:number,results:boolean[]){
 const e=coinEvent(s,id,end);for(const p of ['p0','p1','p2','p3'])coinSignup(s,e,p);
 results.forEach((won,i)=>{const start=e.start+60000+i*600000;coinMatch(s,e,id+'-m'+i,{start,end:start+300000,scoreA:won?21:15,scoreB:won?15:21,games:[{a:won?21:15,b:won?15:21}]})});
 return e;
}
const petCoins=(s:State,playerId='p0')=>s.treasureRewardClaims.filter(r=>r.playerId===playerId&&r.source==='pet'&&r.amount>0).map(r=>[JSON.parse(r.id)[0],r.eventId,r.amount]);
function season(s:State,playerId='p0'){
 const now=at+48*hour,ledger=realmLedger(s,now),matches=new Map(s.matches.map(m=>[m.id,m]));
 const effects=talismanEffects(s,ledger.games,now);
 return {effects,rows:scoreSeasonGames(ledger.byPlayer.get(playerId)??[],g=>seasonGameScope(g,matches.get(g.matchId)!),()=>1,effects)};
}

test('马德里切换夏令时和冬令时的周末，仍在当地周一零点换周',()=>{
 for(const boundary of ['2026-03-29T22:00:00Z','2026-10-25T23:00:00Z']){
  const monday=Date.parse(boundary);
  assert.equal(madridWeek(monday),madridWeek(monday-1)+1);
  assert.equal(madridWeek(monday-1),madridWeek(monday-48*3600000));
 }
});

test('only a hatched pet carried when the activity starts counts, with the stage it had then',()=>{
 const s=coinFixture();give(s,'p0','fire','adult');
 const h=s.players[0].pets!,pet=h.items[0];
 assert.equal(carriedAt(h,pet.at-1),undefined,'not carried yet');
 assert.deepEqual(talentAt(h,at),{kind:'fire',stage:'adult',value:1});
 pet.grownAt=at+1;assert.equal(talentAt(h,at),undefined,'a baby has no talent yet');assert.equal(carriedAt(h,at)?.stage,'baby');
 delete pet.hatchedAt;assert.equal(carriedAt(h,at),undefined,'an egg gives nothing');
 assert.equal(madridWeek(Date.parse('2035-01-07T23:30:00Z')),madridWeek(Date.parse('2035-01-01T00:30:00Z'))+1,'weeks run Monday to Sunday in Madrid');
});

test('绯焰只算每场首胜，每周至多三场，幼崽不发放',()=>{
 for(const [stage,value] of [['baby',0],['adult',1],['ascend',2]] as const){
  const s=coinFixture();give(s,'p0','feiyue',stage);activateAutomaticCoins(s,at-hour);
  for(let i=0;i<5;i++)activity(s,'e'+i,at+(i+1)*2*hour,i?[false,true,true]:[false,false]);
  reconcileAutomaticCoins(s,at+12*hour);
  assert.deepEqual(petCoins(s).filter(r=>r[0]==='pet_talent').map(r=>[r[1],r[2]]),value?[['e1',value],['e2',value],['e3',value]]:[]);
 }
});

test('companion coins for taking part, and 燃心 pays the first win of at most three activities a week',()=>{
 const s=coinFixture();give(s,'p0','fire','adult');give(s,'p2','water','baby');activateAutomaticCoins(s,at-hour);
 for(let i=0;i<4;i++)activity(s,'e'+i,at+(i+1)*2*hour,[false,true,true]);
 reconcileAutomaticCoins(s,at+12*hour);
 const mine=petCoins(s);
 assert.deepEqual(mine.filter(r=>r[0]==='pet_companion').map(r=>r[2]),[2,2,2,2],'an adult adds 2 coins to every activity');
 assert.deepEqual(mine.filter(r=>r[0]==='pet_talent').map(r=>[r[1],r[2]]),[['e0',1],['e1',1],['e2',1]],'the fourth activity of the week gets no 燃心');
 assert.deepEqual(petCoins(s,'p2').map(r=>r[0]),['pet_companion','pet_companion','pet_companion','pet_companion'],'a baby has only the companion coin');
 assert.equal(petCoins(s,'p1').length,0,'no pet, no buff');
 assert.ok(s.treasureLedger.some(r=>r.playerId==='p0'&&r.reason.includes('灵宠加成')));
});

test('山海八兽各自判定球局，每场至多一次，每周至多两场，重复结算不重发',()=>{
 const win={won:true,margin:6,team:1000,opponent:1050},loss={...win,won:false,margin:-6},close={...win,margin:2};
 const games={qinglong:[win,win],zhuque:[win,loss,win],zhulong:[win,win],qiongqi:[win],taowu:[loss,loss,loss,win],taotie:[win,win],xiezhi:[close],pixiu:[win,close]};
 for(const [kind,list] of Object.entries(games)){
  assert.ok(shanhaiBonus(kind as PetKind,list),kind);
  assert.equal(shanhaiBonus(kind as PetKind,[loss,{...win,opponent:995}]),false,kind);
 }
 assert.equal(shanhaiBonus('pixiu',[win,win]),false);assert.equal(shanhaiBonus('zhulong',[win,loss,win]),false);
 for(const stage of ['baby','adult','ascend'] as const){
  const s=coinFixture();give(s,'p0','qinglong',stage);activateAutomaticCoins(s,at-hour);
  for(let i=0;i<4;i++)activity(s,'t'+i,at+(i+1)*2*hour,[true,true,true,true]);
  reconcileAutomaticCoins(s,at+12*hour);reconcileAutomaticCoins(s,at+13*hour);
  assert.deepEqual(petCoins(s).filter(r=>r[0]==='pet_talent').map(r=>r[2]),stage==='baby'?[]:stage==='adult'?[1,1]:[2,2]);
 }
});

test('山海三灵按各自胜负条件结算，合拍每场至多三次',()=>{
 const s=coinFixture();give(s,'p0','dijiang','ascend');give(s,'p1','bifang','adult');give(s,'p2','fuzhu','ascend');
 activateAutomaticCoins(s,at-hour);
 activity(s,'music',at+2*hour,[true,true,true,true,true,true]);
 reconcileAutomaticCoins(s,at+12*hour);
 for(const [id,amount] of [['p0',6],['p1',1],['p2',2]] as const){
  assert.deepEqual(petCoins(s,id).filter(r=>r[0]==='pet_talent').map(r=>r[2]),[amount]);
 }
});

test('顺风 pays each win after two in a row, three times an activity; 雷霆 and 涅槃 follow their own rules',()=>{
 const s=coinFixture();give(s,'p0','qing','ascend');give(s,'p1','dragon','adult');give(s,'p2','phoenix','adult');activateAutomaticCoins(s,at-hour);
 // p0/p1 win six in a row, then lose twice and win: p2/p3 lose six, win twice, lose once.
 activity(s,'run',at+2*hour,[true,true,true,true,true,true,false,false,true]);
 reconcileAutomaticCoins(s,at+12*hour);
 assert.deepEqual(petCoins(s).filter(r=>r[0]==='pet_talent').map(r=>r[2]),[6],'an ascended 青羽灵雀: three wins × 2 coins');
 assert.deepEqual(petCoins(s,'p1').filter(r=>r[0]==='pet_talent').map(r=>r[2]),[4],'雷霆 once for three or more wins');
 assert.deepEqual(petCoins(s,'p2').filter(r=>r[0]==='pet_talent').map(r=>r[2]),[4],'涅槃 for the win after two losses');
});

test('虎威 pays wins by 5 or more points, at most three times an activity, 镇岳 an activity of six games, 扶摇 two wins straight after a loss',()=>{
 const s=coinFixture();give(s,'p0','tiger','adult');give(s,'p1','turtle','ascend');give(s,'p2','kun','adult');give(s,'p3','kun','ascend');activateAutomaticCoins(s,at-hour);
 const e=coinEvent(s,'t',at+2*hour);for(const p of ['p0','p1','p2','p3'])coinSignup(s,e,p);
 // p0/p1 against p2/p3: won by 5 and by 2, lost twice, won by 6 and by 4
 [[21,16],[21,19],[15,21],[19,21],[21,15],[21,17]].forEach(([a,b],i)=>{const start=e.start+60000+i*600000;coinMatch(s,e,'t-m'+i,{start,end:start+300000,scoreA:a,scoreB:b,games:[{a,b}]})});
 reconcileAutomaticCoins(s,at+12*hour);
 const talent=(p:string)=>petCoins(s,p).filter(r=>r[0]==='pet_talent').map(r=>r[2]);
 assert.deepEqual(talent('p0'),[4],'虎威: only the wins by 5 and by 6 count, × 2');
 assert.deepEqual(talent('p1'),[6],'镇岳: six games, an ascended one gives 6');
 assert.deepEqual(talent('p2'),[4],'扶摇: lost the second game, then won the next two');
 assert.deepEqual(talent('p3'),[7]);
 const quiet=coinFixture();give(quiet,'p2','kun','adult');give(quiet,'p1','turtle','adult');activateAutomaticCoins(quiet,at-hour);
 activity(quiet,'q',at+2*hour,[false,false,true,true,true]);   // p2 wins twice, then loses three
 reconcileAutomaticCoins(quiet,at+12*hour);
 assert.deepEqual(petCoins(quiet,'p2').filter(r=>r[0]==='pet_talent'),[],'扶摇 needs a loss before the two wins');
 assert.deepEqual(petCoins(quiet,'p1').filter(r=>r[0]==='pet_talent'),[],'镇岳 needs six games');
});

test('再生 keeps the winning streak through one loss an activity, from three wins when grown and two when ascended',()=>{
 const s=coinFixture();give(s,'p0','axolotl','adult');
 activity(s,'a',at+2*hour,[true,true,true,false,true,false,true]);
 const {effects,rows}=season(s);
 assert.equal(effects.revived.size,1);
 assert.deepEqual(rows.map(r=>r.consecutiveWins),[1,2,3,3,4,0,1],'the first loss keeps the run, the second breaks it');
 assert.deepEqual(rows.map(r=>r.points),[3,4,5,-1,6,-1,3],'the loss still costs its point');
 const early=coinFixture();give(early,'p0','axolotl','adult');activity(early,'b',at+2*hour,[true,true,false]);
 assert.equal(season(early).effects.revived.size,0,'a grown 樱冠六角 needs three wins');
 const ascended=coinFixture();give(ascended,'p0','axolotl','ascend');activity(ascended,'c',at+2*hour,[true,true,false,true]);
 assert.deepEqual(season(ascended).rows.map(r=>r.consecutiveWins),[1,2,2,3]);
});

test('潜伏 turns the first lost game of an activity into half a win (a whole one once ascended), and shows in the breakdown',()=>{
 const s=coinFixture();give(s,'p0','duck','adult');
 activity(s,'a',at+2*hour,[false,false]);activity(s,'b',at+6*hour,[true,false]);
 const {rows}=season(s);
 assert.deepEqual(rows.map(r=>r.points),[1.5,-1,4,1.5],'once in each activity (the win also gets the usual upset point)');
 assert.deepEqual(rows.map(r=>r.petLurkPoints),[2.5,0,0,2.5]);
 const lines=pointsBreakdown({points:5,wins:1,losses:3,petLurkPoints:5});
 assert.ok(lines.some(l=>l.label==='潜伏加分'&&l.points===5));assert.ok(!lines.some(l=>l.label==='其他调整'));
 const ascended=coinFixture();give(ascended,'p0','duck','ascend');activity(ascended,'a',at+2*hour,[false]);
 assert.deepEqual(season(ascended).rows.map(r=>r.points),[3]);
});

test('月华 adds half a win (a whole one once ascended) to the first game won after a loss in an activity',()=>{
 const play=(stage:'baby'|'adult')=>{const s=coinFixture();give(s,'p0','moon',stage);
  activity(s,'a',at+2*hour,[true,false,true,true]);activity(s,'b',at+6*hour,[false,false,true]);activity(s,'c',at+10*hour,[true,true]);return season(s)};
 const {effects,rows}=play('adult'),plain=play('baby').rows;
 assert.deepEqual(rows.map(r=>r.petMoonPoints),[0,0,1.5,0,0,0,1.5,0,0],'once an activity, only after a loss, never without one');
 assert.equal(effects.moonlit.size,2);
 assert.deepEqual(rows.map(r=>r.points-r.petMoonPoints),plain.map(r=>r.points),'nothing else changes: no upset or streak bonus on top, and a loss still costs its point');
 const ascended=coinFixture();give(ascended,'p0','moon','ascend');activity(ascended,'a',at+2*hour,[false,true]);
 assert.deepEqual(season(ascended).rows.map(r=>r.petMoonPoints),[0,3]);
 assert.equal(play('baby').effects.moonlit.size,0,'a baby has no talent yet');
});

test('partners who both carry a pet gain 1 道缘 per game they win together, three times an activity',()=>{
 const s=coinFixture();activity(s,'a',at+2*hour,[true,true,true,true,false]);
 const pair=(st:State)=>bondPairs(st).find(p=>p.a==='p0'&&p.b==='p1')!.score;
 const plain=pair(s);
 give(s,'p0','qing','baby');assert.equal(pair(s),plain,'one pet is not enough');
 give(s,'p1','fire','baby');assert.equal(pair(s),plain+3,'four wins, capped at three');
 const late=structuredClone(s);late.players[1].pets!.carry=[{petId:'p1-pet',at:at+3*hour}];
 assert.equal(pair(late),plain,'carried only after the games');
});

test('a deleted activity pays no pet coins',()=>{
 const s=coinFixture();give(s,'p0','fire','adult');activateAutomaticCoins(s,at-hour);
 const e:Event=activity(s,'gone',at+2*hour,[true]);e.deletedAt=at+3*hour;
 reconcileAutomaticCoins(s,at+12*hour);
 assert.equal(petCoins(s).length,0);
});

test('斗法: a knocked-out pet sits its owner\'s next activity out, 战意 doubles the companion coin and adds a point a win',()=>{
 const s=coinFixture();give(s,'p0','fire','adult');give(s,'p2','water','adult');activateAutomaticCoins(s,at-hour);
 s.players[0].pets!.items[0].wounds=[{at:at+hour}];
 s.players[2].pets!.items[0].spirits=[at+hour];
 activity(s,'e0',at-hour/2,[true]);activity(s,'e1',at+3*hour,[true,false]);activity(s,'e2',at+6*hour,[true]);
 reconcileAutomaticCoins(s,at+12*hour);
 assert.deepEqual(petCoins(s).filter(r=>r[0]==='pet_companion').map(r=>r[1]),['e0','e2'],'nothing in the activity after the knock-out');
 assert.deepEqual(petCoins(s,'p2').filter(r=>r[0]==='pet_companion').map(r=>[r[1],r[2]]),[['e0',2],['e1',4],['e2',2]],'战意 doubles it once');
 // p2 is on the losing side when p0 wins: in e1 p2 wins the second game only
 const rows=season(s,'p2').rows;
 assert.deepEqual(rows.map(r=>r.petSpiritPoints),[0,0,1,0],'one point for the game won with 战意');
 const lines=pointsBreakdown({points:5,wins:1,losses:3,petSpiritPoints:1});
 assert.ok(lines.some(l=>l.label==='战意加分'&&l.points===1));
});

test('羁押 after the 缚灵索 was taken away (2026-12-13): a capture dated later does not take the pet, its owner keeps the coins',()=>{
 const run=(caught:boolean)=>{
  const s=coinFixture();give(s,'p0','fire','adult');give(s,'p2','water','baby');activateAutomaticCoins(s,at-hour);
  const pet=s.players[0].pets!.items[0];
  // a capture can no longer be carried by the captor (petCarry needs it held), so only the record is there
  if(caught)pet.captures=[{by:'p2',at:at+hour,until:at+hour+72*hour,lv:0,petId:'p2-pet',battleId:'b'}];
  activity(s,'e0',at+30*60000,[true]);activity(s,'e1',at+4*hour,[false]);activity(s,'e2',at+80*hour,[true]);
  reconcileAutomaticCoins(s,at+90*hour);
  return [petCoins(s),petCoins(s,'p2')];
 };
 const [owner,captor]=run(true),[ownerFree,captorFree]=run(false);
 assert.deepEqual(owner,ownerFree,'the owner gets every activity, as if nobody had caught it');
 assert.deepEqual(captor,captorFree,'the captor gets nothing from it');
 assert.ok(owner.some(r=>r[1]==='e1'),'the activity in what would have been the 3 days counts for its owner');
});


test('皮卡丘首胜与阿尔宙斯六局天赋沿用结算与每周上限，重读不重复发币',()=>{
 const s=coinFixture();give(s,'p0','pikachu','ascend');give(s,'p1','arceus','adult');activateAutomaticCoins(s,at-hour);
 for(let i=0;i<4;i++)activity(s,'gift'+i,at+(i+1)*3*hour,[false,true,false,true,false,true]);
 reconcileAutomaticCoins(s,at+18*hour);
 const talent=(id:string)=>petCoins(s,id).filter(r=>r[0]==='pet_talent').map(r=>r[2]);
 assert.deepEqual(talent('p0'),[2,2,2]);assert.deepEqual(talent('p1'),[4,4]);
 const before=structuredClone(s.treasureRewardClaims);reconcileAutomaticCoins(s,at+18*hour);assert.deepEqual(s.treasureRewardClaims,before);
 const quiet=coinFixture();give(quiet,'p0','pikachu','adult');give(quiet,'p1','arceus','ascend');activateAutomaticCoins(quiet,at-hour);
 activity(quiet,'short',at+2*hour,[false,false,false,false,false]);reconcileAutomaticCoins(quiet,at+12*hour);
 assert.equal(petCoins(quiet).filter(r=>r[0]==='pet_talent').length,0);assert.equal(petCoins(quiet,'p1').filter(r=>r[0]==='pet_talent').length,0);
});
