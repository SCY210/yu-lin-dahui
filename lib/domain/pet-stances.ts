import type {BattleHit,StrikeOptions} from './pet-battle-rules';
import {stanceArtsSince,stripLayer,type ScrollSide} from './pet-practice-books';
import {mythScatter,mythStance,mythStrip} from './pet-myths';

/** 三势相克（斗法第 67 版，2026-12-15 宗主：秘术要有克制关系，让斗法多些花样，旧秘术也一起）。
 * 每本系统秘术属于刚、巧、守之一：刚克巧，巧克守，守克刚。是否势克只看对方此刻的状态，不看对方带了什么书：
 * - 对方在「守」：有护体、虎踞减伤、抱珠、御势或加防。
 * - 对方在「巧」：挂着伏印、蓄力（浴火、虎踞蓄势），或上一手用了巧势秘术、把你控住。
 * - 对方在「刚」：上一手有一击倍率 ×1.8 以上，或用了刚势秘术。
 * 势克时这招每段 ×1.15，另有一势一个效果：刚击散伏印和蓄力，巧在出手前拆一层防护，守把对方上一手伤害的三成反震回去。
 * 自制秘术不分势。首领战和落羽潭不判定。 */
export const stanceSince=stanceArtsSince;
export type Stance='gang'|'qiao'|'shou';
export const stanceName:Record<Stance,string>={gang:'刚',qiao:'巧',shou:'守'};
export const stanceBeats:Record<Stance,Stance>={gang:'qiao',qiao:'shou',shou:'gang'};
const stances:Record<string,Stance>={
 pojun:'gang',sanmei:'gang',shenlei:'gang',wanjian:'gang',scrollMountain:'gang',stanceShatter:'gang',stanceCut:'gang',stanceBolt:'gang',
 xuanbing:'qiao',scrollWave:'qiao',scrollGoose:'qiao',scrollBell:'qiao',scrollRift:'qiao',scrollAsh:'qiao',stancePierce:'qiao',stanceUnbind:'qiao',stanceCorrode:'qiao',
 budong:'shou',scrollHold:'shou',scrollSand:'shou',scrollJade:'shou',stanceRecoil:'shou',stanceMirror:'shou',stanceBreath:'shou',
};
export const stanceOf=(id:string):Stance|undefined=>Object.hasOwn(stances,id)?stances[id]:undefined;
export const stanceBonus=1.15,stanceRecoilShare=.3,stanceRecoilCap=.12,heavyMult=1.8;
export const stanceHelp='秘术分刚、巧、守三势：刚克巧，巧克守，守克刚。对方护体、加防或挂着御势时算「守」；挂着伏印、蓄力，或上一手用了巧势、把你控住时算「巧」；上一手有 ×1.8 以上的重击或用了刚势时算「刚」。用克住对方的势出招就是「势克」：这招伤害 ×'+stanceBonus+'，刚还会击散伏印和蓄力，巧在出手前拆掉一层防护，守把对方上一手伤害的三成反震回去（最多你气血上限的 12%）。首领战和落羽潭不判定。';

type Foe=Pick<ScrollSide,'guard'|'armor'|'tiger'|'pearlWall'|'crystal'|'scrollGuard'|'scrollMark'|'charged'|'stanceTrick'|'stanceHeavy'>&Partial<Pick<ScrollSide,'myth'|'f'>>;
/** 五只新灵宠自己的状态也算势（火囊、腾空算巧，伏垄算守）。 */
const own=(foe:Foe)=>foe.myth&&foe.f?mythStance(foe as ScrollSide):undefined;
/** 对方此刻处于哪些势（可同时几种）。 */
export function stanceState(foe:Foe):Record<Stance,boolean>{
 return {
  shou:!!(foe.guard||foe.armor||foe.tiger==='guard'||foe.pearlWall||typeof foe.crystal==='object'||foe.scrollGuard||own(foe)==='shou'),
  qiao:!!(foe.scrollMark||foe.charged||foe.tiger==='ready'||foe.stanceTrick||own(foe)==='qiao'),
  gang:!!foe.stanceHeavy,
 };
}
/** 这招此刻能否势克；v 低于第 67 版、不是系统秘术或首领战都不算。 */
export function stanceCounter(id:string,foe:Foe,v:number,raid=false){
 const s=v>=stanceSince&&!raid?stanceOf(id):undefined;
 return s&&stanceState(foe)[stanceBeats[s]]?s:undefined;
}

export type StanceTurn={stance?:Stance;counter?:Stance;heavy:number;controlled:boolean};
/** 出招开始：清掉只保护到自己出招为止的状态，记下上一手。被控跳过时也调用，跳过就不算刚或巧。 */
export function stanceBegin(me:ScrollSide){
 delete me.stanceExposed;delete me.stanceSoft;
 delete me.stanceHeavy;delete me.stanceTrick;delete me.stanceDealt;
}
/** 主攻击之前：判定势克，「巧」势克先拆一层。 */
export function stanceOpen(me:ScrollSide,foe:ScrollSide,id:string,v:number,step:{note?:string},raid=false):StanceTurn{
 const counter=stanceCounter(id,foe,v,raid);
 const turn:StanceTurn={stance:v>=stanceSince&&!raid?stanceOf(id):undefined,counter,heavy:0,controlled:!!(foe.stunned||foe.foiled)};
 if(counter==='qiao'){const layer=stripLayer(foe)||mythStrip(foe);note(step,'势克·拆去'+(layer||'防护'))}
 return turn;
}
/** 包一层出手：势克每段 ×1.15，并记下这一手最重的一击。 */
export function stanceStrike(turn:StanceTurn,strike:(mult:number,opts?:StrikeOptions)=>BattleHit){
 return (mult:number,opts?:StrikeOptions)=>{turn.heavy=Math.max(turn.heavy,mult);return strike(turn.counter?mult*stanceBonus:mult,opts)};
}
/** 主攻击和附加效果之后、判定倒下之前。 */
export function stanceClose(me:ScrollSide,foe:ScrollSide,turn:StanceTurn,hits:readonly BattleHit[],step:{note?:string}){
 const controlled=!turn.controlled&&!!(foe.stunned||foe.foiled);
 if(turn.heavy>=heavyMult||turn.stance==='gang')me.stanceHeavy=true;
 if(turn.stance==='qiao'||controlled)me.stanceTrick=true;
 me.stanceDealt=hits.reduce((n,h)=>n+(h.damage||0),0);
 if(turn.counter==='gang'&&hits.some(h=>h.damage>0)&&(foe.scrollMark||foe.charged||foe.tiger==='ready'||mythStance(foe)==='qiao')){
  delete foe.scrollMark;foe.charged=false;if(foe.tiger==='ready')delete foe.tiger;delete foe.stanceTrick;mythScatter(foe);note(step,'势克·击散伏印蓄力');
 }else if(turn.counter==='gang')note(step,'势克');
 if(turn.counter==='shou'){
  const n=Math.min(Math.round((foe.stanceDealt??0)*stanceRecoilShare),Math.floor(me.f.max*stanceRecoilCap));
  if(n>0&&foe.hp>0){foe.hp=Math.max(0,foe.hp-n);note(step,'势克·反震 '+n)}else note(step,'势克');
 }
}
/** 自己受到的一击：雷殛代价、卸力诀减伤、风息挡会心。只在第 67 版以后的状态里存在。 */
export function stanceTaken(foe:ScrollSide,damage:number,crit:boolean,critMult:number){
 if(damage<=0||!(foe.stanceExposed||foe.stanceSoft||foe.stanceCritWard&&crit))return damage;
 let d=damage;
 if(foe.stanceExposed)d*=1.15;
 if(foe.stanceSoft)d*=.8;
 if(crit&&foe.stanceCritWard){d/=critMult;delete foe.stanceCritWard}
 return Math.max(1,Math.round(d));
}
/** 灼烧一跳：火蚀的灼烧在对方护体或加防时翻倍。 */
export function stanceBurn(p:ScrollSide,base:number){
 const n=p.stanceCorroded&&(p.guard||p.armor||p.scrollGuard||p.pearlWall||typeof p.crystal==='object'||p.tiger==='guard')?base*2:base;
 if(p.burn<=1)delete p.stanceCorroded;
 return n;
}
/** 换下、倒下或重生：自己的三势状态清空，对方针对它的「刚」也作废。 */
export function leaveStanceField(p:ScrollSide,other:ScrollSide){
 delete p.stanceExposed;delete p.stanceSoft;delete p.stanceCritWard;delete p.stanceCorroded;
 delete p.stanceHeavy;delete p.stanceTrick;delete p.stanceDealt;delete p.scrollRecoil;
 delete other.stanceHeavy;delete other.stanceDealt;
}
function note(step:{note?:string},part:string){step.note=[step.note,part].filter(Boolean).join('，')}
