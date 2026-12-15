import {madridDateTime,madridEpoch} from '../time-planning';
import {battleRulesVersion,petMaxHp,petDefense,type FightStage} from './pet-battle-rules';
import type {DuelFighter} from './pet-duel-rules';
import type {PetKind} from './pet-catalog';

import {defaultDungeonWindows,winWindowStatus,type PetWinWindow} from './pet-win-windows';

/** 每处地点每天一次首通（2026-12-15 起，原为三处共用一次 30）。 */
export const dungeonReward=50;
const ticketLife=12*60000,closingGrace=8*60000;
export const dungeonChoices=[
 {id:'mist',name:'雾渡灯影',foe:'雾灯妖',hint:'雾灯妖的火招会灼烧。借沧澜灵鲤，先看火招节奏，水幕扛伤，涌潮反击。',loan:'沧澜灵鲤',ally:'water',enemy:'fire',stage:'adult'},
 {id:'tower',name:'古塔倒影',foe:'塔背石卫',hint:'石卫会护体，别把最重的攻击交到护体上。借北冥鲲鹏，用扶摇周旋，趁间隙用鲸吞回气。',loan:'北冥鲲鹏',ally:'kun',enemy:'turtle',stage:'ascend'},
 {id:'woods',name:'回音林试声',foe:'回音鸦',hint:'回音鸦会护羽续航。借焰尾灵狸，抓它护体结束的空档用狐火；压力大时可先用浴火。',loan:'焰尾灵狸',ally:'fire',enemy:'qing',stage:'ascend'},
] as const;
export type DungeonId=typeof dungeonChoices[number]['id'];
export type DungeonTicket={id:string;day:string;scenario:DungeonId;expires:number;seed:number;version:number;ally:DuelFighter;enemy:DuelFighter};
export type DungeonFinish={id:string;scenario:DungeonId;won:boolean;reward:number};
/** won 是当天第一次通关（重复结算按它识别）；cleared 是当天已领首通的地点，旧记录没有时按 won 推出。 */
export type DungeonRecord={day:string;ticket?:DungeonTicket;last?:DungeonFinish;won?:DungeonFinish;cleared?:DungeonId[]};
export const dungeonCleared=(row:DungeonRecord|null|undefined):DungeonId[]=>row?.cleared??(row?.won?[row.won.scenario]:[]);
/** 结算一场：该地点今天还没首通且本场获胜才发奖。 */
export function settleDungeon(row:DungeonRecord,ticket:DungeonTicket,won:boolean):DungeonRecord{
 const cleared=dungeonCleared(row),first=won&&!cleared.includes(ticket.scenario);
 const last:DungeonFinish={id:ticket.id,scenario:ticket.scenario,won,reward:first?dungeonReward:0};
 const next=first?[...cleared,ticket.scenario]:cleared;
 return {day:row.day,last,...(row.won||won?{won:row.won??last}:{}),...(next.length?{cleared:next}:{})};
}
/** 只按服务器当前时刻判断入场；连续开放可能没有下一边界，不能从 close 推断开闭。 */
export function dungeonClock(now:number,windows:PetWinWindow[]=defaultDungeonWindows){
 const day=madridDateTime(now).slice(0,10),tomorrow=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const resetAt=madridEpoch(tomorrow+'T00:00'),status=winWindowStatus(windows,now);
 const close=status.open?status.next:null;
 const next=close===null?status.next:winWindowStatus(windows,close).next;
 return {day,now,resetAt,windows,open:status.open,close,next};
}
export function dungeonStatus(clock:ReturnType<typeof dungeonClock>,record:DungeonRecord|null){
 const row=record?.day===clock.day?record:null,now=clock.now;
 return {...clock,ticket:row?.ticket&&row.ticket.expires>now?row.ticket:null,last:row?.last??null,won:row?.won??null,cleared:dungeonCleared(row)};
}
export type DungeonStatus=ReturnType<typeof dungeonStatus>;
export function createDungeonTicket(scenario:DungeonId,clock:ReturnType<typeof dungeonClock>):DungeonTicket{
 const c=dungeonChoices.find(x=>x.id===scenario)!;
 const fighter=(kind:PetKind,stage:FightStage,name:string,petId:string,enemy=false):DuelFighter=>{
  const level=enemy?9:12,max=petMaxHp(kind,stage,level);
  return {petId,name,kind,stage,level,nature:'calm',max,hp:enemy?Math.ceil(max*.75):max,defense:petDefense(kind,stage,level)};
 };
 const seed=crypto.getRandomValues(new Uint32Array(1))[0];
 return {id:crypto.randomUUID(),day:clock.day,scenario,expires:Math.min(clock.now+ticketLife,(clock.close??Infinity)+closingGrace,clock.resetAt),seed,version:battleRulesVersion,
  ally:fighter(c.ally,c.stage,c.loan,'loan'),enemy:fighter(c.enemy,c.stage,c.foe,'enemy',true)};
}
