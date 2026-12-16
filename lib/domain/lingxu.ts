/** 灵墟寻宝 (docs/LINGXU.md)：单人的骰子寻宝。一张 36 格的棋盘从山门走到灵墟宝库，每掷一次寻灵骰走 1–6 步，
 * 落在哪格才翻开那格的事件。骰子每天按马德里日期送，也能用灵兽币买。这里只放页面和服务器共用的名字、规则和视图类型，
 * 不引用斗法等大模块；掷骰子、生成棋盘和发奖在 lib/domain/lingxu-play.ts，只在服务器上跑。 */
import {z} from 'zod';
import type {DuelFighter} from './pet-duel-rules';

export const lingxuSize=36;
export const lingxuEnd=lingxuSize-1;
export type TileKind='start'|'chest'|'herb'|'beast'|'portal'|'trap'|'fortune'|'merchant'|'empty'|'end';
export const tileInfo:Record<TileKind,{name:string;seal:string;hint:string}>={
 start:{name:'山门',seal:'门',hint:'每一轮从这里出发。'},
 chest:{name:'宝箱',seal:'宝',hint:'打开就有灵兽币，越往深处越多。'},
 herb:{name:'灵草仙果',seal:'草',hint:'采到灵果或丹药，直接放进灵宠园。'},
 beast:{name:'妖兽拦路',seal:'妖',hint:'有时是一只大妖，有时是一群三只小妖轮流上。带去的灵宠满血上阵，在擂台上按斗法规则打，不扣真实气血。赢了有灵兽币，三只的多给一些。'},
 portal:{name:'传送阵',seal:'阵',hint:'往前送 2–4 格，落点只翻开，不再触发。'},
 trap:{name:'陷阱',seal:'陷',hint:'往回退 2–3 格，落点只翻开，不再触发。'},
 fortune:{name:'机缘',seal:'缘',hint:'白得 1 个寻灵骰。'},
 merchant:{name:'游方商人',seal:'商',hint:'半价卖一样东西，下次掷骰子前决定买不买。'},
 empty:{name:'空地',seal:'空',hint:'风吹草动，偶尔捡到几枚灵兽币。'},
 end:{name:'灵墟宝库',seal:'库',hint:'走到这里开大宝箱，然后换一张新棋盘重新出发。'},
};
/** 三段地方：越往深处奖励越多、妖兽越强（斗法人机的简单、普通、困难） */
export const lingxuRegions=[
 {name:'山门外',from:0,mult:1,tier:'easy'},
 {name:'古墓',from:12,mult:1.5,tier:'normal'},
 {name:'灵墟深处',from:24,mult:2,tier:'hard'},
] as const;
export const regionOf=(tile:number)=>[...lingxuRegions].reverse().find(r=>tile>=r.from)!;

export type LingxuRules={freePerDay:number;hold:number;price:number;buyPerDay:number};
export const defaultLingxuRules:LingxuRules={freePerDay:5,hold:15,price:30,buyPerDay:10};
/** 宗主改规则（灵宠园 → 宗主工具）：每天送几个、最多攒几个、一个多少灵兽币、每天最多买几个 */
export const lingxuRulesInput=z.object({freePerDay:z.number().int().min(0).max(20),hold:z.number().int().min(1).max(60),price:z.number().int().min(1).max(1000),buyPerDay:z.number().int().min(0).max(50)}).strict();
export const lingxuRulesOf=(s:{settings:{lingxu?:LingxuRules}}):LingxuRules=>s.settings.lingxu??defaultLingxuRules;

/** 游方商人卖的东西：寻灵骰、灵果或回春丹，都是半价 */
export type MerchantOffer={kind:'dice'|'fruit'|'heal';price:number;tile:number};
export const offerName={dice:'寻灵骰',fruit:'灵果',heal:'回春丹'} as const;
type FightFace={kind:string;stage:string;name:string;level:number};
/** 妖兽拦路的一场：foe 是第一只（旧记录只有它）；2026-12-16 起 foes 是这次遇到的一只或三只，replay 是播画面用的双方阵容和种子，
 * 页面用团体斗法（teamFight）再打一次。replay 只留在最新一条记录上，旧的只剩结果，记录不会越存越大。 */
export type LingxuFight={won:boolean;rounds:number;mine:FightFace;foe:FightFace;foes?:FightFace[];downed?:number;replay?:{seed:number;v:number;mine:DuelFighter;foes:DuelFighter[]}};
/** 一次掷骰子（或一次买卖）的结果，页面按它播动画 */
export type LingxuEvent={id:string;at:number;round:number;roll?:number;from:number;/** 棋子一格格走过的格子；jump 起是传送阵或陷阱挪的 */path:number[];jump?:number;to:number;kind:TileKind;text:string;
 coins?:number;item?:string;dice?:number;egg?:string;fight?:LingxuFight;offer?:MerchantOffer;bought?:string};
export type LingxuRecord={v:1;seed:number;round:number;pos:number;seen:number[];dice:number;grantDay:string;buyDay:string;bought:number;
 offer?:MerchantOffer;petId?:string;log:LingxuEvent[];total:{coins:number;rolls:number;rounds:number}};
/** 页面拿到的：只给翻开了的格子，没翻开的是 null */
export type LingxuStatus={day:string;now:number;resetAt:number;rules:LingxuRules;/** 宗主：可以改规则 */canEdit?:true;round:number;pos:number;tiles:(TileKind|null)[];dice:number;bought:number;
 offer?:MerchantOffer;petId?:string;log:LingxuEvent[];total:LingxuRecord['total'];balance:number;
 pets:{id:string;kind:string;stage:string;name:string;level:number}[];last?:LingxuEvent};
export const lingxuAction=z.discriminatedUnion('action',[
 z.object({action:z.literal('roll'),requestId:z.string().uuid(),actor:z.string().min(1).max(200).optional()}).strict(),
 z.object({action:z.literal('buy'),count:z.number().int().min(1).max(50),requestId:z.string().uuid(),actor:z.string().min(1).max(200).optional()}).strict(),
 z.object({action:z.literal('offer'),accept:z.boolean(),requestId:z.string().uuid(),actor:z.string().min(1).max(200).optional()}).strict(),
 z.object({action:z.literal('pet'),petId:z.string().min(1).max(80),actor:z.string().min(1).max(200).optional()}).strict(),
 z.object({action:z.literal('rules'),rules:lingxuRulesInput,actor:z.string().min(1).max(200).optional()}).strict(),
]);
export type LingxuAction=z.infer<typeof lingxuAction>;
