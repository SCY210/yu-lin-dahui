import test from 'node:test';
import assert from 'node:assert/strict';
import {bagCap,rareCaps,rareKeys,cropIds,crops,decos,defaultWorldRules,digLevelIds,digLevels,forageOf,fruitAffinity,gameIds,games,mapSize,marks,pillIds,pills,plotSpots,plotsMax,plotsStart,sellSeeds,sites,tierOf,worldAction,worldOnly,ways,worldRulesInput,zoneAt,zones,type WorldRecord,type WorldStatus} from '../lib/domain/pet-world';
import {batchLimit,feedLimit,worldGuide} from '../lib/domain/world-guide';
import {currentWorld,freshWorld,worldForage,worldClaim,worldGame,worldHarvest,worldMark,worldPlace,worldPlant,worldWater} from '../lib/domain/pet-world-play';
import {seededRandom} from '../lib/domain/pet-battle-rules';
import {digAround,digChord,digCount,digDeal,digFirstOpen,digFlag,digOpen,digScore} from '../lib/domain/pet-world-dig';

const hour=3600000,t0=Date.UTC(2035,2,25,10);
const withBag=(bag:WorldRecord['bag'],more:Partial<WorldRecord>={}):WorldRecord=>({...freshWorld(),bag,...more});

test('灵兽世界 rules: coins only buy common seeds, plots and decorations; nothing in the world is worth coins',()=>{
 assert.deepEqual([...sellSeeds].sort(),cropIds.filter(c=>!crops[c].rare).sort(),'every common seed is sold, no rare one');
 for(const c of cropIds)assert.equal(defaultWorldRules.seeds[c as keyof typeof defaultWorldRules.seeds]!==undefined,!crops[c].rare);
 assert.equal(plotsStart,6);assert.equal(plotsMax,12);assert.deepEqual(defaultWorldRules.plots,[300,600,1000,1500,2000,3000]);
 assert.deepEqual(defaultWorldRules.brew,{heal:14,revive:7,wisdom:14,regen:5,raid:5});assert.equal(defaultWorldRules.gamesPerDay,5);assert.equal(defaultWorldRules.fedPerDay,6);
 assert.deepEqual(Object.values(defaultWorldRules.deco).sort((a,b)=>a-b),[200,300,400,800,2000,5000]);
 // every recipe is made of herbs and minigame drops only
 for(const p of pillIds)for(const k of Object.keys(pills[p].recipe))assert.ok(!k.startsWith('s:'),p+' needs no seed');
 // nothing an action can carry is a coin amount going up: the only prices are what the member pays
 for(const a of ['sell','gift','give','trade'])assert.equal(worldAction.safeParse({action:a,requestId:crypto.randomUUID()}).success,false,a+' does not exist');
 for(const a of ['plant','water','harvest','forage','mark','game','place','pet'] as const)assert.ok(worldOnly(a),a+' touches only the world row');
 for(const a of ['buy','expand','deco','feed','brew','rules'] as const)assert.equal(worldOnly(a),false,a+' goes with the club transaction');
 assert.equal(worldRulesInput.safeParse({...defaultWorldRules,gamesPerDay:-1}).success,false);
});

test('灵兽世界 crops: fruit of the pet\'s own element is worth 1.5×, 同心果 has no element',()=>{
 assert.equal(fruitAffinity('zhuyan',['火']),12);assert.equal(fruitAffinity('zhuyan',['水']),8);assert.equal(fruitAffinity('zhuyan',['水','火']),12,'either element of a dual pet');
 assert.equal(fruitAffinity('tongxin',['火']),40);assert.equal(fruitAffinity('tongxin',[]),40);
 assert.equal(fruitAffinity('bibo',['圣灵']),12,'圣灵 likes every fruit');
 assert.equal(crops.zhuyan.grow,4*hour);assert.equal(crops.tongxin.grow,24*hour);assert.equal(crops.yuehua.grow,12*hour);
});

test('灵兽世界 map: fourteen places, every site, plot and landmark stands inside its place',()=>{
 assert.equal(Object.keys(zones).length,14);assert.deepEqual(Object.entries(zones).filter(([,z])=>z.locked).map(([k])=>k).sort(),['cave','mist']);
 for(const [id,s] of Object.entries(sites))assert.equal(zoneAt(s.x,s.y),s.zone,'site '+id);
 assert.equal(plotSpots.length,plotsMax);for(const p of plotSpots)assert.equal(zoneAt(p.x,p.y),'farm');
 assert.deepEqual(mapSize,{w:96,h:80});assert.equal(marks.length,33);for(const m of marks){assert.equal(zoneAt(m.x,m.y),m.zone,'mark '+m.id);assert.ok(m.x>0&&m.x<mapSize.w&&m.y>0&&m.y<mapSize.h)}
 assert.equal(new Set(marks.map(m=>m.id)).size,33);
 for(const z of Object.keys(zones)){const n=marks.filter(m=>m.zone===z).length;assert.ok(n>=2&&n<=4,z+' has two to four landmarks')}
 // zones do not overlap and every way between them touches two of them (or one and the open ground of a gap)
 const ids=Object.keys(zones) as (keyof typeof zones)[];
 for(const a of ids)for(const b of ids)if(a<b){const p=zones[a],q=zones[b];assert.ok(p.x1<=q.x0||q.x1<=p.x0||p.y1<=q.y0||q.y1<=p.y0,a+' and '+b+' do not overlap')}
 assert.equal(ways.length,19);
 for(const w of ways){const touch=ids.filter(z=>{const q=zones[z];return w.x0<=q.x1&&w.x1>=q.x0&&w.y0<=q.y1&&w.y1>=q.y0});assert.equal(touch.length,2,'a way joins two places: '+JSON.stringify(w))}
 assert.deepEqual(marks.filter(m=>m.unlock).map(m=>[m.zone,m.unlock]),[['bamboo','cave'],['cave','mist']]);
 for(const d of Object.values(decos))assert.equal(zoneAt(d.x,d.y),'farm');
});

test('灵兽世界 forage: sixteen spots a day, the same for one member all day, new the next day, two in 雾谷',()=>{
 const a=forageOf('2035-03-25','p1');
 assert.equal(a.length,16);assert.deepEqual(a,forageOf('2035-03-25','p1'));
 for(const z of ['creek','peak','ruins','grove','lake','frost'])assert.equal(a.filter(f=>f.zone===z).length,1,'one in '+z);
 assert.equal(a.filter(f=>f.zone==='maple').length,2);
 for(const f of a)assert.equal(zoneAt(f.x,f.y),f.zone,'forage point '+f.id+' lies in its place');
 assert.notDeepEqual(a.map(f=>[f.x,f.y]),forageOf('2035-03-26','p1').map(f=>[f.x,f.y]));
 assert.equal(a.filter(f=>f.zone==='mist').length,2);
 for(const f of a)assert.equal(zoneAt(f.x,f.y),f.zone);
 // each spot once a day; 雾谷 needs the pass
 let rec=freshWorld();const spot=a.find(f=>f.zone==='bamboo')!,r=seededRandom(11);
 ({rec}=worldForage(rec,'p1',spot.id,'r1',{day:'2035-03-25',now:t0},r));
 assert.ok(Object.values(rec.bag).reduce((x,y)=>x+(y??0),0)>0);
 assert.throws(()=>worldForage(rec,'p1',spot.id,'r2',{day:'2035-03-25',now:t0},r),/已经采过/);
 assert.throws(()=>worldForage(rec,'p1',a.find(f=>f.zone==='mist')!.id,'r3',{day:'2035-03-25',now:t0},r),/雾谷路引/);
 assert.throws(()=>worldForage(rec,'p1','nowhere-9','r4',{day:'2035-03-25',now:t0},r),/不在这里/);
 // the next day the list is empty again
 assert.deepEqual(currentWorld(rec,{day:'2035-03-26',week:1}).forage,{day:'2035-03-26',ids:[]});
});

test('灵兽世界 farm: growth by the clock, one watering a planting cuts a quarter of what is left, ripe crops wait, the bag caps at 99',()=>{
 let rec=withBag({'s:zhuyan':3,'s:tongxin':1});
 assert.throws(()=>worldPlant(rec,[6],'zhuyan','a',t0),/还没开垦/);
 assert.throws(()=>worldPlant(rec,[0,1,2,3],'zhuyan','a',t0),/种子不够/);
 ({rec}=worldPlant(rec,[0,1],'zhuyan','a',t0));
 assert.equal(rec.bag['s:zhuyan'],1);assert.equal(rec.plots[0]!.ready,t0+4*hour);
 assert.throws(()=>worldPlant(rec,[0],'zhuyan','b',t0),/已经种着/);
 assert.throws(()=>worldHarvest(rec,[0,1],'b',t0+hour),/还没有熟/);
 // watered two hours in: two hours left become one and a half
 ({rec}=worldWater(rec,[0],'c',t0+2*hour));
 assert.equal(rec.plots[0]!.ready,t0+3.5*hour);assert.equal(rec.plots[0]!.watered,true);assert.equal(rec.plots[1]!.ready,t0+4*hour);
 assert.throws(()=>worldWater(rec,[0],'d',t0+2*hour),/只能浇一次/);
 // a week later the fruit is still there
 const late=t0+7*24*hour,out=worldHarvest(rec,[0,1,2],'e',late),ev=out.ev;rec=out.rec;
 assert.deepEqual(ev.gains,{zhuyan:4});assert.equal(rec.bag.zhuyan,4);assert.equal(rec.plots[0],null);
 // a full bag leaves the crop in the ground
 rec=withBag({zhuyan:bagCap-1},{plots:[{crop:'zhuyan',at:t0,ready:t0+1},null,null,null,null,null]});
 assert.throws(()=>worldHarvest(rec,[0],'f',late),/已经有 99 个/);
 // rare crops give one
 rec=withBag({},{plots:[{crop:'tongxin',at:t0,ready:t0+1},null,null,null,null,null]});
 assert.equal(worldHarvest(rec,[0],'g',late).rec.bag.tongxin,1);
 // the log keeps the latest 20
 rec=withBag({'s:chizhi':60});for(let i=0;i<25;i++){({rec}=worldPlant(rec,[0],'chizhi','p'+i,t0));({rec}=worldHarvest(rec,[0],'h'+i,t0+10*hour))}
 assert.equal(rec.log.length,20);assert.equal(rec.log[0].id,'h24');
});

test('灵兽世界 landmarks: one reward each, the cave mouth opens 古洞, the cart opens 雾谷, all fifteen give the title once',()=>{
 let rec=freshWorld(),ev;
 const cart=marks.find(m=>m.unlock==='mist')!,mouth=marks.find(m=>m.unlock==='cave')!;
 assert.throws(()=>worldMark(rec,cart.id,'a',t0),/洞口/);
 ({rec,ev}=worldMark(rec,mouth.id,'b',t0));assert.equal(ev.unlocked,'cave');assert.deepEqual(rec.zones,['cave']);
 assert.throws(()=>worldMark(rec,mouth.id,'c',t0),/已经记进/);
 assert.throws(()=>worldMark(rec,marks.find(m=>m.zone==='mist')!.id,'d',t0),/雾谷路引/);
 ({rec,ev}=worldMark(rec,cart.id,'e',t0));assert.equal(ev.unlocked,'mist');
 let n=0;for(const m of marks)if(!rec.marks.includes(m.id)){({rec,ev}=worldMark(rec,m.id,'m'+n++,t0))}
 assert.equal(rec.marks.length,33);assert.match(ev.text,/山海行者/);
 for(const m of marks)for(const k of Object.keys(m.gain??{}))assert.ok(k in crops||k.startsWith('s:')||['fish','goldfish','dust','rainbow','stone','iron'].includes(k),'landmarks give items, never coins');
});

test('灵兽世界 minigames: scores out of range, impossible times and back-to-back rounds are refused; five rewarded rounds a day; prizes by tier',()=>{
 const r=seededRandom(12);let rec=freshWorld(),ev;
 for(const g of gameIds.filter(g=>g!=='dig')){assert.equal(tierOf(g,0),0);assert.equal(tierOf(g,games[g].tiers[0]),1);assert.equal(tierOf(g,games[g].tiers[2]),3);assert.equal(tierOf(g,games[g].max),3)}
 assert.throws(()=>worldGame(rec,defaultWorldRules,'fish',101,60000,'a',t0,r),/成绩不对/);
 assert.throws(()=>worldGame(rec,defaultWorldRules,'herb',30,24999,'a',t0,r),/成绩不对/);
 assert.throws(()=>worldGame(rec,defaultWorldRules,'dig',5,5000,'a',t0,r),/洞口/);
 ({rec,ev}=worldGame(rec,defaultWorldRules,'herb',30,30000,'a',t0,r));
 assert.equal(ev.tier,3);assert.equal(ev.rewarded,true);assert.ok(rec.bag.chizhi===2&&rec.bag.huanhun===2);
 assert.throws(()=>worldGame(rec,defaultWorldRules,'herb',30,30000,'b',t0+10000,r),/歇一下/);
 // a round below the first line gives nothing but still counts
 ({rec,ev}=worldGame(rec,defaultWorldRules,'herb',2,30000,'c',t0+60000,r));assert.equal(ev.tier,0);assert.equal(ev.gains,undefined);assert.equal(rec.games.n.herb,2);
 for(let i=0;i<3;i++)({rec,ev}=worldGame(rec,defaultWorldRules,'herb',30,30000,'d'+i,t0+(i+2)*60000,r));
 assert.equal(rec.games.n.herb,5);assert.equal(ev.rewarded,true);
 const bag=JSON.stringify(rec.bag);
 ({rec,ev}=worldGame(rec,defaultWorldRules,'herb',60,30000,'e',t0+10*60000,r));
 assert.equal(ev.rewarded,false);assert.equal(JSON.stringify(rec.bag),bag,'the sixth round is practice');assert.match(ev.text,/练手/);
 // the next day the count starts again
 assert.deepEqual(currentWorld(rec,{day:'2035-03-26',week:1}).games.n,{});
 // over many top rounds: only items, the rare seed and the pass stay rare, and a pass with 雾谷 already open becomes a 同心果 seed
 let passes=0,rare=0;const rounds=4000,rr=seededRandom(13);
 for(let i=0;i<rounds;i++){const out=worldGame({...freshWorld(),zones:['cave']},defaultWorldRules,'dig',12,10000,'x'+i,t0,rr,'deep');if(out.ev.unlocked==='mist')passes++;if(out.ev.gains?.['s:yuehua'])rare++;
  for(const k of Object.keys(out.ev.gains??{}))assert.ok(['stone','iron','s:yuehua'].includes(k),k)}
 assert.ok(passes>rounds*.06&&passes<rounds*.12,'pass about 9% in 深洞: '+passes);assert.ok(rare>rounds*.17&&rare<rounds*.28,'月华草 seed about 22% in 深洞: '+rare);
 for(let i=0;i<300;i++){const out=worldGame({...freshWorld(),zones:['cave','mist']},defaultWorldRules,'dig',12,10000,'y'+i,t0,rr,'deep');assert.equal(out.ev.unlocked,undefined);assert.deepEqual(out.rec.zones,['cave','mist'])}
});

test('灵兽世界 踏波 and 观星: the score must fit the time played, prizes are common things with a small rare chance, never coins',()=>{
 const r=seededRandom(21);let rec=freshWorld(),ev;
 assert.equal(sites.hop.game,'hop');assert.equal(sites.star.game,'star');assert.equal(games.hop.zone,'lake');assert.equal(games.star.zone,'frost');
 for(const g of ['hop','star'] as const){
  const i=games[g];assert.ok(i.perScoreMs&&i.perScoreMs>=200,'every point takes time');
  assert.throws(()=>worldGame(rec,defaultWorldRules,g,i.max+1,600000,'a',t0,r),/成绩不对/);
  assert.throws(()=>worldGame(rec,defaultWorldRules,g,1,i.minMs-1,'a',t0,r),/成绩不对/);
  assert.throws(()=>worldGame(rec,defaultWorldRules,g,i.max,i.max*i.perScoreMs!-1,'a',t0,r),/成绩不对/,'a score that fast cannot be played');
  assert.equal(worldAction.safeParse({action:'game',game:g,score:i.tiers[0],ms:i.minMs,requestId:crypto.randomUUID()}).success,true);
 }
 ({rec,ev}=worldGame(rec,defaultWorldRules,'hop',games.hop.tiers[2],30000,'h1',t0,()=>.99));
 assert.equal(ev.tier,3);assert.deepEqual(ev.gains,{'s:bibo':3,fish:1});
 ({rec,ev}=worldGame(rec,defaultWorldRules,'star',games.star.tiers[0],30000,'s1',t0,()=>.99));
 assert.equal(ev.tier,1);assert.deepEqual(ev.gains,{wudao:1});
 ({rec,ev}=worldGame(rec,defaultWorldRules,'star',games.star.tiers[2],30000,'s2',t0+60000,()=>.99));
 assert.deepEqual(ev.gains,{wudao:2,dust:1});
 // over many top rounds the rare seed stays rare, and nothing but bag items comes out
 let seeds=0;const rr=seededRandom(22);
 for(let i=0;i<2000;i++){const g=i%2?'hop':'star',out=worldGame(freshWorld(),defaultWorldRules,g,games[g].tiers[2],60000,'x'+i,t0,rr);
  for(const k of Object.keys(out.ev.gains??{}))assert.ok(['s:bibo','fish','wudao','dust','s:tongxin','s:yuehua'].includes(k),k);
  if(out.ev.gains?.['s:tongxin']||out.ev.gains?.['s:yuehua'])seeds++}
 assert.ok(seeds>120&&seeds<320,'about one top round in nine: '+seeds);
});

test('灵兽世界 rare things have a weekly ceiling: past it the common thing comes instead, and a new week starts the count again',()=>{
 assert.deepEqual([...rareKeys].sort(),['goldfish','iron','rainbow','s:tongxin','s:yuehua']);
 for(const k of rareKeys){assert.ok(rareCaps[k].cap>=4&&rareCaps[k].cap<=10);assert.ok(!rareKeys.includes(rareCaps[k].instead as never),'what comes instead is never rare')}
 // 秘洞 with every roll a hit: 玄铁 and 月华草种子 each round until the week's ceiling, then 灵石 and 还魂草
 let rec:WorldRecord={...freshWorld(),zones:['cave','mist']},ev;const d=digLevels.secret;
 let turn=0;const round=(i:number,day:string,week=7)=>{rec=currentWorld(rec,{day,week});({rec,ev}=worldGame(rec,defaultWorldRules,'dig',d.gems+d.bonus,d.winMs,'r'+day+i,t0+(turn++)*60000,()=>0,'secret'))};
 for(let i=0;i<5;i++)round(i,'2035-03-26');
 assert.deepEqual(rec.rare,{week:7,n:{iron:5,'s:yuehua':5,'s:tongxin':4}});assert.equal(rec.bag.iron,5);assert.equal(rec.bag['s:tongxin'],4);assert.equal(rec.bag.wudao,1,'the fifth 同心果 seed came as 悟道花');
 for(let i=0;i<5;i++)round(i,'2035-03-27');
 assert.equal(rec.bag.iron,rareCaps.iron.cap);assert.equal(rec.bag['s:yuehua'],rareCaps['s:yuehua'].cap);assert.equal(rec.bag['s:tongxin'],rareCaps['s:tongxin'].cap);
 assert.equal(rec.bag.stone,10*4+4,'four rounds past the ceiling gave 灵石 instead of 玄铁');assert.equal(rec.bag.huanhun??0,10-rareCaps['s:yuehua'].cap);assert.equal(rec.bag.wudao,6);
 // every weekly ceiling covers what the week's brewing can use, and no more than twice that
 const need:Record<string,number>={};for(const p of pillIds)for(const [k,n] of Object.entries(pills[p].recipe))need[k]=(need[k]??0)+n*defaultWorldRules.brew[p];
 assert.ok(rareCaps['s:yuehua'].cap>=need.yuehua&&rareCaps['s:yuehua'].cap<=need.yuehua*2);assert.ok(rareCaps.iron.cap>=need.iron&&rareCaps.goldfish.cap>=need.goldfish);
 assert.equal(ev!.gains?.iron,undefined);assert.equal(ev!.rewarded,true);
 // forage draws from the same weekly count
 const day='2035-03-28',spot=forageOf(day,'p1').find(f=>f.zone==='mist')!;
 rec=currentWorld(rec,{day,week:7});({rec,ev}=worldForage(rec,'p1',spot.id,'f1',{day,now:t0},()=>0));
 assert.equal(rec.bag['s:yuehua'],rareCaps['s:yuehua'].cap,'no rare seed from 雾谷 either');assert.equal(rec.bag['s:tongxin'],rareCaps['s:tongxin'].cap);assert.ok(ev!.gains&&!('s:yuehua' in ev!.gains)&&!('s:tongxin' in ev!.gains));
 // a new week: the count is gone, the bag stays
 rec=currentWorld(rec,{day:'2035-04-02',week:8});assert.equal(rec.rare,undefined);assert.equal(rec.bag.iron,rareCaps.iron.cap);
 round(0,'2035-04-02',8);assert.equal(rec.bag.iron,rareCaps.iron.cap+1);assert.deepEqual(rec.rare,{week:8,n:{iron:1,'s:yuehua':1,'s:tongxin':1}});
});

test('灵兽世界 decorations: only what was bought can be placed or put away',()=>{
 let rec=freshWorld();
 assert.throws(()=>worldPlace(rec,'pond',true,'a',t0),/先去杂货铺买/);
 rec={...rec,deco:{owned:['pond'],placed:[]}};
 ({rec}=worldPlace(rec,'pond',true,'b',t0));({rec}=worldPlace(rec,'pond',true,'c',t0));assert.deepEqual(rec.deco.placed,['pond']);
 ({rec}=worldPlace(rec,'pond',false,'d',t0));assert.deepEqual(rec.deco.placed,[]);assert.deepEqual(rec.deco.owned,['pond']);
});

test('灵兽世界 resets: the weekly brewing count on a new week, the daily feeding count on a new day; the farm and bag stay',()=>{
 const rec:WorldRecord={...withBag({zhuyan:5}),brew:{week:10,n:{heal:14}},fed:{day:'2035-03-25',n:{p:6}},forage:{day:'2035-03-25',ids:['bamboo-0']},games:{day:'2035-03-25',n:{fish:5},at:{fish:t0}}};
 const same=currentWorld(rec,{day:'2035-03-25',week:10});assert.deepEqual(same,rec);
 const next=currentWorld(rec,{day:'2035-03-26',week:10});assert.deepEqual(next.fed.n,{});assert.deepEqual(next.brew.n,{heal:14});assert.equal(next.bag.zhuyan,5);
 assert.deepEqual(currentWorld(rec,{day:'2035-03-30',week:11}).brew,{week:11,n:{}});
});

test('灵兽世界 挖宝 is minesweeper: the first dig is safe and opens an area, zeros cascade, flags and chording, treasure under safe cells',()=>{
 for(const level of digLevelIds){
  const info=digLevels[level],n=info.cols*info.rows;
  for(const [seed,first] of [[1,0],[2,n-1],[3,Math.floor(n/2)+3],[4,info.cols-1]] as const){
   const cells=digDeal(level,first,seededRandom(seed));
   assert.equal(cells.length,n);assert.equal(cells.filter(c=>c.trap).length,info.traps);assert.equal(cells.filter(c=>c.gem).length,info.gems);
   assert.ok(cells.every(c=>!(c.trap&&c.gem)),'treasure only under safe cells');
   for(const k of [first,...digAround(first,info)])assert.ok(!cells[k].trap,'no cave-in on or round the first dig');
   assert.equal(cells[first].near,0);
   cells.forEach((c,i)=>assert.equal(c.near,digAround(i,info).filter(k=>cells[k].trap).length));
   const opened=digOpen(cells,[first],info);
   assert.equal(opened.hit,-1);
   const open=opened.cells.filter(c=>c.open).length;
   assert.ok(open>=digFirstOpen(level)[0]&&open<=digFirstOpen(level)[1],level+' first dig opens '+open+' cells: an area, never most of the board');
   // the cascade stops at numbers: every open zero has all its neighbours open, no cave-in is open
   opened.cells.forEach((c,i)=>{if(c.open&&c.near===0)for(const k of digAround(i,info))assert.ok(opened.cells[k].open)});
   assert.ok(opened.cells.every(c=>!(c.open&&c.trap)));
   // opening every safe cell is a win with the bonus; a cave-in keeps what was found
   const all=digOpen(cells,cells.map((c,i)=>c.trap?-1:i).filter(i=>i>=0),info);
   assert.equal(all.hit,-1);assert.equal(digCount(all.cells).left,0);assert.equal(digScore(level,all.cells),info.gems+info.bonus);
   const trap=cells.findIndex(c=>c.trap),boom=digOpen(opened.cells,[trap],info);
   assert.equal(boom.hit,trap);assert.equal(digScore(level,boom.cells),digCount(opened.cells).gems);
  }
 }
 // flags: a flagged cell is not opened by a tap or by the cascade; chording needs as many flags as the number says
 const info=digLevels.shallow,cells=digDeal('shallow',27,seededRandom(9));
 let board=digOpen(cells,[27],info).cells;
 const num=board.findIndex((c,i)=>c.open&&c.near>0&&digAround(i,info).some(k=>!board[k].open&&!board[k].trap));
 assert.ok(num>=0);assert.equal(digChord(board,num,info),null,'no flags yet: nothing happens');
 for(const k of digAround(num,info))if(board[k].trap)board=digFlag(board,k);
 assert.equal(digCount(board).flags,board[num].near);
 const chord=digChord(board,num,info)!;assert.equal(chord.hit,-1);
 for(const k of digAround(num,info))assert.ok(chord.cells[k].open!==chord.cells[k].flag,'the rest round the number is open, the flags stay');
 const flagged=digFlag(board,board.findIndex(c=>!c.open&&!c.flag&&!c.trap)),at=flagged.findIndex((c,i)=>c.flag&&!board[i].flag);
 assert.equal(digOpen(flagged,[at],info).cells[at].open,false,'a flag guards its cell');
 assert.equal(digFlag(board,num),board,'an open cell takes no flag');
 // a wrong flag makes chording dig into the cave-in
 const safe=digAround(num,info).find(k=>!board[k].open&&!board[k].trap);
 if(safe!==undefined){let wrong=digOpen(cells,[27],info).cells;const traps=digAround(num,info).filter(k=>wrong[k].trap);wrong=digFlag(wrong,safe);for(const k of traps.slice(1))wrong=digFlag(wrong,k);
  assert.equal(digChord(wrong,num,info)!.hit,traps[0])}
});

test('灵兽世界 挖宝 settle: score bounds, times and prizes go by the cave; deeper caves pay better; still no coins',()=>{
 const open=():WorldRecord=>({...freshWorld(),zones:['cave']});
 // bounds: no more than treasure + bonus; more than the treasure only as a full clear, which takes time
 for(const level of digLevelIds){
  const d=digLevels[level],r=seededRandom(3);
  assert.throws(()=>worldGame(open(),defaultWorldRules,'dig',d.gems+d.bonus+1,60000,'a',t0,r,level),/成绩不对/);
  assert.throws(()=>worldGame(open(),defaultWorldRules,'dig',d.gems+1,60000,'a',t0,r,level),/成绩不对/,'between the treasure and a full clear there is nothing');
  assert.throws(()=>worldGame(open(),defaultWorldRules,'dig',d.gems+d.bonus,d.winMs-1,'a',t0,r,level),/成绩不对/);
  assert.throws(()=>worldGame(open(),defaultWorldRules,'dig',1,d.minMs-1,'a',t0,r,level),/成绩不对/);
  const {ev}=worldGame(open(),defaultWorldRules,'dig',d.gems+d.bonus,d.winMs,'a',t0,r,level);
  assert.equal(ev.tier,level==='shallow'?2:3,'the top tier needs a deeper cave');assert.match(ev.text,new RegExp(d.name));
  assert.equal(tierOf('dig',0,level),0);assert.equal(tierOf('dig',d.tiers[0],level),1);
 }
 assert.equal(worldGame(open(),defaultWorldRules,'dig',6,5000,'a',t0,seededRandom(1)).ev.tier,2,'no level means 浅洞');
 assert.equal(worldAction.safeParse({action:'game',game:'dig',score:3,ms:5000,level:'deep',requestId:crypto.randomUUID()}).success,true);
 assert.equal(worldAction.safeParse({action:'game',game:'dig',score:3,ms:5000,level:'abyss',requestId:crypto.randomUUID()}).success,false);
 // prizes: stone by tier; 玄铁, 月华草种子 and the pass come more often the deeper the cave. Never coins.
 const tally=(level:'shallow'|'deep'|'secret')=>{const d=digLevels[level],sum:Record<string,number>={};let pass=0;
  for(let i=0;i<400;i++){const {ev}=worldGame(open(),defaultWorldRules,'dig',d.gems+d.bonus,d.winMs,'a'+i,t0,seededRandom(100+i),level);
   for(const [k,n] of Object.entries(ev.gains??{})){assert.ok(['stone','iron','s:yuehua','s:tongxin'].includes(k),k);sum[k]=(sum[k]??0)+n}if(ev.unlocked)pass++}
  return {sum,pass}};
 const a=tally('shallow'),b=tally('deep'),c=tally('secret');
 assert.equal(a.sum.stone,800);assert.equal(b.sum.stone,1200);assert.equal(c.sum.stone,1600);
 assert.ok(a.sum.iron<b.sum.iron&&b.sum.iron<c.sum.iron,'more 玄铁 the deeper');
 assert.equal(a.sum['s:yuehua'],undefined);assert.ok(b.sum['s:yuehua']<c.sum['s:yuehua']);
 assert.equal(a.pass,0);assert.ok(b.pass<=c.pass&&c.pass>0);
});
test('采集满包不扣点，留在原处的材料固定到午夜，地标奖励不能丢',()=>{
 const day='2035-03-25',clock={day,now:t0},spot=forageOf(day,'p1').find(f=>f.zone==='bamboo')!;
 let rec=currentWorld(withBag({chizhi:98}),{day,week:0});
 let n=0;
 const draw=()=>n++?.91:.21;
 ({rec}=worldForage(rec,'p1',spot.id,'first',clock,draw));
 assert.equal(rec.bag.chizhi,98);assert.equal(rec.forage.ids.length,0);
 assert.deepEqual(rec.forage.held?.[spot.id],{chizhi:2});
 assert.throws(()=>worldForage(rec,'p1',spot.id,'repeat',clock,draw),/留在原处/);
 assert.equal(n,2,'不能多次随机');
 const tomorrow=currentWorld(rec,{day:'2035-03-26',week:0});assert.equal(tomorrow.forage.held,undefined);
 rec.bag.chizhi=97;
 const result=worldForage(rec,'p1',spot.id,'ok',clock,draw);
 assert.equal(n,2);assert.equal(result.rec.bag.chizhi,99);assert.deepEqual(result.rec.forage.ids,[spot.id]);
 assert.throws(()=>worldMark(withBag({'s:tongxin':99}),'v1','b',t0),/地标奖励还在/);
});
test('超出背包上限的游戏奖励保留原物，部分领取、跨日和练习没有额外收益',()=>{
 const rec=withBag({fish:98});
 const out=worldGame(rec,defaultWorldRules,'fish',80,8000,'prize',t0,()=>.93);
 assert.equal(out.rec.bag.fish,99);assert.deepEqual(out.rec.parcels?.fish?.items,{fish:2});
 assert.throws(()=>worldGame(out.rec,defaultWorldRules,'fish',80,8000,'other',t0+10000,()=>.93),/暂存/);
 assert.throws(()=>worldClaim(out.rec,'fish','wrong',false,'abc',t0),/变化/);
 assert.throws(()=>worldClaim(out.rec,'fish','prize',false,'abc',t0),/还放不下/);
 const day=currentWorld(out.rec,{day:'2035-03-27',week:1});
 day.bag.fish=98;
 const part=worldClaim(day,'fish','prize',false,'partial',t0);
 assert.equal(part.rec.bag.fish,99);assert.deepEqual(part.rec.parcels?.fish?.items,{fish:1});
 assert.throws(()=>worldClaim(part.rec,'fish','prize',true,'old',t0),/变化/);
 part.rec.bag.fish=95;
 const done=worldClaim(part.rec,'fish','partial',false,'ok',t0);
 assert.equal(done.rec.bag.fish,96);assert.equal(done.rec.parcels?.fish,undefined);
 assert.throws(()=>worldClaim(done.rec,'fish','partial',false,'again',t0),/变化/);
 const practice=worldGame(done.rec,{...defaultWorldRules,gamesPerDay:0},'fish',100,8000,'p',t0,()=>.01);
 assert.equal(practice.rec,done.rec);assert.equal(practice.ev.rewarded,false);
});

function stateForGuide():WorldStatus{
 return {day:'2035-03-25',now:t0,resetAt:t0+12*hour,weekResetAt:t0+48*hour,balance:500,rules:defaultWorldRules,
  plots:[null,null],bag:{wudao:1,dust:1},forage:[],zones:[],marks:[],games:{fish:0,bug:0,herb:0,dig:0,hop:0,star:0},brewed:{heal:0,revive:0,wisdom:0,regen:0,raid:0},
  potions:{raid:0,regen:0,heal:0,revive:0,wisdom:0,healMax:20,wisdomMax:60,regenUntil:0,raidUntil:0},
  pets:[{id:'p',kind:'fire',name:'火',stage:'baby',level:24,capped:false,fed:2,elements:['火'],remaining:13}],petId:'p',deco:{owned:[],placed:[]},log:[]};
}
test('引路按当前材料、探索进度、次数和库存实时重算，已经用完奖励的小游戏不会误导玩家',()=>{
 const s=stateForGuide();
 assert.equal(worldGuide(s,'wisdom',t0).stop?.id,'bug');
 s.games.bug=5;assert.equal(worldGuide(s,'wisdom',t0).stop,undefined);
 s.bag.dust=2;assert.equal(worldGuide(s,'wisdom',t0).stop?.id,'alchemy');
 s.brewed.wisdom=14;assert.equal(worldGuide(s,'wisdom',t0).stop,undefined);
 assert.equal(worldGuide(s,'explore',t0).stop?.id,'b3');
 s.zones.push('cave');s.marks=['b3'];assert.equal(worldGuide(s,'explore',t0).stop?.id,'c2');
 s.zones.push('mist');s.marks=marks.map(m=>m.id);assert.ok(worldGuide(s,'explore',t0).done);
 assert.equal(worldGuide(s,'feed',t0).stop?.id,'shop');s.bag['s:zhuyan']=1;
 assert.equal(worldGuide(s,'feed',t0).stop?.kind,'plot');s.plots[0]={crop:'zhuyan',ready:t0+100,at:t0};
 assert.equal(worldGuide(s,'feed',t0).stop?.id,'well');assert.equal(worldGuide(s,'feed',t0+101).stop?.id,'basket');
 s.bag.zhuyan=7;assert.equal(worldGuide(s,'feed',t0).ready,'feed');assert.equal(feedLimit(s,'zhuyan'),2);
 s.bag.chizhi=14;s.bag.yuehua=6;s.potions.regenUntil=t0+24*hour;
 assert.equal(batchLimit(s,'regen'),5);s.potions.regen=19;assert.equal(batchLimit(s,'regen'),1);
 s.potions.regen=20;assert.equal(batchLimit(s,'regen'),0);
});
