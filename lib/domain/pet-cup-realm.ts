import type {FieldId} from './pet-fields';
import type {DuelFighter} from './pet-duel-rules';
import {teamFight} from './pet-team-battle';
import {petDefense,petMaxHp,type FightStage} from './pet-battle-rules';
import {fail} from './types';

/** 灵宠大赛第一环节「上古秘境」（docs/PET_CUP.md）：异步、跨几天的一张图。每人带报名的灵宠进去，三条命，靠行动力移动、探索、
 * 埋伏、挑战；空间按时间一圈圈崩塌，逼大家往中心走。这里全是纯函数：时间和随机数由调用方给，状态存在 PetCup.realm 里。 */

export type RealmItem='hide'|'teleport'|'mirror'|'decoy'|'thunder'|'elixir';
export const realmItems:Record<RealmItem,{name:string;note:string}>={
 hide:{name:'隐身符',note:'12 小时内别人看不到你，也不能挑战或埋伏你'},
 teleport:{name:'传送符',note:'直接去任意没崩塌的地点，不会被埋伏'},
 mirror:{name:'窥天镜',note:'看清相邻地点每个人是谁、还有几条命（到你下次行动前有效）'},
 decoy:{name:'替身木偶',note:'下一次输了不掉命'},
 thunder:{name:'天雷符',note:'相邻地点的人，每只灵宠各掉 10% 气血'},
 elixir:{name:'秘境回春丹',note:'自己的灵宠各回 50% 气血'},
};
export const realmItemIds=Object.keys(realmItems) as RealmItem[];

/** 16 个地点：外围 8、中层 5、内圈 2、中心传承殿 1。每处有自己的场地（pet-fields.ts），在那里打就按那块场地。 */
export type RealmNode={name:string;ring:0|1|2|3;field:FieldId;links:number[];spring?:true};
const outer=['迷雾林','断崖','古战场','毒沼','枯骨岭','落星谷','寒潭','荒庙'],outerFields:FieldId[]=['mist','gale','battlefield','lava','earth','thunder','tide','plain'];
const middle=['灵泉','妖兽巢穴','藏经阁','剑冢','镜湖'],middleFields:FieldId[]=['leyline','lava','plain','battlefield','moonlit'];
function buildMap():RealmNode[]{
 const nodes:RealmNode[]=[];
 outer.forEach((name,i)=>nodes.push({name,ring:0,field:outerFields[i],links:[]}));
 middle.forEach((name,i)=>nodes.push({name,ring:1,field:middleFields[i],links:[],...(i===0?{spring:true as const}:{})}));
 nodes.push({name:'问心台',ring:2,field:'chaos',links:[]},{name:'天机阁',ring:2,field:'thunder',links:[]},{name:'传承殿',ring:3,field:'tribulation',links:[]});
 const link=(a:number,b:number)=>{if(!nodes[a].links.includes(b))nodes[a].links.push(b);if(!nodes[b].links.includes(a))nodes[b].links.push(a)};
 for(let i=0;i<8;i++){link(i,(i+1)%8);link(i,8+Math.floor(i*5/8))}
 for(let j=0;j<5;j++){link(8+j,8+(j+1)%5);link(8+j,13+j%2)}
 link(13,14);link(13,15);link(14,15);
 return nodes;
}
export const realmMap=buildMap();
/** 每圈什么时候塌：外围、中层、内圈分别在秘境时长的 40%、70%、90% 处，提前 6 小时预警。传承殿不塌。 */
export const realmRules={lives:3,apStart:3,apMax:6,apEveryMs:2*3600000,regenShare:0.15,collapseAt:[0.4,0.7,0.9],warnMs:6*3600000,
 explorePoints:[10,20,35,60],beastOdds:0.25,itemOdds:0.2,inheritOdds:0.1,inheritPoints:150,springHeal:0.3,ambushHit:0.15,thunderHit:0.1,hideMs:12*3600000,itemCap:3,logLimit:200,team:3} as const;

export type RealmPlayer={node:number;lives:number;ap:number;apAt:number;focus?:true;points:number;hp:Record<string,number>;items:Partial<Record<RealmItem,number>>;
 hidden?:number;ambush?:true;decoy?:true;outAt?:number;acts:number;vision?:{at:number;nodes:Record<number,{name:string;lives:number}[]>}};
/** 战报的种类：3D 秘境（public/lingchong/realm.html）按它播动画；beast 是撞上的妖兽长什么样。 */
export type RealmLogKind='collapse'|'life'|'out'|'clash'|'ambush'|'decoy'|'beast'|'beastLost'|'flee'|'inherit'|'thunder';
export type RealmLog={at:number;text:string;node?:number;kind?:RealmLogKind;beast?:string};
export type CupRealm={start:number;end:number;players:Record<string,RealmPlayer>;collapsed:number;log:RealmLog[];explored:Record<number,{n:number;window:number}>};
export type RealmAction={type:'move';to:number}|{type:'sneak';to:number}|{type:'explore'}|{type:'ambush'}|{type:'challenge';target:string}|{type:'meditate'}|{type:'item';item:RealmItem;to?:number};
export const realmCost:Record<RealmAction['type'],number>={move:1,sneak:2,explore:1,ambush:1,challenge:1,meditate:0,item:0};

/** What the realm needs from the cup: each entrant's name, their pets as fighters at full health, and the rules version. */
export type RealmContext={bv:number;name:(id:string)=>string;team:(id:string)=>DuelFighter[];order:(id:string)=>string[]};

export const collapseTime=(r:Pick<CupRealm,'start'|'end'>,ring:number)=>r.start+Math.round((r.end-r.start)*realmRules.collapseAt[ring]);
const ringGone=(r:CupRealm,node:number)=>realmMap[node].ring<r.collapsed;
export const alive=(p:RealmPlayer)=>p.outAt===undefined;
const visible=(p:RealmPlayer,now:number)=>alive(p)&&!(p.hidden&&p.hidden>now);

/** 开秘境：每人随机落在外围某处，满血、三条命、3 点行动力。 */
export function openRealm(ids:string[],start:number,end:number,ctx:RealmContext,random:()=>number):CupRealm{
 const players:Record<string,RealmPlayer>={};
 for(const id of ids){
  const hp=Object.fromEntries(ctx.team(id).map(f=>[f.petId,f.max]));
  players[id]={node:Math.floor(random()*8),lives:realmRules.lives,ap:realmRules.apStart,apAt:start,points:0,hp,items:{},acts:0};
 }
 return {start,end,players,collapsed:0,log:[{at:start,text:`上古秘境开启，${ids.length} 位道友落入外围`}],explored:{}};
}
function log(r:CupRealm,at:number,text:string,node?:number,kind?:RealmLogKind,beast?:string){r.log.push({at,text,...(node!==undefined?{node}:{}),...(kind?{kind}:{}),...(beast?{beast}:{})});if(r.log.length>realmRules.logLimit)r.log.splice(0,r.log.length-realmRules.logLimit)}

/** 时间推进：行动力和气血按 2 小时一跳回；到点的那一圈崩塌，里面的人掉一条命并被甩向内圈。 */
export function advanceRealm(r:CupRealm,now:number,ctx:RealmContext){
 const until=Math.min(now,r.end);
 for(const [id,p] of Object.entries(r.players))regen(id,p,until,ctx);
 while(r.collapsed<3&&collapseTime(r,r.collapsed)<=until){
  const ring=r.collapsed,at=collapseTime(r,ring);r.collapsed++;
  log(r,at,`空间崩塌：${['外围','中层','内圈'][ring]}化为虚无`,undefined,'collapse');
  for(const [id,p] of Object.entries(r.players)){
   if(!alive(p)||realmMap[p.node].ring>ring)continue;
   const safe=realmMap[p.node].links.find(n=>realmMap[n].ring>ring)??realmMap.findIndex(n=>n.ring>ring);
   p.node=safe;p.ambush=undefined;
   loseLife(r,id,p,at,ctx,'被崩塌的空间卷走');
  }
 }
}
/** 每 2 小时一跳：行动力 +1（打坐过的这一跳 +2），每只灵宠各回 15% 气血（倒下的也慢慢缓过来）。 */
function regen(id:string,p:RealmPlayer,now:number,ctx:RealmContext){
 if(!alive(p))return;
 const ticks=Math.floor((now-p.apAt)/realmRules.apEveryMs);if(ticks<=0)return;
 p.apAt+=ticks*realmRules.apEveryMs;
 p.ap=Math.min(realmRules.apMax,p.ap+ticks+(p.focus?1:0));p.focus=undefined;
 heal(p,ctx.team(id),realmRules.regenShare*ticks);
}
/** 每只灵宠各回上限的 share，倒下的也算（2026-12-15：不然几场妖兽下来整队都起不来）。 */
function heal(p:RealmPlayer,fighters:DuelFighter[],share:number){
 for(const f of fighters)if(p.hp[f.petId]!==undefined)p.hp[f.petId]=Math.min(f.max,p.hp[f.petId]+Math.round(f.max*share));
}
function loseLife(r:CupRealm,id:string,p:RealmPlayer,at:number,ctx:RealmContext,why:string){
 p.lives--;
 if(p.lives<=0){p.lives=0;p.outAt=at;p.ambush=undefined;log(r,at,`${ctx.name(id)}${why}，护身玉符尽碎，出局`,p.node,'out')}
 else log(r,at,`${ctx.name(id)}${why}，还剩 ${p.lives} 条命`,p.node,'life');
}

/** 这一边上场的 3 只：先按自己排的顺序，再按剩下的气血；倒下的不上。 */
function lineup(p:RealmPlayer,id:string,ctx:RealmContext){
 const all=ctx.team(id);
 const order=ctx.order(id),rank=(f:DuelFighter)=>{const k=order.indexOf(f.petId);return k<0?99:k};
 return all.filter(f=>(p.hp[f.petId]??0)>0).sort((a,b)=>rank(a)-rank(b)||(p.hp[b.petId]??0)-(p.hp[a.petId]??0)).slice(0,realmRules.team).map(f=>({...f,hp:p.hp[f.petId]!}));
}
/** 两人打一场（自动团体斗法，按这处的场地）。`first` 是先手的一方；埋伏时被埋伏的一方先掉 15% 气血。输的掉一条命，赢的拿走对方一半积分。 */
function clash(r:CupRealm,at:number,first:string,second:string,ctx:RealmContext,seed:number,ambush:boolean){
 const a=r.players[first],b=r.players[second],node=a.node;
 const ta=lineup(a,first,ctx),tb=lineup(b,second,ctx);
 if(ambush)for(const f of tb)f.hp=Math.max(1,f.hp-Math.round(f.max*realmRules.ambushHit));
 let winner:0|1;
 if(!ta.length||!tb.length)winner=ta.length?0:1;
 else{
  const st=teamFight(ta,tb,seed,ctx.bv,realmMap[node].field);
  winner=st.end?.winner??0;
  st.sides[0].pets.forEach(x=>{a.hp[x.petId]=Math.max(0,x.hp)});st.sides[1].pets.forEach(x=>{b.hp[x.petId]=Math.max(0,x.hp)});
 }
 const [wid,lid]=winner===0?[first,second]:[second,first],w=r.players[wid],l=r.players[lid];
 const take=Math.floor(l.points/2);w.points+=take;l.points-=take;
 const how=ambush?(winner===0?`${ctx.name(first)}在${realmMap[node].name}埋伏得手，击败了${ctx.name(second)}`:`${ctx.name(second)}在${realmMap[node].name}识破埋伏，反杀${ctx.name(first)}`):`${ctx.name(first)}在${realmMap[node].name}挑战${ctx.name(second)}，${ctx.name(wid)}胜`;
 log(r,at,how+(take?`，夺得 ${take} 秘境积分`:''),node,ambush?'ambush':'clash');
 if(l.decoy){l.decoy=undefined;log(r,at,`${ctx.name(lid)}的替身木偶碎了，没有掉命`,node,'decoy')}
 else loseLife(r,lid,l,at,ctx,'落败');
 return wid;
}

/** 一位道友做一件事。花不起行动力、走不过去、目标不在都会报错，什么都不改。 */
export function realmAct(r:CupRealm,id:string,action:RealmAction,now:number,ctx:RealmContext,random:()=>number){
 if(now<r.start)fail('秘境还没开启');
 if(now>=r.end)fail('秘境已经关闭');
 advanceRealm(r,now,ctx);
 const p=r.players[id];if(!p)fail('你没有进入这一届秘境');
 if(!alive(p))fail('你已经出局了，可以继续看秘境战报');
 const cost=realmCost[action.type];if(p.ap<cost)fail(`行动力不够：要 ${cost} 点，现在 ${p.ap} 点`);
 const seed=()=>Math.floor(random()*4294967296)>>>0;
 const reach=(to:number)=>{if(!Number.isInteger(to)||!realmMap[to])fail('没有这个地点');if(ringGone(r,to))fail('那里已经崩塌了');return to};
 // 埋伏只到自己下一次行动；窥天镜看到的也只到下次行动
 const wasAmbush=p.ambush;p.ambush=undefined;p.vision=undefined;
 switch(action.type){
  case 'move':case 'sneak':{
   const to=reach(action.to);if(!realmMap[p.node].links.includes(to))fail('只能走到相邻的地点');
   p.ap-=cost;p.node=to;
   if(action.type==='move'){
    const lurker=Object.entries(r.players).find(([x,q])=>x!==id&&q.node===to&&q.ambush&&visible(q,now)&&!(p.hidden&&p.hidden>now));
    if(lurker){lurker[1].ambush=undefined;clash(r,now,lurker[0],id,ctx,seed(),true)}
   }
   break;
  }
  case 'explore':{
   p.ap-=cost;
   const node=realmMap[p.node],window=Math.floor(now/(12*3600000)),e=r.explored[p.node];
   const count=e&&e.window===window?e.n:0;r.explored[p.node]={n:count+1,window};
   const base=Math.round(realmRules.explorePoints[node.ring]/(1+count));
   const roll=random();
   if(node.spring)heal(p,ctx.team(id),realmRules.springHeal);
   if(roll<realmRules.beastOdds){
    const mine=lineup(p,id,ctx),beast=beastOf(node.ring,random,mine);
    if(!mine.length){log(r,now,`${ctx.name(id)}在${node.name}撞上妖兽，灵宠都倒下了，只能逃走`,p.node,'flee');break}
    const st=teamFight(mine,beast,seed(),ctx.bv,node.field);
    st.sides[0].pets.forEach(x=>{p.hp[x.petId]=Math.max(0,x.hp)});
    if(st.end?.winner===0){p.points+=base*2;if(random()<0.4)gain(p,random);log(r,now,`${ctx.name(id)}在${node.name}斩杀妖兽，得 ${base*2} 秘境积分`,p.node,'beast',beast[0].kind)}
    else log(r,now,`${ctx.name(id)}在${node.name}被妖兽击退`,p.node,'beastLost',beast[0].kind);
   }else{
    p.points+=base;
    if(node.ring===3&&random()<realmRules.inheritOdds){p.points+=realmRules.inheritPoints;log(r,now,`${ctx.name(id)}在传承殿得到上古传承，秘境积分 +${realmRules.inheritPoints}！`,p.node,'inherit')}
    else if(roll<realmRules.beastOdds+realmRules.itemOdds)gain(p,random);
   }
   break;
  }
  case 'ambush':p.ap-=cost;p.ambush=true;break;
  case 'challenge':{
   const q=r.players[action.target];
   if(!q||action.target===id||q.node!==p.node||!visible(q,now))fail('这里没有这位道友');
   p.ap-=cost;clash(r,now,id,action.target,ctx,seed(),false);break;
  }
  case 'meditate':if(p.focus){p.ambush=wasAmbush;fail('已经在打坐了')}p.focus=true;break;
  case 'item':{
   const have=p.items[action.item]??0;if(have<=0)fail('没有这件法宝');
   if(action.item==='teleport')p.node=reach(action.to??-1);
   else if(action.item==='hide')p.hidden=now+realmRules.hideMs;
   else if(action.item==='decoy'){if(p.decoy)fail('替身木偶已经在身上了');p.decoy=true}
   else if(action.item==='elixir')heal(p,ctx.team(id),0.5);
   else if(action.item==='mirror'){
    const nodes:Record<number,{name:string;lives:number}[]>={};
    for(const n of realmMap[p.node].links)nodes[n]=Object.entries(r.players).filter(([x,q])=>x!==id&&q.node===n&&visible(q,now)).map(([x,q])=>({name:ctx.name(x),lives:q.lives}));
    p.vision={at:now,nodes};
   }else if(action.item==='thunder'){
    const hit=Object.entries(r.players).filter(([x,q])=>x!==id&&realmMap[p.node].links.includes(q.node)&&visible(q,now));
    for(const [x,q] of hit)for(const f of ctx.team(x))if((q.hp[f.petId]??0)>0)q.hp[f.petId]=Math.max(1,q.hp[f.petId]-Math.round(f.max*realmRules.thunderHit));
    log(r,now,`${ctx.name(id)}祭出天雷符，${hit.length?`劈中相邻 ${hit.length} 人`:'却没劈中任何人'}`,p.node,'thunder');
   }
   p.items[action.item]=have-1;
   break;
  }
 }
 p.acts++;
}
function gain(p:RealmPlayer,random:()=>number){
 const item=realmItemIds[Math.floor(random()*realmItemIds.length)];
 p.items[item]=Math.min(realmRules.itemCap,(p.items[item]??0)+1);
}
const beastKinds=['wolf','tiger','leopard','panda','turtle','fire'] as const;
/** 妖兽：越往里越强，等级跟着闯入者走。 */
function beastOf(ring:number,random:()=>number,mine:DuelFighter[]):DuelFighter[]{
 const level=Math.max(1,Math.round(mine.reduce((n,f)=>n+f.level,0)/Math.max(1,mine.length))+ring*2),stage:FightStage=ring>=2?'ascend':'adult';
 const count=ring>=2?2:1;
 return Array.from({length:count},(_,i)=>{const kind=beastKinds[Math.floor(random()*beastKinds.length)],max=petMaxHp(kind,stage,level);
  return {petId:'beast-'+i,kind,stage,level,hp:max,max,defense:petDefense(kind,stage,level),name:'妖兽'}});
}

/** 秘境关闭时的名次：活着的在前（积分、命数），出局的在后（坚持得越久越前，再看积分）。 */
export function realmStanding(r:CupRealm,order:(id:string)=>number){
 return Object.entries(r.players).sort(([x,a],[y,b])=>Number(!alive(a))-Number(!alive(b))||(alive(a)?b.points-a.points||b.lives-a.lives:(b.outAt??0)-(a.outAt??0)||b.points-a.points)||order(x)-order(y)).map(([id])=>id);
}

/** 一位道友在秘境里能看到的：自己的一切；所在和相邻地点有几个人（隐身的不算）；同处的人是谁；还有公开的秘境战报。 */
export function realmView(r:CupRealm,id:string|undefined,now:number){
 const me=id?r.players[id]:undefined,at=me?.node;
 const here=(n:number)=>Object.entries(r.players).filter(([x,q])=>x!==id&&q.node===n&&visible(q,now));
 const next=r.collapsed<3?{ring:r.collapsed,at:collapseTime(r,r.collapsed)}:null;
 return {start:r.start,end:r.end,collapsed:r.collapsed,next:next&&{...next,warned:now>=next.at-realmRules.warnMs},
  alive:Object.values(r.players).filter(alive).length,total:Object.keys(r.players).length,
  me:me?{node:me.node,lives:me.lives,ap:me.ap,nextAp:me.ap<realmRules.apMax&&alive(me)?me.apAt+realmRules.apEveryMs:null,focus:!!me.focus,points:me.points,hp:me.hp,items:me.items,
   hidden:me.hidden&&me.hidden>now?me.hidden:null,ambush:!!me.ambush,decoy:!!me.decoy,out:!alive(me),vision:me.vision?.nodes??null,
   here:at===undefined?[]:here(at).map(([x,q])=>({id:x,lives:q.lives})),
   near:at===undefined?{}:Object.fromEntries(realmMap[at].links.map(n=>[n,here(n).length]))}:null,
  log:r.log.slice(-60).reverse()};
}
