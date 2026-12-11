import {fail,type Account,type State} from './types';

// Verified against the existing Site's live account and player records.
// Never resolve the owner from a display name or a browser-supplied flag.
const legacyOwnerAccountId='uoVo7RaSrpRMqVTmKzLB3vvo0m9s8pOKfx7c6JAUxtROd5NVdL4z7B';
const legacyOwnerPlayerId='17799d9d-ca2d-4da1-aedb-bd1459030557';
export function clubOwnerId(s:State){return s.settings.ownerAccountId??legacyOwnerAccountId}
export function clubOwnerPlayerId(s:State){return s.accounts.find(a=>a.id===clubOwnerId(s))?.playerId??(clubOwnerId(s)===legacyOwnerAccountId?legacyOwnerPlayerId:undefined)}
export function isClubOwner(s:State,a:Pick<Account,'id'>){return a.id===clubOwnerId(s)}
/** 宗主与副宗主拥有相同管理能力；只认服务端保存的账号，不信任调用方传来的角色。 */
const accountIndexes=new WeakMap<Account[],Map<string,number>>();
export function hasOwnerPermissions(s:State,a:Pick<Account,'id'>){
 if(isClubOwner(s,a))return true;
 let index=accountIndexes.get(s.accounts);if(!index){index=new Map(s.accounts.map((x,i)=>[x.id,i]));accountIndexes.set(s.accounts,index)}
 let at=index.get(a.id);if(at===undefined||s.accounts[at]?.id!==a.id){at=s.accounts.findIndex(x=>x.id===a.id);index.set(a.id,at)}
 return s.accounts[at]?.role==='admin';
}
export function canModifyAccount(s:State,a:Pick<Account,'id'|'role'>){
 return hasOwnerPermissions(s,a);
}
export function assertAccountMutable(s:State,a:Account,targetId:string){
 if(targetId===clubOwnerId(s)&&!hasOwnerPermissions(s,a))fail('403: 宗主账号受保护，只有宗主或副宗主可以修改');
}
export function assertPlayerMutable(s:State,a:Account,playerId:string){
 if(s.players.find(p=>p.id===playerId)?.guestEventId)fail('403: 临时来宾没有球员档案');
 if(clubOwnerPlayerId(s)===playerId)assertAccountMutable(s,a,clubOwnerId(s));
}
export function ensureClubOwner(s:State){
 const id=clubOwnerId(s),owner=s.accounts.find(a=>a.id===id);if(!owner)return false;
 let changed=false;
 if(s.settings.ownerAccountId!==owner.id){s.settings.ownerAccountId=owner.id;changed=true}
 if(owner.role!=='admin'){owner.role='admin';changed=true}
 return changed;
}
