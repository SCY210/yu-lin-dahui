import {petInfo} from './domain/pet-catalog';
import type {State} from './domain/types';
import {inboxAge,petAttackPrefix,type PetAttackSummary} from './reminder-contract';
import {raw} from './store';

/** 仅从异步斗法的结算入口调用。自己出招开房不算结算；重放、重试也不生成新消息。
 * 以双方战报而非请求参数为准，整场只存一份最小摘要，与战报同批提交。 */
export function petAttackStatements(next:State,previous:State,attackerId:string){
 const log=next.players.find(p=>p.id===attackerId)?.pets?.battles?.[0];
 if(!log||log.attacker.playerId!==attackerId||log.defender.playerId===attackerId)return [];
 if(previous.players.find(p=>p.id===attackerId)?.pets?.battles?.some(b=>b.id===log.id))return [];
 const playerId=log.defender.playerId,defender=next.players.find(p=>p.id===playerId);
 if(!defender?.enabled||!defender.pets?.battles?.some(b=>b.id===log.id&&b.at===log.at&&b.attacker.playerId===attackerId))return [];
 // 只发给本人绑定的正式账号，不按 ownerId 找代报名人。
 const account=next.accounts.find(a=>a.playerId===playerId);
 if(!account)return [];
 const summary:PetAttackSummary={
  battleId:log.id,attackerId,won:log.winner===1,
  attackers:(log.team?.attackers??[log.attacker]).map(p=>petInfo(p.kind)?.label||'灵宠'),
  defenders:(log.team?.defenders??[log.defender]).map(p=>p.name.trim()||petInfo(p.kind)?.label||'灵宠')
 };
 const db=raw();
 return [
  db.prepare('INSERT INTO pet_attack_inbox(id,account_id,player_id,payload,created_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
   .bind(petAttackPrefix+log.id+':'+attackerId,account.id,playerId,JSON.stringify(summary),log.at),
  // 过期即不可见；利用时间索引小批回收，不让铃铛读取产生写入。
  db.prepare('DELETE FROM pet_attack_inbox WHERE id IN (SELECT id FROM pet_attack_inbox WHERE created_at<=? ORDER BY created_at LIMIT 40)').bind(log.at-inboxAge)
 ];
}
