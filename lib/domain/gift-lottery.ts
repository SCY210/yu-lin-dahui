import {z} from 'zod';
import {isClubOwner} from './ownership';
import {fail,type Account,type State} from './types';
import {packPetItems,packRecipient,treasureGiftPack,treasureGiftPackInput} from './gift-packs';
import {talismanName} from './talisman-catalog';

/** 宗主抽奖轮盘 (宗主 2026-12-12, docs/GIFT_PACKS.md): the owner picks one gift, as a 宗门赏赐 carries, and the members
 * it may go to; the server draws one of them at random and gives the gift to that one alone, as a 宗门赏赐 of one. The
 * draw is kept (the latest few) so the owner's page can spin the wheel to the one drawn. Only the 宗主, not 副宗主. */
export type GiftLottery={id:string;at:number;from:string;title:string;prize:string;candidates:string[];winnerId:string};
export const lotteryKeep=10;
export const treasureLotteryInput=treasureGiftPackInput.superRefine((c,ctx)=>{
 if(new Set(c.playerIds).size<2)ctx.addIssue({code:z.ZodIssueCode.custom,path:['playerIds'],message:'抽奖至少要选 2 位球友'});
});
const secureRandom=()=>crypto.getRandomValues(new Uint32Array(1))[0]/2**32;

/** 灵兽币那一边的抽奖（灵兽币、灵宠道具）：宗主在灵宠园里看，宝阁只看羽币那一边。按奖品文字判断，旧记录也适用。 */
export const lotteryIsPet=(prize:string)=>/ 灵兽币$/.test(prize)||Object.values(packPetItems).some(n=>prize===n||prize.startsWith(n+' × '));
/** What the gift is, in words: "50 羽币", "灵果 × 2". */
export function lotteryPrize(s:State,c:z.infer<typeof treasureLotteryInput>){
 const n=c.quantity??1,times=n>1?` × ${n}`:'';
 if(c.coins!==undefined)return `${c.coins} ${c.currency==='pet'?'灵兽币':'羽币'}`;
 if(c.petItem)return packPetItems[c.petItem]+times;
 if(c.talisman)return '灵符 · '+talismanName(c.talisman)+times;
 return (s.treasureProducts.find(p=>p.id===c.productId)?.name??'宝物')+times;
}

export function treasureLottery(s:State,a:Account,input:unknown,now:number,random:()=>number=secureRandom):GiftLottery{
 if(!isClubOwner(s,a))fail('403: 只有宗主可以抽奖');
 const c=treasureLotteryInput.parse(input),id=c.requestId;
 const prior=(s.settings.giftLotteries??[]).find(l=>l.id===id);if(prior)return prior;
 const candidates=[...new Set(c.playerIds)];
 for(const playerId of candidates)packRecipient(s,playerId);
 const winnerId=candidates[Math.min(candidates.length-1,Math.floor(random()*candidates.length))];
 treasureGiftPack(s,a,{...c,playerIds:[winnerId],message:c.message??`宗主转动天机轮盘，从 ${candidates.length} 位道友里抽中了你`},now);
 const draw:GiftLottery={id,at:now,from:a.playerId,title:c.title,prize:lotteryPrize(s,c),candidates,winnerId};
 s.settings.giftLotteries=[...(s.settings.giftLotteries??[]),draw].slice(-lotteryKeep);
 const name=s.players.find(p=>p.id===winnerId)?.name??winnerId;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'treasureLottery',reason:`宗主抽奖「${c.title}」：从 ${candidates.length} 位球友里抽中 ${name}，得到 ${draw.prize}`,changes:{lotteryId:id,winnerId,candidates:candidates.length,prize:draw.prize}});
 return draw;
}
