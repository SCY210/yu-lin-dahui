import {bagPets} from './pet-storage';
import {z} from 'zod';
import {assertPetBattleEligible,petBattleBanReason,petBattleBanned} from './pet-battle-ban';
import {parseDomainCommand} from './command-contract';
import {appendPetLedger} from './treasure-ledger';
import {countedGames,gamesOf,holding,isHiddenPet,member} from './pets';
import {activeCapture} from './pet-capture-rules';
import {gainPetAffinity,petInfo,petAffinityOf,petLevelOf,type PetRecord} from './pet-catalog';
import {winnerHp,battleSpirit,restingUntil,sortieShare,stageRank,winShare,woundHealAt,type FightStage} from './pet-battle-rules';
import {addTally,fightStage,hpRate,isWounded,keepSorties,limitsOf,petHp,rival,recordPetFight,sortieBlock} from './pet-battle';
import {duelSizes,duelWaitingFor,type DuelFighter,type DuelSize,type DuelState} from './pet-duel-rules';
import {duelInviteMs,duelLogLimit,duelOf,duelsKept,duelsOf,liveDuel,type PetDuel,type PetDuelLog} from './pet-duel-store';
import {fail,type Account,type Player,type State} from './types';
import {petDefenseOf} from './pet-defense';
import {natureOf} from './pet-natures';
import type {RatedGame,RealmLedger} from './realm-rating';
import {isGuest} from './guests';
import {fightLearning} from './pet-skills';

/** 灵宠约战 (docs/PET_DUEL.md) in the club's records: asking, answering, calling off, and what a finished duel leaves
 * behind. The duel itself is fought in a room (lib/pet-duel-room.ts) with lib/domain/pet-duel-rules.ts. */
const id=z.string().min(1).max(80);
export const petDuelInviteInput=z.object({targetId:id,size:z.union([z.literal(1),z.literal(2),z.literal(3)]),requestId:z.string().uuid()}).strict();
export const petDuelAnswerInput=z.object({duelId:id,accept:z.boolean()}).strict();
export const petDuelCancelInput=z.object({duelId:id}).strict();
const schemas={petDuelInvite:petDuelInviteInput,petDuelAnswer:petDuelAnswerInput,petDuelCancel:petDuelCancelInput};
export const petDuelActions=Object.keys(schemas);

/** The pets a member may take into a duel, the ones with the most 亲密 first: hatched, at home, not hidden, not 重伤,
 * with a quarter of their 气血 and not resting from a fight just now. */
export function duelRoster(s:State,p:Player,now:number,games?:readonly RatedGame[]):DuelFighter[]{
 const h=p.pets,counted=games??gamesOf(s,p.id,now),rate=hpRate(s);
 return bagPets(h).filter(pet=>fightStage(pet)&&!activeCapture(pet,now)&&!isHiddenPet(s,p.id,pet)&&restingUntil(pet,limitsOf(s))<=now)
  .map(pet=>({pet,hp:petHp(pet,h,counted,now,rate)})).filter(({pet,hp})=>!isWounded(pet,hp)&&hp.hp>=hp.max*sortieShare)
  .sort((x,y)=>petAffinityOf(y.pet)-petAffinityOf(x.pet))
  .map(({pet,hp})=>{const stage=fightStage(pet)!,level=petLevelOf(pet);
   // 防御按原值（lib/domain/pet-defense.ts），开打时定下
   return {petId:pet.id,kind:pet.kind,stage,level,hp:hp.hp,max:hp.max,defense:petDefenseOf(pet.kind,stage,level),nature:natureOf(pet),...fightLearning(pet,stage,s.settings.petStudio),name:pet.name??petInfo(pet.kind)?.name??'',affinity:petAffinityOf(pet)}});
}
// 只复用历史中的计分局，当前气血、冷却及守家资格仍在每次操作时判断。
function duelGames(s:State,playerId:string,history?:RealmLedger){
 return history?countedGames(s,history.byPlayer.get(playerId)):undefined;
}
/** Why this member cannot look for a duel of this size now, if they cannot: the same as asking someone. */
export function duelMatchBlock(s:State,p:Player|undefined,size:number,now:number,games?:readonly RatedGame[]):string|undefined{
 if(!p?.enabled||isGuest(s,p.id)||!s.accounts.some(x=>x.playerId===p.id))return '只有已启用的正式球友能约战';
 const ban=petBattleBanReason(s,p.id);if(ban)return ban;
 if(!(duelSizes as readonly number[]).includes(size))return '约战只能比 1～3 只';
 const block=sortieBlock(limitsOf(s),p.pets,now);if(block)return block;
 if(duelOf(s,p.id,now))return '你已经有一场约战了，先打完它';
 if(duelRoster(s,p,now,games).length<size)return `你能出战的灵宠不够 ${size} 只：要已破壳、没重伤、气血不少于 25%`;
}
/** 匹配 (lib/pet-duel-lobby.ts): two members looking for a duel of the same size meet; it starts as accepted, and both
 * use a sortie when it ends. `id` makes it safe to try again. */
export function petDuelMatch(s:State,from:string,to:string,size:DuelSize,id:string,now:number,history?:RealmLedger){
 const prior=duelsOf(s).find(d=>d.id===id);if(prior)return prior;
 if(from===to)fail('不能和自己约战');
 for(const playerId of [from,to]){const why=duelMatchBlock(s,s.players.find(x=>x.id===playerId),size,now,duelGames(s,playerId,history));if(why)fail(why)}
 const d:PetDuel={id,from,to,size,at:now,status:'accepted',acceptedAt:now,match:true};keep(s,d);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-duel',action:'petDuelMatch',reason:'灵宠约战匹配',changes:{duelId:id,from,to,size}});
 return d;
}
const keep=(s:State,d:PetDuel)=>{s.settings.petDuels=[...duelsOf(s).filter(x=>x.id!==d.id),d].slice(-duelsKept)};

export function petDuelInvite(s:State,a:Account,input:unknown,now:number,history?:RealmLedger){
 const c=petDuelInviteInput.parse(input),p=member(s,a,'约战');
 const prior=duelsOf(s).find(d=>d.id===c.requestId);if(prior){if(prior.from!==p.id)fail('此请求编号已经用于其他操作');return prior}
 assertPetBattleEligible(s,p.id,c.targetId);
 if(c.targetId===p.id)fail('不能和自己约战');
 const q=rival(s,c.targetId);
 const block=sortieBlock(limitsOf(s),p.pets,now);if(block)fail(block);
 if(duelOf(s,p.id,now))fail('你已经有一场约战了，先打完或取消');
 if(duelOf(s,q.id,now))fail('对方正在约战，稍后再来');
 if(duelRoster(s,p,now,duelGames(s,p.id,history)).length<c.size)fail(`你能出战的灵宠不够 ${c.size} 只：要已破壳、没重伤、气血不少于 25%`);
 if(duelRoster(s,q,now,duelGames(s,q.id,history)).length<c.size)fail(`对方能出战的灵宠不够 ${c.size} 只`);
 const d:PetDuel={id:c.requestId,from:p.id,to:q.id,size:c.size,at:now,status:'invited'};keep(s,d);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petDuelInvite',reason:'灵宠约战',changes:{duelId:d.id,from:p.id,to:q.id,size:c.size}});
 return d;
}
export function petDuelAnswer(s:State,a:Account,input:unknown,now:number,history?:RealmLedger){
 const c=petDuelAnswerInput.parse(input),p=member(s,a,'回应约战'),d=duelsOf(s).find(x=>x.id===c.duelId);
 if(!d||d.to!==p.id)fail('没有这场约战');
 if(d.status==='accepted'&&c.accept)return d;
 if(c.accept)assertPetBattleEligible(s,p.id,d.from);
 if(d.status!=='invited'||!liveDuel(d,now))fail('这场约战已经过期或取消了');
 if(c.accept){
  const q=rival(s,d.from);
  const block=sortieBlock(limitsOf(s),q.pets,now);if(block)fail('对方的出征次数用完了');
  if(duelRoster(s,p,now,duelGames(s,p.id,history)).length<d.size)fail(`你能出战的灵宠不够 ${d.size} 只`);
  if(duelRoster(s,q,now,duelGames(s,q.id,history)).length<d.size)fail(`对方能出战的灵宠不够 ${d.size} 只了`);
 }
 const next:PetDuel={...d,status:c.accept?'accepted':'declined',...(c.accept?{acceptedAt:now}:{})};keep(s,next);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petDuelAnswer',reason:c.accept?'接受约战':'拒绝约战',changes:{duelId:d.id,accept:c.accept}});
 return next;
}
export function petDuelCancel(s:State,a:Account,input:unknown){
 const c=petDuelCancelInput.parse(input),p=member(s,a,'取消约战'),d=duelsOf(s).find(x=>x.id===c.duelId);
 if(!d||d.from!==p.id)fail('没有这场约战');
 if(d.status==='cancelled')return d;
 if(d.status!=='invited')fail('对方已经回应了，不能取消');
 const next:PetDuel={...d,status:'cancelled'};keep(s,next);return next;
}
export function applyPetDuel(s:State,a:Account,action:string,input:unknown,now:number,history?:RealmLedger){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){
  case 'petDuelInvite':petDuelInvite(s,a,parsed.payload,now,history);break;
  case 'petDuelAnswer':petDuelAnswer(s,a,parsed.payload,now,history);break;
  case 'petDuelCancel':petDuelCancel(s,a,parsed.payload);break;
 }
 return true;
}

/** A duel that never got to the fight (nobody came into the room in time, or a side no longer had pets enough): the room
 * closes it, so it no longer shows as on, nor keeps the two from setting out or looking for another (2026-12-11). Only an
 * accepted one; returns whether it changed. */
export function closePetDuel(s:State,duelId:string,now:number,note:string){
 const d=duelsOf(s).find(x=>x.id===duelId);
 if(!d||d.status!=='accepted')return false;
 keep(s,{...d,status:'cancelled',doneAt:now});
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-duel',action:'petDuelClose',reason:'灵宠约战没有开打：'+note,changes:{duelId:d.id}});
 return true;
}
/** A finished duel, from the room: each pet's 气血 as it ended, 重伤 for the fallen, the winner's pets get 战意 and 亲密
 * and the winner the 击倒 coins for each fallen pet (以大欺小 counted pet by pet), the challenger a sortie, both a record.
 * Called once per duel; a second call, or one for a duel no longer accepted, changes nothing.
 * Written late (past duelStaleMs, a room that could not save it in time): the result, records, 亲密 and coins still count,
 * but the pets are left as they are now — no 气血, 重伤, rest or 战意 from long ago — and no sortie is used today. */
export function settlePetDuel(s:State,duelId:string,st:DuelState,now:number):PetDuelLog|undefined{
 const d=duelsOf(s).find(x=>x.id===duelId);
 if(!d||d.status!=='accepted'||!st.end||duelWaitingFor(st)!==undefined)return;
 const late=!liveDuel(d,now);
 if(st.sides[0].playerId!==d.from||st.sides[1].playerId!==d.to)fail('约战双方对不上');
 const players=[s.players.find(x=>x.id===d.from),s.players.find(x=>x.id===d.to)];
 if(!players[0]||!players[1])return;
 const won=st.end.winner,lost=(1-won) as 0|1,played=(side:0|1,k:number)=>k===0||st.steps.some(x=>x.by===side&&(x.kind==='switch'||x.kind==='replace')&&x.to===k);
 const top=(side:0|1)=>Math.max(...st.sides[side].pets.filter((_,k)=>played(side,k)).map(p=>stageRank[p.f.stage]));
 const stageAt=(rank:number)=>(['baby','adult','ascend'] as FightStage[])[rank];
 let coins=0;const rate=hpRate(s);
 st.sides.forEach((side,i)=>{
  const p=players[i]!,h=holding(p);
  side.pets.forEach((x,k)=>{
   const pet:PetRecord|undefined=h.items.find(y=>y.id===x.petId);if(!pet)return;
   const before={hp:x.f.hp,max:x.f.max};
   // 赢了回血: the winner's pets still standing get back half of their 气血上限 (both sides set out in 约战)
   if(!late)recordPetFight(pet,before,i===won&&x.hp>0?winnerHp(0,before.hp,x.hp,before.max):x.hp,now,rate,'active');
   if(x.hp<=0){if(!late)pet.wounds=[...(pet.wounds??[]).slice(-4),{at:now,heals:woundHealAt(0,before.max,now,rate)}];if(i===lost)coins+=battleSpirit.knockout*winShare(stageAt(top(won)),x.f.stage)}
   if(!played(i as 0|1,k))return;
   if(i===won){if(!late)pet.spirits=[...(pet.spirits??[]).slice(-4),now];gainPetAffinity(pet,Math.round(battleSpirit.affinity*winShare(x.f.stage,stageAt(top(lost)))));pet.wins=(pet.wins??0)+1}
   else pet.losses=(pet.losses??0)+1;
  });
 });
 coins=Math.round(coins);
 // the one who asked uses a sortie; matched, both asked
  for(const p of late?[]:d.match?players:[players[0]]){const h=holding(p!);h.sorties=[...keepSorties(limitsOf(s),h.sorties,now),now];addTally(h,now,{sorties:1})}
 const log:PetDuelLog={id:d.id,at:now,size:d.size,players:[d.from,d.to],names:[players[0].name,players[1].name],
  pets:st.sides.map(side=>side.pets.map(x=>({petId:x.petId,kind:x.f.kind,stage:x.f.stage,level:x.f.level,name:x.name,hp:x.f.hp,max:x.f.max,end:x.hp}))) as PetDuelLog['pets'],
  winner:won,reason:st.end.reason,coins,...(st.field?{field:st.field}:{}),steps:st.steps};
 // booked under the winner's own account, as 出征 books it under the attacker's: the ledger only takes accounts as the actor
 // (until 2026-12-11 it said 'system:pet-duel', so every duel with 击倒灵兽币 failed to save and stayed 「开始了」)
 const payee=s.accounts.find(x=>x.playerId===players[won]!.id);
 if(coins&&payee)appendPetLedger(s,{playerId:players[won]!.id,delta:coins,kind:'prize',reason:'约战击倒对方',actor:payee.id,at:now,requestId:`pet-duel:${d.id}`});
 for(const p of players)holding(p!).duels=[log,...(holding(p!).duels??[]).filter(x=>x.id!==log.id)].slice(0,duelLogLimit);
 keep(s,{...d,status:'done',doneAt:now,winner:players[won]!.id});
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-duel',action:'petDuelSettle',reason:'灵宠约战结束',changes:{duelId:d.id,winner:players[won]!.id,reason:st.end.reason,coins}});
 return log;
}

/** The member's own 约战 view, part of the 斗法 view: invitations to them and from them, the one accepted, past duels. */
export function petDuelView(s:State,p:Player|undefined,now:number,games?:readonly RatedGame[]){
 if(!p)return {sizes:[...duelSizes],roster:0,current:undefined,incoming:[],logs:[]};
 const names=new Map(s.players.map(x=>[x.id,x.name]));
 const current=duelOf(s,p.id,now),view=(d:PetDuel)=>({id:d.id,from:d.from,to:d.to,fromName:names.get(d.from)??'',toName:names.get(d.to)??'',size:d.size,status:d.status,
  mine:d.from===p.id,expires:d.status==='invited'?d.at+duelInviteMs:undefined});
 return {sizes:[...duelSizes],roster:petBattleBanned(s,p.id)?0:duelRoster(s,p,now,games).length,current:current&&view(current),
  incoming:duelsOf(s).filter(d=>d.to===p.id&&d.status==='invited'&&liveDuel(d,now)).map(view),
  logs:(p.pets?.duels??[]).map(l=>({...l,side:(l.players[0]===p.id?0:1) as 0|1}))};
}
