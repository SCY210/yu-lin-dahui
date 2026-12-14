import type {BattleHit,Element,Fighter,Side,Skill,StrikeOptions} from './pet-battle-rules';

/** v62 起九卷是系统秘术，走已学、五行、携带与技能等级。只有重放旧版玄曜九尾演武
 * 才能临时附加原来三卷；该符号不能从请求、战报或房间 JSON 还原。 */
export const nineArtsSince=62;
export const scrollTrial=Symbol('演武九卷 · 第一版');
const legacyScrolls=['scrollMountain','scrollHold','scrollWave'] as const;
type Curve=readonly [number,number];
type Scroll={name:string;element:Element|'通用';power:Curve;echo?:Curve;hits?:2};
const library={
 scrollMountain:{name:'定山击',element:'通用',power:[2.50,3.40]},
 scrollAsh:{name:'烬痕',element:'火',power:[2.10,2.90]},
 scrollRift:{name:'裂霄',element:'雷',power:[2.10,2.90]},
 scrollHold:{name:'揽岳',element:'通用',power:[1.95,2.80]},
 scrollSand:{name:'流沙阵',element:'土',power:[1.90,2.70]},
 scrollJade:{name:'漱玉',element:'水',power:[1.85,2.65]},
 scrollWave:{name:'叠浪印',element:'通用',power:[1.10,1.60],echo:[1.50,2.20]},
 scrollGoose:{name:'归雁印',element:'风',power:[.62,.90],hits:2,echo:[1.30,1.90]},
 scrollBell:{name:'晚钟印',element:'通用',power:[1.30,1.85],echo:[1.15,1.75]},
} as const satisfies Record<string,Scroll>;
export type ScrollId=keyof typeof library;
export const isScroll=(id:string):id is ScrollId=>Object.hasOwn(library,id);
export const reservedScrollName=(name:string)=>Object.values(library).some(s=>s.name===name);
export const openScrolls=Object.freeze(Object.keys(library) as ScrollId[]);
export const scrollArts=Object.fromEntries(openScrolls.map(id=>[id,{name:library[id].name,element:library[id].element,cd:4}])) as Record<ScrollId,{name:string;element:Element|'通用';cd:number}>;
export const legacyTrialScroll=(id:string)=>legacyScrolls.some(x=>x===id);
export const scrollElement=(id:ScrollId)=>library[id].element;
export const defenseScroll=(id:string)=>id==='scrollHold'||id==='scrollSand'||id==='scrollJade';
export const doubleProtection=(ids:readonly string[])=>ids.filter(id=>id==='budong'||defenseScroll(id)).length>1;
export const scrollConflict='不动明王、揽岳、流沙阵、漱玉只能选一本';
export const scrollGuardHelp='揽岳、流沙阵、漱玉出招就有「御势」，在对方接下来的两次行动内只挡一招。普通护体优先；遇上虎踞，减伤取较高的一种。御势挡不住破障、灼烧、中毒和回响。';
export const scrollMarkHelp='「回响」是挂印后补的一击，可能落空，也受护体影响。对方下次行动时，若单段实际伤害达到你气血上限的 30%，或被控没能出招，回响只剩三成威力。任一方换宠、倒下或重生，印记消失。';
export const scrollScope='九卷可用于斗法、约战和演武。首领战和落羽潭自动换成本命招式，原配招不变。';
/** 默认配招和兼容旧存档时按原顺序保留首本御势；手选冲突则在入口明确拒绝。 */
export function compatibleArts<T extends string>(ids:T[]){
 if(!ids.some(defenseScroll))return ids;
 const kept:T[]=[];
 for(const id of ids)if(!doubleProtection([...kept,id]))kept.push(id);
 return kept;
}
/** 首领、落羽潭只用原技能。仅复制有九卷的快照；普通补位仍由 pickLoadout 统一处理。 */
export function withoutScrolls<T extends Pick<Fighter,'arts'|'moves'|'skills'|'sheet'>>(f:T):T{
 if(!f.arts?.some(isScroll)&&!f.moves?.some(isScroll)&&!Object.keys(f.skills??{}).some(isScroll)&&!Object.keys(f.sheet??{}).some(isScroll))return f;
 const copy={...f};
 if(f.arts)copy.arts=f.arts.filter(id=>!isScroll(id));
 if(f.moves)copy.moves=f.moves.filter(id=>!isScroll(id));
 if(f.skills)copy.skills=Object.fromEntries(Object.entries(f.skills).filter(([id])=>!isScroll(id)));
 if(f.sheet){copy.sheet={...f.sheet};for(const id of openScrolls)delete copy.sheet[id]}
 return copy;
}
const value=([a,b]:Curve,level:number)=>a+(b-a)*(level-1)/4;
const scale=(x:number,factor:number)=>Math.round(x*factor*100)/100;
export function scrollPower(id:ScrollId,level:number,factor:number,bonus=false){
 const book:Scroll=library[id],extra=bonus&&(id==='scrollAsh'||id==='scrollRift') ? .6 : 0;
 return {power:scale(value(book.power,level)+extra,factor),hits:book.hits??1};
}
export function scrollSkill(id:ScrollId,level:number,factor:number):Skill{
 const book:Scroll=library[id],{power,hits}=scrollPower(id,level,factor);
 const direct=(hits===2?'连打两次，每次':'伤害')+' ×'+power;
 const empowered=()=>scrollPower(id,level,factor,true).power;
 let effect=direct;
 switch(id){
  case 'scrollMountain':effect+='。单段重击，适合压低回响。基础会心率 0%，性格加成另算';break;
  case 'scrollAsh':effect+='。对方上一招确实回了血，这一击才升到 ×'+empowered()+'。满血空放不算';break;
  case 'scrollRift':effect+='。对方有护体、虎踞减伤、抱珠护身或加防时升到 ×'+empowered()+'，但不穿防。只有揽岳、流沙阵或漱玉不算';break;
  case 'scrollHold':effect+='。防重击：首次单段伤害达到你气血上限的 30% 时减半，最多挡上限的 18%';break;
  case 'scrollSand':effect+='。同一招的伤害加起来，超过你气血上限 20% 的部分减伤 60%，最多挡上限的 15%';break;
  case 'scrollJade':effect+='。灼烧或中毒少扣一次血；否则，攻击降低少一回合。首次单段伤害达到你气血上限的 30% 时减伤 35%，最多挡上限的 12%';break;
  default:effect+=(hits===2?'。任一击造成伤害就挂印':'。造成伤害才挂印')+'，对方下次行动后回响一次 ×'+scale(value(book.echo!,level),factor)+
   (id==='scrollBell'?'。对方只出辅助招才升到 ×'+scale(value(book.echo!,level)+.6,factor)+'，打空或被免疫不算':'');
 }
 return {id,name:book.name,effect,cd:scrollArts[id].cd};
}

/** 只标记本局新建的副本；复制、存档、重新序列化都不会带出许可。 */
type Local={readonly [scrollTrial]?:readonly Skill[]};
export const scrollsOf=(f:object)=>(f as Local)[scrollTrial];
export function withScrolls<T extends Fighter>(f:T,moves:readonly Skill[]):T{
 return Object.defineProperty({...f},scrollTrial,{value:moves});
}
type Guard={id:ScrollId;left:number;turns:number;sum:number;saved:number;covered?:number;used:boolean};
type Mark={id:ScrollId;level:number;factor:number};
export type ScrollSide=Side&{scrollGuard?:Guard;scrollMark?:Mark;scrollHealed?:boolean};
type Action={kind?:string;note?:string;heal?:number;hits?:BattleHit[];rise?:boolean;down?:boolean;stunned?:boolean;foiled?:boolean;charmed?:boolean};
type Strike=(mult:number,opts?:StrikeOptions)=>BattleHit;
function note(step:{note?:string},part:string){step.note=[step.note,part].filter(Boolean).join('，')}
export function scrollStatus(p:ScrollSide){
 return [p.scrollGuard?library[p.scrollGuard.id].name+'余 '+p.scrollGuard.turns+' 次行动':'',p.scrollMark?library[p.scrollMark.id].name+'待回响':''].filter(Boolean).join(' ');
}

/** 先走普通命中、会心、克制、原防护和山海专属判定，再按实际整点伤害计算。 */
export function interceptScroll(foe:ScrollSide,damage:number,opts:StrikeOptions,beforeWard=damage){
 const g=foe.scrollGuard;
 if(!g||foe.guard||opts.breakWard||g.used||g.left<=0)return damage;
 // 虎踞、抱珠与御势都按原始伤害判定，各走正常消耗，只采用减伤更多的一项。
 const guarded=damage;
 if(foe.tiger==='guard'||foe.pearlWall)damage=Math.max(1,Math.round(beforeWard));
 const max=foe.f.max;
 let save=0;
 if(g.id==='scrollSand'){
  g.sum+=damage;
  save=Math.round(Math.max(0,g.sum-.20*max)*.60)-g.saved;
 }else if(damage*100>=max*30){
  g.used=true;
  save=Math.round(damage*(g.id==='scrollJade' ? .35 : .50));
 }
 save=Math.max(0,Math.min(save,g.left,damage-1));
 g.saved+=save;g.left-=save;
 if(save&&guarded<=damage-save)g.covered=(g.covered??0)+save;
 return Math.min(guarded,damage-save);
}
function tickGuard(p:ScrollSide,step?:Action){
 const g=p.scrollGuard;if(!g)return;
 const effective=g.saved-(g.covered??0);
 if(effective&&step)note(step,library[g.id].name+'减伤 '+effective);
 if(--g.turns<=0||g.used||g.left<=0||g.id==='scrollSand'&&g.sum*100>p.f.max*20)delete p.scrollGuard;
 else {g.sum=0;g.saved=0;delete g.covered}
}
/** 只对一只宠物的这一次出手结算；重击、伏印都不取得第二次完整施招。 */
export function castScroll(me:ScrollSide,foe:ScrollSide,id:ScrollId,level:number,factor:number,hits:BattleHit[],step:{note?:string},strike:Strike,more?:()=>boolean){
 const boosted=id==='scrollAsh'&&!!foe.scrollHealed||id==='scrollRift'&&!!(foe.guard||foe.tiger==='guard'||foe.pearlWall||foe.armor);
 const {power,hits:count}=scrollPower(id,level,factor,boosted);
 for(let i=0;i<count&&foe.hp>0;i++){
  if(i&&more&&!more())return;
  hits.push(strike(power,id==='scrollMountain'?{crit:0}:{}));
 }
 if(boosted)note(step,id==='scrollAsh'?'捕捉回气':'迎击护法');
 if(defenseScroll(id)){
  const cap=id==='scrollJade'?12:id==='scrollSand'?15:18;
  me.scrollGuard={id,left:Math.floor(me.f.max*cap/100),turns:2,sum:0,saved:0,used:false};
  note(step,'御势已起，限两次敌方行动');
  if(id==='scrollJade'){
   if(me.burn>0){me.burn--;note(step,me.burnBy==='coil'?'少一跳中毒':'少一跳灼烧')}
   else if(me.weak>0){me.weak--;note(step,'攻击降低缩短一次')}
  }
 }
 if('echo' in library[id]&&hits.some(h=>h.damage>0)&&foe.hp>0){
  me.scrollMark={id,level,factor};note(step,'伏印已落，对手下次行动后回响');
 }
}
/** 换人、倒下或重生，不让伏印追到下一条命；主动换宠也要消耗对方一拍防护。 */
export function leaveScrollField(p:ScrollSide,other:ScrollSide,switched=false){
 delete p.scrollGuard;delete p.scrollMark;delete p.scrollHealed;delete other.scrollMark;
 if(switched)tickGuard(other);
}
/** 对方刚才应对的是哪一招由行动序列决定，不读取尚未发生的选择。持续伤害在回响之后。 */
export function finishScrollAction(actor:ScrollSide,target:ScrollSide,actions:readonly Action[]){
 const action=actions[0],skipped=!action||action.kind==='skip'||action.stunned||action.foiled||action.charmed;
 tickGuard(target,action);
 // 回爪可能把同一招的吸血、回复留在续击段；其余战报保留原来的首条判定。
 actor.scrollHealed=!skipped&&((action.heal??0)>0||target.f.kind==='pearlcat'&&actions.some(a=>(a.heal??0)>0));
 const mark=target.scrollMark;
 delete target.scrollMark;
 if(!mark||actor.hp<=0||target.hp<=0||actions.some(a=>a.rise||a.down))return;
 const {id,level,factor}=mark;
 const pressed=skipped||actions.some(a=>a.hits?.some(hit=>hit.damage*100>=target.f.max*30));
 const bonus=id==='scrollBell'&&!skipped&&!actions.some(a=>a.hits?.length);
 const book:Scroll=library[id];
 const mult=scale((value(book.echo!,level)+(bonus ? .60 : 0))*(pressed ? .30 : 1),factor);
 return {id,mult,name:book.name+'·回响',note:pressed?'回响被压至三成':bonus?'纯辅助引动晚钟':'伏印回响'};
}
