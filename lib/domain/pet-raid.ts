import {receivePet} from './pet-storage';
import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {appendTreasureLedger,treasureBalance} from './treasure-ledger';
import type {RealmLedger} from './realm-rating';
import {countedGames,gamesOf,holding,member,newPet,petOf,storageClock} from './pets';
import {activeCapture} from './pet-capture-rules';
import {inDuel} from './pet-duel-store';
import {battleSide,fightStage,hpRate,isWounded,petHp,raidBuffOn,setFight} from './pet-battle';
import {withoutScrolls} from './pet-practice-books';
import {battleBuffs,battleRulesVersion,sortieShare,woundHealAt} from './pet-battle-rules';
import {bossFighter,raidPrizes,raidTeamLimit,raidRewardOf,rewardCoins,rewardEgg,leadRanks,type RaidReward,raidQueue,raidRulesVersion,timelineOf,escortsAfter,type RaidEvent,type RaidBoss,type RaidFighter} from './pet-raid-rules';
import {petInfo,type PetKind} from './pet-catalog';
import {isClubOwner} from './ownership';
import {fail,type Account,type State} from './types';

/** 首领战 (docs/PET_RAID.md, 2026-12-11 宗主): the owner opens it with an end time; three 护法 one after another, then
 * 白泽, all at Lv.100. A member pays a few 羽币 a go and sends up to raidTeamLimit (6) of their pets at once against
 * the boss on now; the pets fight with their own 气血 and keep what is left.
 *
 * 实时: a go is fought once when it starts (pet-raid-rules.ts raidFight), but its moves land on the clock
 * (raidTimeline), and everyone's goes against the same boss count together in time order (raidQueue). advanceRaid plays
 * the clock forward: the move that brings the boss to 0 ends every go still going at that moment (their pets keep the
 * 气血 they had then) and brings on the next boss; 白泽 falling hands out the prizes, once. Pages work out the 气血 between
 * saves the same way (petRaidView, app/pet-raid.tsx), so a save is needed only when a go starts, ends or a boss falls:
 * on the next write (lib/domain/commands.ts) or read (lib/club-maintenance.ts). */
export type RaidCast={kind:string;role:'护法'|'首领'}[];
/** 三大护法，再是白泽。 */
export const raidCast:RaidCast=[{kind:'wolf',role:'护法'},{kind:'panda',role:'护法'},{kind:'leopard',role:'护法'},{kind:'baize',role:'首领'}];
/** 首领都是 Lv.100 出场；白泽防御 ×3（2026-12-11 宗主：宗主会发奖励加速），每 3 招群攻一次。 */
/** 白泽身边的三护法（2026-12-11 宗主）：各 1 万气血，全宗共享、倒下就没了（2026-12-12），和白泽一起上；灵宠随机打白泽或还没倒的护法。 */
export const raidDefaults={price:5,guardianHp:50000,bossHp:100000,escortHp:10000,
 guardian:{level:100,boost:0.7,guard:1},boss:{level:100,boost:0.9,guard:3,aoe:3,aoeName:'万象天辉'}} as const;
/** 名次奖励（表在 pet-raid-rules.ts，页面也要用）：默认第 1 名白泽蛋，第 2–6 名随机一颗护法蛋；羽币按名次，第 11 名起参与奖。宗主可以改（petRaidEdit）。 */
export {raidPrizes,raidTeamLimit};
export const raidFeedLimit=30;

/** One go: what it takes to fight it again, and how far it has counted (`done` moves, `dealt` 气血 off the boss and,
 * at 白泽, off its escorts too, as far as their shared 气血 went: that counts for the ranking but not against 白泽). */
export type RaidLog={id:string;playerId:string;at:number;v:number;bv:number;seed:number;stage:number;boss:RaidFighter&{aoe?:number;aoeName?:string};team:RaidFighter[];
 petIds:string[];end:number;done:number;dealt:number;/** 白泽的三护法，开打时的样子（气血是那一刻全宗共享的） */escorts?:RaidFighter[];/** it ended early: the boss fell (to this go or another) or time ran out */cut?:boolean;won?:boolean};
export type RaidPrize={playerId:string;rank:number;damage:number;coins:number;egg?:{kind:string;petId:string}};
export type PetRaid={id:string;by:string;at:number;endAt:number;price:number;stage:number;
 bosses:(RaidBoss&{role:'护法'|'首领';downAt?:number;downBy?:string})[];
 damage:Record<string,{d:number;at:number;hits:number}>;
 feed:{at:number;playerId:string;stage:number;damage:number;pets:number;down?:boolean}[];
 /** 球友攻击加成：每只出战灵宠的伤害 ×这个，宗主实时调（2026-12-11），没有就是 1 */atk?:number;
 /** 宗主改过的奖励（raidRewardOf） */reward?:RaidReward;
 /** 白泽身边三护法的全宗共享气血（第一次在白泽这一关出手时放上，顺序同护法） */escorts?:{hp:number;max:number;downAt?:number;downBy?:string}[];
 /** 宗主取消了资格的球友（2026-12-11）：不能再出手；打出的伤害照样算在首领身上，但不进排行榜、不领奖；宗主可以恢复 */excluded?:string[];
 /** goes still being fought */live:RaidLog[];
 /** each member's last finished go, to watch again */logs:Record<string,RaidLog>;wonAt?:number;stoppedAt?:number;prizes?:RaidPrize[]};

const id=z.string().min(1).max(80),requestId=z.string().uuid(),hp=z.number().int().min(1).max(100000000);
export const petRaidStartInput=z.object({endAt:z.number().int(),price:z.number().int().min(0).max(1000).optional(),guardianHp:hp.optional(),bossHp:hp.optional()}).strict();
/** 防御倍数（2026-12-11 宗主可以实时调）：0.5–10 倍，按一位小数算。 */
const guard=z.number().min(0.5).max(10).transform(x=>Math.round(x*10)/10);
const coin=z.number().int().min(0).max(10000);
/** 奖励（2026-12-11 宗主可以改）：从第 1 名起最多 50 个名次的羽币，之后每人一样多；护法灵蛋、白泽灵蛋（2026-12-12）各是第几名到第几名，
 * 都是 0 就不发，两段不能重叠（petRaidEdit 查，旧页面不带白泽灵蛋的名次）。 */
const ranks=z.tuple([z.number().int().min(0).max(200),z.number().int().min(0).max(200)]),ranksOk=([a,b]:[number,number])=>a===0&&b===0||a>=1&&a<=b;
const rewardInput=z.object({coins:z.array(coin).min(1).max(50),rest:coin,eggs:ranks,lead:ranks.optional()}).strict()
 .refine(w=>ranksOk(w.eggs),{message:'护法灵蛋的名次要前小后大，不发就都填 0'})
 .refine(w=>!w.lead||ranksOk(w.lead),{message:'白泽灵蛋的名次要前小后大，不发就都填 0'});
export const petRaidEditInput=z.object({endAt:z.number().int().optional(),price:z.number().int().min(0).max(1000).optional(),hp:hp.optional(),guardianGuard:guard.optional(),bossGuard:guard.optional(),atk:guard.optional(),reward:rewardInput.optional(),
 /** 取消（on）或恢复某位参战球友的排名资格 */exclude:z.object({playerId:id,on:z.boolean()}).strict().optional(),
 /** 撤回某位球友打在现在这位首领身上的伤害：首领加回这么多气血，他的伤害扣掉这么多 */revoke:z.object({playerId:id,amount:hp}).strict().optional()}).strict();
export const petRaidStopInput=z.object({}).strict();
export const petRaidHitInput=z.object({petIds:z.array(id).min(1).max(50),expectedPrice:z.number().int().min(0).max(1000),requestId}).strict();
const schemas={petRaidStart:petRaidStartInput,petRaidEdit:petRaidEditInput,petRaidStop:petRaidStopInput,petRaidHit:petRaidHitInput};
export const petRaidAdminActions=['petRaidStart','petRaidEdit','petRaidStop'] as const;

export const raidOf=(s:Pick<State,'settings'>)=>s.settings.petRaid;
/** Open for new goes now. */
export const raidOn=(r:PetRaid|undefined,now:number):r is PetRaid=>!!r&&!r.wonAt&&!r.stoppedAt&&now<r.endAt;
/** Over, won or not: what comes after it (the 昆仑灵蛋 in the shop) may open. */
export const raidOver=(s:Pick<State,'settings'>,now:number)=>{const r=raidOf(s);return !!r&&!raidOn(r,now)};
const maxDays=7;
function endTime(endAt:number,now:number){
 if(endAt<=now+60000)fail('结束时间要在一分钟以后');
 if(endAt>now+maxDays*86400000)fail(`首领战最长 ${maxDays} 天`);
 return endAt;
}
function owner(s:State,a:Account){if(!isClubOwner(s,a))fail('403: 只有宗主可以开关首领战')}

/** Where each pet of a go stands after its `done` moves. */
const teamAfter=(f:RaidLog)=>f.done?timelineOf(f).steps[f.done-1].hp.team:f.team.map(x=>x.hp);

/** Play the clock forward to `now` (no further than the end time). `dry` works on a copy for a page: no pets, 羽币 or
 * prizes touched. Returns whether anything a save needs happened: a go ended, a boss fell, or the end time passed. */
export function advanceRaid(s:State,r:PetRaid,now:number,actor:string,random:()=>number=Math.random,dry=false){
 let decisive=false;const until=Math.min(now,r.endAt);
 r.live??=[];
 for(;;){
  const boss=r.bosses[r.stage];if(r.wonAt||!r.live.length)break;
  let fell=false;
  for(const e of raidQueue(r.live.map(f=>({f,events:timelineOf(f).events})),until)){
   const f=e.f;
   if(e.delta>0){const d=Math.min(e.delta,boss.hp);boss.hp-=d;f.dealt+=d;
    if(d>0){const m=r.damage[f.playerId]??{d:0,at:e.t,hits:0};r.damage[f.playerId]={...m,d:m.d+d,at:e.t}}}
   else if(e.delta<0)boss.hp=Math.min(boss.max,boss.hp-e.delta);
   // 护法的气血也是全宗共享的：打掉的（最多打到 0）算进这一场的伤害和排名，不扣白泽的气血；倒下就没了
   if(e.esc&&r.escorts){const {hp,took}=escortsAfter(r.escorts.map(x=>x.hp),r.escorts.map(x=>x.max),e.esc),d=took.reduce((n,x)=>n+x,0);
    r.escorts.forEach((x,k)=>{x.hp=hp[k];if(x.hp<=0&&x.downAt===undefined){x.downAt=e.t;x.downBy=f.playerId}});
    if(d>0){f.dealt+=d;const m=r.damage[f.playerId]??{d:0,at:e.t,hits:0};r.damage[f.playerId]={...m,d:m.d+d,at:e.t}}}
   f.done=e.i+1;
   if(boss.hp<=0){
    boss.hp=0;boss.downAt=e.t;boss.downBy=f.playerId;fell=true;decisive=true;
    for(const g of r.live)finishGo(s,r,g,e.t,{cut:g.done<timelineOf(g).events.length,won:g===f},dry);
    r.live=[];
    if(r.stage<r.bosses.length-1)r.stage++;
    else{r.wonAt=e.t;if(!dry)settleRaid(s,r,e.t,actor,random)}
    break;
   }
  }
  if(!fell)break;
 }
 // goes played out to the end, or stopped by the end time or by the owner
 const stop=now>=r.endAt?r.endAt:r.stoppedAt;
 for(const f of [...r.live]){const t=timelineOf(f);
  if(f.done>=t.events.length&&t.end<=now||stop!==undefined){finishGo(s,r,f,Math.min(t.end,stop??Infinity),{cut:f.done<t.events.length},dry);r.live=r.live.filter(x=>x!==f);decisive=true}}
 return decisive;
}
function finishGo(s:State,r:PetRaid,f:RaidLog,at:number,o:{cut?:boolean;won?:boolean},dry:boolean){
 const log:RaidLog={...f,...(o.cut?{cut:true}:{}),...(o.won?{won:true}:{})};
 r.logs[f.playerId]=log;
 r.feed=[{at,playerId:f.playerId,stage:f.stage,damage:f.dealt,pets:f.team.length,...(o.won?{down:true}:{})},...r.feed].slice(0,raidFeedLimit);
 if(dry)return;
 const p=s.players.find(x=>x.id===f.playerId);if(!p)return;
 const left=teamAfter(f),rate=hpRate(s);
 f.petIds.forEach((petId,i)=>{const pet=p.pets?.items.find(x=>x.id===petId);if(!pet)return;
  delete pet.raidUntil;
  const before={hp:f.team[i].hp,max:f.team[i].max};
  setFight(pet,before,Math.max(0,left[i]),at,rate);
  if(left[i]<=0)pet.wounds=[...(pet.wounds??[]).slice(-4),{at,heals:woundHealAt(0,before.max,at,rate)}];
 });
}
/** Before a write and on a read (lib/club-maintenance.ts): settle what the clock has decided. True when it changed the state. */
/** Damage one go's events from index `from` through time `until` (cumulative sums cached per timeline). */
const dealtSums=new WeakMap<readonly RaidEvent[],number[]>();
function dealtUntil(events:readonly RaidEvent[],from:number,until:number){
 let sums=dealtSums.get(events);
 if(!sums){sums=[0];for(const e of events)sums.push(sums[sums.length-1]+Math.max(0,e.delta));dealtSums.set(events,sums)}
 let lo=from,hi=events.length;while(lo<hi){const m=(lo+hi)>>1;if(events[m].t<=until)lo=m+1;else hi=m}
 return sums[lo]-sums[from];
}
/** Whether the clock may have decided something by now: the end time or a stop, a go played out, or enough damage
 * landed that the boss could be down (heals ignored, so this never says no when it might). Cheap: no copy, no replay.
 * Every read runs this (lib/club-maintenance.ts); only a yes pays for the full trial below. */
export function raidDue(r:PetRaid,now:number){
 if(!r.live?.length||r.wonAt)return false;
 if(now>=r.endAt||r.stoppedAt!==undefined)return true;
 let dealt=0;
 for(const f of r.live){const t=timelineOf(f);if(t.end<=now)return true;dealt+=dealtUntil(t.events,f.done,now)}
 return dealt>=r.bosses[r.stage].hp;
}
export function advancePetRaid(s:State,now:number){
 const r=raidOf(s);if(!r||!raidDue(r,now))return false;
 const trial=structuredClone(r);
 if(!advanceRaid(s,trial,now,'system',Math.random,true))return false;
 return advanceRaid(s,r,now,s.settings.ownerAccountId??'system');
}

export function petRaidStart(s:State,a:Account,input:unknown,now:number,cast:RaidCast=raidCast){
 owner(s,a);const c=petRaidStartInput.parse(input);
 if(raidOn(raidOf(s),now))fail('已经有一场首领战在进行');
 const missing=cast.filter(x=>!petInfo(x.kind as PetKind));if(missing.length)fail('首领战的灵宠还没上架');
 const d=raidDefaults,bosses=cast.map(x=>{const lead=x.role==='首领',o=lead?d.boss:d.guardian,max=lead?c.bossHp??d.bossHp:c.guardianHp??d.guardianHp;
  return {kind:x.kind as PetKind,name:petInfo(x.kind as PetKind)!.name,role:x.role,level:o.level,max,hp:max,boost:o.boost,guard:o.guard,...(lead?{aoe:d.boss.aoe,aoeName:d.boss.aoeName}:{})}});
 const r:PetRaid={id:crypto.randomUUID(),by:a.id,at:now,endAt:endTime(c.endAt,now),price:c.price??d.price,stage:0,bosses,damage:{},feed:[],live:[],logs:{}};
 s.settings.petRaid=r;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStart',reason:'宗主开启首领战',changes:{raidId:r.id,endAt:r.endAt,price:r.price,hp:bosses.map(b=>b.max)}});
 return r;
}
/** The owner, until 白泽 falls or it is called off: a later or earlier end (time having run out, a later one opens it
 * again), the price of a go, or the 气血 the boss on now has left. */
export function petRaidEdit(s:State,a:Account,input:unknown,now:number){
 owner(s,a);const c=petRaidEditInput.parse(input),r=raidOf(s);if(!r)fail('现在没有首领战');
 advanceRaid(s,r,now,a.id);
 if(r.wonAt)fail('白泽已经被打倒了，首领战结束了');
 if(r.stoppedAt)fail('首领战已经结束了');
 if(!Object.keys(c).length)fail('没有改动');
 if(c.endAt!==undefined)r.endAt=endTime(c.endAt,now);
 if(c.price!==undefined)r.price=c.price;
 if(c.hp!==undefined){const b=r.bosses[r.stage];b.hp=Math.min(c.hp,b.max)}
 // 防御：只管还没被打倒的；已经开打的那一场照它开打时的防御打完，下一场起按新的
 for(const b of r.bosses)if(b.downAt===undefined){const g=b.role==='首领'?c.bossGuard:c.guardianGuard;if(g!==undefined)b.guard=g}
 if(c.atk!==undefined){if(c.atk===1)delete r.atk;else r.atk=c.atk}
 if(c.reward){
  // 旧页面没带白泽灵蛋的名次：照现在的
  const lead=c.reward.lead??leadRanks(raidRewardOf(r)),eggs=c.reward.eggs;
  if(lead[0]&&eggs[0]&&lead[0]<=eggs[1]&&eggs[0]<=lead[1])fail('白泽灵蛋和护法灵蛋的名次不能重叠');
  r.reward={coins:c.reward.coins,rest:c.reward.rest,eggs:[eggs[0],eggs[1]],lead:[lead[0],lead[1]]};
 }
 if(c.exclude){
  const {playerId,on}=c.exclude;if(!r.damage[playerId])fail('这位球友没有参加这次首领战');
  const rest=(r.excluded??[]).filter(x=>x!==playerId);if(on)rest.push(playerId);
  if(rest.length)r.excluded=rest;else delete r.excluded;
 }
 // 撤回伤害（2026-12-11 宗主：用谱尼犯规打出的伤害）：只能加回现在这位首领的气血，已经倒下的不救回来
 if(c.revoke){
  const {playerId,amount}=c.revoke,mine=r.damage[playerId],b=r.bosses[r.stage];
  if(!mine)fail('这位球友没有参加这次首领战');
  if(amount>mine.d)fail(`他一共只打了 ${mine.d} 点伤害`);
  if(b.hp+amount>b.max)fail(`${b.name}最多加回到 ${b.max} 气血，现在是 ${b.hp}`);
  b.hp+=amount;r.damage[playerId]={...mine,d:mine.d-amount};
 }
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidEdit',reason:'宗主调整首领战',changes:{raidId:r.id,...c}});
}
/** Called off: the goes on now stop where they are, no prizes. */
export function petRaidStop(s:State,a:Account,input:unknown,now:number){
 owner(s,a);petRaidStopInput.parse(input);const r=raidOf(s);if(!r)fail('现在没有首领战');
 advanceRaid(s,r,now,a.id);
 if(!raidOn(r,now))fail('现在没有进行中的首领战');
 r.stoppedAt=now;advanceRaid(s,r,now,a.id);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStop',reason:'宗主结束首领战（不发奖）',changes:{raidId:r.id}});
}

/** 出手: the chosen pets, all on the field together, against the boss on now, on the clock from now. */
export function petRaidHit(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random,history?:RealmLedger){
 const c=petRaidHitInput.parse(input),p=member(s,a,'参加首领战'),r=raidOf(s);
 if(!r)fail('现在没有首领战');
 if(new Set(c.petIds).size>raidTeamLimit)fail(`每次最多派 ${raidTeamLimit} 只灵宠`);
 const prior=r.live?.find(x=>x.id===c.requestId)??(r.logs[p.id]?.id===c.requestId?r.logs[p.id]:undefined);if(prior)return prior;
 advanceRaid(s,r,now,a.id,random);
 if(r.wonAt)fail('白泽已经被打倒了');
 if(!raidOn(r,now))fail('首领战已经结束');
 if(c.expectedPrice!==r.price)fail('409: 出手的羽币已更新，请刷新后重新确认');
 if(r.excluded?.includes(p.id))fail('宗主取消了你这次首领战的资格，不能再出手');
 if(r.live.some(x=>x.playerId===p.id))fail('你的灵宠还在打，这一场打完再出手');
 if(new Set(c.petIds).size!==c.petIds.length)fail('同一只灵宠只能上一次');
 if(inDuel(s,p.id,now))fail('你正在约战，打完再来');
 const h=holding(p),rate=hpRate(s),games=history?countedGames(s,history.byPlayer.get(p.id)):gamesOf(s,p.id,now);
 const team=c.petIds.map(petId=>{
  const pet=petOf(p,petId),stage=fightStage(pet),name=pet.name??petInfo(pet.kind)?.name??'灵宠';
  if(!stage)fail('灵蛋不能上阵，孵出来才行');
  // 谱尼不能参加首领战（2026-12-11 宗主：用谱尼打首领算犯规）
  if(pet.kind==='puni')fail('谱尼不能参加首领战');
  if(activeCapture(pet,now))fail(`「${name}」被羁押在别人座下`);
  const hp=petHp(pet,h,games,now,rate);
  if(isWounded(pet,hp))fail(`「${name}」重伤未愈，先恢复一下`);
  if(hp.hp<hp.max*sortieShare)fail(`「${name}」气血不到 ${Math.round(sortieShare*100)}%，先养一养`);
  return {pet,hp};
 });
 if(treasureBalance(s,p.id)<r.price)fail('囊中羽币不足');
 // 白泽（首领）不受五行克制（2026-12-11 宗主）：存在这一场的首领上，回放照这一场来；护法照旧
 const boss=r.bosses[r.stage],foe={...bossFighter(boss),...(boss.aoe?{aoe:boss.aoe,aoeName:boss.aoeName}:{}),...(boss.role==='首领'?{noElement:true}:{})};
 // 白泽带着三护法一起上（2026-12-11 宗主）：护法照各自的设定，气血全宗共享（各 1 万），倒下的躺在那里不再出手
 const guards=r.bosses.filter(b=>b.role==='护法');
 if(boss.role==='首领')r.escorts??=guards.map(()=>({hp:raidDefaults.escortHp,max:raidDefaults.escortHp}));
 const escorts=boss.role==='首领'&&r.escorts?guards.map((b,k)=>bossFighter({...b,max:r.escorts![k].max,hp:r.escorts![k].hp})):[];
 // 伏魔丹（2026-12-12 宗主）：服下后 1 小时内开打的每一场，灵宠伤害再 ×2，和宗主的攻击加成相乘
 const fury=raidBuffOn(h,now)?battleBuffs.raid.mult:1,atk=(r.atk??1)*fury,fighters=team.map(x=>({...withoutScrolls(battleSide(p,x.pet,x.hp,s.settings.petStudio)),...(atk!==1?{boost:atk}:{})})),seed=Math.floor(random()*4294967296)>>>0;
 const go:RaidLog={id:c.requestId,playerId:p.id,at:now,v:raidRulesVersion,bv:battleRulesVersion,seed,stage:r.stage,boss:foe,team:fighters,petIds:c.petIds,end:now,done:0,dealt:0,...(escorts.length?{escorts}:{})};
 go.end=timelineOf(go).end;
 if(r.price)appendTreasureLedger(s,{playerId:p.id,delta:-r.price,kind:'redeem',reason:'首领战出手',actor:a.id,at:now,requestId:c.requestId});
 for(const x of team)x.pet.raidUntil=go.end;
 r.live.push(go);
 const mine=r.damage[p.id]??{d:0,at:now,hits:0};r.damage[p.id]={...mine,hits:mine.hits+1};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidHit',reason:`首领战出手：${boss.name}`,changes:{raidId:r.id,stage:r.stage,pets:team.length,goId:go.id,...(fury!==1?{fury}:{})}});
 return go;
}

/** 打倒白泽：名次按累计伤害，同样多的先打到的在前。蛋直接放进储物戒（满了也放），羽币记入宝阁。 */
export function raidRanking(r:PetRaid){
 return Object.entries(r.damage).filter(([playerId,x])=>x.d>0&&!r.excluded?.includes(playerId)).sort(([ia,x],[ib,y])=>y.d-x.d||x.at-y.at||(ia<ib?-1:1)).map(([playerId,x],i)=>({playerId,rank:i+1,damage:x.d,hits:x.hits}));
}
export const raidCoinsFor=(rank:number,w:RaidReward=raidRewardOf({}))=>rewardCoins(w,rank);
function settleRaid(s:State,r:PetRaid,now:number,actor:string,random:()=>number){
 if(r.prizes)return;
 const guardians=r.bosses.filter(b=>b.role==='护法').map(b=>b.kind),lead=r.bosses[r.bosses.length-1].kind;
 const w=raidRewardOf(r);
 r.prizes=raidRanking(r).flatMap(({playerId,rank,damage})=>{
  const p=s.players.find(x=>x.id===playerId);if(!p)return [];
  const egg0=rewardEgg(w,rank),kind=egg0==='lead'?lead:egg0==='guardian'&&guardians.length?guardians[Math.min(guardians.length-1,Math.floor(random()*guardians.length))]:undefined;
  let egg:RaidPrize['egg'];
  if(kind){const pet=newPet(kind,'raid',now);receivePet(holding(p),pet,storageClock(s,p,now));egg={kind,petId:pet.id}}
  const coins=raidCoinsFor(rank,w);
  if(coins)appendTreasureLedger(s,{playerId,delta:coins,kind:'prize',reason:`首领战第 ${rank} 名`,actor,at:now,requestId:`pet-raid:${r.id}:${playerId}`});
  return [{playerId,rank,damage,coins,...(egg?{egg}:{})}];
 });
 s.audits.push({id:crypto.randomUUID(),at:now,actor,action:'petRaidWin',reason:'首领战打倒白泽，按伤害发奖',changes:{raidId:r.id,players:r.prizes.length}});
}

/** What a member sees, the clock played forward to now on a copy: the bosses, the board, the goes being fought (to
 * work the 气血 out between refreshes; others' pets go without their names), their own last go, and after a win the prizes. */
export function petRaidView(s:State,a:Account,now:number){
 const stored=raidOf(s),ownerNow=isClubOwner(s,a),ready=raidCast.every(x=>!!petInfo(x.kind as PetKind));
 if(!stored)return {raid:null,canStart:ownerNow&&ready,defaults:raidDefaults};
 // 演算只向 logs 写入新战报，视图只读取本人的上一场。不要为每位观看者复制其他人的历史回放。
 const mineLast=stored.logs[a.playerId];
 const r=structuredClone({...stored,logs:mineLast?{[a.playerId]:mineLast}:{}});
 advanceRaid(s,r,now,a.id,Math.random,true);
 const names=new Map(s.players.map(x=>[x.id,x.name])),ranking=raidRanking(r),me=ranking.find(x=>x.playerId===a.playerId);
 // 宗主看全部参战的人（取消或恢复排名资格用）；被取消的本人只知道自己被取消了
 // onBoss：最近的出手记录（最多 30 条）里，他打在现在这位首领身上的伤害，撤回伤害时作参考
 const entrants=ownerNow?Object.entries(r.damage).filter(([,x])=>x.d>0||x.hits>0).sort(([,x],[,y])=>y.d-x.d).map(([playerId,x])=>({playerId,name:names.get(playerId)??'',damage:x.d,excluded:!!r.excluded?.includes(playerId),
  onBoss:r.feed.filter(f=>f.playerId===playerId&&f.stage===r.stage).reduce((n,f)=>n+f.damage,0)})):null;
 const named=<T extends {playerId:string}>(x:T)=>({...x,name:names.get(x.playerId)??''});
 const go=(f:RaidLog)=>({...named(f),team:f.playerId===a.playerId?f.team:f.team.map(x=>({...x,name:''}))});
 return {canStart:ownerNow&&ready&&!raidOn(r,now),defaults:raidDefaults,raid:{id:r.id,asOf:now,on:raidOn(r,now),at:r.at,endAt:r.endAt,price:r.price,atk:r.atk??1,escortHp:raidDefaults.escortHp,
  escorts:r.bosses.filter(b=>b.role==='护法').map((b,k)=>{const e=r.escorts?.[k];return {kind:b.kind,name:b.name,max:e?.max??raidDefaults.escortHp,hp:e?.hp??raidDefaults.escortHp,downByName:e?.downBy?names.get(e.downBy)??'':null}}),reward:raidRewardOf(r),stage:r.stage,
  bosses:r.bosses.map(b=>({kind:b.kind,name:b.name,role:b.role,level:b.level,max:b.max,hp:b.hp,guard:b.guard,aoe:b.aoe??null,aoeName:b.aoeName??null,down:b.downAt!==undefined,downAt:b.downAt??null,downByName:b.downBy?names.get(b.downBy)??'':null})),
  board:ranking.slice(0,10).map(named),me:me??null,players:ranking.length,hits:Object.values(r.damage).reduce((n,x)=>n+x.hits,0),
  feed:r.feed.slice(0,12).map(named),live:r.live.map(go),mine:r.live.find(x=>x.playerId===a.playerId)?.id??null,last:r.logs[a.playerId]??null,
  wonAt:r.wonAt??null,stoppedAt:r.stoppedAt??null,prizes:r.prizes?.map(named)??null,myPrize:r.prizes?.find(x=>x.playerId===a.playerId)??null,
  excludedMe:!!r.excluded?.includes(a.playerId),entrants}};
}

export function applyPetRaid(s:State,a:Account,action:string,input:unknown,now:number,history?:RealmLedger){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){
  case 'petRaidStart':petRaidStart(s,a,parsed.payload,now);break;
  case 'petRaidEdit':petRaidEdit(s,a,parsed.payload,now);break;
  case 'petRaidStop':petRaidStop(s,a,parsed.payload,now);break;
  case 'petRaidHit':petRaidHit(s,a,parsed.payload,now,Math.random,history);break;
 }
 return true;
}
