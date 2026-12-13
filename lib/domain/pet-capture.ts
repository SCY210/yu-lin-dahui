import {z} from 'zod';
import {assertPetBattleEligible,petBattleBanned} from './pet-battle-ban';
import {isClubOwner} from './ownership';
import {appendTreasureLedger,treasureBalance} from './treasure-ledger';
import {bagPets,receivePet,removePet} from './pet-storage';
import {storageClock,pickedOwnPet,heldBy,isHiddenPet,holding,member,petDay,petOf,petStage} from './pets';
import {madridWeek} from './pet-buffs';
import {petHoldLimit,petAffinityOf,petLevelOf,type PetHolding,type PetRecord} from './pet-catalog';
import {activeCapture,captureEnd,captureMs,captureRules,ropeKindIds,ropeOf,ropeRemoved} from './pet-capture-rules';
const removed='缚灵索玩法已经取消';
import {fail,type Account,type Player,type State} from './types';

/** 灵宠羁押 (docs/PET_BATTLE.md): after knocking a pet out in a battle they started, the winner may throw a 缚灵索 and,
 * with luck, hold the pet for 3 days. Its record stays with its owner; only the capture is written on it, and whether
 * it is away is worked out from that (lib/domain/pet-capture-rules.ts). While away it goes with the captor to play
 * (lib/domain/pet-buffs.ts carriedAt) and gives its owner nothing. Rescue and 报仇 are part of petBattle. */
const id=z.string().min(1).max(80);
const requestId=z.string().uuid();
const price=z.number().int().min(1).max(1000000);
export const petRopeInput=z.object({battleId:z.string().uuid(),kind:z.enum(ropeKindIds).optional(),expectedPrice:price,requestId,/** 团体斗法：捆对方被击倒的哪一只 */petId:z.string().min(1).max(80).optional()}).strict();
export const petWardInput=z.object({expectedPrice:price,requestId}).strict();
export const petRansomInput=z.object({petId:id,expectedPrice:price,requestId}).strict();
export const petReleaseInput=z.object({petId:id}).strict();
export const petCaptureSwitchInput=z.object({enabled:z.boolean()}).strict();
export const petCaptureFreeInput=z.object({petId:id}).strict();
export const petCaptureSchemas={petRope:petRopeInput,petWard:petWardInput,petRansom:petRansomInput,petRelease:petReleaseInput,petCaptureSwitch:petCaptureSwitchInput,petCaptureFree:petCaptureFreeInput};

const day=86400000;
const sameWeek=(times:readonly number[]|undefined,now:number)=>(times??[]).filter(t=>madridWeek(t)===madridWeek(now)).length;
export const captureOff=(s:Pick<State,'settings'>)=>!!s.settings.petCapture?.off;
/** A member is new until 30 days after their first finished game; until then their pets are not caught. */
function newcomer(s:Pick<State,'matches'>,playerId:string,now:number){
 let first=Infinity;
 for(const m of s.matches)if(m.end!=null&&m.end<first&&(m.a.includes(playerId)||m.b.includes(playerId)))first=m.end;
 return now-first<captureRules.newcomerDays*day;
}
/** Why `captor` may not throw a 缚灵索 at this pet of `owner` now, if they may not. */
export function ropeBlock(s:Pick<State,'settings'|'matches'|'players'|'accounts'>,captor:Pick<Player,'id'|'pets'>,owner:Pick<Player,'id'>,pet:PetRecord,now:number){
 if(ropeRemoved(now))return removed;
 if(captureOff(s))return '宗主已关闭羁押';
 if(pet.storage)return '灵宠在仓库待机';
 if(pet.source==='support')return '扶持计划的绑定灵宠不能羁押';
 if(pet.source==='gift')return '宗主赠予的灵宠不能羁押';
 if(isHiddenPet(s,owner.id,pet))return '这只灵宠不能羁押';
 if(newcomer(s,owner.id,now))return `对方入门不到 ${captureRules.newcomerDays} 天，受新人保护`;
 if(activeCapture(pet,now))return '它已经被羁押了';
 if(pet.alert!==undefined&&now-pet.alert<captureRules.alert)return '它刚挣断过缚灵索，还在警觉';
 if((pet.captures??[]).some(c=>madridWeek(c.at)===madridWeek(now)))return '它本周已经被羁押过一次';
 if(heldBy(s,captor.id,now).length)return '你座下已经押着一只了';
 if(sameWeek(captor.pets?.ropes,now)>=captureRules.rope.perWeek)return `缚灵索每周只能用 ${captureRules.rope.perWeek} 次`;
}
/** Its owner was carrying it: carry another pet of theirs instead, if they have one at home. */
function carryAnother(h:PetHolding,pet:PetRecord,now:number){
 if(pickedOwnPet(h,now)?.id!==undefined)return;
 const next=bagPets(h).filter(x=>x!==pet&&x.hatchedAt&&!activeCapture(x,now)).sort((a,b)=>petAffinityOf(b)-petAffinityOf(a))[0];
 if(next)h.carry=[...(h.carry??[]),{petId:next.id,at:now,free:true}];
}
function pay(s:State,a:Account,p:Player,amount:number,reason:string,requestId:string,now:number){
 if(treasureBalance(s,p.id)<amount)fail('囊中羽币不足');
 appendTreasureLedger(s,{playerId:p.id,delta:-amount,kind:'redeem',reason,actor:a.id,at:now,requestId});
}
const paid=(s:State,a:Account,requestId:string)=>s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===requestId);

/** 甩缚灵索: within 10 minutes of knocking a pet out in a battle this member started and won. Used up either way. */
export function petRope(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random){
 const c=petRopeInput.parse(input),p=member(s,a,'甩缚灵索'),h=holding(p);
 const prior=paid(s,a,c.requestId);if(prior){if(!captureRules.ropes.some(r=>r.name===prior.reason))fail('此请求编号已经用于其他操作');return h.battles?.find(b=>b.id===c.battleId)?.rope}
 if(ropeRemoved(now))fail(removed);
 const log=h.battles?.find(b=>b.id===c.battleId);
 if(!log||log.attacker.playerId!==p.id)fail('只能在自己发起的斗法之后甩缚灵索');
 assertPetBattleEligible(s,p.id,log.defender.playerId);
 if(log.rescue)fail('营救之战不能甩缚灵索');
 if(log.winner!==0||!log.knockout)fail('要赢下斗法、并把对方打到重伤才能甩缚灵索');
 if(log.rope)fail('这一场已经甩过缚灵索了');
 if(now-log.at>captureRules.rope.window)fail(`斗法结束超过 ${captureRules.rope.window/60000} 分钟，对方已经逃远了`);
 // 团体斗法：从对方被击倒的灵宠里挑一只（2026-12-11 宗主）
 const target=log.team?ropeTarget(log,c.petId):log.defender.petId;
 const q=s.players.find(x=>x.id===log.defender.playerId),pet=q?.pets?.items.find(x=>x.id===target);
 if(!q||!pet)fail('对方的灵宠已经不在了');
 const block=ropeBlock(s,p,q,pet,now);if(block)fail(block);
 const kind=ropeOf(c.kind),keep='keep' in kind&&kind.keep;
 if(c.expectedPrice!==kind.price)fail(`409: ${kind.name}价格已更新，请刷新后重新确认`);
 if(keep&&h.items.length>=petHoldLimit)fail(`灵宠背包和仓库已经放满 ${petHoldLimit} 只，装不下夺来的灵宠`);
 pay(s,a,p,kind.price,kind.name,c.requestId,now);
 h.ropes=[...(h.ropes??[]).filter(t=>now-t<8*day),now];
 const chance=kind.chance,qh=holding(q);
 let result:'caught'|'broke'|'ward'|'taken';
 if((qh.wards??0)>0){qh.wards=(qh.wards??0)-1;result='ward'}
 else result=random()<chance?(keep?'taken':'caught'):'broke';
 if(result==='taken'){
  // 夺灵索: out of the owner's ring and into the thrower's for good; its old name goes with the old owner
  removePet(qh,pet,storageClock(s,q,now));carryAnother(qh,pet,now);
  pet.name=undefined;pet.alert=undefined;pet.taken=[...(pet.taken??[]).slice(-9),{from:q.id,by:p.id,at:now}];
  receivePet(h,pet,storageClock(s,p,now));
 }else if(result==='caught'){
  pet.captures=[...(pet.captures??[]).slice(-9),{by:p.id,at:now,until:now+captureMs,lv:petLevelOf(pet),petId:log.attacker.petId,battleId:log.id}];
  carryAnother(qh,pet,now);
 }else pet.alert=now;
 const rope={result,chance,at:now,kind:kind.id,...(log.team?{petId:pet.id}:{})};
 for(const x of [h,qh])for(const b of x.battles??[])if(b.id===log.id)b.rope=rope;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRope',reason:'甩'+kind.name,changes:{captor:p.id,owner:q.id,petId:pet.id,battleId:log.id,kind:kind.id,chance,result}});
 return rope;
}
/** 护主符: carried until a 缚灵索 is thrown at one of this member's pets; at most one. */
export function petWard(s:State,a:Account,input:unknown,now:number){
 const c=petWardInput.parse(input),p=member(s,a,'购买护主符'),h=holding(p);
 const prior=paid(s,a,c.requestId);if(prior){if(prior.reason!==captureRules.ward.name)fail('此请求编号已经用于其他操作');return}
 if(ropeRemoved(now))fail(removed);
 if((h.wards??0)>=captureRules.ward.max)fail(`护主符最多带 ${captureRules.ward.max} 张`);
 if(c.expectedPrice!==captureRules.ward.price)fail('409: 护主符价格已更新，请刷新后重新确认');
 pay(s,a,p,captureRules.ward.price,captureRules.ward.name,c.requestId,now);
 h.wards=(h.wards??0)+1;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petWard',reason:'购买护主符',changes:{playerId:p.id,price:captureRules.ward.price}});
}
function endCapture(pet:PetRecord,now:number,how:'release'|'ransom'|'rescue'|'free'){
 const cap=activeCapture(pet,now);if(!cap)fail('它没有被羁押');
 cap.until=now;cap.how=how;return cap;
}
/** 赎灵: the owner pays and it comes home at once. The coins go to the club. */
export function petRansom(s:State,a:Account,input:unknown,now:number){
 const c=petRansomInput.parse(input),p=member(s,a,'赎回灵宠');
 const prior=paid(s,a,c.requestId);if(prior){if(prior.reason!==captureRules.ransom.name)fail('此请求编号已经用于其他操作');return}
 const pet=petOf(p,c.petId);if(!activeCapture(pet,now))fail('它没有被羁押');
 if(c.expectedPrice!==captureRules.ransom.price)fail('409: 赎灵价格已更新，请刷新后重新确认');
 pay(s,a,p,captureRules.ransom.price,captureRules.ransom.name,c.requestId,now);
 const cap=endCapture(pet,now,'ransom');
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRansom',reason:'赎回被羁押的灵宠',changes:{owner:p.id,captor:cap.by,petId:pet.id,price:captureRules.ransom.price}});
}
/** The captor lets it go early. */
export function petRelease(s:State,a:Account,input:unknown,now:number){
 const c=petReleaseInput.parse(input),p=member(s,a,'放回灵宠'),held=heldBy(s,p.id,now).find(x=>x.pet.id===c.petId);
 if(!held)fail('你座下没有这只灵宠');
 endCapture(held.pet,now,'release');
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRelease',reason:'提前放回羁押的灵宠',changes:{owner:held.owner.id,captor:p.id,petId:held.pet.id}});
}
export function petCaptureSwitch(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以开关羁押');
 if(ropeRemoved(now))fail(removed);
 const c=petCaptureSwitchInput.parse(input);
 s.settings.petCapture={...s.settings.petCapture,off:!c.enabled};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petCaptureSwitch',reason:c.enabled?'开启灵宠羁押':'关闭灵宠羁押',changes:{enabled:c.enabled}});
}
export function petCaptureFree(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以放回被羁押的灵宠');
 const c=petCaptureFreeInput.parse(input),owner=s.players.find(o=>o.pets?.items.some(x=>x.id===c.petId)),pet=owner?.pets?.items.find(x=>x.id===c.petId);
 if(!owner||!pet)fail('找不到这只灵宠');
 const cap=endCapture(pet,now,'free');
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petCaptureFree',reason:'宗主放回被羁押的灵宠',changes:{owner:owner.id,captor:cap.by,petId:pet.id}});
}

/** For 营救: the pet that holds this one and must be beaten, and whether today's try is used. */
export function rescueOf(s:Pick<State,'players'|'accounts'|'settings'>,owner:Pick<Player,'id'|'pets'>,petId:string,now:number){
 const pet=owner.pets?.items.find(x=>x.id===petId),cap=pet&&activeCapture(pet,now);if(!pet||!cap)return;
 const captor=s.players.find(x=>x.id===cap.by),fit=(x:PetRecord)=>!!x.hatchedAt&&!activeCapture(x,now)&&!(captor&&isHiddenPet(s,captor.id,x));
 const guard=bagPets(captor?.pets).find(x=>x.id===cap.petId&&fit(x))??bagPets(captor?.pets).filter(fit).sort((a,b)=>petAffinityOf(b)-petAffinityOf(a))[0];
 return {pet,cap,captor,guard,triedToday:(cap.tries??[]).some(t=>petDay(t)===petDay(now))};
}
/** 报仇: an owner whose pet this member caught in the last 7 days, and who has not hit back yet. */
export function revengeOn(attacker:Pick<Player,'pets'>,defenderId:string,now:number){
 if(ropeRemoved(now))return;
 return (attacker.pets?.items??[]).flatMap(x=>x.captures??[]).find(cap=>cap.by===defenderId&&!cap.avenged&&now-cap.at<captureRules.revenge.days*day);
}
/** What everyone's 羁押 looks like to this member: the pets they hold, their own pets away, 护主符 and ropes. */
export function captureView(s:State,a:Account,now:number){
 const p=s.players.find(x=>x.id===a.playerId),h=p?.pets,names=new Map(s.players.map(x=>[x.id,x.name]));
 const held=p?heldBy(s,p.id,now).map(({owner,pet,cap})=>({petId:pet.id,kind:pet.kind,stage:petStage(pet),level:petLevelOf(pet),ownerName:owner.name,left:captureEnd(pet,cap).at-now,
  carried:(()=>{const last=[...(h?.carry??[])].sort((x,y)=>x.at-y.at).at(-1);return last?.petId===pet.id&&last.cap===cap.at})()})):[];
 const away=Object.fromEntries((h?.items??[]).flatMap(pet=>{const r=p&&rescueOf(s,p,pet.id,now);if(!r)return [];
  return [[pet.id,{kind:pet.kind,stage:petStage(pet),name:pet.name??'',byId:r.cap.by,byName:names.get(r.cap.by)??'',left:captureEnd(pet,r.cap).at-now,guard:r.guard&&!petBattleBanned(s,p!.id)&&!petBattleBanned(s,r.cap.by)?{kind:r.guard.kind,stage:petStage(r.guard),level:petLevelOf(r.guard)}:null,triedToday:r.triedToday}]]}));
 const all=isClubOwner(s,a)?s.players.flatMap(o=>(o.pets?.items??[]).flatMap(pet=>{const cap=activeCapture(pet,now);
  return cap?[{petId:pet.id,kind:pet.kind,ownerName:o.name,byName:names.get(cap.by)??'',left:captureEnd(pet,cap).at-now}]:[]})):null;
 return {off:captureOff(s)||ropeRemoved(now),rules:captureRules,wards:h?.wards??0,ropesWeek:sameWeek(h?.ropes,now),held,away,all};
}
/** For the battle list: whether a 缚灵索 may still be thrown after this battle, and at what chance. */
/** The pet of theirs a 缚灵索 after a 团体斗法 goes for: one that was knocked out. */
function ropeTarget(log:RopeLog,petId:string|undefined){
 const team=log.team!;
 if(!petId)fail('选一只对方被击倒的灵宠');
 const k=team.defenders.findIndex(x=>x.petId===petId);
 if(k<0||team.ends[1][k]>0)fail('只能捆对方被击倒的灵宠');
 return petId;
}
type RopeLog={id:string;at:number;attacker:{playerId:string};defender:{playerId:string;petId:string};winner:0|1;knockout:boolean;rescue?:string;rope?:unknown;
 team?:{defenders:{petId:string;kind:string;stage:string;level:number}[];ends:[number[],number[]]}};
/** 团体斗法 (2026-12-11) offers each of theirs that was knocked out (`targets`); `block` is set only when none can be caught. */
export function ropeOffer(s:State,p:Player|undefined,log:RopeLog,now:number){
 if(ropeRemoved(now)||!p||petBattleBanned(s,p.id)||petBattleBanned(s,log.defender.playerId)||log.attacker.playerId!==p.id||log.winner!==0||!log.knockout||log.rescue||log.rope||now-log.at>captureRules.rope.window)return;
 const q=s.players.find(x=>x.id===log.defender.playerId);if(!q)return;
 if(log.team){
  const targets=log.team.defenders.flatMap((d,k)=>{const pet=log.team!.ends[1][k]<=0?q.pets?.items.find(x=>x.id===d.petId):undefined;
   return pet?[{petId:d.petId,kind:d.kind,stage:d.stage,level:d.level,block:ropeBlock(s,p,q,pet,now)??null}]:[]});
  if(!targets.length)return;
  return {kinds:captureRules.ropes,block:targets.some(x=>!x.block)?null:targets[0].block,until:log.at+captureRules.rope.window,targets};
 }
 const pet=q.pets?.items.find(x=>x.id===log.defender.petId);if(!pet)return;
 return {kinds:captureRules.ropes,block:ropeBlock(s,p,q,pet,now)??null,until:log.at+captureRules.rope.window};
}
