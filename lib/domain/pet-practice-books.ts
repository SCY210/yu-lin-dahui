import type {BattleHit,Element,Fighter,Side,Skill,StrikeOptions} from './pet-battle-rules';

/** v62 起九卷是系统秘术，走已学、五行、携带与技能等级。只有重放旧版玄曜九尾演武
 * 才能临时附加原来三卷；该符号不能从请求、战报或房间 JSON 还原。 */
export const nineArtsSince=62;
export const scrollTrial=Symbol('演武九卷 · 第一版');
const legacyScrolls=['scrollMountain','scrollHold','scrollWave'] as const;
type Curve=readonly [number,number];
type Scroll={name:string;element:Element|'通用';power:Curve;echo?:Curve;hits?:2|3;since?:number;heal?:Curve};
/** 三势秘术（第 67 版，2026-12-15 宗主：秘术要有克制关系，斗法更多花样）。旧九卷仍按第 62 版开放。 */
export const stanceArtsSince=67;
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
 stanceShatter:{name:'碎印拳',element:'土',power:[2.20,3.00],since:stanceArtsSince},
 stanceCut:{name:'断流斩',element:'水',power:[2.00,2.80],since:stanceArtsSince},
 stanceBolt:{name:'雷殛',element:'雷',power:[2.40,3.20],since:stanceArtsSince},
 stancePierce:{name:'透甲针',element:'风',power:[.72,1.00],hits:3,since:stanceArtsSince},
 stanceUnbind:{name:'卸力诀',element:'通用',power:[1.75,2.45],since:stanceArtsSince},
 stanceCorrode:{name:'火蚀',element:'火',power:[1.60,2.30],since:stanceArtsSince},
 stanceRecoil:{name:'反震甲',element:'土',power:[1.75,2.45],since:stanceArtsSince},
 stanceMirror:{name:'镜花水月',element:'水',power:[1.30,1.90],since:stanceArtsSince},
 stanceBreath:{name:'风息',element:'风',power:[0,0],heal:[.24,.36],since:stanceArtsSince},
} as const satisfies Record<string,Scroll>;
export type ScrollId=keyof typeof library;
export const isScroll=(id:string):id is ScrollId=>Object.hasOwn(library,id);
export const reservedScrollName=(name:string)=>Object.values(library).some(s=>s.name===name);
export const openScrolls=Object.freeze(Object.keys(library) as ScrollId[]);
export const scrollArts=Object.fromEntries(openScrolls.map(id=>[id,{name:library[id].name,element:library[id].element,cd:4}])) as Record<ScrollId,{name:string;element:Element|'通用';cd:number}>;
export const legacyTrialScroll=(id:string)=>legacyScrolls.some(x=>x===id);
export const scrollElement=(id:ScrollId)=>library[id].element;
/** 这本书从第几版斗法规则起可学可用。 */
export const scrollSince=(id:ScrollId)=>(library[id] as Scroll).since??nineArtsSince;
/** 第 67 版新增的三势秘术（技能面板单独一组）。 */
export const stanceScroll=(id:string)=>isScroll(id)&&scrollSince(id)===stanceArtsSince;
export const defenseScroll=(id:string)=>id==='scrollHold'||id==='scrollSand'||id==='scrollJade'||id==='stanceRecoil'||id==='stanceMirror';
export const doubleProtection=(ids:readonly string[])=>ids.filter(id=>id==='budong'||defenseScroll(id)).length>1;
export const scrollConflict='不动明王、揽岳、流沙阵、漱玉、反震甲、镜花水月只能选一本';
export const scrollGuardHelp='揽岳、流沙阵、漱玉、反震甲、镜花水月出招就有「御势」，在对方接下来的两次行动内只挡一招。普通护体优先；遇上虎踞，减伤取较高的一种。御势挡不住破障、灼烧、中毒和回响。';
export const scrollMarkHelp='「回响」是挂印后补的一击，可能落空，也受护体影响。对方下次行动时，若单段实际伤害达到你气血上限的 30%，或被控没能出招，回响只剩三成威力。任一方换宠、倒下或重生，印记消失。';
export const scrollScope='九卷和三势秘术可用于斗法、约战和演武。首领战和落羽潭自动换成本命招式，原配招不变。';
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
 return {power:scale(value(book.power,level)+extra,factor),hits:book.heal?0:book.hits??1,...(book.heal?{heal:scale(value(book.heal,level),factor)}:{})};
}
export function scrollSkill(id:ScrollId,level:number,factor:number):Skill{
 const book:Scroll=library[id],{power,hits}=scrollPower(id,level,factor);
 const direct=book.heal?'回复 '+Math.round(scrollPower(id,level,factor).heal!*100)+'% 气血':(hits===3?'连打三次，每次':hits===2?'连打两次，每次':'伤害')+' ×'+power;
 const empowered=()=>scrollPower(id,level,factor,true).power;
 let effect=direct;
 switch(id){
  case 'scrollMountain':effect+='。单段重击，适合压低回响。基础会心率 0%，性格加成另算';break;
  case 'scrollAsh':effect+='。对方上一招确实回了血，这一击才升到 ×'+empowered()+'。满血空放不算';break;
  case 'scrollRift':effect+='。对方有护体、虎踞减伤、抱珠护身或加防时升到 ×'+empowered()+'，但不穿防。只有揽岳、流沙阵或漱玉不算';break;
  case 'scrollHold':effect+='。防重击：首次单段伤害达到你气血上限的 30% 时减半，最多挡上限的 18%';break;
  case 'scrollSand':effect+='。同一招的伤害加起来，超过你气血上限 20% 的部分减伤 60%，最多挡上限的 15%';break;
  case 'scrollJade':effect+='。灼烧或中毒少扣一次血；否则，攻击降低少一回合。首次单段伤害达到你气血上限的 30% 时减伤 35%，最多挡上限的 12%';break;
  case 'stanceShatter':effect+='。打中就散掉对方的伏印和蓄力';break;
  case 'stanceCut':effect+='。打中后对方所有秘术冷却 +1';break;
  case 'stanceBolt':effect+='。代价：到你下次出招前，受到的伤害 +15%';break;
  case 'stancePierce':effect+='。穿过护体、虎踞、抱珠和御势，不穿防御';break;
  case 'stanceUnbind':effect+='。出手前拆掉对方一层护体、御势、抱珠或加防；之后到你下次出招前受伤 −20%';break;
  case 'stanceCorrode':effect+='。灼烧 3 回合；对方护体或加防时，这次灼烧每跳翻倍';break;
  case 'stanceRecoil':effect+='。御势：单段伤害达到你气血上限的 25% 时减半，最多挡上限的 20%，挡下的四成反震给出手的一方';break;
  case 'stanceMirror':effect+='。御势：对方下一记 ×1.8 以上的单击整段落空，你回复 8% 气血';break;
  case 'stanceBreath':effect+='。下一次被会心时按普通伤害算';break;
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
export type ScrollSide=Side&{scrollGuard?:Guard;scrollMark?:Mark;scrollHealed?:boolean;
 /** 三势（v67）：上一手的势与结果，供对方判定势克；新开局才写，旧战报没有。 */
 stanceHeavy?:boolean;stanceTrick?:boolean;stanceDealt?:number;
 /** 雷殛代价、卸力诀减伤、风息挡会心，到自己下次出招前（风息到用掉为止）。 */
 stanceExposed?:true;stanceSoft?:true;stanceCritWard?:true;
 /** 火蚀灼烧；反震甲待反震的气血。 */
 stanceCorroded?:true;scrollRecoil?:number};
type Action={kind?:string;note?:string;heal?:number;hits?:BattleHit[];rise?:boolean;down?:boolean;stunned?:boolean;foiled?:boolean;charmed?:boolean};
type Strike=(mult:number,opts?:StrikeOptions)=>BattleHit;
function note(step:{note?:string},part:string){step.note=[step.note,part].filter(Boolean).join('，')}
export function scrollStatus(p:ScrollSide){
 return [p.scrollGuard?library[p.scrollGuard.id].name+'余 '+p.scrollGuard.turns+' 次行动':'',p.scrollMark?library[p.scrollMark.id].name+'待回响':''].filter(Boolean).join(' ');
}

/** 先走普通命中、会心、克制、原防护和山海专属判定，再按实际整点伤害计算。 */
export function interceptScroll(foe:ScrollSide,damage:number,opts:StrikeOptions,beforeWard=damage,mult=0){
 const g=foe.scrollGuard;
 if(!g||foe.guard||opts.breakWard||g.used||g.left<=0)return damage;
 // 镜花水月：只看这一击的倍率，整段落空并回气；不和普通护体叠加。
 if(g.id==='stanceMirror'){
  if(mult<1.8)return damage;
  g.used=true;g.saved+=damage;
  const heal=Math.round(foe.f.max*.08);foe.hp=Math.min(foe.f.max,foe.hp+heal);
  return 0;
 }
 // 虎踞、抱珠与御势都按原始伤害判定，各走正常消耗，只采用减伤更多的一项。
 const guarded=damage;
 if(foe.tiger==='guard'||foe.pearlWall)damage=Math.max(1,Math.round(beforeWard));
 const max=foe.f.max;
 let save=0;
 if(g.id==='scrollSand'){
  g.sum+=damage;
  save=Math.round(Math.max(0,g.sum-.20*max)*.60)-g.saved;
 }else if(g.id==='stanceRecoil'){
  if(damage*100>=max*25){g.used=true;save=Math.round(damage*.5)}
 }else if(damage*100>=max*30){
  g.used=true;
  save=Math.round(damage*(g.id==='scrollJade' ? .35 : .50));
 }
 save=Math.max(0,Math.min(save,g.left,damage-1));
 g.saved+=save;g.left-=save;
 if(g.id==='stanceRecoil'&&save)foe.scrollRecoil=(foe.scrollRecoil??0)+Math.round(save*.4);
 if(save&&guarded<=damage-save)g.covered=(g.covered??0)+save;
 return Math.min(guarded,damage-save);
}
function tickGuard(p:ScrollSide,step?:Action){
 const g=p.scrollGuard;if(!g)return;
 const effective=g.saved-(g.covered??0);
 if(effective&&step)note(step,g.id==='stanceMirror'?'镜花水月：重击落空，回复气血':library[g.id].name+'减伤 '+effective);
 if(--g.turns<=0||g.used||g.left<=0||g.id==='scrollSand'&&g.sum*100>p.f.max*20)delete p.scrollGuard;
 else {g.sum=0;g.saved=0;delete g.covered}
}
/** 只对一只宠物的这一次出手结算；重击、伏印都不取得第二次完整施招。 */
export function castScroll(me:ScrollSide,foe:ScrollSide,id:ScrollId,level:number,factor:number,hits:BattleHit[],step:{note?:string;heal?:number},strike:Strike,more?:()=>boolean){
 const boosted=id==='scrollAsh'&&!!foe.scrollHealed||id==='scrollRift'&&!!(foe.guard||foe.tiger==='guard'||foe.pearlWall||typeof foe.crystal==='object'||foe.armor);
 const {power,hits:count,heal}=scrollPower(id,level,factor,boosted);
 if(id==='stanceUnbind'){const layer=stripLayer(foe);if(layer)note(step,'卸去对方'+layer)}
 for(let i=0;i<count&&foe.hp>0;i++){
  if(i&&more&&!more())return;
  hits.push(strike(power,id==='scrollMountain'?{crit:0}:id==='stancePierce'?{breakWard:true}:{}));
 }
 castStanceArt(me,foe,id,hits,step,heal);
 if(boosted)note(step,id==='scrollAsh'?'捕捉回气':'迎击护法');
 if(defenseScroll(id)&&!id.startsWith('stance')){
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
 delete p.scrollGuard;delete p.scrollMark;delete p.scrollHealed;delete other.scrollMark;delete p.scrollRecoil;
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

/** 拆一层：先御势，再护体、抱珠、加防。返回拆掉的名字。卸力诀和「巧」势克共用。 */
export function stripLayer(foe:ScrollSide){
 if(foe.scrollGuard){const name=library[foe.scrollGuard.id].name;delete foe.scrollGuard;return name}
 if(foe.guard){foe.guard=0;return '护体'}
 if(foe.pearlWall){delete foe.pearlWall;return '抱珠护身'}
 if(typeof foe.crystal==='object'){delete foe.crystal;return '晶翼折光'}
 if(foe.armor){foe.armor=0;return '加防'}
 return '';
}
/** 三势新书在主攻击之后的效果；回放按同一顺序，不额外抽随机数。 */
function castStanceArt(me:ScrollSide,foe:ScrollSide,id:ScrollId,hits:readonly BattleHit[],step:{note?:string;heal?:number},heal?:number){
 const landed=hits.some(h=>h.damage>0);
 switch(id){
  case 'stanceShatter':
   if(landed&&(foe.scrollMark||foe.charged||foe.tiger==='ready')){delete foe.scrollMark;foe.charged=false;if(foe.tiger==='ready')delete foe.tiger;delete foe.stanceTrick;note(step,'碎印：散去对方伏印与蓄力')}
   break;
  case 'stanceCut':
   if(landed&&foe.hp>0&&foe.f.arts?.length){for(const art of new Set(foe.f.arts))foe.cd[art]=(foe.cd[art]??0)+1;note(step,'断流：对方秘术冷却 +1')}
   break;
  case 'stanceBolt':me.stanceExposed=true;note(step,'雷殛余震：受伤 +15% 至下次出招');break;
  case 'stancePierce':if(landed)note(step,'透甲');break;
  case 'stanceUnbind':me.stanceSoft=true;note(step,'卸力：受伤 −20% 至下次出招');break;
  case 'stanceCorrode':
   if(hits[0]&&!hits[0].miss&&!hits[0].immune&&foe.hp>0){foe.burn=3;foe.burnBy='spark';foe.stanceCorroded=true;note(step,'火蚀灼烧')}
   break;
  case 'stanceRecoil':me.scrollGuard={id,left:Math.floor(me.f.max*20/100),turns:2,sum:0,saved:0,used:false};note(step,'反震甲御势已起，限两次敌方行动');break;
  case 'stanceMirror':me.scrollGuard={id,left:me.f.max,turns:2,sum:0,saved:0,used:false};note(step,'镜花水月御势已起，限两次敌方行动');break;
  case 'stanceBreath':{
   const n=Math.max(0,Math.min(me.f.max-me.hp,Math.round(me.f.max*(heal??0))));
   me.hp+=n;if(n)step.heal=(step.heal??0)+n;
   me.stanceCritWard=true;note(step,'风息：下次被会心按普通伤害算');break;
  }
 }
}
/** 反震甲在对方这一手结束时结算，返回要反给出手方的气血。 */
export function takeRecoil(owner:ScrollSide){const n=owner.scrollRecoil??0;delete owner.scrollRecoil;return n}
