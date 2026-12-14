/** 道缘 between two members (docs/BONDS.md). Each stage starts at its `min` 缘值; `boost` multiplies the points of
 * every game the two play as partners while they are in that stage, so a pair that keeps playing together reaches
 * 莫逆之交 in about three years of weekly play, while early stages come within weeks. */
export const bondTiers=[
 {name:'萍水相逢',min:0,boost:1},{name:'泛泛之交',min:300,boost:1},{name:'金兰之契',min:1500,boost:2},
 {name:'朝夕相处',min:5000,boost:4},{name:'风雨同舟',min:15000,boost:8},{name:'情同手足',min:50000,boost:10},
 {name:'心有灵犀',min:80000,boost:14},{name:'生死与共',min:150000,boost:18},{name:'珠联璧合',min:250000,boost:22},
 {name:'情比金坚',min:350000,boost:26},{name:'莫逆之交',min:500000,boost:30},
] as const;
/** 缘值 for one game played as partners, before the stage boost, plus the extra for winning it together. */
export const bondGamePoints=60,bondWinPoints=40;
/** Legacy gifts and manually fulfilled products retain this rate. Gifts are not boosted. */
export const bondCoinPoints=50;
/** Instant gifts supplement play. All sizes have the same rate; older receipts keep their original value. */
export const instantGiftCoinPoints=1;
/** Instant virtual gifts (道缘礼物 and a gifted 传音玉简, priced by its chosen duration) earn the instant rate. */
export function productGiftPoints(product:{kind?:string;price:number},quantity=1){return product.price*quantity*(product.kind==='gift'||product.kind==='horn'||product.kind==='alias'?instantGiftCoinPoints:bondCoinPoints)}
export function recordedGiftPoints(gift:{giftAffinity?:number;giftValue?:number;delta:number}){return gift.giftAffinity??(gift.giftValue??Math.abs(gift.delta))*bondCoinPoints}
/** Received gifts are announced for this long; older ones are not brought up again. */
export const giftNoticeDays=30;

/** The stage a 缘值 score has reached. */
export function bondTierIndex(score:number){let i=0;while(i+1<bondTiers.length&&score>=bondTiers[i+1].min)i++;return i}
export type BondRow={playerId:string;score:number;games:number;wins:number;giftsSent:number;giftsReceived:number};
/** The bond between two members, for the owner's and administrators' list: games as partners, wins, and gifts by value both ways. */
export type BondPair={a:string;b:string;score:number;games:number;wins:number;gifts:number};
/** Public only beside an already visible doubles lineup; no score, gifts or other relationships. */
export type MatchBondSide={players:[string,string];tier:number};
export type MatchBondTiers=Record<string,{a:MatchBondSide|null;b:MatchBondSide|null}>;
/** A received gift not yet acknowledged: coins, or a shop gift with its coin value. */
export type GiftNotice={id:string;fromPlayerId:string;coins:number;item?:string;instant?:boolean;/** A gifted 传音玉简 waiting in the 储物戒. */horn?:boolean;/** A gifted 化名符 waiting in the 储物戒. */alias?:boolean;/** A 宗门赏赐 from the owner (lib/domain/gift-packs.ts): its name. */pack?:string;/** The pack's coins are 灵兽币. */petCoins?:true;affinity?:number;value:number;message?:string;at:number};
/** One gift between members, for the owner and administrators' gift history; `cancelled` when its shop order was refunded. */
export type GiftRecord={id:string;from:string;to:string;item?:string;value:number;message?:string;at:number;cancelled?:true};
