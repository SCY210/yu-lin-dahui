import test from 'node:test';
import assert from 'node:assert/strict';
import {assetsOf,board,botAct,buildCostOf,elementOf,growOptions,jailTile,newGame,play,priceOf,rentOf,rules,type Act,type Game} from '../lib/domain/lingyuan';
import {seededRandom} from '../lib/domain/pet-battle-rules';
import {ticketCount,ticketsOn,useTicket} from '../lib/domain/lingyuan-tickets';

/** dice come from this list (each value is one die face), then anything */
const dice=(...faces:number[])=>{const q=[...faces];return ()=>q.length?(q.shift()!-1)/6+.01:.5};
const game=(els:('风'|'水'|'土'|'火'|'雷')[]=['风','水']):Game=>{
 const g=newGame(els.map((el,i)=>({name:'P'+i,playerId:'p'+i,el})),20,()=>0);
 g.seats.sort((a,b)=>a.name.localeCompare(b.name));return g;
};
const act=(g:Game,a:Act,...faces:number[])=>play(g,g.turn,a,dice(...faces));

test('灵园 board: 32 tiles, four corners, five elements of four plots each',()=>{
 assert.equal(board.length,32);
 assert.deepEqual([0,8,16,24].map(i=>board[i].kind),['start','jail','spring','doom']);
 for(const el of ['风','水','土','火','雷'])assert.equal(board.filter(t=>t.el===el).length,4);
 assert.equal(elementOf('水风'),'水');assert.equal(elementOf('圣灵'),'雷');assert.equal(elementOf('火'),'火');
});

test('灵园 buying, rent, own-element discount, building and a full group doubling the rent',()=>{
 const g=game();
 act(g,{t:'roll'},1,3);// P0 风 to 4 流云坪 (风, 120 → 96)
 assert.equal(g.phase,'buy');assert.equal(g.pending!.cost,96);
 act(g,{t:'buy'});assert.equal(g.owner[4],0);assert.equal(g.seats[0].cash,rules.start-96);assert.equal(g.turn,1);
 act(g,{t:'roll'},2,2);// P1 doubles to 4: pays rent, rolls again
 assert.equal(g.seats[1].cash,rules.start-rentOf(g,4));assert.equal(rentOf(g,4),30);assert.equal(g.turn,1,'doubles roll again');
 act(g,{t:'roll'},1,2);// P1 to 7 听潮湾 (水, discounted)
 assert.equal(g.pending!.cost,priceOf(g,1,7));assert.equal(priceOf(g,1,7),112);act(g,{t:'pass'});
 // own all four 风 plots: rent doubles
 for(const i of [1,2,5])g.owner[i]=0;
 assert.equal(rentOf(g,4),60);
 g.level[4]=2;assert.equal(rentOf(g,4),Math.round(120*rules.rentRate[2]*2));
 assert.equal(buildCostOf(g,0,4),48,'风 builds on 风 at a discount');assert.equal(buildCostOf(g,1,4),60);
});

test('灵园 passing 山门 pays and lets the owner build one level anywhere; landing on one\'s own plot builds there',()=>{
 const g=game();g.owner[1]=0;g.owner[2]=0;g.seats[0].pos=28;
 act(g,{t:'roll'},2,3);// 28 → 1 over 山门: +200, own plot 1 → build offer first
 assert.equal(g.seats[0].cash,rules.start+rules.pass);assert.equal(g.phase,'build');
 act(g,{t:'build'});assert.equal(g.level[1],1);
 assert.equal(g.phase,'grow');assert.deepEqual(growOptions(g,0),[1,2]);
 assert.throws(()=>act(g,{t:'build',tile:5}),/选一块/);
 act(g,{t:'build',tile:2});assert.equal(g.level[2],1);assert.equal(g.turn,1);
});

test('灵园 skills: 御水 picks the steps, 焚地 burns, 坚壁 waives rent, 乘风 rolls again, 引雷 collects; once a game',()=>{
 let g=game(['水','火']);
 act(g,{t:'skill',steps:4});assert.equal(g.seats[0].pos,4);assert.equal(g.seats[0].skillUsed,true);
 act(g,{t:'pass'});
 g.owner[9]=0;g.level[9]=2;
 act(g,{t:'skill'});assert.equal(g.level[9],1,'火 burns the costliest building of a rival');
 assert.throws(()=>act(g,{t:'skill'}),/用过了/);
 g=game(['土','风']);g.owner[3+1]=1;
 act(g,{t:'skill'});assert.equal(g.seats[0].shield,1);
 act(g,{t:'roll'},1,3);assert.equal(g.seats[0].cash,rules.start,'no rent');assert.equal(g.seats[0].shield,0);
 act(g,{t:'skill'});act(g,{t:'roll'},1,2);
 if(g.phase==='buy')act(g,{t:'pass'});
 assert.equal(g.turn,1,'乘风: the same player rolls again');
 g=game(['雷','风']);act(g,{t:'skill'});
 assert.equal(g.seats[0].cash,rules.start+40);assert.equal(g.seats[1].cash,rules.start-40);
});

test('灵园 jail: 天劫 sends there, doubles or bail get out, three tries at most; three doubles in a row jail too',()=>{
 const g=game();g.seats[0].pos=20;
 act(g,{t:'roll'},1,3);assert.equal(g.seats[0].pos,jailTile);assert.equal(g.seats[0].jail,1);assert.equal(g.turn,1);
 act(g,{t:'roll'},1,1);if(g.phase==='buy')act(g,{t:'pass'});
 while((g.turn as number)!==0){act(g,{t:'roll'},1,2);if(g.phase!=='roll')act(g,{t:'pass'})}
 act(g,{t:'roll'},1,2);assert.equal(g.seats[0].pos,jailTile,'no doubles: stays');
 while((g.turn as number)!==0){act(g,{t:'roll'},1,2);if(g.phase!=='roll')act(g,{t:'pass'})}
 act(g,{t:'bail'});assert.equal(g.seats[0].jail,0);assert.equal(g.pot,rules.bail);
 const h=game();
 act(h,{t:'roll'},1,1);if(h.phase!=='roll')act(h,{t:'pass'});
 act(h,{t:'roll'},2,2);if(h.phase!=='roll')act(h,{t:'pass'});
 act(h,{t:'roll'},3,3);assert.equal(h.seats[0].pos,jailTile);assert.equal(h.turn,1);
});

test('灵园 bankruptcy sells buildings, then plots, then leaves the game; the last one standing wins',()=>{
 const g=game();g.owner[4]=1;g.level[4]=3;g.seats[0].cash=50;g.owner[1]=0;g.level[1]=1;
 act(g,{t:'roll'},1,3);
 assert.equal(g.seats[0].out,true);assert.equal(g.owner[1],null);assert.equal(g.phase,'over');
 assert.deepEqual(g.ranking,[1,0]);
 assert.equal(assetsOf(g,0),0);
});

test('灵园 played by bots to the end: never stuck, nobody below zero, ranked by assets',()=>{
 let knockouts=0;
 for(let n=0;n<120;n++){
  const r=seededRandom(9000+n),els=['风','水','土','火','雷'] as const;
  const g=newGame([0,1,2,3].slice(0,2+n%3).map(i=>({name:'B'+i,bot:true as const,el:els[(n+i)%5]})),n%2?12:20,r);
  let k=0;
  while(g.phase!=='over'){play(g,g.turn,botAct(g,r),r);assert.ok(++k<4000);for(const s of g.seats)assert.ok(s.out||s.cash>=0)}
  const alive=g.ranking!.filter(i=>!g.seats[i].out);
  for(let i=1;i<alive.length;i++)assert.ok(assetsOf(g,alive[i-1])>=assetsOf(g,alive[i]));
  if(alive.length===1)knockouts++;
  assert.ok(g.log.length<=40);
 }
 assert.ok(knockouts>0,'some games end by knockout');
});

test('灵园帖: one free a day first, then bought ones; the day resets the free one and the reward count',()=>{
 let r=ticketsOn(null,'d1');assert.equal(ticketCount(r),1);
 r=useTicket(r)!;assert.equal(ticketCount(r),0);assert.equal(useTicket(r),null);
 r={...r,bought:2,rewarded:2,boughtToday:2};assert.equal(ticketCount(r),2);
 r=useTicket(r)!;assert.equal(r.bought,1);
 r=ticketsOn(r,'d2');assert.deepEqual(r,{day:'d2',freeUsed:false,bought:1,boughtToday:0,rewarded:0});
});
