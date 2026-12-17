/** 灵兽世界 (docs/PET_WORLD.md) 在服务器上的那一半。每位球友一条私有记录（D1 表 pet_world，drizzle/0025）。
 * 只动这条记录的动作（种、浇、收、采集点、地标、小游戏结算、摆摆件、换跟着的灵宠）不碰宗门主数据；买种子、扩灵田、买摆件、
 * 喂灵田果、炼丹才和灵兽币流水、灵宠道具在同一个事务里保存（app/api/pet-world/route.ts）。
 * 这里没有任何一处给灵兽币：世界只出物品，物品不能卖、不能送。 */
import {addBuffWindow,buffAhead} from './pet-battle';
import {battleBuffs,battlePotions,buffAheadCap,buffUntil,elementsOf,potionHoldLimit} from './pet-battle-rules';
import {activeCapture} from './pet-capture-rules';
import {fightStage} from './pet-health';
import {gainPetAffinity,petAffinityOf,affinityRemaining,petInfo,petLevelOf,petTrainingCapMessage,type PetKind,type PetRecord} from './pet-catalog';
import {wisdomHoldLimit,wisdomPill} from './pet-skills';
import {petSlots} from './pet-storage';
import {carriedOwnPet,holding} from './pets';
import {appendPetLedger,petCoinBalance} from './treasure-ledger';
import {fail,type Player,type State} from './types';
import {bagCap,crops,decos,digLevels,explorerTitle,forageOf,fruitAffinity,gainsText,gameIds,games,itemName,logKeep,marks,pillIds,pills,plotsMax,plotsStart,rareCaps,rareKeys,seedKey,tierNames,tierOf,waterCut,worldRulesOf,
 type BagKey,type CropId,type DecoId,type DigLevel,type GameId,type PillId,type Plot,type RareKey,type WorldEvent,type WorldPet,type WorldRecord,type WorldRules,type WorldStatus,type WorldStep,type WorldItems} from './pet-world';

type Random=()=>number;
export type WorldClock={day:string;week:number;now:number;resetAt:number;weekResetAt:number};
export const freshWorld=():WorldRecord=>({v:1,plots:Array.from({length:plotsStart},()=>null),bag:{},zones:[],marks:[],forage:{day:'',ids:[]},games:{day:'',n:{}},brew:{week:0,n:{}},fed:{day:'',n:{}},deco:{owned:[],placed:[]},log:[]});
/** 按天、按周的计数过了日子就清零（马德里时间）。没变就原样返回。 */
export function currentWorld(rec:WorldRecord,clock:Pick<WorldClock,'day'|'week'>):WorldRecord{
 let next=rec;
 if(rec.forage.day!==clock.day)next={...next,forage:{day:clock.day,ids:[]}};
 if(rec.games.day!==clock.day)next={...next,games:{day:clock.day,n:{},...(rec.games.at?{at:rec.games.at}:{})}};
 if(rec.fed.day!==clock.day)next={...next,fed:{day:clock.day,n:{}}};
 if(rec.brew.week!==clock.week){const {rare:_gone,...rest}=next;void _gone;next={...rest,brew:{week:clock.week,n:{}}}}
 return next;
}
const logged=(rec:WorldRecord,ev:WorldEvent):WorldRecord=>({...rec,seq:(rec.seq??0)+1,log:[ev,...rec.log].slice(0,logKeep)});
const have=(rec:WorldRecord,k:BagKey)=>rec.bag[k]??0;
/** 往背包里放：每种最多 99 个，返回实际放入和剩余的数量。 */
function put(bag:WorldRecord['bag'],gains:Partial<Record<BagKey,number>>){
 const next={...bag},got:Record<string,number>={},left:WorldItems={};
 for(const [k,n] of Object.entries(gains) as [BagKey,number][]){const add=Math.max(0,Math.min(n,bagCap-(next[k]??0)));if(add<n)left[k]=n-add;if(add){next[k]=(next[k]??0)+add;got[k]=add}}
 return {bag:next,got,left};
}
function take(bag:WorldRecord['bag'],k:BagKey,n:number){const next={...bag},left=(next[k]??0)-n;if(left>0)next[k]=left;else delete next[k];return next}
const distinct=(plots:number[])=>[...new Set(plots)];
/** 稀有物每周封顶 (rareCaps)：超出的那几个换成普通的。只管小游戏和采集点刚抽出来的东西；地标的一次性奖励、已经暂存的不再算。 */
function capRare(rec:WorldRecord,gains:WorldItems):{gains:WorldItems;rare:WorldRecord['rare']}{
 const week=rec.brew.week,n:Partial<Record<RareKey,number>>={...(rec.rare?.week===week?rec.rare.n:{})},out:WorldItems={...gains};let hit=false;
 for(const k of rareKeys){
  const want=out[k]??0;if(!want)continue;hit=true;
  const ok=Math.max(0,Math.min(want,rareCaps[k].cap-(n[k]??0))),over=want-ok;
  if(ok){out[k]=ok;n[k]=(n[k]??0)+ok}else delete out[k];
  if(over){const to=rareCaps[k].instead;out[to]=(out[to]??0)+over}
 }
 return {gains:out,rare:hit?{week,n}:rec.rare};
}

/* ---------- 跟着的灵宠 ---------- */
/** 能带进世界的：背包里已破壳、没被羁押的灵宠，按等级从高到低 */
export function worldPets(p:Player,now:number){return petSlots(p.pets).bag.filter(x=>fightStage(x)&&!activeCapture(x,now)).sort((a,b)=>petLevelOf(b)-petLevelOf(a))}
export function followPet(p:Player,rec:WorldRecord,now:number){
 return pickPet(p,rec,now,worldPets(p,now));
}
function pickPet(p:Player,rec:WorldRecord,now:number,all:PetRecord[]){
 const chosen=all.find(x=>x.id===rec.petId);if(chosen)return chosen;
 const carried=carriedOwnPet(p.pets,now)?.id;
 return all.find(x=>x.id===carried)??all[0];
}
const petName=(x:PetRecord)=>x.name??petInfo(x.kind)?.name??'灵宠';
const petElements=(kind:PetKind):string[]=>kind==='arceus'?['全']:elementsOf(kind);

export const worldBasis=(revision:number,rec:WorldRecord,clock:WorldClock)=>revision+'.'+(rec.seq??0)+'.'+clock.day;
export function worldStep(playerId:string,revision:number,rules:WorldRules,rec:WorldRecord,clock:WorldClock):WorldStep{
 const taken=new Set(rec.forage.ids);
 return {basis:worldBasis(revision,rec,clock),day:clock.day,now:clock.now,resetAt:clock.resetAt,weekResetAt:clock.weekResetAt,rules,
  plots:rec.plots,bag:rec.bag,parcels:rec.parcels??{},rare:rec.rare?.week===rec.brew.week?rec.rare.n:{},zones:rec.zones,marks:rec.marks,...(rec.marks.length>=marks.length?{title:explorerTitle}:{}),
  forage:forageOf(clock.day,playerId).filter(f=>f.zone!=='mist'||rec.zones.includes('mist')).map(f=>({...f,taken:taken.has(f.id),held:rec.forage.held?.[f.id]})),
  games:Object.fromEntries(gameIds.map(g=>[g,rec.games.n[g]??0])) as Record<GameId,number>,brewed:Object.fromEntries(pillIds.map(k=>[k,rec.brew.n[k]??0])) as Record<PillId,number>,deco:rec.deco};
}
export function worldStatus(s:State,p:Player,rec:WorldRecord,clock:WorldClock,last?:WorldEvent,canEdit?:boolean):WorldStatus{
 const h=p.pets,all=worldPets(p,clock.now),mine=pickPet(p,rec,clock.now,all);
 const pets:WorldPet[]=all.map(x=>{
  const remaining=affinityRemaining(petAffinityOf(x),x.kind);
  return {id:x.id,kind:x.kind,stage:fightStage(x)!,name:petName(x),level:petLevelOf(x),elements:petElements(x.kind),fed:rec.fed.n[x.id]??0,capped:remaining<=0,remaining};
 });
 return {...worldStep(p.id,s.revision,worldRulesOf(s),rec,clock),...(canEdit?{canEdit:true as const}:{}),balance:petCoinBalance(s,p.id),
  potions:{heal:h?.potions?.heal??0,revive:h?.potions?.revive??0,wisdom:h?.potions?.wisdom??0,regen:h?.potions?.regen??0,raid:h?.potions?.raid??0,healMax:potionHoldLimit,wisdomMax:wisdomHoldLimit,regenUntil:buffUntil(h?.buffs?.regen,clock.now),raidUntil:buffUntil(h?.buffs?.raid,clock.now)},
  ...(mine?{petId:mine.id}:{}),pets,log:rec.log,...(last?{last}:{})};
}

/* ---------- 只动世界记录的动作 ---------- */
export function worldPlant(rec:WorldRecord,plots:number[],crop:CropId,id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 const list=distinct(plots),c=crops[crop];
 for(const i of list){if(i>=rec.plots.length)fail('这块灵田还没开垦');if(rec.plots[i])fail('这块灵田已经种着东西了')}
 if(have(rec,seedKey(crop))<list.length)fail(`${c.name}种子不够：要 ${list.length} 颗，背包里有 ${have(rec,seedKey(crop))} 颗`);
 const planted:Plot={crop,at:now,ready:now+c.grow},next=rec.plots.map((p,i)=>list.includes(i)?{...planted}:p);
 const ev:WorldEvent={id,at:now,kind:'plant',text:`种下 ${list.length} 块${c.name}，${Math.round(c.grow/3600000)} 小时后熟。`};
 return {rec:logged({...rec,plots:next,bag:take(rec.bag,seedKey(crop),list.length)},ev),ev};
}
/** 每块地每次种下可以浇一次水：剩下的时间少 25% */
export function worldWater(rec:WorldRecord,plots:number[],id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 const list=distinct(plots).filter(i=>{const p=rec.plots[i];return !!p&&!p.watered&&p.ready>now});
 if(!list.length)fail('没有要浇水的灵田：每块地每次种下只能浇一次，熟了的不用浇');
 const next=rec.plots.map((p,i)=>p&&list.includes(i)?{...p,ready:Math.round(now+(p.ready-now)*(1-waterCut)),watered:true as const}:p);
 const ev:WorldEvent={id,at:now,kind:'water',text:`给 ${list.length} 块灵田浇了水，剩下的时间少 ${waterCut*100}%。`};
 return {rec:logged({...rec,plots:next},ev),ev};
}
export function worldHarvest(rec:WorldRecord,plots:number[],id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 const ripe=distinct(plots).filter(i=>{const p=rec.plots[i];return !!p&&p.ready<=now});
 if(!ripe.length)fail('还没有熟的');
 let bag=rec.bag;const got:Record<string,number>={},next=[...rec.plots];let full='';
 for(const i of ripe){
  const p=next[i]!,c=crops[p.crop],room=bagCap-(bag[p.crop]??0);
  // 背包放不下的留在地里，熟了放着不会坏
  if(room<c.yield){full=c.name;continue}
  bag={...bag,[p.crop]:(bag[p.crop]??0)+c.yield};got[p.crop]=(got[p.crop]??0)+c.yield;next[i]=null;
 }
 if(!Object.keys(got).length)fail(`背包里的${full}已经有 ${bagCap} 个了，先用掉一些再收`);
 const ev:WorldEvent={id,at:now,kind:'harvest',text:`收获 ${gainsText(got)}。${full?`${full}背包满了，剩下的先留在地里。`:''}`,gains:got};
 return {rec:logged({...rec,plots:next,bag},ev),ev};
}
const pick=<T,>(r:Random,list:readonly T[])=>list[Math.floor(r()*list.length)];
const between=(r:Random,lo:number,hi:number)=>lo+Math.floor(r()*(hi-lo+1));
const rareSeed=(r:Random):BagKey=>r()<.5?'s:tongxin':'s:yuehua';
/** 每日采集点：走到点开拿药草或种子，每个点每天一次；雾谷的最好 */
export function worldForage(rec:WorldRecord,playerId:string,spot:string,id:string,clock:Pick<WorldClock,'day'|'now'>,random:Random):{rec:WorldRecord;ev:WorldEvent}{
 const f=forageOf(clock.day,playerId).find(x=>x.id===spot);
 if(!f)fail('这个采集点今天不在这里了');
 if(f.zone==='mist'&&!rec.zones.includes('mist'))fail('还没拿到雾谷路引，进不了雾谷');
 if(rec.forage.ids.includes(f.id))fail('这个采集点今天已经采过了，明天再来');
 const fresh=!rec.forage.held?.[spot],capped=fresh?capRare(rec,
  f.zone==='mist'?(random()<.4?{[rareSeed(random)]:1,huanhun:1}:{huanhun:2,chizhi:1}):
  f.zone==='bamboo'?(random()<.6?{chizhi:between(random,1,2)}:{huanhun:1}):
  f.zone==='flower'?{wudao:between(random,1,2)}:
  f.zone==='spring'||f.zone==='lake'?{[seedKey(pick(random,['bibo','huanhun'] as const))]:between(random,1,2)}:
  f.zone==='maple'?(random()<.5?{chizhi:between(random,1,2)}:{wudao:1}):
  f.zone==='frost'?(random()<.5?{huanhun:1}:{[seedKey(pick(random,['zidian','qinglan'] as const))]:between(random,1,2)}):
  {[seedKey(pick(random,['zhuyan','qinglan','jinsui','zidian','chizhi','wudao'] as const))]:between(random,1,2)}):null;
 const gains:WorldItems=capped?capped.gains:rec.forage.held![spot],rare=capped?capped.rare:rec.rare;
 const {bag,got,left}=put(rec.bag,gains),held={...rec.forage.held};
 if(Object.keys(left).length){
  // 按采集点记住本次完整结果。留到零点，不扣点，也不能靠反复点击换掉落。
  const text=`背包放不下，${gainsText(gains)} 留在原处。今天腾出位置后再来采。`;
  if(held[spot])fail(text);
  held[spot]=gains;
  const ev:WorldEvent={id,at:clock.now,kind:'forage',text};
  return {rec:logged({...rec,...(rare?{rare}:{}),forage:{...rec.forage,held}},ev),ev};
 }
 delete held[spot];
 const ev:WorldEvent={id,at:clock.now,kind:'forage',text:`采到 ${gainsText(got)}。`,gains:got};
 return {rec:logged({...rec,bag,...(rare?{rare}:{}),forage:{day:clock.day,ids:[...rec.forage.ids,f.id],...(Object.keys(held).length?{held}:{})}},ev),ev};
}
/** 地标：第一次点开拿一次性奖励，记进探索图录；洞口打开古洞，矿车里的路引打开雾谷 */
export function worldMark(rec:WorldRecord,markId:string,id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 const m=marks.find(x=>x.id===markId);if(!m)fail('没有这处地标');
 if((m.zone==='cave'||m.zone==='mist')&&!rec.zones.includes(m.zone))fail(m.zone==='cave'?'还没找到古洞的洞口':'还没拿到雾谷路引，进不了雾谷');
 if(rec.marks.includes(m.id))fail('这处地标已经记进探索图录了');
 const {bag,got,left}=put(rec.bag,m.gain??{});
 if(Object.keys(left).length)fail(`背包放不下${gainsText(left)}，地标奖励还在，腾出位置后再来。`);
 const found=[...rec.marks,m.id],all=found.length>=marks.length;
 const zones=m.unlock&&!rec.zones.includes(m.unlock)?[...rec.zones,m.unlock]:rec.zones;
 const ev:WorldEvent={id,at:now,kind:'mark',mark:m.id,text:`发现地标「${m.name}」：${m.text}${Object.keys(got).length?`得到 ${gainsText(got)}。`:''}${m.unlock==='cave'?'古洞可以进了。':m.unlock==='mist'?'拿到雾谷路引，雾谷可以进了。':''}${all?`${marks.length} 处地标全部找到，得到称号「${explorerTitle}」。`:''}`,
  ...(Object.keys(got).length?{gains:got}:{}),...(m.unlock&&zones!==rec.zones?{unlocked:m.unlock}:{})};
 return {rec:logged({...rec,bag,marks:found,zones},ev),ev};
}
/** 各档奖励。乱报分数最多也只拿到最高档；每天有奖励的次数有限。 */
function gamePrize(game:GameId,tier:number,hasMist:boolean,r:Random,rich=1):{gains:Partial<Record<BagKey,number>>;pass?:true}{
 const g:Partial<Record<BagKey,number>>={},add=(k:BagKey,n=1)=>{g[k]=(g[k]??0)+n};let pass:true|undefined;
 const tryPass=(chance:number)=>{if(r()<chance){if(hasMist)add('s:tongxin');else pass=true}};
 if(game==='fish'){add('fish',tier);if(tier>=2&&r()<(tier===3?.35:.15))add('goldfish');if(tier===3){if(r()<.12)add('s:tongxin');tryPass(.06)}}
 else if(game==='herb'){add('chizhi',tier===1?1:2);if(tier>=2)add('huanhun',tier-1);if(tier===3&&r()<.2)add('s:yuehua')}
 else if(game==='bug'){add('dust',tier);if(tier>=2&&r()<(tier===3?.35:.15))add('rainbow');if(tier===3&&r()<.12)add('s:tongxin')}
 // 踏波：碧波莲子的种子，档位高了带一条灵鱼；观星：悟道花，档位高了带一份蝶粉。稀有的只有最高档的小机会
 else if(game==='hop'){add('s:bibo',tier);if(tier>=2)add('fish');if(tier===3&&r()<.1)add('s:tongxin')}
 else if(game==='star'){add('wudao',tier>=2?2:1);if(tier>=2)add('dust');if(tier===3&&r()<.12)add('s:yuehua')}
 // 挖宝：洞越深 rich 越大，灵石多一点，玄铁、月华草种子、雾谷路引更容易出
 else{add('stone',tier+(rich>1.5?1:0));if(tier>=2&&r()<Math.min(.9,(tier===3?.35:.15)*rich))add('iron');if(tier===3){if(r()<.15*rich)add('s:yuehua');tryPass(.06*rich)}}
 return {gains:g,...(pass?{pass}:{})};
}
/** 小游戏结算：手机上玩完只报一次分数和用时。分数超出能打到的范围、用时短得不可能、两局挨得太近都拒绝；奖励由服务器按分数档随机。 */
export function worldGame(rec:WorldRecord,rules:WorldRules,game:GameId,score:number,ms:number,id:string,now:number,random:Random,level:DigLevel='shallow'):{rec:WorldRecord;ev:WorldEvent}{
 const dig=game==='dig'?digLevels[level]:null,info={...games[game],...(dig?{name:`${games.dig.name}（${dig.name}）`,max:dig.gems+dig.bonus,minMs:dig.minMs}:{})};
 if(info.zone==='cave'&&!rec.zones.includes('cave'))fail('还没找到古洞的洞口');
 if(score>info.max||ms<info.minMs||(info.perScoreMs&&ms<score*info.perScoreMs))fail('这局成绩不对，没有记下');
 // 挖宝：比宝物还多的分数只能是全部清完（宝物全拿 + bonus），而且清完一个洞要花够时间
 if(dig&&score>dig.gems&&(score!==dig.gems+dig.bonus||ms<dig.winMs))fail('这局成绩不对，没有记下');
 const played=rec.games.n[game]??0,rewarded=played<rules.gamesPerDay,tier=tierOf(game,score,level);
 if(!rewarded)return {rec,ev:{id,at:now,kind:'game',game,score,tier,rewarded,text:`${info.name} ${score} 分。今天的奖励次数用完了，这局只算练手。`}};
 if(rec.parcels?.[game])fail('上局还有奖励暂存在背包，请先领取或选择练习。');
 const prev=rec.games.at?.[game];if(prev!==undefined&&now-prev<info.minMs)fail('上一局刚结束，歇一下再来');
 let bag=rec.bag,got:Record<string,number>={},leftover:WorldItems={},zones=rec.zones,unlocked:'mist'|undefined,rare=rec.rare;
 if(tier>0){
  const prize=gamePrize(game,tier,rec.zones.includes('mist'),random,dig?.rich),capped=capRare(rec,prize.gains);rare=capped.rare;({bag,got,left:leftover}=put(rec.bag,capped.gains));
  if(prize.pass){zones=[...rec.zones,'mist'];unlocked='mist'}
 }
 const left=Math.max(0,rules.gamesPerDay-played-1),pending=Object.keys(leftover).length>0;
 const parcels=pending?{...rec.parcels,[game]:{id,items:leftover}}:rec.parcels;
 const text=tier===0?`${info.name} ${score} 分，${tierNames[0]}，这次没有奖励。今天还有 ${left} 次有奖励。`
  :`${info.name} ${score} 分，${tierNames[tier]}：${gainsText(got)||'背包已满'}${pending?'。暂存 '+gainsText(leftover)+'，可到背包领取':''}${unlocked?'，还得到一张雾谷路引，雾谷可以进了':''}。今天还有 ${left} 次有奖励。`;
 const ev:WorldEvent={id,at:now,kind:'game',game,score,tier,rewarded,text,...(Object.keys(got).length?{gains:got}:{}),...(unlocked?{unlocked}:{})};
 return {rec:logged({...rec,bag,zones,parcels,...(rare?{rare}:{}),games:{day:rec.games.day,n:{...rec.games.n,[game]:played+1},at:{...rec.games.at,[game]:now}}},ev),ev};
}
/** 每种小游戏至多保留一份待领物品。只领取原先抽中的物品，不重算奖励。 */
export function worldClaim(rec:WorldRecord,game:GameId,parcel:string,release:boolean,id:string,now:number){
 const item=rec.parcels?.[game];
 if(!item||item.id!==parcel)fail('409: 这份暂存已变化，请刷新背包');
 const {bag,got,left}=put(rec.bag,item.items);
 const remains=Object.keys(left).length>0;
 if(!release&&!Object.keys(got).length)fail('背包还放不下，请先腾出位置');
 const parcels={...rec.parcels};
 if(remains&&!release)parcels[game]={id,items:left};else delete parcels[game];
 const ev:WorldEvent={id,at:now,kind:'claim',game,text:(Object.keys(got).length?`领取了${gainsText(got)}。`:'')+
  (remains?(release?'已放弃放不下的物品。':'剩余物品继续暂存。'):''),gains:got};
 return {ev,rec:logged({...rec,bag,parcels},ev)};
}
/** 摆件摆出来或收起来（只好看） */
export function worldPlace(rec:WorldRecord,deco:DecoId,on:boolean,id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 if(!rec.deco.owned.includes(deco))fail(`还没有${decos[deco].name}，先去杂货铺买`);
 const placed=on?[...new Set([...rec.deco.placed,deco])]:rec.deco.placed.filter(d=>d!==deco);
 const ev:WorldEvent={id,at:now,kind:'place',text:on?`把${decos[deco].name}摆在了灵田边。`:`把${decos[deco].name}收了起来。`};
 return {rec:logged({...rec,deco:{...rec.deco,placed}},ev),ev};
}

/* ---------- 花灵兽币、动灵宠园的动作：和宗门主数据同一个事务 ---------- */
const pay=(s:State,p:Player,actor:string,cost:number,reason:string,key:string,now:number)=>{
 if(petCoinBalance(s,p.id)<cost)fail(`灵兽币不够：要 ${cost}`);
 appendPetLedger(s,{playerId:p.id,delta:-cost,kind:'redeem',reason,actor,at:now,requestId:key});
};
/** 杂货铺买普通种子；稀有种子不卖 */
export function worldBuy(s:State,p:Player,actor:string,rec:WorldRecord,crop:CropId,count:number,price:number,id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 const unit=worldRulesOf(s).seeds[crop],c=crops[crop];
 if(c.price===undefined||unit===undefined)fail(`${c.name}种子不卖，只能靠探索和小游戏得`);
 if(unit!==price)fail('409: 价格已更新，请重新确认');
 if(have(rec,seedKey(crop))+count>bagCap)fail(`${c.name}种子最多存 ${bagCap} 颗，背包里有 ${have(rec,seedKey(crop))} 颗`);
 pay(s,p,actor,unit*count,`灵兽世界：${c.name}种子 ×${count}`,'world-buy:'+id,now);
 const ev:WorldEvent={id,at:now,kind:'buy',text:`花 ${unit*count} 灵兽币买了 ${count} 颗${c.name}种子。`,gains:{[seedKey(crop)]:count},spent:unit*count};
 return {rec:logged({...rec,bag:put(rec.bag,{[seedKey(crop)]:count}).bag},ev),ev};
}
export function worldExpand(s:State,p:Player,actor:string,rec:WorldRecord,price:number,id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 if(rec.plots.length>=plotsMax)fail(`灵田最多 ${plotsMax} 块，已经开满了`);
 const cost=worldRulesOf(s).plots[rec.plots.length-plotsStart];
 if(cost!==price)fail('409: 价格已更新，请重新确认');
 pay(s,p,actor,cost,`灵兽世界：开垦第 ${rec.plots.length+1} 块灵田`,'world-expand:'+id,now);
 const ev:WorldEvent={id,at:now,kind:'expand',text:`花 ${cost} 灵兽币开垦了第 ${rec.plots.length+1} 块灵田。`,spent:cost};
 return {rec:logged({...rec,plots:[...rec.plots,null]},ev),ev};
}
/** 摆件每种只能买一个，买来直接摆上；只好看，不加任何数值 */
export function worldDeco(s:State,p:Player,actor:string,rec:WorldRecord,deco:DecoId,price:number,id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 if(rec.deco.owned.includes(deco))fail(`${decos[deco].name}已经有了，每种只能买一个`);
 const cost=worldRulesOf(s).deco[deco];
 if(cost!==price)fail('409: 价格已更新，请重新确认');
 pay(s,p,actor,cost,`灵兽世界：摆件「${decos[deco].name}」`,'world-deco:'+id,now);
 const ev:WorldEvent={id,at:now,kind:'deco',text:`花 ${cost} 灵兽币买下「${decos[deco].name}」，已经摆在灵田边。`,spent:cost};
 return {rec:logged({...rec,deco:{owned:[...rec.deco.owned,deco],placed:[...rec.deco.placed,deco]}},ev),ev};
}
/** 喂灵田果：自己五行的 ×1.5；每只灵宠每天有上限（同心果也算），和摸摸、喂灵果、蟠桃分开计；照样受 Lv25 的培养上限 */
export function worldFeed(s:State,p:Player,rec:WorldRecord,petId:string,crop:CropId,count:number,id:string,now:number):{rec:WorldRecord;ev:WorldEvent}{
 const pet=worldPets(p,now).find(x=>x.id===petId),c=crops[crop],limit=worldRulesOf(s).fedPerDay;
 if(!pet)fail('只能喂背包里已破壳、没被羁押的灵宠');
 if(!c.affinity)fail(`${c.name}不是灵田果，灵宠不吃`);
 if(have(rec,crop)<count)fail(`${c.name}不够：背包里有 ${have(rec,crop)} 个`);
 const fed=rec.fed.n[pet.id]??0;
 if(fed+count>limit)fail(limit?`${petName(pet)}今天最多吃 ${limit} 个灵田果，还能吃 ${Math.max(0,limit-fed)} 个`:'现在不能喂灵田果');
 const each=fruitAffinity(crop,petElements(pet.kind)),remaining=affinityRemaining(petAffinityOf(pet),pet.kind);
 const used=Math.min(count,Math.ceil(remaining/each)),gain=gainPetAffinity(pet,each*used);
 if(!gain)fail(petTrainingCapMessage);
 const ev:WorldEvent={id,at:now,kind:'feed',affinity:gain,text:`${petName(pet)}吃了 ${used} 个${c.name}，亲密 +${gain}${each>c.affinity?'（爱吃的五行 ×1.5）':''}。${used<count?'达到培养上限，多余的果子已保留。':''}`};
 return {rec:logged({...rec,bag:take(rec.bag,crop,used),fed:{...rec.fed,n:{...rec.fed.n,[pet.id]:fed+used}}},ev),ev};
}
const pillStock=(p:Player,pill:PillId,now:number,count:number,immediate:boolean):string|null=>{
 const h=p.pets;
 if(pill==='heal'||pill==='revive')return (h?.potions?.[pill]??0)+count>potionHoldLimit?`${battlePotions[pill].name}最多存 ${potionHoldLimit} 颗，先用掉一些`:null;
 if(pill==='wisdom')return (h?.potions?.wisdom??0)+count>wisdomHoldLimit?`${wisdomPill.name}最多存 ${wisdomHoldLimit} 颗，先用掉一些`:null;
 if(!immediate)return (h?.potions?.[pill]??0)+count>potionHoldLimit?`${battleBuffs[pill].name}最多存 ${potionHoldLimit} 颗`:null;
 return buffAhead(h,pill,now)>=buffAheadCap?`${battleBuffs[pill].name}最多攒 ${buffAheadCap/3600000} 小时`:null;
};
/** 炼丹：配方写在墙上，炼一次马上出一颗，放进灵宠园原来的位置（回春丹、还魂丹、悟道丹进储物戒；回元丹、伏魔丹和买的一样当场服下）。
 * 受原来的存量上限，满了不能炼；每种每周有上限。 */
export function worldBrew(s:State,p:Player,rec:WorldRecord,pill:PillId,id:string,now:number,count=1,immediate=false):{rec:WorldRecord;ev:WorldEvent}{
 const info=pills[pill],limit=worldRulesOf(s).brew[pill],done=rec.brew.n[pill]??0;
 if(!Number.isSafeInteger(count)||count<1||count>50)fail('炼丹数量不对');
 if(immediate&&count>1&&(pill==='regen'||pill==='raid'))fail('当场服下的丹药请逐颗炼制');
 if(done+count>limit)fail(limit?`${info.name}这周最多炼 ${limit} 颗，周一再来`:`现在不能炼${info.name}`);
 const recipe=(Object.entries(info.recipe) as [BagKey,number][]).map(([k,n]):[BagKey,number]=>[k,n*count]);
 const lack=recipe.filter(([k,n])=>have(rec,k)<n);
 if(lack.length)fail(`材料不够：还差 ${lack.map(([k,n])=>`${itemName(k)} ×${n-have(rec,k)}`).join('、')}`);
 const full=pillStock(p,pill,now,count,immediate);if(full)fail(full);
 let bag=rec.bag;for(const [k,n] of recipe)bag=take(bag,k,n);
 const h=holding(p);
 if(immediate&&(pill==='regen'||pill==='raid'))addBuffWindow(s,p,pill,now);
 else h.potions={...h.potions,[pill]:(h.potions?.[pill]??0)+count};
 const ev:WorldEvent={id,at:now,kind:'brew',text:`炼成${count===1?'一':count}颗${info.name}，${immediate&&(pill==='regen'||pill==='raid')?'当场服下，生效 1 小时':'已放进灵宠园的储物戒'}。这周还能炼 ${limit-done-count} 颗。`};
 return {rec:logged({...rec,bag,brew:{...rec.brew,n:{...rec.brew.n,[pill]:done+count}}},ev),ev};
}
/** 服用校验与时长计算沿用灵宠园，世界只记一次结果。 */
export function worldUsed(rec:WorldRecord,pill:'regen'|'raid',id:string,now:number){
 const ev:WorldEvent={id,at:now,kind:'use',text:`从储物戒服用一颗${pills[pill].name}，增加 1 小时药效。`};
 return {ev,rec:logged(rec,ev)};
}
