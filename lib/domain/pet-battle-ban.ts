import {z} from 'zod';
import {isGuest} from './guests';
import {clubOwnerPlayerId,isClubOwner} from './ownership';
import {fail,type Account,type State} from './types';

export const petBattleBanInput=z.object({playerId:z.string().min(1).max(200),banned:z.boolean()}).strict();
const ownBlock='你的灵宠斗法资格已被宗主暂停';
const opponentBlock='对方暂时不能参加斗法';
export const petBattleBanned=(s:Pick<State,'settings'>,id:string)=>s.settings.petBattleBans?.includes(id)??false;
export const petBattleBanReason=(s:Pick<State,'settings'>,id:string)=>petBattleBanned(s,id)?ownBlock:null;
export function assertPetBattleEligible(s:Pick<State,'settings'>,playerId:string,targetId?:string){
 if(petBattleBanned(s,playerId))fail('403: '+ownBlock);
 if(targetId&&petBattleBanned(s,targetId))fail('403: '+opponentBlock);
}
/** Keep eligibility by stable member id, separate from a pet, garden, or login. */
export function petBattleBan(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以管理斗法资格');
 const {playerId,banned}=petBattleBanInput.parse(input);
 if(playerId===clubOwnerPlayerId(s))fail('不能暂停宗主的斗法资格');
 const bans=new Set(s.settings.petBattleBans??[]);
 if(!s.players.some(p=>p.id===playerId)||isGuest(s,playerId)||!s.accounts.some(x=>x.playerId===playerId))fail('找不到这位正式球友');
 if(bans.has(playerId)===banned)return;
 if(banned)bans.add(playerId);else bans.delete(playerId);
 if(bans.size)s.settings.petBattleBans=[...bans];else delete s.settings.petBattleBans;
 if(banned&&s.settings.petDuels?.some(d=>d.status==='invited'&&(d.from===playerId||d.to===playerId))){
  s.settings.petDuels=s.settings.petDuels.map(d=>d.status==='invited'&&(d.from===playerId||d.to===playerId)?{...d,status:'cancelled',doneAt:now}:d);
 }
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBattleBan',reason:banned?'暂停灵宠斗法资格':'恢复灵宠斗法资格',changes:{playerId,banned}});
}
