import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {avatarFrames,frameBase,frameSellPrice,frameUpgradeFor,wornFrame,type AvatarFrameId} from '../lib/domain/avatar-frame-catalog';

const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);

/** The confirmations shared by 头像框盲盒 and the 储物戒: wear or take off (frameEquip, null takes it off) and sell back
 * (frameSell), and upgrade a frame that has an upgrade (frameUpgrade). Payloads stay strict; the server adds requestId. */
export function frameActions(data:ClubData,open:CardContext['open']){
 const me=data.players.find(p=>p.id===data.me.playerId),worn=wornFrame(me),price=data.treasureShop.frameBox?.price??150;
 const name=(id:AvatarFrameId)=>avatarFrames.find(f=>f.id===id)?.name;
 const wear=(id:AvatarFrameId|null)=>open(id?'佩戴头像框':'卸下头像框','frameEquip',{frameId:id},[],v=>({frameId:v.frameId??null}),id?`换上「${name(id)}」，所有显示你头像的地方都会显示它。`:'卸下后头像恢复原样，已抽到的头像框仍然保留，随时可以再戴上。');
 const sell=(id:AvatarFrameId)=>open('卖出头像框','frameSell',{frameId:id,expectedPrice:frameSellPrice},[],v=>({frameId:v.frameId,expectedPrice:v.expectedPrice}),`卖出「${name(id)}」可得 ${count(frameSellPrice)} 羽币，这款会从你的收藏中移除${worn===id?'，你正戴着它，会一起卸下':''}。${frameBase(id)===id?`以后还能从盲盒再抽到它（每抽 ${count(price)} 羽币，按概率开出头像框）。`:`升级款抽不到，以后要先抽到「${name(frameBase(id))}」再升级。`}`);
 const upgrade=(id:AvatarFrameId)=>{const up=frameUpgradeFor(id);if(!up)return;const balance=data.treasureShop.balance;
  open('升级头像框','frameUpgrade',{frameId:id,expectedPrice:up.price},[],v=>({frameId:v.frameId,expectedPrice:v.expectedPrice}),`花 ${count(up.price)} 羽币把「${name(id)}」升级为「${up.name}」。升级后「${name(id)}」换成「${up.name}」并自动佩戴，不能换回原款。当前余额 ${count(balance)} 羽币，升级后剩余 ${count(balance-up.price)} 羽币。`)};
 return {wear,takeOff:()=>wear(null),sell,upgrade};
}
