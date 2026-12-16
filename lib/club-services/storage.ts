import type {State} from '../domain/types';
import type {ClubReadVersion} from '../club-read-cache';

// 由入口确认的会话。调用方不需要把 Cookie、会话令牌或数据库绑定传给业务模块。
export type ClubActor={userId:string;method:'password'|'chatgpt';username:string|null;displayName:string;email:string};
export type LoginName={accountId:string;username:string;usernameChangedAt:number|null};
export type ClubCommit={
 state:State;previous:State;key:string;
 reminder?:{actorId:string;action:string};
 attackerId?:string;
 checked?:{from:number;until:number};
};

/** 同一宗门的数据接口。只读快照允许共享；写入必须拿到独立可写副本。
 * commit 须原子保存变更、幂等键及通知，成功后推进 state.revision。
 * 不同数据库的并发版本冲突由各自的适配器识别。 */
export interface ClubStorage {
 load(options:{incremental:boolean;shared:boolean}):Promise<State>;
 version(userId:string):Promise<ClubReadVersion>;
 credentials(accountId?:string):Promise<LoginName[]>;
 archivedAudits():Promise<State['audits']>;
 forWrite(action:string,payload:unknown):Promise<{state:State;previous:State}>;
 committed(key:string):Promise<boolean>;
 accountRole(userId:string):Promise<string|null>;
 reserveCreation(userId:string,requestId:string,action:'friend'|'event',admin:boolean):Promise<void>;
 commit(change:ClubCommit):Promise<void>;
 conflict(error:unknown):boolean;
}
