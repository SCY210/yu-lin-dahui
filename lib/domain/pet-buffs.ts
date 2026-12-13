import type {PetCarry,PetHolding,PetKind,PetRecord,PetStage} from './pet-catalog';
import {activeCapture} from './pet-capture-rules';
import {woundHealMs,woundShareSince} from './pet-battle-rules';

/** 灵宠增益 (docs/PETS.md). Only the pet a member carried when an activity started counts, and only once it has
 * hatched. Everything is replayed from the records like the points themselves, so a corrected score moves it too.
 * None of it touches 修为, realms, grouping or achievements; only 再生, 潜伏 and 月华 change season points. */
export const petCompanionCoins:Record<Exclude<PetStage,'egg'>,number>={baby:1,adult:2,ascend:3};
export type PetTalent={name:string;effect:string;adult:number;ascend:number;limit:string};
/** Unlocked when the pet is grown, stronger once it has ascended. `adult`/`ascend` are coins, except 祥瑞 (percent),
 * 再生 (the winning run it needs), 潜伏 and 月华 (the share of a win's base points). */
const shanhaiTalent=(name:string,when:string):PetTalent=>({name,effect:when+'，多给羽币',adult:1,ascend:2,limit:'每场 1 次，每周 2 场'});
/** 新八兽的陪伴天赋只发羽币，沿用同一周次和结算上限。 */
export function shanhaiBonus(kind:PetKind,games:readonly {won:boolean;margin:number;opponent:number;team:number}[]){
 switch(kind){
  case 'qinglong':return games.some((g,i)=>g.won&&games[i-1]?.won);
  case 'zhuque':return games.some((g,i)=>g.won&&games[i-2]?.won);
  case 'zhulong':return games.some((g,i)=>g.won&&i%2===0)&&games.some((g,i)=>g.won&&i%2===1);
  case 'qiongqi':return games.some(g=>g.won&&g.opponent>g.team);
  case 'taowu':return games.some((g,i)=>g.won&&i>=3);
  case 'taotie':return games.reduce((total,g)=>total+(g.won?g.margin:0),0)>=10;
  case 'xiezhi':return games.some(g=>g.won&&g.margin<=2);
  case 'pixiu':return new Set(games.filter(g=>g.won).map(g=>g.margin)).size>=2;
  default:return false;
 }
}
export const petTalents:Record<PetKind,PetTalent>={
 qinglong:shanhaiTalent('乘潮','一场内连赢 2 局'),
 zhuque:shanhaiTalent('归火','赢下一局后，隔一局再赢'),
 zhulong:shanhaiTalent('明晦','同一场的奇数局和偶数局各赢过一次'),
 qiongqi:shanhaiTalent('迎强','赢下一局赛前对手平均修为更高的比赛'),
 taowu:shanhaiTalent('力战','一场打到第 4 局或以后，赢下一局'),
 taotie:shanhaiTalent('满鼎','一场内胜局的净胜分合计达到 10 分'),
 xiezhi:shanhaiTalent('执衡','赢下一局净胜分不超过 2 分的比赛'),
 pixiu:shanhaiTalent('纳福','一场内赢下 2 局净胜分不同的比赛'),
 fuzhu:{name:'甘霖',effect:'每场第一次输球给安慰羽币',adult:1,ascend:2,limit:'每周 3 场'},
 bifang:{name:'初焰',effect:'每场赢下的第一局多给羽币',adult:1,ascend:2,limit:'每周 3 场'},
 dijiang:{name:'合拍',effect:'一场里连赢 2 局以后，每再赢一局多给羽币',adult:1,ascend:2,limit:'每场最多 3 次'},
 feiyue:{name:'绯焰',effect:'每场赢下的第一局多给羽币',adult:1,ascend:2,limit:'每周 3 场'},
 puni:{name:'圣灵祝福',effect:'每场赢下的第一局多给羽币',adult:1,ascend:2,limit:'每周 3 场'},
 qing:{name:'顺风',effect:'一场里连赢 2 局以后，每再赢一局多给羽币',adult:1,ascend:2,limit:'每场最多 3 次'},
 fire:{name:'燃心',effect:'每场赢下的第一局多给羽币',adult:1,ascend:2,limit:'每周 3 场'},
 water:{name:'润泽',effect:'每场第一次输球给安慰羽币',adult:1,ascend:2,limit:'每周 3 场'},
 dragon:{name:'雷霆',effect:'一场赢满 3 局多给羽币',adult:4,ascend:6,limit:'每周 2 场'},
 phoenix:{name:'涅槃',effect:'一场里连输 2 局后赢下一局多给羽币',adult:4,ascend:7,limit:'每周 2 次'},
 qilin:{name:'祥瑞',effect:'完成悬赏令的羽币奖励按百分比加成',adult:25,ascend:40,limit:'每周 2 张'},
 tiger:{name:'虎威',effect:'一场里每赢下一局净胜 5 分及以上的局，多给羽币',adult:2,ascend:3,limit:'每场最多 3 次'},
 turtle:{name:'镇岳',effect:'一场打满 6 局多给羽币',adult:4,ascend:6,limit:'每周 2 场'},
 kun:{name:'扶摇',effect:'一场里输掉一局后紧接着连赢 2 局，多给羽币',adult:4,ascend:7,limit:'每周 2 场'},
 axolotl:{name:'再生',effect:'输球时连胜不断，这局照常扣分',adult:3,ascend:2,limit:'每场活动 1 次'},
 fairy:{name:'月之祝福',effect:'每场赢下的第一局多给羽币',adult:1,ascend:2,limit:'每周 3 场'},
 psyduck:{name:'呆呆福气',effect:'每场第一次输球给安慰羽币',adult:1,ascend:2,limit:'每周 3 场'},
 arceus:{name:'创世庇佑',effect:'一场打满 6 局多给羽币',adult:4,ascend:6,limit:'每周 2 场'},
 pikachu:{name:'蓄电',effect:'每场赢下的第一局多给羽币',adult:1,ascend:2,limit:'每周 3 场'},
 duck:{name:'潜伏',effect:'一场里第一个输掉的局不扣分，反而加胜局基础分',adult:0.5,ascend:1,limit:'每场活动 1 次'},
 wolf:{name:'狼群',effect:'一场里连赢 2 局以后，每再赢一局多给羽币',adult:1,ascend:2,limit:'每场最多 3 次'},
 panda:{name:'憨福',effect:'每场第一次输球给安慰羽币',adult:1,ascend:2,limit:'每周 3 场'},
 leopard:{name:'雪影',effect:'每场赢下的第一局多给羽币',adult:1,ascend:2,limit:'每周 3 场'},
 baize:{name:'瑞兆',effect:'一场赢满 3 局多给羽币',adult:4,ascend:6,limit:'每周 2 场'},
 moon:{name:'月华',effect:'一场里输过一局之后，赢下的第一局再多加胜局基础分',adult:0.5,ascend:1,limit:'每场活动 1 次'},
};
/** What a talent does at each stage, in words for the pet panel. */
export function talentStrength(kind:PetKind,stage:'adult'|'ascend'){
 const t=petTalents[kind],v=t[stage];
 return kind==='qilin'?`+${v}%`:kind==='axolotl'?`连胜 ${v} 局起`:kind==='duck'||kind==='moon'?(v===1?'加一局':'加半局'):`+${v} 羽币`;
}
/** Weekly limits, per member: activities for 燃心, 润泽, 雷霆, 镇岳 and 扶摇, triggers for 涅槃, bounties for 祥瑞. */
export const petWeeklyLimit:Partial<Record<PetKind,number>>={qinglong:2,zhuque:2,zhulong:2,qiongqi:2,taowu:2,taotie:2,xiezhi:2,pixiu:2,feiyue:3,fuzhu:3,bifang:3,puni:3,fire:3,water:3,fairy:3,psyduck:3,pikachu:3,panda:3,leopard:3,baize:2,arceus:2,dragon:2,phoenix:2,qilin:2,turtle:2,kun:2};
export const petTailwindPerEvent=3;
/** 虎威: a game won by at least this many points counts, at most perEvent times an activity. */
export const petTigerMargin={points:5,perEvent:3};
/** 镇岳: games in one activity it takes. */
export const petTurtleGames=6;
/** 道缘: partners who both carry a pet and win a game together each gain this, at most perEvent times an activity. */
export const petBondBonus={points:1,perEvent:3};

export const stageAt=(pet:PetRecord,t:number):PetStage=>pet.ascendedAt!==undefined&&pet.ascendedAt<=t?'ascend':pet.grownAt!==undefined&&pet.grownAt<=t?'adult':pet.hatchedAt!==undefined&&pet.hatchedAt<=t?'baby':'egg';
/** The hatched pet carried at time t, with the stage it had reached by then. A pet away in 羁押 is not with its owner;
 * one caught from someone else counts only while it is held (petCarriers puts it among the captor's items). */
export function carriedAt(h:PetHolding|undefined,t:number){
 let last:PetCarry|undefined;
 for(const c of h?.carry??[])if(c.at<=t&&(!last||c.at>=last.at))last=c;
 const pet=last?h?.items.find(x=>x.id===last.petId):undefined;if(!pet||!last)return;
 const cap=activeCapture(pet,t);
 if(last.from!==undefined?cap?.at!==last.cap:cap)return;
 const stage=stageAt(pet,t);
 return stage==='egg'?undefined:{pet,kind:pet.kind,stage};
}
/** The talent in force at time t, if the carried pet was grown by then. */
export function talentAt(h:PetHolding|undefined,t:number){
 const c=carriedAt(h,t);if(!c||c.stage==='baby')return;
 return {kind:c.kind,stage:c.stage,value:petTalents[c.kind][c.stage]};
}
/** Members who have ever carried a pet; nobody else can have a buff. Pets a member ever caught (羁押) are added to
 * their items here, so carriedAt finds them; the records themselves stay with the owner. */
export function petCarriers(players:readonly {id:string;pets?:PetHolding}[]){
 const caught=new Map<string,PetRecord[]>();
 for(const p of players)for(const pet of p.pets?.items??[])for(const by of new Set((pet.captures??[]).map(c=>c.by)))caught.set(by,[...(caught.get(by)??[]),pet]);
 return new Map(players.filter(p=>p.pets?.carry?.length).map(p=>[p.id,caught.has(p.id)?{...p.pets!,items:[...p.pets!.items,...caught.get(p.id)!]}:p.pets!]));
}
/** Monday-to-Sunday weeks in Madrid time, for the weekly limits. */
const weekFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'});
export function madridWeek(t:number){
 const day=weekFormat.format(t);
 return Math.floor((Math.floor(Date.parse(day+'T00:00:00Z')/86400000)+3)/7);
}

/** 斗法 marks (lib/domain/pet-battle.ts): a knock-out (重伤) or a win (战意) counts in the next activity the owner plays
 * after it, worked out from the matches like everything else here. An activity's moment for a member is their first
 * match in it. A 重伤 that ended before then (气血 back at 25%, or a 还魂丹) counts for nothing; several wins before it still make
 * one 战意. One from before woundShareSince without that time ends by time alone, for activities from then on.
 * Returns, by `${playerId}|${eventId}`, the pets knocked out and the pets with 战意 for that activity. */
export type BattleMarks=Map<string,{wounded:Set<string>;spirit:Set<string>}>;
export function battleMarks(players:readonly {id:string;pets?:PetHolding}[],matches:readonly {eventId:string;a:readonly string[];b:readonly string[];start?:number|null;end?:number|null}[]):BattleMarks{
 const marks:BattleMarks=new Map(),marked=players.filter(p=>p.pets?.items.some(x=>x.wounds?.length||x.spirits?.length));
 if(marked.length){
  const ids=new Set(marked.map(p=>p.id)),first=new Map<string,Map<string,number>>();
  for(const m of matches){if(m.end==null)continue;const t=m.start??m.end;
   for(const id of [...m.a,...m.b])if(ids.has(id)){const byEvent=first.get(id)??new Map<string,number>();first.set(id,byEvent);if(!(byEvent.get(m.eventId)!<=t))byEvent.set(m.eventId,t)}}
  for(const p of marked){
   const played=[...(first.get(p.id)??new Map()).entries()].sort((x,y)=>x[1]-y[1]);
   const next=(t:number)=>played.find(([,at])=>at>t);
   const put=(eventId:string,petId:string,kind:'wounded'|'spirit')=>{const key=p.id+'|'+eventId,row=marks.get(key)??{wounded:new Set<string>(),spirit:new Set<string>()};row[kind].add(petId);marks.set(key,row)};
   for(const pet of p.pets!.items){
    for(const w of pet.wounds??[]){const e=next(w.at);if(!e)continue;
     const ends=w.cured??(pet.fight?.paused?undefined:w.heals??(e[1]>=woundShareSince?w.at+woundHealMs:undefined));
     if(!(ends!==undefined&&ends<=e[1]))put(e[0],pet.id,'wounded')}
    for(const t of pet.spirits??[]){const e=next(t);if(e)put(e[0],pet.id,'spirit')}
   }
  }
 }
 return marks;
}
/** The carried pet's marks for one activity: knocked out means it counts as not carried at all. */
export function markOf(marks:BattleMarks,playerId:string,eventId:string,petId:string){
 const row=marks.get(playerId+'|'+eventId);
 return {wounded:!!row?.wounded.has(petId),spirit:!!row?.spirit.has(petId)&&!row.wounded.has(petId)};
}
