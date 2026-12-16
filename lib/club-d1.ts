import {archivedAudits} from './audit-archive';
import {loadClubState,loadClubStateForWrite} from './club-maintenance';
import {clubReadVersion,committed,raw,save} from './store';
import {reserveDailyCreation} from './rate-limit';
import {clubReminderStatements} from './reminder-store';
import {petAttackStatements} from './pet-attack-store';
import type {ClubStorage,LoginName} from './club-services/storage';

// 生产适配器沿用原有维护、增量读取、事务与乐观锁。所有模块共用同一份已核对的快照。
export const clubStorage:ClubStorage={
 load:loadClubState,version:clubReadVersion,archivedAudits,forWrite:loadClubStateForWrite,
 committed,
 async reserveCreation(userId,requestId,action,admin){
  await reserveDailyCreation(userId,requestId,action,admin);
 },
 async credentials(accountId){
  const sql='SELECT id AS accountId,username,username_changed_at AS usernameChangedAt FROM password_credentials';
  if(accountId===undefined)return (await raw().prepare(sql).all<LoginName>()).results;
  const own=await raw().prepare(sql+' WHERE id=?').bind(accountId).first<LoginName>();
  return own?[own]:[];
 },
 async accountRole(userId){
  const account=await raw().prepare('SELECT role FROM accounts WHERE id=?').bind(userId).first<{role:string}>();
  return account?.role??null;
 },
 async commit({state,previous,key,reminder,attackerId,checked}){
  const extra=reminder?clubReminderStatements(state,previous,reminder.actorId,key,reminder.action):[];
  if(attackerId!==undefined)extra.push(...petAttackStatements(state,previous,attackerId));
  await save(state,key,previous,extra,[],checked);
 },
 conflict:error=>String(error).includes('UNIQUE constraint failed: commits'),
};
