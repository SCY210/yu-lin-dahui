import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {appendTreasureLedger,treasureBalance} from './treasure-ledger';
import {gamesOf,holding,member,newPet,petOf} from './pets';
import {activeCapture} from './pet-capture-rules';
import {inDuel} from './pet-duel-store';
import {battleSide,fightStage,hpRate,isWounded,petHp,setFight} from './pet-battle';
import {battleRulesVersion,sortieShare,woundHealAt,woundShare} from './pet-battle-rules';
import {bossFighter,raidFight,raidRulesVersion,type RaidBoss,type RaidFighter} from './pet-raid-rules';
import {petInfo,type PetKind} from './pet-catalog';
import {isClubOwner} from './ownership';
import {fail,type Account,type State} from './types';

/** 首领战 (docs/PET_RAID.md, 2026-12-11 宗主): the owner opens it with an end time; three 护法 one after another, then
 * 白泽. A member pays a few 羽币 a go and sends any of their pets, all of them at once if they like, against the boss on
 * now; the pets fight with their own 气血 and keep what is left. Everyone hits the same boss: each go is one write,
 * worked out on the latest 气血 (a write that lost the race is run again on the newer state, app/api/club/route.ts), so
 * the go that brings 白泽 to 0 is exactly one, and that write hands out the prizes. If time runs out first, nobody gets
 * one. The fight itself is pet-raid-rules.ts. */
export type RaidCast={kind:string;role:'护法'|'首领'}[];
/** 三大护法，再是白泽。 */
export const raidCast:RaidCast=[{kind:'wolf',role:'护法'},{kind:'panda',role:'护法'},{kind:'leopard',role:'护法'},{kind:'baize',role:'首领'}];
export const raidDefaults={price:5,guardianHp:50000,bossHp:100000,
 guardian:{level:80,boost:0.7,guard:1},boss:{level:100,boost:0.9,guard:5,aoe:3,aoeName:'万象天辉'}} as const;
/** 名次奖励：第 1 名白泽蛋，第 2–6 名随机一颗护法蛋；羽币按名次，第 11 名起参与奖。 */
export const raidPrizes={coins:[200,150,120,100,80,70,60,50,40,30],rest:20,guardianEggRanks:[2,6]} as const;
export const raidFeedLimit=30,raidTeamLimit=20;

export type RaidLog={id:string;at:number;v:number;bv:number;seed:number;stage:number;boss:RaidFighter&{aoe?:number;aoeName?:string};team:RaidFighter[];damage:number;won:boolean};
export type RaidPrize={playerId:string;rank:number;damage:number;coins:number;egg?:{kind:string;petId:string}};
export type PetRaid={id:string;by:string;at:number;endAt:number;price:number;stage:number;
 bosses:(RaidBoss&{role:'护法'|'首领';downAt?:number;downBy?:string})[];
 damage:Record<string,{d:number;at:number;hits:number}>;
 feed:{at:number;playerId:string;stage:number;damage:number;pets:number;down?:boolean}[];
 logs:Record<string,RaidLog>;wonAt?:number;stoppedAt?:number;prizes?:RaidPrize[]};

const id=z.string().min(1).max(80),requestId=z.string().uuid(),hp=z.number().int().min(1).max(100000000);
export const petRaidStartInput=z.object({endAt:z.number().int(),price:z.number().int().min(0).max(1000).optional(),guardianHp:hp.optional(),bossHp:hp.optional()}).strict();
export const petRaidEditInput=z.object({endAt:z.number().int().optional(),price:z.number().int().min(0).max(1000).optional(),hp:hp.optional()}).strict();
export const petRaidStopInput=z.object({}).strict();
export const petRaidHitInput=z.object({petIds:z.array(id).min(1).max(raidTeamLimit),expectedPrice:z.number().int().min(0).max(1000),requestId}).strict();
const schemas={petRaidStart:petRaidStartInput,petRaidEdit:petRaidEditInput,petRaidStop:petRaidStopInput,petRaidHit:petRaidHitInput};
export const petRaidAdminActions=['petRaidStart','petRaidEdit','petRaidStop'] as const;

export const raidOf=(s:Pick<State,'settings'>)=>s.settings.petRaid;
/** Open for attacks now. */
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

export function petRaidStart(s:State,a:Account,input:unknown,now:number,cast:RaidCast=raidCast){
 owner(s,a);const c=petRaidStartInput.parse(input);
 if(raidOn(raidOf(s),now))fail('已经有一场首领战在进行');
 const missing=cast.filter(x=>!petInfo(x.kind as PetKind));if(missing.length)fail('首领战的灵宠还没上架');
 const d=raidDefaults,bosses=cast.map(x=>{const lead=x.role==='首领',o=lead?d.boss:d.guardian,max=lead?c.bossHp??d.bossHp:c.guardianHp??d.guardianHp;
  return {kind:x.kind as PetKind,name:petInfo(x.kind as PetKind)!.name,role:x.role,level:o.level,max,hp:max,boost:o.boost,guard:o.guard,...(lead?{aoe:d.boss.aoe,aoeName:d.boss.aoeName}:{})}});
 const r:PetRaid={id:crypto.randomUUID(),by:a.id,at:now,endAt:endTime(c.endAt,now),price:c.price??d.price,stage:0,bosses,damage:{},feed:[],logs:{}};
 s.settings.petRaid=r;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStart',reason:'宗主开启首领战',changes:{raidId:r.id,endAt:r.endAt,price:r.price,hp:bosses.map(b=>b.max)}});
 return r;
}
/** The owner, while it is on: a later or earlier end, the price of a go, or the 气血 the boss on now has left. */
export function petRaidEdit(s:State,a:Account,input:unknown,now:number){
 owner(s,a);const c=petRaidEditInput.parse(input),r=raidOf(s);if(!raidOn(r,now))fail('现在没有进行中的首领战');
 if(c.endAt!==undefined)r.endAt=endTime(c.endAt,now);
 if(c.price!==undefined)r.price=c.price;
 if(c.hp!==undefined){const b=r.bosses[r.stage];b.hp=Math.min(c.hp,b.max)}
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidEdit',reason:'宗主调整首领战',changes:{raidId:r.id,...c}});
}
/** Called off: no prizes. */
export function petRaidStop(s:State,a:Account,input:unknown,now:number){
 owner(s,a);petRaidStopInput.parse(input);const r=raidOf(s);if(!raidOn(r,now))fail('现在没有进行中的首领战');
 r.stoppedAt=now;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStop',reason:'宗主结束首领战（不发奖）',changes:{raidId:r.id}});
}

/** 出手: the chosen pets, all on the field together, against the boss on now. */
export function petRaidHit(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random){
 const c=petRaidHitInput.parse(input),p=member(s,a,'参加首领战'),r=raidOf(s);
 const prior=r?.logs[p.id];if(prior?.id===c.requestId)return prior;
 if(!r)fail('现在没有首领战');
 if(r.wonAt)fail('白泽已经被打倒了');
 if(!raidOn(r,now))fail('首领战已经结束');
 if(c.expectedPrice!==r.price)fail('409: 出手的羽币已更新，请刷新后重新确认');
 if(new Set(c.petIds).size!==c.petIds.length)fail('同一只灵宠只能上一次');
 if(inDuel(s,p.id,now))fail('你正在约战，打完再来');
 const h=holding(p),rate=hpRate(s),games=gamesOf(s,p.id,now);
 const team=c.petIds.map(petId=>{
  const pet=petOf(p,petId),stage=fightStage(pet),name=pet.name??petInfo(pet.kind)?.name??'灵宠';
  if(!stage)fail('灵蛋不能上阵，孵出来才行');
  if(activeCapture(pet,now))fail(`「${name}」被羁押在别人座下`);
  const hp=petHp(pet,h,games,now,rate);
  if(isWounded(pet,hp))fail(`「${name}」重伤未愈，气血回到 ${Math.round(woundShare*100)}% 就好`);
  if(hp.hp<hp.max*sortieShare)fail(`「${name}」气血不到 ${Math.round(sortieShare*100)}%，先养一养`);
  return {pet,hp};
 });
 if(treasureBalance(s,p.id)<r.price)fail('囊中羽币不足');
 const boss=r.bosses[r.stage],foe={...bossFighter(boss),...(boss.aoe?{aoe:boss.aoe,aoeName:boss.aoeName}:{})};
 const fighters=team.map(x=>battleSide(p,x.pet,x.hp)),seed=Math.floor(random()*4294967296)>>>0;
 const res=raidFight(fighters,foe,seed);
 if(r.price)appendTreasureLedger(s,{playerId:p.id,delta:-r.price,kind:'redeem',reason:'首领战出手',actor:a.id,at:now,requestId:c.requestId});
 team.forEach((x,i)=>{
  const left=res.team[i];setFight(x.pet,x.hp,left,now,rate);
  if(left<=0)x.pet.wounds=[...(x.pet.wounds??[]).slice(-4),{at:now,heals:woundHealAt(0,x.hp.max,now,rate)}];
 });
 boss.hp=res.boss;
 const mine=r.damage[p.id]??{d:0,at:now,hits:0};
 r.damage[p.id]={d:mine.d+res.damage,at:res.damage>0?now:mine.at,hits:mine.hits+1};
 const log:RaidLog={id:c.requestId,at:now,v:raidRulesVersion,bv:battleRulesVersion,seed,stage:r.stage,boss:foe,team:fighters,damage:res.damage,won:res.won};
 r.logs[p.id]=log;
 r.feed=[{at:now,playerId:p.id,stage:r.stage,damage:res.damage,pets:team.length,...(res.won?{down:true}:{})},...r.feed].slice(0,raidFeedLimit);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidHit',reason:`首领战出手：${boss.name}`,changes:{raidId:r.id,stage:r.stage,pets:team.length,damage:res.damage,...(res.won?{down:true}:{})}});
 if(res.won){
  boss.downAt=now;boss.downBy=p.id;
  if(r.stage<r.bosses.length-1)r.stage++;
  else{r.wonAt=now;settleRaid(s,r,now,a.id,random)}
 }
 return log;
}

/** 打倒白泽：名次按累计伤害，同样多的先打到的在前。蛋直接放进储物戒（满了也放），羽币记入宝阁。 */
export function raidRanking(r:PetRaid){
 return Object.entries(r.damage).filter(([,x])=>x.d>0).sort(([ia,x],[ib,y])=>y.d-x.d||x.at-y.at||(ia<ib?-1:1)).map(([playerId,x],i)=>({playerId,rank:i+1,damage:x.d,hits:x.hits}));
}
export const raidCoinsFor=(rank:number)=>raidPrizes.coins[rank-1]??raidPrizes.rest;
function settleRaid(s:State,r:PetRaid,now:number,actor:string,random:()=>number){
 if(r.prizes)return;
 const guardians=r.bosses.filter(b=>b.role==='护法').map(b=>b.kind),lead=r.bosses[r.bosses.length-1].kind;
 const [lo,hi]=raidPrizes.guardianEggRanks;
 r.prizes=raidRanking(r).flatMap(({playerId,rank,damage})=>{
  const p=s.players.find(x=>x.id===playerId);if(!p)return [];
  const kind=rank===1?lead:rank>=lo&&rank<=hi&&guardians.length?guardians[Math.min(guardians.length-1,Math.floor(random()*guardians.length))]:undefined;
  let egg:RaidPrize['egg'];
  if(kind){const pet=newPet(kind,'raid',now);holding(p).items.push(pet);egg={kind,petId:pet.id}}
  const coins=raidCoinsFor(rank);
  if(coins)appendTreasureLedger(s,{playerId,delta:coins,kind:'prize',reason:`首领战第 ${rank} 名`,actor,at:now,requestId:`pet-raid:${r.id}:${playerId}`});
  return [{playerId,rank,damage,coins,...(egg?{egg}:{})}];
 });
 s.audits.push({id:crypto.randomUUID(),at:now,actor,action:'petRaidWin',reason:'首领战打倒白泽，按伤害发奖',changes:{raidId:r.id,players:r.prizes.length}});
}

/** What a member sees: the bosses, the board, their own last go to watch again, and after a win the prizes. */
export function petRaidView(s:State,a:Account,now:number){
 const r=raidOf(s),ownerNow=isClubOwner(s,a),ready=raidCast.every(x=>!!petInfo(x.kind as PetKind));
 if(!r)return {raid:null,canStart:ownerNow&&ready,defaults:raidDefaults};
 const names=new Map(s.players.map(x=>[x.id,x.name])),ranking=raidRanking(r),me=ranking.find(x=>x.playerId===a.playerId);
 const named=<T extends {playerId:string}>(x:T)=>({...x,name:names.get(x.playerId)??''});
 const last=r.logs[a.playerId];
 return {canStart:ownerNow&&ready&&!raidOn(r,now),defaults:raidDefaults,raid:{id:r.id,on:raidOn(r,now),at:r.at,endAt:r.endAt,price:r.price,stage:r.stage,
  bosses:r.bosses.map(b=>({kind:b.kind,name:b.name,role:b.role,level:b.level,max:b.max,hp:b.hp,guard:b.guard,aoe:b.aoe??null,aoeName:b.aoeName??null,down:b.downAt!==undefined,downByName:b.downBy?names.get(b.downBy)??'':null})),
  board:ranking.slice(0,10).map(named),me:me??null,players:ranking.length,hits:Object.values(r.damage).reduce((n,x)=>n+x.hits,0),
  feed:r.feed.slice(0,12).map(named),last:last??null,wonAt:r.wonAt??null,stoppedAt:r.stoppedAt??null,
  prizes:r.prizes?.map(named)??null,myPrize:r.prizes?.find(x=>x.playerId===a.playerId)??null}};
}

export function applyPetRaid(s:State,a:Account,action:string,input:unknown,now:number){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){
  case 'petRaidStart':petRaidStart(s,a,parsed.payload,now);break;
  case 'petRaidEdit':petRaidEdit(s,a,parsed.payload,now);break;
  case 'petRaidStop':petRaidStop(s,a,parsed.payload,now);break;
  case 'petRaidHit':petRaidHit(s,a,parsed.payload,now);break;
 }
 return true;
}
