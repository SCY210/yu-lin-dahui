/** 灵园争霸的灵园帖和奖励 (docs/LINGYUAN.md)：每人每天一张免费的帖子，不够可以用灵兽币买；两位以上真人的一局开局时
 * 每位真人用掉一张，结束后按名次由宗门发灵兽币，每天只有前几局有奖励。只有一个人带傀儡练手不用帖子、也没有奖励。
 * 每人一条记录，D1 表 pet_lingyuan（drizzle/0024）。 */
import {z} from 'zod';

export type LingyuanRules={ticketPrice:number;/** 第 1–4 名的灵兽币 */rewards:[number,number,number,number];/** 每天前几局有奖励 */rewardGames:number;buyPerDay:number};
export const defaultLingyuanRules:LingyuanRules={ticketPrice:40,rewards:[100,50,20,10],rewardGames:2,buyPerDay:5};
export const lingyuanRulesInput=z.object({ticketPrice:z.number().int().min(1).max(1000),rewards:z.tuple([z.number().int().min(0).max(1000),z.number().int().min(0).max(1000),z.number().int().min(0).max(1000),z.number().int().min(0).max(1000)]),
 rewardGames:z.number().int().min(0).max(10),buyPerDay:z.number().int().min(0).max(20)}).strict();
export const lingyuanRulesOf=(s:{settings:{lingyuan?:LingyuanRules}}):LingyuanRules=>s.settings.lingyuan??defaultLingyuanRules;

export type TicketRecord={day:string;/** 今天的免费帖用了 */freeUsed:boolean;/** 买的帖子，不过期 */bought:number;/** 今天买了几张 */boughtToday:number;/** 今天领过几局奖励 */rewarded:number};
export function ticketsOn(rec:TicketRecord|null|undefined,day:string):TicketRecord{
 const r=rec??{day,freeUsed:false,bought:0,boughtToday:0,rewarded:0};
 return r.day===day?r:{day,freeUsed:false,bought:r.bought,boughtToday:0,rewarded:0};
}
export const ticketCount=(r:TicketRecord)=>(r.freeUsed?0:1)+r.bought;
/** 用掉一张：先用今天免费的 */
export function useTicket(r:TicketRecord):TicketRecord|null{
 if(!r.freeUsed)return {...r,freeUsed:true};
 if(r.bought>0)return {...r,bought:r.bought-1};
 return null;
}
