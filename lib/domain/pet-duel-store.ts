import type {Settings} from './types';
import type {FightStage} from './pet-battle-rules';
import type {DuelEnd,DuelSize,DuelStep} from './pet-duel-rules';

/** 灵宠约战 (docs/PET_DUEL.md) as the club keeps it: the invitations, and each finished duel in both members' records. */
export type PetDuel={id:string;from:string;to:string;size:DuelSize;at:number;status:'invited'|'accepted'|'declined'|'cancelled'|'done';
 acceptedAt?:number;doneAt?:number;winner?:string;
 /** 匹配来的（lib/pet-duel-lobby.ts）：两边都是自己要打的，都算一次出征。 */match?:true};
export type PetDuelLogPet={petId:string;kind:string;stage:FightStage;level:number;name:string;hp:number;max:number;end:number};
export type PetDuelLog={id:string;at:number;size:DuelSize;players:[string,string];names:[string,string];pets:[PetDuelLogPet[],PetDuelLogPet[]];
 winner:0|1;reason:DuelEnd['reason'];coins:number;/** 斗法场地（v72），平地不存 */field?:import('./pet-fields').FieldId;steps:DuelStep[]};

/** An invitation stands this long; once accepted, the two have this long to finish before it counts for nothing. */
export const duelInviteMs=2*60000;
export const duelStaleMs=30*60000;
export const duelLogLimit=10;
export const duelsKept=40;

export const duelsOf=(s:{settings:Settings})=>s.settings.petDuels??[];
/** Still standing: invited and not yet expired, or accepted and not yet stale. */
export function liveDuel(d:PetDuel,now:number){
 return d.status==='invited'?now<d.at+duelInviteMs:d.status==='accepted'?now<(d.acceptedAt??d.at)+duelStaleMs:false;
}
/** The duel a member is in or has asked for, if any: one at a time. */
export const duelOf=(s:{settings:Settings},playerId:string,now:number)=>duelsOf(s).find(d=>liveDuel(d,now)&&(d.from===playerId||d.to===playerId));
/** Someone in an accepted duel can neither set out nor be challenged until it is over. */
export const inDuel=(s:{settings:Settings},playerId:string,now:number)=>duelOf(s,playerId,now)?.status==='accepted';
