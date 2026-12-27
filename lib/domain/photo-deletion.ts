import {clubOwnerPlayerId,isClubOwner} from './ownership';
import {genderOnlyProfile} from './profile-permissions';
import {fail,type State,type Account,type Photo} from './types';

export function canDeletePhoto(s:State,a:Account,photo:Photo){
 if(!isClubOwner(s,a)&&((photo.kind!=='photo'&&photo.playerIds.some(id=>genderOnlyProfile(s,id)))||s.players.some(p=>p.avatarId===photo.id&&genderOnlyProfile(s,p.id))))return false;
 const ownerPlayer=clubOwnerPlayerId(s);
 const protectedTarget=ownerPlayer&&((photo.kind!=='photo'&&photo.playerIds.includes(ownerPlayer))||s.players.some(p=>p.id===ownerPlayer&&p.avatarId===photo.id));
 if(protectedTarget&&!isClubOwner(s,a))return false;
 if(photo.kind==='bill'&&s.events.some(e=>e.id===photo.eventId&&e.dinner?.bills?.some(bill=>bill.id===photo.billId&&bill.playerId===a.playerId)))return true;
 return a.role==='admin'||photo.ownerId===a.id||(photo.kind!=='photo'&&photo.playerIds.includes(a.playerId));
}

export function removePhoto(s:State,a:Account,photoId:string,requestId:string,now:number){
 const photo=s.photos.find(p=>p.id===photoId)??fail('照片不存在或已删除');
 if(!canDeletePhoto(s,a,photo))fail('403: 只能删除自己上传或自己的档案照片，副宗主按权限管理');
 s.photos=s.photos.filter(p=>p.id!==photoId);
 for(const player of s.players)if(player.avatarId===photoId)delete player.avatarId;
 // Keep the private object key in the existing admin audit trail so a retry can
 // finish physical cleanup after the atomic database deletion already committed.
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'photoDelete',reason:photo.kind==='avatar'?'删除头像':photo.kind==='racket'?'删除战拍照片':photo.kind==='bill'?'删除账单照片':'删除活动照片',changes:{photoId,requestId,storageKey:photo.key}});
 return photo.key;
}
