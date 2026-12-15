import {z} from 'zod';
import {isClubOwner} from './ownership';
import {defendBusyUntil} from './pet-battle-rules';
import {activeCapture} from './pet-capture-rules';
import type {PetRecord} from './pet-catalog';
import {inDuel} from './pet-duel-store';
import {fail,type Account,type Player,type State} from './types';

export const petHealGrantInput=z.object({playerId:z.string().min(1).max(200),granted:z.boolean()}).strict();

/** 只有宗主看到选项；不下发绑定账号。停用、解绑之后也能收回原授权。 */
export function petHealTargets(s:State){
 const accounts=new Map(s.accounts.map(a=>[a.playerId,a.id]));
 const granted=new Map(s.settings.petHealGrants?.map(x=>[x.playerId,x.accountId]));
 return s.players.flatMap(p=>{
  const account=accounts.get(p.id),has=granted.has(p.id),enabled=p.enabled&&!p.guestEventId&&!!account;
  if(!has&&!enabled)return [];
  const stale=has&&(!enabled||account!==granted.get(p.id));
  return [{playerId:p.id,name:p.name,granted:has,stale}];
 }).sort((x,y)=>x.name.localeCompare(y.name,'zh-CN'));
}

export function changePetHealGrant(s:State,a:Account,{playerId,granted}:z.infer<typeof petHealGrantInput>,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以管理随时回血权限');
 const p=s.players.find(x=>x.id===playerId),account=s.accounts.find(x=>x.playerId===playerId);
 const grants=s.settings.petHealGrants??[],previous=grants.find(x=>x.playerId===playerId);
 if(!p)fail('找不到这位球友');
 if(!previous&&!granted)return;
 const next=grants.filter(x=>x.playerId!==playerId);
 if(granted){
  if(!p.enabled||p.guestEventId||!account)fail('只能赐予已启用的正式球友');
  if(previous?.accountId===account.id)return;
  if(previous)fail('409: 账号已经变更，请先收回原授权');
  next.push({playerId,accountId:account.id});
 }
 if(next.length)s.settings.petHealGrants=next;else delete s.settings.petHealGrants;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petHealGrant',
  reason:granted?'赐予随时回血权限':'收回随时回血权限',changes:{playerId,granted}});
}

/** 正式约战接受后整份阵容都锁定；自己出招只锁参战的宠。超时不等于已结算，
 * 双方快照仍可能回写气血。只对获授权者扫描一次，服务端写入时重新判定。 */
export function petHealAccess(s:State,a:Account,p:Player|undefined,now:number){
 if(!p?.enabled||p.guestEventId||p.id!==a.playerId||
  !s.settings.petHealGrants?.some(g=>g.playerId===p.id&&g.accountId===a.id)||
  !s.accounts.some(x=>x.id===a.id&&x.playerId===p.id))return;
 const duel=inDuel(s,p.id,now),pending=new Set<string>();
 for(const other of s.players){
  const room=other.pets?.manual;
  if(!room)continue;
  if(other.id===p.id)for(const x of room.attackers)pending.add(x.petId);
  if(room.targetId===p.id)for(const x of room.defenders)pending.add(x.petId);
 }
 return (pet:PetRecord)=>{
  if(duel)return '正在约战，结束后方可回血';
  if(defendBusyUntil(pet)>now||pending.has(pet.id))return '正在出战，结算后方可回血';
  if(pet.fight?.paused||activeCapture(pet,now))return '请等它回到背包再回血';
  return null;
 };
}
