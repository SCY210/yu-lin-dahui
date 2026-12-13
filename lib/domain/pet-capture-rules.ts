import type {PetCapture,PetRecord} from './pet-catalog';

/** 灵宠羁押 (docs/PET_BATTLE.md): the numbers, and when a caught pet comes home. Shared by the server and the client;
 * nothing here reads or writes state. Whether a pet is away is always worked out from its captures, so it comes back
 * on time without any scheduled job. */
const hour=3600000,day=24*hour;
export const captureRules={
 /** 缚灵索: thrown within `window` of knocking a pet out in a battle this member started; used up either way. Three
  * kinds (`ropes`), each with its own price and a fixed chance to catch; any kind counts against `perWeek`. The 夺灵索
  * (`keep`) does not hold the pet for 3 days: when it works the pet is the thrower's for good. */
 rope:{name:'缚灵索',perWeek:1,window:10*60000},
 ropes:[{id:'vine',name:'藤缚索',chance:0.01,price:10},{id:'rope',name:'缚灵索',chance:0.1,price:30},{id:'immortal',name:'捆仙索',chance:0.3,price:100},{id:'soul',name:'夺灵索',chance:0.001,price:250,keep:true}],
 /** 护主符: blocks one 缚灵索. */
 ward:{name:'护主符',price:120,max:1},
 /** 赎灵: the owner buys it back; the coins go to the club, not to the captor. */
 ransom:{name:'赎灵',price:150},
 days:3,
 /** After a 缚灵索 fails, no other may be thrown at it for this long. */
 alert:day,
 /** Each day away it may slip home: owner's affinity level × this. */
 escapePerLevel:0.04,
 /** 报仇: the owner's next challenge against the captor within `days` hits this much harder. */
 revenge:{boost:1.2,days:7},
 /** Members whose first game was less than this many days ago are not caught. */
 newcomerDays:30,
} as const;
export const captureMs=captureRules.days*day;
/** 缚灵索玩法取消（2026-12-13 群主「把缚灵索玩法去掉」）：从这一刻起不能再甩缚灵索、买护主符、营救或报仇，开关也不再
 * 有用；当时还押着的灵宠在这一刻都回到主人身边。以前的羁押和斗法记录照旧保留，只用来看。 */
export const ropeRemovedAt=Date.parse('2026-12-13T02:30:00Z');
export const ropeRemoved=(t:number)=>t>=ropeRemovedAt;

export type RopeKind=typeof captureRules.ropes[number]['id'];
export const ropeKindIds=captureRules.ropes.map(r=>r.id) as [RopeKind,...RopeKind[]];
/** The kind a 缚灵索 request names; requests from before the three kinds name none and mean the plain 缚灵索. */
export const ropeOf=(id:string|undefined)=>captureRules.ropes.find(r=>r.id===id)??captureRules.ropes[1];
/** A fixed number in [0,1) for this capture and day, so the daily try to slip away comes out the same every time. */
function roll(text:string){
 let h=2166136261;
 for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}
 h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);
 return ((h^h>>>16)>>>0)/4294967296;
}
/** When this capture ends and why: its `until` (3 days, or when it was let go), or sooner if it slipped away on a day
 * mark (one try a day, at 24 and 48 hours). */
export function captureEnd(pet:Pick<PetRecord,'id'>,cap:PetCapture):{at:number;how:NonNullable<PetCapture['how']>|'expire'|'escape'}{
 let end:{at:number;how:NonNullable<PetCapture['how']>|'expire'|'escape'}={at:cap.until,how:cap.how??'expire'};
 for(let k=1;cap.at+k*day<cap.until;k++)if(roll(`${pet.id}:${cap.at}:${k}`)<cap.lv*captureRules.escapePerLevel){end={at:cap.at+k*day,how:'escape'};break}
 // 玩法取消的那一刻还押着的，那一刻就回去
 return end.at>ropeRemovedAt?{at:Math.max(cap.at,ropeRemovedAt),how:'expire'}:end;
}
/** The capture holding it at time t, if any. */
export function activeCapture(pet:Pick<PetRecord,'id'|'captures'>,t:number){
 return pet.captures?.find(c=>c.at<=t&&t<captureEnd(pet,c).at);
}
