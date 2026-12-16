/** 灵墟寻宝的妖兽（2026-12-16 宗主：遇到妖兽要真的开打、有画面，可以是一只也可以是三只，怪物分种类、有名字，难度调好）。
 * 三段地方各有自己的妖兽：山门外是林间小妖，古墓是守墓的阴物，灵墟深处是上古凶兽的残魂。每只妖兽借一种灵宠的模型和属性，
 * 但有自己的名字。遇到时要么一只领头的大妖，要么一群三只小妖（每只气血少、等级低一些，三只轮流上，你的灵宠一口气打完）。
 * 品阶跟带去的灵宠一样，等级按地方和数量差几级，胜率见 tests/lingxu-beasts.test.ts 的模拟。只在服务器上生成，页面拿到双方阵容和种子后
 * 用同一个团体斗法函数（pet-team-battle.ts teamFight）再打一次来播画面。 */
import type {PetKind,PetRecord} from './pet-catalog';
import {petMaxHp,seededRandom,type FightStage} from './pet-battle-rules';
import {petDefenseOf} from './pet-defense';
import {fightLearning} from './pet-skills';
import {petNatures,type NatureId} from './pet-natures';
import type {DuelFighter} from './pet-duel-rules';
import type {State} from './types';

export type BeastInfo={kind:PetKind;name:string};
/** 每段地方的妖兽：kind 决定模型、属性和招式，name 是它在灵墟里的名字。 */
export const lingxuBeasts:readonly (readonly BeastInfo[])[]=[
 // 山门外：林间小妖
 [{kind:'wolf',name:'雾林狼妖'},{kind:'mink',name:'电尾山貂'},{kind:'pangolin',name:'啃石鲮妖'},{kind:'qing',name:'乱羽山雀'},
  {kind:'nightdog',name:'荒野恶犬'},{kind:'lanternmouse',name:'偷灯鼠妖'},{kind:'springpig',name:'拱泥野猪精'},{kind:'dewrabbit',name:'迷踪兔精'}],
 // 古墓：守墓的阴物
 [{kind:'incensesnake',name:'墓道香蛇'},{kind:'huodou',name:'守墓祸斗'},{kind:'tiangou',name:'啸月天狗'},{kind:'leopard',name:'寒潭鬼豹'},
  {kind:'darkfox',name:'冥火狐妖'},{kind:'wenyao',name:'阴河文鳐'},{kind:'thundermonkey',name:'墓顶雷猴'},{kind:'cloudsheep',name:'纸扎云羊'}],
 // 灵墟深处：上古凶兽的残魂
 [{kind:'zaochi',name:'凿齿残魂'},{kind:'fengxi',name:'封豨残魂'},{kind:'xiushe',name:'修蛇残魂'},{kind:'yayu',name:'猰貐残魂'},
  {kind:'dafeng',name:'大风残魂'},{kind:'taowu',name:'梼杌残魂'},{kind:'qiongqi',name:'穷奇残魂'},{kind:'taotie',name:'饕餮残魂'}],
];
/** 一只大妖还是一群三只小妖；每段地方的等级差和气血比例。按团体斗法引擎模拟（同阶、技能未修炼、3–25 级、各种灵宠）调到：
 * 山门外约 88%、古墓约 72%、灵墟深处约 54% 的胜率，一只和三只差不多。三只要连打、气血不回，所以每只气血很少。 */
export const lingxuPack={odds:.4,size:3} as const;
export const lingxuBeastTuning:readonly {lone:{levelGap:number;hp:number};pack:{levelGap:number;hp:number}}[]=[
 {lone:{levelGap:-3,hp:.75},pack:{levelGap:-4,hp:.18}},
 {lone:{levelGap:-2,hp:.85},pack:{levelGap:-3,hp:.22}},
 {lone:{levelGap:-1,hp:.9},pack:{levelGap:-2,hp:.24}},
];
/** 赢了的灵兽币（还要乘这一段的倍数）：一群三只多给一些 */
export const lingxuBeastCoins={lone:25,pack:32} as const;

const natureIds=Object.keys(petNatures) as NatureId[];
/** 按种子生成这一次遇到的妖兽：一只或三只（三只不重样），满血；品阶跟带去的那只一样。 */
export function lingxuEncounter(seed:number,region:number,mine:{stage:FightStage;level:number},studio?:State['settings']['petStudio']):DuelFighter[]{
 const r=seededRandom(seed>>>0),roster=lingxuBeasts[region]??lingxuBeasts[0],tune=lingxuBeastTuning[region]??lingxuBeastTuning[0];
 const pack=r()<lingxuPack.odds,t=pack?tune.pack:tune.lone,n=pack?lingxuPack.size:1;
 const pool=[...roster],out:DuelFighter[]=[];
 for(let k=0;k<n;k++){
  const b=pool.splice(Math.floor(r()*pool.length),1)[0],nature=natureIds[Math.floor(r()*natureIds.length)];
  const level=Math.max(1,Math.min(100,mine.level+t.levelGap)),full=petMaxHp(b.kind,mine.stage,level),max=Math.max(1,Math.round(full*t.hp));
  const pet={id:`lingxu-${seed}-${k}`,kind:b.kind,nature} as unknown as PetRecord;
  out.push({petId:pet.id,kind:b.kind,stage:mine.stage,level,hp:max,max,defense:petDefenseOf(b.kind,mine.stage,level),nature,name:b.name,...fightLearning(pet,mine.stage,studio)});
 }
 return out;
}
