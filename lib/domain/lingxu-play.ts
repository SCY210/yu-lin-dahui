/** 灵墟寻宝 (docs/LINGXU.md) 在服务器上的那一半：生成棋盘、掷骰子、翻格子、发灵兽币和道具。骰子点数、事件和奖励都由
 * 服务器的随机数决定，页面只播结果，所以改页面刷不到东西。每位球友一条私有记录（D1 表 pet_lingxu，drizzle/0023），
 * 和灵兽币流水、灵宠道具在同一个事务里保存（app/api/pet-lingxu/route.ts）。 */
import {battleRulesVersion,battlePotions,seededRandom} from './pet-battle-rules';
import {teamFight} from './pet-team-battle';
import {lingxuBeastCoins,lingxuEncounter} from './lingxu-beasts';
import {cupFighter} from './pet-cup';
import {activeCapture} from './pet-capture-rules';
import {fightStage} from './pet-health';
import {petBreakItem,petDrawPool,petFruitItem,petInfo,petLevelOf,type PetKind,type PetRecord} from './pet-catalog';
import {petSlots} from './pet-storage';
import {grantEgg,holding} from './pets';
import {appendPetLedger,petCoinBalance} from './treasure-ledger';
import {fail,type Player,type State} from './types';
import {lingxuEnd,lingxuRegions,lingxuRulesOf,lingxuSize,regionOf,tileInfo,type LingxuEvent,type LingxuFight,type LingxuRecord,type LingxuRules,type LingxuStatus,type MerchantOffer,type TileKind} from './lingxu';

const weights:[TileKind,number][]=[['chest',25],['herb',15],['beast',15],['portal',8],['trap',8],['fortune',7],['merchant',7],['empty',15]];
const total=weights.reduce((n,[,w])=>n+w,0);
const logKeep=20;
type Random=()=>number;
const between=(r:Random,lo:number,hi:number)=>lo+Math.floor(r()*(hi-lo+1));
const newSeed=(r:Random)=>Math.floor(r()*4294967296)>>>0;

/** 一张棋盘：同一个种子总是同一张，所以记录里只存种子。头尾是山门和宝库；传送阵和陷阱不放在头两格和最后两格。 */
export function boardOf(seed:number):TileKind[]{
 const r=seededRandom(seed),tiles:TileKind[]=[];
 for(let i=0;i<lingxuSize;i++){
  if(i===0){tiles.push('start');continue}
  if(i===lingxuEnd){tiles.push('end');continue}
  let kind:TileKind;
  do{let x=r()*total;kind=weights.find(([,w])=>(x-=w)<0)?.[0]??'empty'}
  while((kind==='portal'||kind==='trap')&&(i<3||i>lingxuEnd-3||tiles[i-1]===kind));
  tiles.push(kind);
 }
 return tiles;
}

export function freshRecord(random:Random,day:string):LingxuRecord{
 return {v:1,seed:newSeed(random),round:1,pos:0,seen:[0],dice:0,grantDay:'',buyDay:day,bought:0,log:[],total:{coins:0,rolls:0,rounds:0}};
}
/** 每天第一次打开（马德里日期）送当天的骰子，攒满上限就不再加；买的次数每天清零。 */
export function refreshDay(rec:LingxuRecord,day:string,rules:LingxuRules):LingxuRecord{
 let next=rec;
 if(rec.grantDay!==day)next={...next,grantDay:day,dice:Math.max(rec.dice,Math.min(rules.hold,rec.dice+rules.freePerDay))};
 if(rec.buyDay!==day)next={...next,buyDay:day,bought:0};
 return next;
}

/** 能带进灵墟的：背包里已破壳、没被羁押的灵宠，按等级从高到低。 */
export function lingxuPets(p:Player,now:number){
 return petSlots(p.pets).bag.filter(x=>fightStage(x)&&!activeCapture(x,now)).sort((a,b)=>petLevelOf(b)-petLevelOf(a));
}
const petName=(x:PetRecord)=>x.name??petInfo(x.kind)?.name??'灵宠';
export function chosenPet(p:Player,rec:LingxuRecord,now:number){
 const all=lingxuPets(p,now);return all.find(x=>x.id===rec.petId)??all[0];
}

export function lingxuStatus(s:State,p:Player,rec:LingxuRecord,clock:{day:string;now:number;resetAt:number},last?:LingxuEvent,canEdit?:boolean):LingxuStatus{
 const tiles=boardOf(rec.seed),seen=new Set(rec.seen),pets=lingxuPets(p,clock.now),mine=chosenPet(p,rec,clock.now);
 return {day:clock.day,now:clock.now,resetAt:clock.resetAt,rules:lingxuRulesOf(s),...(canEdit?{canEdit:true as const}:{}),round:rec.round,pos:rec.pos,tiles:tiles.map((t,i)=>seen.has(i)?t:null),
  dice:rec.dice,bought:rec.bought,...(rec.offer?{offer:rec.offer}:{}),...(mine?{petId:mine.id}:{}),log:rec.log,total:rec.total,balance:petCoinBalance(s,p.id),
  pets:pets.map(x=>({id:x.id,kind:x.kind,stage:fightStage(x)!,name:petName(x),level:petLevelOf(x)})),...(last?{last}:{})};
}

type Grant={coins?:number;item?:'fruit'|'heal'|'revive'|'break'|'pill';egg?:true;dice?:number};
const itemNames={fruit:petFruitItem.name,heal:battlePotions.heal.name,revive:battlePotions.revive.name,break:petBreakItem.name,pill:'化形丹'} as const;
function giveItem(p:Player,item:NonNullable<Grant['item']>){
 const h=holding(p);
 if(item==='fruit')h.fruits=(h.fruits??0)+1;
 else if(item==='break')h.breaks=(h.breaks??0)+1;
 else if(item==='pill')h.pills=(h.pills??0)+1;
 else h.potions={...h.potions,[item]:(h.potions?.[item]??0)+1};
}

/** 妖兽拦路（2026-12-16 宗主改成真的开打、有画面）：带去的灵宠满血，和这一段的一只大妖或一群三只小妖按团体斗法打一场
 * （lib/domain/lingxu-beasts.ts）。不扣真实气血。存下双方阵容和种子，页面用同一个 teamFight 再打一次来播。 */
function beastFight(s:State,pet:PetRecord|undefined,region:number,random:Random):LingxuFight|null{
 if(!pet)return null;
 const mine=cupFighter(s,pet);if(!mine)return null;
 const foes=lingxuEncounter(newSeed(random),region,{stage:mine.stage,level:mine.level},s.settings.petStudio),seed=newSeed(random);
 const st=teamFight([mine],foes,seed,battleRulesVersion),face=(f:typeof mine)=>({kind:f.kind,stage:f.stage,name:f.name||petName(pet),level:f.level});
 const rounds=Math.max(1,Math.ceil(st.steps.filter(x=>x.kind==='skill').length/2)),downed=st.sides[1].pets.filter(p=>p.hp<=0).length;
 return {won:st.end?.winner===0,rounds,mine:face(mine),foe:face(foes[0]),foes:foes.map(face),downed,replay:{seed,v:battleRulesVersion,mine,foes}};
}
/** 翻开一格：返回这格的说明和要发的东西（棋子的去向由调用方处理传送阵和陷阱）。 */
function resolve(s:State,p:Player,rec:LingxuRecord,tile:number,kind:TileKind,random:Random,now:number):{text:string;grant:Grant;fight?:LingxuFight;offer?:MerchantOffer;move?:number}{
 const region=regionOf(tile),m=region.mult;
 switch(kind){
  case 'chest':{const coins=Math.round(between(random,8,30)*m);return {text:`打开宝箱，得到 ${coins} 灵兽币。`,grant:{coins}}}
  case 'empty':{const coins=random()<.5?0:between(random,1,5);return {text:coins?`风吹开落叶，捡到 ${coins} 灵兽币。`:'一片空地，四下无声。',grant:coins?{coins}:{}}}
  case 'herb':{const x=random(),item=x<.55?'fruit':x<.85?'heal':x<.95?'revive':'break';return {text:`采到「${itemNames[item]}」，已放进灵宠园。`,grant:{item}}}
  case 'fortune':return {text:'遇到机缘，白得 1 个寻灵骰。',grant:{dice:1}};
  case 'portal':{const n=between(random,2,4);return {text:`踩中传送阵，往前送 ${n} 格。`,grant:{},move:n}}
  case 'trap':{const n=between(random,2,3);return {text:`踩中陷阱，往回退 ${n} 格。`,grant:{},move:-n}}
  case 'merchant':{
   const x=random(),offer:MerchantOffer=x<.6?{kind:'dice',price:Math.max(1,Math.round(lingxuRulesOf(s).price/2)),tile}:x<.85?{kind:'fruit',price:Math.max(1,Math.round(petFruitItem.price/2)),tile}:{kind:'heal',price:Math.max(1,Math.round(battlePotions.heal.price/2)),tile};
   return {text:'游方商人摆开货摊：半价卖一样东西。',grant:{},offer};
  }
  case 'beast':{
   const f=beastFight(s,chosenPet(p,rec,now),lingxuRegions.indexOf(region),random);
   if(!f)return {text:'妖兽打量了你一眼，见你没带灵宠，转身走了。',grant:{}};
   const pack=(f.foes?.length??1)>1,who=pack?`一群妖兽「${f.foes!.map(x=>x.name).join('、')}」`:`妖兽「${f.foe.name}」`;
   if(!f.won)return {text:`${f.mine.name}和${who}打了 ${f.rounds} 回合，${pack&&f.downed?`打倒 ${f.downed} 只后没撑住`:'没打过'}，这次白走一趟。`,grant:{},fight:f};
   const coins=Math.round((pack?lingxuBeastCoins.pack:lingxuBeastCoins.lone)*m),item=random()<.2?'fruit' as const:undefined;
   return {text:`${f.mine.name}打了 ${f.rounds} 回合${pack?'，把':'赶走'}${who}${pack?'全部打倒':''}，得到 ${coins} 灵兽币${item?`和「${itemNames[item]}」`:''}。`,grant:{coins,...(item?{item}:{})},fight:f};
  }
  case 'end':{
   const coins=between(random,60,120),x=random();
   const extra:Grant=x<.03?{egg:true}:x<.13?{item:'pill'}:x<.33?{item:'break'}:{};
   return {text:`到达灵墟宝库，开出 ${coins} 灵兽币`,grant:{coins,...extra}};
  }
  default:return {text:'',grant:{}};
 }
}

/** 把一格的收获记到球友身上：灵兽币进流水，道具进灵宠园，灵蛋进仓库（仓库满了改发 80 灵兽币）。 */
function apply(s:State,p:Player,actor:string,grant:Grant,ev:LingxuEvent,now:number,rec:LingxuRecord,random:Random):LingxuRecord{
 let coins=grant.coins??0;
 if(grant.item){giveItem(p,grant.item);ev.item=itemNames[grant.item]}
 if(grant.egg){
  const kind=petDrawPool[Math.floor(random()*petDrawPool.length)] as PetKind,egg=grantEgg(s,p,kind,now);
  if(egg){ev.egg=petInfo(kind)?.name??'灵蛋'}else coins+=80;
 }
 if(coins>0){appendPetLedger(s,{playerId:p.id,delta:coins,kind:'prize',reason:'灵墟寻宝',actor,at:now,requestId:'lingxu:'+ev.id});ev.coins=coins}
 if(grant.dice){rec={...rec,dice:Math.min(99,rec.dice+grant.dice)};ev.dice=grant.dice}
 return {...rec,total:{...rec.total,coins:rec.total.coins+(coins>0?coins:0)}};
}
/** 新的一条放最前；旧记录里的战斗回放数据去掉，只留结果（每条回放一两 KB，不能 20 条都存着） */
const slim=(e:LingxuEvent):LingxuEvent=>{if(!e.fight?.replay)return e;const {replay:_drop,...fight}=e.fight;void _drop;return {...e,fight}};
const logged=(rec:LingxuRecord,ev:LingxuEvent)=>({...rec,log:[ev,...rec.log.map(slim)].slice(0,logKeep)});

/** 掷一次寻灵骰。requestId 当这一掷的编号：同一个请求重发不会再掷（调用方先查 log）。 */
export function lingxuRoll(s:State,p:Player,actor:string,rec:LingxuRecord,requestId:string,now:number,random:Random):{rec:LingxuRecord;ev:LingxuEvent}{
 if(rec.dice<1)fail('寻灵骰用完了：明天还会送，也可以用灵兽币买');
 const tiles=boardOf(rec.seed),roll=between(random,1,6),from=rec.pos,stop=Math.min(lingxuEnd,from+roll);
 const path:number[]=[];for(let i=from+1;i<=stop;i++)path.push(i);
 let next:LingxuRecord={...rec,dice:rec.dice-1,pos:stop,seen:[...new Set([...rec.seen,stop])],total:{...rec.total,rolls:rec.total.rolls+1}};
 delete next.offer;
 const kind=tiles[stop],out=resolve(s,p,next,stop,kind,random,now);
 const ev:LingxuEvent={id:requestId,at:now,round:rec.round,roll,from,path,to:stop,kind,text:out.text,...(out.fight?{fight:out.fight}:{}),...(out.offer?{offer:out.offer}:{})};
 if(out.offer)next.offer=out.offer;
 if(out.move){
  // 传送阵、陷阱：只挪棋子、翻开落点，不再触发；被送到宝库照样开宝库
  const to=Math.max(0,Math.min(lingxuEnd,stop+out.move));
  ev.jump=ev.path.length;for(let i=stop;i!==to;i+=Math.sign(out.move))ev.path.push(i+Math.sign(out.move));
  next={...next,pos:to,seen:[...new Set([...next.seen,to])]};ev.to=to;
  if(to===lingxuEnd){const end=resolve(s,p,next,to,'end',random,now);ev.text+=' '+end.text;next=apply(s,p,actor,end.grant,ev,now,next,random);return finish(next,ev,random)}
  ev.text+=`落在「${tileInfo[tiles[to]].name}」。`;
 }
 next=apply(s,p,actor,out.grant,ev,now,next,random);
 if(next.pos===lingxuEnd)return finish(next,ev,random);
 return {rec:logged(next,ev),ev};
}
/** 到了宝库：这一轮结束，换一张新棋盘从山门再走 */
function finish(rec:LingxuRecord,ev:LingxuEvent,random:Random){
 ev.text=ev.text.replace(/。?$/,'')+(ev.item?`，还有「${ev.item}」`:'')+(ev.egg?`，还捡到一颗「${ev.egg}」灵蛋`:'')+'！换一张新棋盘，从山门再出发。';
 const next:LingxuRecord={...rec,seed:newSeed(random),round:rec.round+1,pos:0,seen:[0],total:{...rec.total,rounds:rec.total.rounds+1}};
 delete next.offer;
 return {rec:logged(next,ev),ev};
}

/** 用灵兽币买寻灵骰：每天有上限，不受攒的上限限制。 */
export function lingxuBuy(s:State,p:Player,actor:string,rec:LingxuRecord,count:number,requestId:string,now:number):{rec:LingxuRecord;ev:LingxuEvent}{
 const rules=lingxuRulesOf(s);
 if(rec.bought+count>rules.buyPerDay)fail(rules.buyPerDay?`今天最多买 ${rules.buyPerDay} 个，还能买 ${Math.max(0,rules.buyPerDay-rec.bought)} 个`:'现在不能买寻灵骰');
 const cost=rules.price*count;
 if(petCoinBalance(s,p.id)<cost)fail(`灵兽币不够：${count} 个要 ${cost}`);
 appendPetLedger(s,{playerId:p.id,delta:-cost,kind:'redeem',reason:`灵墟寻宝：买 ${count} 个寻灵骰`,actor,at:now,requestId:'lingxu-buy:'+requestId});
 const ev:LingxuEvent={id:requestId,at:now,round:rec.round,from:rec.pos,path:[],to:rec.pos,kind:'start',text:`花 ${cost} 灵兽币买了 ${count} 个寻灵骰。`,dice:count,bought:'寻灵骰'};
 return {rec:logged({...rec,dice:Math.min(99,rec.dice+count),bought:rec.bought+count},ev),ev};
}
/** 游方商人的货：买就扣灵兽币拿东西，不买就收摊。 */
export function lingxuOffer(s:State,p:Player,actor:string,rec:LingxuRecord,accept:boolean,requestId:string,now:number):{rec:LingxuRecord;ev?:LingxuEvent}{
 const o=rec.offer;if(!o)fail('商人已经走了');
 const next={...rec};delete next.offer;
 if(!accept)return {rec:next};
 if(petCoinBalance(s,p.id)<o.price)fail(`灵兽币不够：要 ${o.price}`);
 const name=o.kind==='dice'?'寻灵骰':itemNames[o.kind];
 appendPetLedger(s,{playerId:p.id,delta:-o.price,kind:'redeem',reason:`灵墟寻宝：游方商人的${name}`,actor,at:now,requestId:'lingxu-offer:'+requestId});
 if(o.kind!=='dice')giveItem(p,o.kind);
 const ev:LingxuEvent={id:requestId,at:now,round:rec.round,from:rec.pos,path:[],to:rec.pos,kind:'merchant',text:`花 ${o.price} 灵兽币从游方商人那里买下「${name}」。`,bought:name,...(o.kind==='dice'?{dice:1}:{})};
 return {rec:logged(o.kind==='dice'?{...next,dice:Math.min(99,next.dice+1)}:next,ev),ev};
}
