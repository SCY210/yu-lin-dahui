import {battleElementAt} from '../lib/domain/pet-trial';
import {arceusOpeningSince,ruleFor,type BattleHit,type Fighter,type SkillId} from '../lib/domain/pet-battle-rules';
import {hitOutcome} from '../lib/client/pet-hit';

/** 五行 → the letter the arena page (public/lingchong/arena.html) reads for a pet's move effects. */
const elementCode:Record<string,string>={'火':'f','水':'w','雷':'t','风':'a','土':'e','圣':'h','雪':'s'};
const codeOf=(pet:ArenaPet,v?:number)=>elementCode[battleElementAt(pet.kind,v,pet.practiceMyth)?.[0]??'']??'h';

/** The 3D arena for two pets, each with its stage and 五行 (2026-12-13: the move effects are drawn in its colour). */
type ArenaPet={kind:string;stage:string;practiceMyth?:true};
/** field：斗法场地（v72，lib/domain/pet-fields.ts），舞台换成那块场地的天色；平地不带。 */
export function arenaSrc(a:ArenaPet,b:ArenaPet,v?:number,field?:string){
 return `/lingchong/arena.html?a=${a.kind}&as=${a.stage}&b=${b.kind}&bs=${b.stage}&ea=${codeOf(a,v)}&eb=${codeOf(b,v)}${a.practiceMyth||b.practiceMyth?'&trial=shanhai':''}${field&&field!=='plain'?'&field='+field:''}`;
}
/** 仅传递战报中已经触发的特殊效果，避免把招式名称当成状态生效。 */
export function spiritFacts(s:{name?:string;note?:string;heal?:number;plate?:string;move?:SkillId;hits?:readonly BattleHit[]},fighter:Pick<Fighter,'kind'|'sheet'>|undefined,v:number){
 const note=s.note??'';
 const book=s.name?.startsWith('破妄·')?'break':s.name?.startsWith('回春·')?'spring':undefined;
 // 击倒触发重生时叙事 note 会被替换，不用它来推断这一招的动画。
 const stone=v>=arceusOpeningSince&&s.move==='jade'&&!!s.hits?.length&&fighter?.kind==='arceus'&&!ruleFor(fighter,'jade',v)?.replace;
 return {...(s.plate?{plate:elementCode[s.plate]}:{}),...(stone?{stone:true as const}:{}),tricked:note.includes('声东击西'),venom:note.includes('中毒'),restored:!!s.heal,book};
}
/** Presentation only: a custom replacement must not borrow a native Moon cue. */
export function moonFacts(f:Fighter|undefined,s:{move?:SkillId;note?:string},v:number){
 if(f?.kind!=='moon'||!s.move||!['basic','lull','mend','fullmoon'].includes(s.move)||ruleFor(f,s.move,v)?.replace)return {};
 return {moon:true,moonWeak:s.move==='lull'&&!!s.note?.includes('对方攻击下降')};
}
/** 绯月九尾的魅惑（规则 v41）：哪一方被魅惑了，给 by 出招一方看的 0/1。被迷住没出成招的是 charmed（arena 画成心晕）；
 * 回眸一笑、拂尾魅惑的是对方，踏花无痕躲开时扑中幻影的是出招的一方自己。 */
export function charmFacts(s:{note?:string;charmed?:boolean},by:0|1){
 const note=s.note??'';
 if(s.charmed)return {charmed:true};
 if(note.includes('扑中幻影'))return {charmSide:by};
 if(/(^|，)魅惑/.test(note))return {charmSide:(1-by) as 0|1};
 return {};
}
export function hitFacts(hits:readonly BattleHit[]|undefined){
 const all=hits??[],outcomes=all.map(hitOutcome),landed=outcomes.filter(o=>o==='hit').length;
 // n 与 miss 供旧舞台和招式特效使用，逐击动作按实际顺序播放。
 return {crit:all.some(h=>h.crit),n:landed||all.length,miss:all.length>0&&landed===0,outcomes};
}
