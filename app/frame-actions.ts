import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {avatarFrames,frameSellPrice,wornFrame,type AvatarFrameId} from '../lib/domain/avatar-frame-catalog';

const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);

/** The confirmations shared by 头像框盲盒 and the 背包: wear or take off (frameEquip, null takes it off) and sell back
 * (frameSell). Payloads stay strict; the server adds requestId. */
export function frameActions(data:ClubData,open:CardContext['open']){
 const me=data.players.find(p=>p.id===data.me.playerId),worn=wornFrame(me),price=data.treasureShop.frameBox?.price??150;
 const name=(id:AvatarFrameId)=>avatarFrames.find(f=>f.id===id)?.name;
 const wear=(id:AvatarFrameId|null)=>open(id?'佩戴头像框':'卸下头像框','frameEquip',{frameId:id},[],v=>({frameId:v.frameId??null}),id?`换上「${name(id)}」，你的主页、球友档案和排行榜领奖台都会显示它。`:'卸下后头像恢复原样，已抽到的头像框仍然保留，随时可以再戴上。');
 const sell=(id:AvatarFrameId)=>open('卖出头像框','frameSell',{frameId:id,expectedPrice:frameSellPrice},[],v=>({frameId:v.frameId,expectedPrice:v.expectedPrice}),`卖出「${name(id)}」可得 ${count(frameSellPrice)} 羽币，这款会从你的收藏中移除${worn===id?'，你正戴着它，会一起卸下':''}。以后还能再抽到它，但重新抽一次要 ${count(price)} 羽币。`);
 return {wear,takeOff:()=>wear(null),sell};
}
