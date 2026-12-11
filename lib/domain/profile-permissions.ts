import {fail,type State,type Account} from './types';
import {hasOwnerPermissions} from './ownership';
import {isGuest} from './guests';

/** Runtime policy is resolved by the server using stable player identities. */
export function genderOnlyProfile(s:Pick<State,'profileRestrictions'>,playerId:string){
 return s.profileRestrictions?.genderOnlyPlayerIds.includes(playerId)??false;
}
export function profileEditMode(s:State,playerId:string,actor?:Pick<Account,'id'>):'full'|'gender-only'{
 return genderOnlyProfile(s,playerId)&&!(actor&&hasOwnerPermissions(s,actor))?'gender-only':'full';
}
export function assertFullProfileEditable(s:State,playerId:string,actor:Pick<Account,'id'>){
 if(isGuest(s,playerId))fail('403: 临时来宾没有球员档案');
 if(profileEditMode(s,playerId,actor)==='gender-only')fail('403: 此球友的资料仅可修改性别');
}
