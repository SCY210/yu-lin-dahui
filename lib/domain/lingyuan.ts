/** 灵园争霸 (docs/LINGYUAN.md)：灵兽园设定的联机大富翁。2–4 人一桌（空位可以补灵宠傀儡），绕 32 格的灵园走，买灵地、
 * 盖灵巢灵殿灵府、收租；同一五行的四块灵地凑齐租金翻倍；每人带一只灵宠，买自己五行的灵地打八折，整局能放一次五行神通。
 * 用的是局内的「灵石」，和灵兽币无关；结束后按名次由宗门发灵兽币（lib/lingyuan-room.ts）。
 * 这里是纯规则：给一个随机数函数就能跑，房间、页面和测试共用。 */
import {z} from 'zod';

export const elements=['风','水','土','火','雷'] as const;
export type El=typeof elements[number];
/** 灵宠的五行落到这五种：双属性取第一个，雪算水，圣灵算雷 */
export function elementOf(petElement:string|undefined):El{
 for(const c of petElement??'')if((elements as readonly string[]).includes(c))return c as El;
 return petElement==='雪'?'水':'雷';
}
export type TileKind='start'|'plot'|'chance'|'tax'|'vein'|'jail'|'spring'|'doom';
export type Tile={kind:TileKind;name:string;el?:El;price?:number};
const plot=(name:string,el:El,price:number):Tile=>({kind:'plot',name,el,price});
/** 一圈 32 格，四个角是山门、羁押所、灵泉、天劫 */
export const board:Tile[]=[
 {kind:'start',name:'山门'},plot('青岚道','风',100),plot('逐风崖','风',100),{kind:'chance',name:'机缘'},plot('流云坪','风',120),plot('鸣鹤峰','风',120),{kind:'tax',name:'灵税'},plot('听潮湾','水',140),
 {kind:'jail',name:'羁押所'},plot('镜湖','水',140),{kind:'chance',name:'机缘'},plot('碧波洲','水',160),plot('澄霄渊','水',160),plot('厚土原','土',180),{kind:'vein',name:'灵脉'},plot('镇岳岭','土',180),
 {kind:'spring',name:'灵泉'},plot('黄沙丘','土',200),plot('归墟石林','土',200),{kind:'chance',name:'机缘'},plot('赤焰谷','火',220),plot('朱雀台','火',220),{kind:'tax',name:'灵税'},plot('焚天坡','火',240),
 {kind:'doom',name:'天劫'},plot('烛龙窟','火',240),plot('惊雷泽','雷',260),{kind:'chance',name:'机缘'},plot('紫电台','雷',260),{kind:'vein',name:'灵脉'},plot('雷鸣峡','雷',280),plot('震霆坛','雷',280),
];
export const jailTile=8;
const tileIndices=Array.from(board.keys());
export const levelNames=['空地','灵巢','灵殿','灵府'] as const;
export const rules={start:1500,pass:200,tax:100,vein:100,bail:50,rentRate:[.25,1.2,3,6],buildRate:.5,discount:.8,groupMult:2,maxPlayers:4,maxDoubles:3,jailTries:3};
export const skills:Record<El,{name:string;text:string}>={
 '水':{name:'御水',text:'这一回合不掷骰子，自己定走 1–6 步。'},
 '火':{name:'焚地',text:'烧掉对手最贵的一座建筑一层。'},
 '土':{name:'坚壁',text:'下一次该交的租金免交。'},
 '风':{name:'乘风',text:'这一回合走完再掷一次。'},
 '雷':{name:'引雷',text:'每位对手付给你 40 灵石。'},
};
const cards=['宗主赏赐','灵果丰收','妖兽来袭','顺风而行','御剑归山','押送羁押所','灵泉涌动','天降灵石','迁徙','请客','免租令','化缘'] as const;
export type Card=typeof cards[number];

export type Seat={name:string;bot?:true;playerId?:string;pet?:{kind:string;stage:string;name:string};el:El;
 cash:number;pos:number;/** 在羁押所里已经试了几次 */jail:number;/** 这一回合经过了山门：走完可以给一块灵地加盖一层 */grow?:true;out?:true;/** 第几个破产（越早越靠后） */outAt?:number;skillUsed?:true;shield:number;wind?:true};
export type Moment={seq:number;seat:number;dice?:[number,number];steps?:number;path:number[];text:string[];card?:Card;skill?:El};
export type Game={v:1;seats:Seat[];owner:(number|null)[];level:number[];turn:number;round:number;maxRounds:number;
 phase:'roll'|'buy'|'build'|'grow'|'over';doubles:number;pot:number;seq:number;last?:Moment;log:{seq:number;seat:number;text:string}[];
 /** 停在灵地上等决定：买或盖 */pending?:{tile:number;cost:number};outs:number;/** 结束时的名次（座位号，第一名在前） */ranking?:number[];/** 房主提前结束（stopGame）：不发奖励 */stopped?:true};
export type Act={t:'roll'}|{t:'skill';steps?:number}|{t:'bail'}|{t:'buy'}|{t:'build';tile?:number}|{t:'pass'};
export const actInput=z.discriminatedUnion('t',[z.object({t:z.literal('roll')}),z.object({t:z.literal('skill'),steps:z.number().int().min(1).max(6).optional()}),
 z.object({t:z.literal('bail')}),z.object({t:z.literal('buy')}),z.object({t:z.literal('build'),tile:z.number().int().min(0).max(31).optional()}),z.object({t:z.literal('pass')})]);
type Random=()=>number;
const die=(r:Random)=>1+Math.floor(r()*6);
class GameError extends Error{}
function no(m:string):never{throw new GameError(m)}

export function newGame(seats:Omit<Seat,'cash'|'pos'|'jail'|'shield'>[],maxRounds:number,random:Random):Game{
 if(seats.length<2||seats.length>rules.maxPlayers)no('要 2–4 位才能开局');
 // 谁先走抽签决定
 const order=seats.map(s=>({s,k:random()})).sort((a,b)=>a.k-b.k).map(x=>x.s);
 return {v:1,seats:order.map(s=>({...s,cash:rules.start,pos:0,jail:0,shield:0})),owner:board.map(()=>null),level:board.map(()=>0),turn:0,round:1,maxRounds,
  phase:'roll',doubles:0,pot:0,seq:0,log:[],outs:0};
}
export const priceOf=(g:Game,seat:number,tile:number)=>{const t=board[tile],p=t.price??0;return Math.round(p*(g.seats[seat].el===t.el?rules.discount:1))};
export const buildCostOf=(g:Game,seat:number,tile:number)=>{const t=board[tile],p=(t.price??0)*rules.buildRate;return Math.round(p*(g.seats[seat].el===t.el?rules.discount:1))};
export const fullGroup=(g:Game,tile:number)=>{const el=board[tile].el,o=g.owner[tile];return o!==null&&board.every((t,i)=>t.el!==el||g.owner[i]===o)};
export function rentOf(g:Game,tile:number){
 const t=board[tile];if(t.kind!=='plot'||g.owner[tile]===null)return 0;
 return Math.round(t.price!*rules.rentRate[g.level[tile]]*(fullGroup(g,tile)?rules.groupMult:1));
}
/** 经过山门后能加盖的：自己的、还没到灵府、盖得起的灵地 */
export const growOptions=(g:Game,seat:number)=>tileIndices.filter(i=>g.owner[i]===seat&&g.level[i]<3&&g.seats[seat].cash>=buildCostOf(g,seat,i));
export function assetsOf(g:Game,seat:number){
 const s=g.seats[seat];if(s.out)return 0;
 return s.cash+board.reduce((n,t,i)=>g.owner[i]===seat?n+(t.price??0)+g.level[i]*Math.round((t.price??0)*rules.buildRate):n,0);
}
const alive=(g:Game)=>g.seats.map((s,i)=>({s,i})).filter(x=>!x.s.out);

/** 一步操作。不合规的操作抛错（房间回给这个人），合规的改动整局并记下这一下发生了什么（页面按它播动画）。 */
export function play(g:Game,seat:number,act:Act,random:Random):Game{
 if(g.phase==='over')no('这一局已经结束');
 if(seat!==g.turn)no('还没轮到你');
 const s=g.seats[seat],m:Moment={seq:g.seq+1,seat,path:[],text:[]};
 const say=(t:string)=>m.text.push(t);
 const ctx={g,m,say,random};
 switch(act.t){
  case 'roll':{
   if(g.phase!=='roll')no('现在不是掷骰子的时候');
   const d:[number,number]=[die(random),die(random)],dbl=d[0]===d[1];m.dice=d;
   if(s.jail>0){
    if(dbl){s.jail=0;say(`${s.name}掷出对子 ${d[0]}+${d[1]}，走出羁押所。`);move(ctx,seat,d[0]+d[1]);g.doubles=0;settle(ctx,seat,false);break}
    s.jail++;
    if(s.jail<=rules.jailTries){say(`${s.name}掷出 ${d[0]}+${d[1]}，没出来。`);next(ctx);break}
    s.jail=0;pay(ctx,seat,null,rules.bail);say(`${s.name}关满了，交 ${rules.bail} 灵石出来。`);
    if(!s.out){move(ctx,seat,d[0]+d[1]);settle(ctx,seat,false)}else next(ctx);
    break;
   }
   if(dbl)g.doubles++;
   if(g.doubles>=rules.maxDoubles){say(`${s.name}连掷 ${rules.maxDoubles} 次对子，惊动了巡山弟子，押去羁押所。`);toJail(ctx,seat);next(ctx);break}
   say(`${s.name}掷出 ${d[0]}+${d[1]}${dbl?'，对子！':''}。`);
   move(ctx,seat,d[0]+d[1]);settle(ctx,seat,dbl);
   break;
  }
  case 'skill':{
   if(g.phase!=='roll')no('掷骰子前才能放神通');
   if(s.skillUsed)no('这一局的神通已经用过了');
   if(s.jail>0)no('关在羁押所里放不了神通');
   const k=skills[s.el];m.skill=s.el;
   if(s.el==='水'){
    if(!act.steps)no('选走几步');
    s.skillUsed=true;say(`${s.name}放出神通「${k.name}」，定走 ${act.steps} 步。`);
    m.steps=act.steps;move(ctx,seat,act.steps!);settle(ctx,seat,false);break;
   }
   if(s.el==='火'){
    const target=board.map((t,i)=>({i,o:g.owner[i],v:g.level[i]*(t.price??0)})).filter(x=>x.o!==null&&x.o!==seat&&g.level[x.i]>0).sort((a,b)=>b.v-a.v)[0];
    if(!target)no('对手还没有建筑，烧不了');
    g.level[target.i]--;say(`${s.name}放出神通「${k.name}」，${g.seats[target.o!].name}的${board[target.i].name}烧成了${levelNames[g.level[target.i]]}。`);
   }else if(s.el==='土'){s.shield++;say(`${s.name}放出神通「${k.name}」，下一次租金免交。`)}
   else if(s.el==='风'){s.wind=true;say(`${s.name}放出神通「${k.name}」，这一回合走完还能再掷一次。`)}
   else{say(`${s.name}放出神通「${k.name}」！`);for(const o of alive(g))if(o.i!==seat)pay(ctx,o.i,seat,40)}
   s.skillUsed=true;
   if(alive(g).length<2)finish(g);
   break;
  }
  case 'bail':{
   if(g.phase!=='roll'||s.jail<1)no('不在羁押所里');
   if(s.cash<rules.bail)no('灵石不够交保');
   pay(ctx,seat,null,rules.bail);s.jail=0;say(`${s.name}交了 ${rules.bail} 灵石保释，可以掷骰子了。`);
   break;
  }
  case 'build':if(g.phase==='grow'){
   const tile=act.t==='build'?act.tile:undefined;
   if(tile===undefined||!growOptions(g,seat).includes(tile))no('选一块能加盖的灵地');
   const cost=buildCostOf(g,seat,tile!);s.cash-=cost;g.level[tile!]++;
   say(`${s.name}花 ${cost} 灵石在${board[tile!].name}盖起${levelNames[g.level[tile!]]}。`);after(ctx,seat);break;
  }
  // falls through: 停在自己的灵地上加盖
  case 'buy':{
   if(g.phase!==(act.t==='buy'?'buy':'build')||!g.pending)no('现在不能'+(act.t==='buy'?'买':'盖'));
   const {tile,cost}=g.pending;if(s.cash<cost)no('灵石不够');
   s.cash-=cost;
   if(act.t==='buy'){g.owner[tile]=seat;say(`${s.name}花 ${cost} 灵石买下${board[tile].name}${fullGroup(g,tile)?`，凑齐了${board[tile].el}系四块灵地，租金翻倍！`:'。'}`)}
   else{g.level[tile]++;say(`${s.name}花 ${cost} 灵石在${board[tile].name}盖起${levelNames[g.level[tile]]}。`)}
   g.pending=undefined;after(ctx,seat);
   break;
  }
  case 'pass':{
   if(g.phase==='grow'){say(`${s.name}这次不加盖。`);after(ctx,seat);break}
   if((g.phase!=='buy'&&g.phase!=='build')||!g.pending)no('现在没有要决定的事');
   say(`${s.name}没有${g.phase==='buy'?'买':'盖'}。`);g.pending=undefined;after(ctx,seat);
   break;
  }
 }
 g.seq=m.seq;g.last=m;
 for(const t of m.text)g.log.push({seq:m.seq,seat,text:t});
 if(g.log.length>40)g.log.splice(0,g.log.length-40);
 return g;
}
type Ctx={g:Game;m:Moment;say:(t:string)=>void;random:Random};
/** 往前（或往后）走，路过山门领灵石 */
function move(c:Ctx,seat:number,steps:number){
 const s=c.g.seats[seat];
 for(let k=0;k<Math.abs(steps);k++){
  s.pos=(s.pos+Math.sign(steps)+board.length)%board.length;c.m.path.push(s.pos);
  if(s.pos===0&&steps>0){s.cash+=rules.pass;s.grow=true;c.say(`${s.name}经过山门，领 ${rules.pass} 灵石。`)}
 }
}
function toJail(c:Ctx,seat:number){const s=c.g.seats[seat];s.pos=jailTile;s.jail=1;c.m.path.push(jailTile);c.g.doubles=0;s.wind=undefined;s.grow=undefined}
/** 付钱：不够就卖建筑、卖灵地（半价）；还不够就破产，有多少给多少，灵地收回。 */
function pay(c:Ctx,from:number,to:number|null,amount:number){
 const g=c.g,s=g.seats[from];if(s.out||amount<=0)return;
 if(s.cash<amount){
  const mine=board.map((t,i)=>({t,i})).filter(x=>g.owner[x.i]===from).sort((a,b)=>(b.t.price??0)-(a.t.price??0));
  for(const x of mine){while(s.cash<amount&&g.level[x.i]>0){g.level[x.i]--;s.cash+=Math.round(x.t.price!*rules.buildRate/2);c.say(`${s.name}拆了${x.t.name}的一层建筑换灵石。`)}}
  for(const x of [...mine].reverse()){if(s.cash>=amount)break;g.owner[x.i]=null;s.cash+=Math.round(x.t.price!/2);c.say(`${s.name}把${x.t.name}半价卖回灵园。`)}
 }
 const paid=Math.min(amount,s.cash);s.cash-=paid;
 if(to===null)g.pot+=paid;else g.seats[to].cash+=paid;
 if(paid<amount){
  s.out=true;s.outAt=++g.outs;
  for(let i=0;i<board.length;i++)if(g.owner[i]===from){g.owner[i]=null;g.level[i]=0}
  c.say(`${s.name}灵石耗尽，出局了！`);
 }
}
/** 停在一格上：看这格是什么 */
function settle(c:Ctx,seat:number,dbl:boolean,depth=0){
 const g=c.g,s=g.seats[seat],tile=board[s.pos];
 if(!dbl)g.doubles=0;
 switch(tile.kind){
  case 'plot':{
   const o=g.owner[s.pos];
   if(o===null){
    const cost=priceOf(g,seat,s.pos);
    if(s.cash>=cost){g.phase='buy';g.pending={tile:s.pos,cost};c.say(`${tile.name}还没有主人，${cost} 灵石${s.el===tile.el?'（同系八折）':''}。`);return}
    c.say(`${tile.name}要 ${cost} 灵石，买不起。`);break;
   }
   if(o===seat){
    if(g.level[s.pos]>=3){c.say(`${tile.name}已经是灵府了。`);break}
    const cost=buildCostOf(g,seat,s.pos);
    if(s.cash>=cost){g.phase='build';g.pending={tile:s.pos,cost};c.say(`回到自己的${tile.name}，可以花 ${cost} 灵石盖${levelNames[g.level[s.pos]+1]}。`);return}
    break;
   }
   const owner=g.seats[o],rent=rentOf(g,s.pos);
   if(s.shield>0){s.shield--;c.say(`${s.name}在${owner.name}的${tile.name}免交 ${rent} 灵石租金。`);break}
   c.say(`${s.name}付给${owner.name} ${rent} 灵石租金。`);pay(c,seat,o,rent);break;
  }
  case 'chance':if(depth<2){draw(c,seat,depth);return}break;
  case 'tax':c.say(`交灵税 ${rules.tax} 灵石，进了灵泉。`);pay(c,seat,null,rules.tax);break;
  case 'vein':s.cash+=rules.vein;c.say(`挖到灵脉，得 ${rules.vein} 灵石。`);break;
  case 'spring':{const pot=g.pot;g.pot=0;s.cash+=pot;c.say(pot?`灵泉涌出 ${pot} 灵石，全归${s.name}！`:'灵泉里空空的。');break}
  case 'doom':c.say(`${s.name}遇上天劫，被押去羁押所。`);toJail(c,seat);next(c);return;
  default:break;
 }
 after(c,seat);
}
function draw(c:Ctx,seat:number,depth:number){
 const g=c.g,s=g.seats[seat],card=cards[Math.floor(c.random()*cards.length)],others=alive(g).filter(x=>x.i!==seat);
 c.m.card=card;c.say(`抽到机缘「${card}」。`);
 switch(card){
  case '宗主赏赐':s.cash+=150;c.say('宗主赏你 150 灵石。');break;
  case '灵果丰收':{const n=g.owner.filter(o=>o===seat).length,v=Math.max(20,n*20);s.cash+=v;c.say(`名下灵地结满灵果，卖得 ${v} 灵石。`);break}
  case '妖兽来袭':{
   const i=tileIndices.filter(k=>g.owner[k]===seat&&g.level[k]>0).sort((a,b)=>g.level[b]*(board[b].price??0)-g.level[a]*(board[a].price??0))[0];
   if(i!==undefined){g.level[i]--;c.say(`妖兽冲进${board[i].name}，建筑塌了一层。`)}else{c.say('妖兽扑空，修路花了 50 灵石。');pay(c,seat,null,50)}
   break;
  }
  case '顺风而行':c.say('顺风往前 3 格。');move(c,seat,3);settle(c,seat,g.doubles>0,depth+1);return;
  case '御剑归山':{c.say('御剑飞回山门。');const steps=(board.length-s.pos)%board.length;move(c,seat,steps||board.length);after(c,seat);return}
  case '押送羁押所':toJail(c,seat);next(c);return;
  case '灵泉涌动':{const v=Math.floor(g.pot/2);g.pot-=v;s.cash+=v;c.say(v?`分走灵泉一半，${v} 灵石。`:'灵泉还是空的。');break}
  case '天降灵石':for(const o of alive(g))o.s.cash+=50;c.say('人人得 50 灵石。');break;
  case '迁徙':{
   if(!others.length)break;
   const o=others[Math.floor(c.random()*others.length)];[s.pos,o.s.pos]=[o.s.pos,s.pos];c.m.path.push(s.pos);
   c.say(`和${o.s.name}换了位置。`);
   break;
  }
  case '请客':c.say('请大家吃灵果，每人 30 灵石。');for(const o of others)pay(c,seat,o.i,30);break;
  case '免租令':s.shield++;c.say('下一次租金免交。');break;
  case '化缘':c.say('每位对手给你 20 灵石。');for(const o of others)pay(c,o.i,seat,20);break;
 }
 after(c,seat);
}
/** 这一下做完：对子或乘风就再掷，否则轮到下一位 */
function after(c:Ctx,seat:number){
 const g=c.g,s=g.seats[seat];
 if(alive(g).length<2){finish(g);return}
 if(s.out){next(c);return}
 g.phase='roll';
 // 经过山门：先给自己的一块灵地加盖（灵地生长），再决定再掷还是轮到下一位
 if(s.grow){s.grow=undefined;if(growOptions(g,seat).length){g.phase='grow';c.say(`${s.name}经过山门，可以给自己的一块灵地加盖一层。`);return}}
 if(g.doubles>0&&s.jail===0){c.say(`${s.name}再掷一次。`);return}
 if(s.wind&&s.jail===0){s.wind=undefined;c.say(`${s.name}乘风再掷一次。`);return}
 next(c);
}
function next(c:Ctx){
 const g=c.g;g.doubles=0;g.pending=undefined;g.phase='roll';
 if(alive(g).length<2){finish(g);return}
 let t=g.turn;
 do{t=(t+1)%g.seats.length;if(t===0)g.round++}while(g.seats[t].out);
 g.turn=t;
 if(g.round>g.maxRounds)finish(g);
}
/** 房主结束这一局（2026-12-16 宗主）：按现在的身家排名次，标记提前结束；已经结束的不变。 */
export function stopGame(g:Game){if(g.phase==='over')return;finish(g);g.stopped=true}
function finish(g:Game){
 g.phase='over';g.pending=undefined;g.round=Math.min(g.round,g.maxRounds);
 g.ranking=Array.from(g.seats.keys()).sort((a,b)=>{
  const sa=g.seats[a],sb=g.seats[b];
  if(!!sa.out!==!!sb.out)return sa.out?1:-1;
  if(sa.out&&sb.out)return (sb.outAt??0)-(sa.outAt??0);
  return assetsOf(g,b)-assetsOf(g,a);
 });
}

/** 灵宠傀儡（也替掉线或超时的人做决定）：留够余钱才买、才盖；神通挑时机放。 */
export function botAct(g:Game,random:Random):Act{
 const seat=g.turn,s=g.seats[seat];
 if(g.phase==='buy'&&g.pending){
  const after=s.cash-g.pending.cost,completes=board.every((t,i)=>t.el!==board[g.pending!.tile].el||i===g.pending!.tile||g.owner[i]===seat);
  return after>=(completes?30:120)?{t:'buy'}:{t:'pass'};
 }
 if(g.phase==='build'&&g.pending)return s.cash-g.pending.cost>=150?{t:'build'}:{t:'pass'};
 if(g.phase==='grow'){
  // 加盖后租金涨得最多的那块
  const best=growOptions(g,seat).map(i=>{const before=rentOf(g,i);g.level[i]++;const gain=rentOf(g,i)-before;g.level[i]--;return {i,gain,cost:buildCostOf(g,seat,i)}}).filter(x=>s.cash-x.cost>=150).sort((a,b)=>b.gain-a.gain)[0];
  return best?{t:'build',tile:best.i}:{t:'pass'};
 }
 if(s.jail>0)return s.cash>400?{t:'bail'}:{t:'roll'};
 if(!s.skillUsed&&g.round>=2){
  const theirs=tileIndices.filter(i=>g.owner[i]!==null&&g.owner[i]!==seat);
  if(s.el==='火'&&theirs.some(i=>g.level[i]>=2))return {t:'skill'};
  if(s.el==='土'&&theirs.some(i=>g.level[i]>=1&&((i-s.pos+board.length)%board.length)<=12))return {t:'skill'};
  if(s.el==='雷'&&g.round>=3)return {t:'skill'};
  if(s.el==='风'&&random()<.3)return {t:'skill'};
  if(s.el==='水'){
   const score=(k:number)=>{const i=(s.pos+k)%board.length,t=board[i],o=g.owner[i];
    if(t.kind==='plot')return o===null?(s.cash>=priceOf(g,seat,i)+150?3:0):o===seat?(g.level[i]<3?2:0):-1-g.level[i]*2;
    return t.kind==='spring'?(g.pot>=150?3:0):t.kind==='vein'?2:t.kind==='doom'?-3:t.kind==='tax'?-1:0};
   const best=[1,2,3,4,5,6].map(k=>({k,v:score(k)})).sort((a,b)=>b.v-a.v)[0];
   if(best.v>=3)return {t:'skill',steps:best.k};
  }
 }
 return {t:'roll'};
}
export {GameError};
