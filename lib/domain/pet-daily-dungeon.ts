import {madridDateTime,madridEpoch} from '../time-planning';
import {battleRulesVersion,petMaxHp,petDefense,type FightStage} from './pet-battle-rules';
import type {DuelFighter} from './pet-duel-rules';
import type {PetKind} from './pet-catalog';

export const dungeonWindows=[['13:00','14:00'],['20:00','22:00']] as const;
export const dungeonReward=30;
const ticketLife=12*60000,closingGrace=8*60000;
export const dungeonChoices=[
 {id:'mist',name:'雾渡灯影',foe:'雾灯妖',hint:'雾灯妖的火招会灼烧。借沧澜灵鲤，先看火招节奏，水幕扛伤，涌潮反击。',loan:'沧澜灵鲤',ally:'water',enemy:'fire',stage:'adult'},
 {id:'tower',name:'古塔倒影',foe:'塔背石卫',hint:'石卫会护体，别把最重的攻击交到护体上。借北冥鲲鹏，用扶摇周旋，趁间隙用鲸吞回气。',loan:'北冥鲲鹏',ally:'kun',enemy:'turtle',stage:'ascend'},
 {id:'woods',name:'回音林试声',foe:'回音鸦',hint:'回音鸦会护羽续航。借焰尾灵狸，抓它护体结束的空档用狐火；压力大时可先用浴火。',loan:'焰尾灵狸',ally:'fire',enemy:'qing',stage:'ascend'},
] as const;
export type DungeonId=typeof dungeonChoices[number]['id'];
export type DungeonTicket={id:string;day:string;scenario:DungeonId;expires:number;seed:number;version:number;ally:DuelFighter;enemy:DuelFighter};
export type DungeonFinish={id:string;scenario:DungeonId;won:boolean;reward:number};
export type DungeonRecord={day:string;ticket?:DungeonTicket;last?:DungeonFinish;won?:DungeonFinish};
export function dungeonClock(now:number){
 const day=madridDateTime(now).slice(0,10),tomorrow=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const windows=dungeonWindows.map(([a,b])=>[madridEpoch(day+'T'+a),madridEpoch(day+'T'+b)] as const);
 const active=windows.find(([a,b])=>a<=now&&now<b);
 return {day,now,close:active?.[1]??null,next:windows.find(([a])=>a>now)?.[0]??madridEpoch(tomorrow+'T'+dungeonWindows[0][0])};
}
export function dungeonStatus(now:number,record:DungeonRecord|null){
 const clock=dungeonClock(now),row=record?.day===clock.day?record:null;
 return {...clock,ticket:row?.ticket&&row.ticket.expires>now?row.ticket:null,last:row?.last??null,won:row?.won??null};
}
export type DungeonStatus=ReturnType<typeof dungeonStatus>;
export function createDungeonTicket(scenario:DungeonId,clock:ReturnType<typeof dungeonClock>):DungeonTicket{
 const c=dungeonChoices.find(x=>x.id===scenario)!;
 const fighter=(kind:PetKind,stage:FightStage,name:string,petId:string,enemy=false):DuelFighter=>{
  const level=enemy?9:12,max=petMaxHp(kind,stage,level);
  return {petId,name,kind,stage,level,nature:'calm',max,hp:enemy?Math.ceil(max*.75):max,defense:petDefense(kind,stage,level)};
 };
 const seed=crypto.getRandomValues(new Uint32Array(1))[0];
 return {id:crypto.randomUUID(),day:clock.day,scenario,expires:Math.min(clock.now+ticketLife,clock.close!+closingGrace),seed,version:battleRulesVersion,
  ally:fighter(c.ally,c.stage,c.loan,'loan'),enemy:fighter(c.enemy,c.stage,c.foe,'enemy',true)};
}
