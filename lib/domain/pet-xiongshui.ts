/** 凶水八宠（2026-12-15 宗主）：封豨、大风、修蛇、猰貐、凿齿、九婴、金乌、天狗的本命招和被动。
 * 和朏朏（pet-feifei.ts）一样挂在自动斗法（pet-battle-rules.ts fight）和约战引擎（pet-duel-rules.ts）上，两边共用同一套结算。
 * 第 70 版起才有，旧战报里没有这八只，照原样回放。设计稿和模拟见 docs/PET_SKILLS.md「凶水八宠」。
 * 这里只引类型，不从斗法规则里取值，免得循环引用。 */
import type {BattleHit,Fighter,Side,Skill,SkillId,StrikeOptions} from './pet-battle-rules';

export const xiongshuiSince=70;
export const xiongshuiKinds=['fengxi','dafeng','xiushe','yayu','zaochi','jiuying','jinwu','tiangou'] as const;
export type XiongshuiKind=typeof xiongshuiKinds[number];
export const isXiongshui=(kind:string):kind is XiongshuiKind=>(xiongshuiKinds as readonly string[]).includes(kind);

/** 数值都在这里（三个形态的按 幼崽、成年、化形 排）。 */
export const xiongshui={
 fengxi:{mane:[1,2,3],maneCut:.10,rendMax:[2,3,4],rendDef:.10,rush:.12,rage:1.25},
 dafeng:{wind:1.5,windCap:.35,third:1.15,furlSpd:.9,furlMax:2,lift:.3},
 xiushe:{caught:1.3,bindTurns:2,healCut:.5,scale:.65,crush:1.35,drain:.4},
 yayu:{line:.5,dealt:1.2,taken:1.1,
  /** [人面, 兽性] 的倍数和兽性吸血 */
  forms:{yyHoof:[1,1,.25],yyMask:[1.1,1.4,.5],yyBurn:[1.4,1.75,0],yyDevour:[1.5,2.2,.4]} as Record<string,[number,number,number]>,
  maskWeak:3,devourHeal:.15,burnTurns:3},
 zaochi:{ward:.2,spear:.25,spearMax:3,shieldTurns:2,open:[0,1,2]},
 jiuying:{heads:[3,6,9],cuts:[1,2,3],cap:.25,excess:.4,balanced:.85,nineBase:1.2,nineHead:.1,burnTurns:2},
 jinwu:{suns:[1,2,3],open:[0,0,1],scorch:.02,stride:.1,fall:.35},
 tiangou:{steal:.25,eclipse:2,eclipseCap:.4,behind:1.1,star:.1},
} as const;

export const xiongshuiPower={
 fxTusk:1,fxQuake:1.45,fxRush:1.8,
 dfBasic:1,dfLift:1.5,dfStorm:1.85,
 xsFang:1,xsCoil:1,xsCrush:1.3,xsSwallow:1.7,
 yyHoof:1,yyMask:1.1,yyBurn:1.4,yyDevour:1.5,
 zcChisel:1,zcSpear:1.35,zcBolt:1.8,
 jyBite:1,jyFrost:1.45,jyBlaze:1.45,jyNine:1.2,
 jwBeak:1,jwRise:1.1,jwStride:1.45,jwFall:1.5,
 tgBite:1,tgHowl:1.1,tgStar:1.3,tgEclipse:1.6,
} as const;
/** 不打伤害的三招：岩鬃重铸、敛翼、举雷盾。 */
const supportIds=['fxMane','dfFurl','zcShield'] as const;
export type XiongshuiMove=keyof typeof xiongshuiPower|typeof supportIds[number];
export const isXiongshuiMove=(id:string):id is XiongshuiMove=>Object.hasOwn(xiongshuiPower,id)||(supportIds as readonly string[]).includes(id);

const P=xiongshui,pct=(x:number)=>Math.round(x*100);
/** 招式机制的文字（不含倍数）：调校只改数值时仍沿用。 */
export function xiongshuiEffect(id:XiongshuiMove):string{
 switch(id){
  case 'fxTusk':return '命中给对方叠 1 层裂甲（每层防御 −'+pct(P.fengxi.rendDef)+'%）';
  case 'fxMane':return '岩鬃回满，防御 +40% 两回合';
  case 'fxQuake':return '命中叠 1 层裂甲；对方防御提升时先驱散，再叠 2 层';
  case 'fxRush':return '引爆对方全部裂甲，每层 +'+pct(P.fengxi.rush)+'%';
  case 'dfBasic':return '普通攻击';
  case 'dfFurl':return '到下一招前受伤减半，自身速度 −'+pct(1-P.dafeng.furlSpd)+'%（最多 '+P.dafeng.furlMax+' 层，只算逆风）';
  case 'dfLift':return '对方比自己快时无视 '+pct(P.dafeng.lift)+'% 防御';
  case 'dfStorm':return '';
  case 'xsFang':return '普通攻击';
  case 'xsCoil':return '命中让对方缠身两次出招：躲不开，回血减半';
  case 'xsCrush':return '打缠身的对方 +'+pct(P.xiushe.crush-1)+'%';
  case 'xsSwallow':return '打缠身的对方时吸取造成伤害的 '+pct(P.xiushe.drain)+'%';
  case 'yyHoof':return '兽性时吸取造成伤害的 '+pct(P.yayu.forms.yyHoof[2])+'%';
  case 'yyMask':return '人面：对方攻击 −20% 三回合；兽性：改为 ×'+P.yayu.forms.yyMask[1]+'，吸取伤害的 '+pct(P.yayu.forms.yyMask[2])+'%';
  case 'yyBurn':return '灼烧 3 回合；兽性改为 ×'+P.yayu.forms.yyBurn[1];
  case 'yyDevour':return '人面：回复上限的 '+pct(P.yayu.devourHeal)+'%；兽性：改为 ×'+P.yayu.forms.yyDevour[1]+'，吸取伤害的 '+pct(P.yayu.forms.yyDevour[2])+'%';
  case 'zcChisel':return '普通攻击';
  case 'zcShield':return '举起雷盾，接下对方两次出招：受伤 −'+pct(P.zaochi.ward)+'%，蓄力和会心按 ×1，挡下冰封和麻痹';
  case 'zcSpear':case 'zcBolt':return '消耗全部矛锋，每层 +'+pct(P.zaochi.spear)+'%；有矛锋时穿过护体';
  case 'jyBite':return '普通攻击';
  case 'jyFrost':return '命中后 1 个火首转成水首';
  case 'jyBlaze':return '灼烧 2 回合，命中后 1 个水首转成火首';
  case 'jyNine':return '按头多的那一系出手，每个多数头 +0.1 倍';
  case 'jwBeak':return '普通攻击';
  case 'jwRise':return '升起 1 轮日';
  case 'jwStride':return '场上每轮日 +'+pct(P.jinwu.stride)+'%';
  case 'jwFall':return '每轮日再 +'+P.jinwu.fall+' 倍，所有日一起落下';
  case 'tgBite':return '普通攻击';
  case 'tgHowl':return '命中吞掉对方一个增益：蓄力、护体、闪避、防御提升依次';
  case 'tgStar':return '命中回复上限的 '+pct(P.tiangou.star)+'%';
  case 'tgEclipse':return '吞下的气血每有上限的 1% 就 +'+P.tiangou.eclipse+'%（最多 +'+pct(P.tiangou.eclipseCap)+'%），用完清零';
 }
}
const skill=(id:XiongshuiMove,name:string,cd:number):Skill=>{
 const power=(xiongshuiPower as Record<string,number>)[id],text=xiongshuiEffect(id);
 const head=id==='jyNine'?'伤害 ×(1.2＋0.1×多数头)':power===undefined?'':'伤害 ×'+power;
 return {id,name,cd,effect:cd===0?'普通攻击'+(text&&text!=='普通攻击'?'，'+text:''):[head,text].filter(Boolean).join('，')};
};
/** 四招：幼崽前两招，成年第三招，化形第四招。第一招是无属性普通攻击。 */
export const xiongshuiSkills:Record<XiongshuiKind,[Skill,Skill,Skill,Skill]>={
 fengxi:[skill('fxTusk','獠牙拱',0),skill('fxMane','岩鬃重铸',3),skill('fxQuake','撼地冲',3),skill('fxRush','封豨奔突',4)],
 dafeng:[skill('dfBasic','振羽',0),skill('dfFurl','敛翼',3),skill('dfLift','掀天',3),skill('dfStorm','摧屋狂风',4)],
 xiushe:[skill('xsFang','蛇信',0),skill('xsCoil','缠绕',3),skill('xsCrush','绞杀',3),skill('xsSwallow','巴蛇吞象',4)],
 yayu:[skill('yyHoof','赤蹄',0),skill('yyMask','人面低吟',3),skill('yyBurn','焚蹄',3),skill('yyDevour','噬人',4)],
 zaochi:[skill('zcChisel','凿击',0),skill('zcShield','举雷盾',2),skill('zcSpear','挺矛',3),skill('zcBolt','凿齿雷矛',4)],
 jiuying:[skill('jyBite','九首噬',0),skill('jyFrost','寒渊吐息',3),skill('jyBlaze','焚天吐息',3),skill('jyNine','九首齐吐',4)],
 jinwu:[skill('jwBeak','金喙',0),skill('jwRise','扶桑升日',3),skill('jwStride','三足踏焰',3),skill('jwFall','金乌坠日',4)],
 tiangou:[skill('tgBite','扑咬',0),skill('tgHowl','啸月',3),skill('tgStar','衔星',3),skill('tgEclipse','天狗食月',4)],
};
/** 九婴的两种吐息各固定一系；齐吐出招时按多数系（xiongshuiStrike）。 */
export const xiongshuiElementPicks={jiuying:{jyFrost:'水',jyBlaze:'火'}} as const;

/** 被动说明（技能页、演武页用）。 */
export const xiongshuiTraits:Record<XiongshuiKind,string>={
 fengxi:'裂甲：獠牙招每命中一次给对方叠 1 层，每层防御 −10%，上限幼崽 2、成年 3、化形 4，换下场清空。岩鬃：开场幼崽 1、成年 2、化形 3 层，每层受伤 −10%；对方每招打出伤害碎 1 层，碎完下一击狂奔 +25%。',
 dafeng:'逆风：对方比自己快时，每段伤害 +（对方速度 ÷ 自身速度 − 1）×150%，最多 +35%。三旋：本命招每第 3 次 +15%，穿过护体和御势。',
 xiushe:'缠身：对方接下来两次出招躲不开、回血减半，带着的闪避被挣破、这一击 +30%。擦身即缠：躲过修蛇的一方当场被缠身。鳞甲：同一招第 2 段起受伤 −35%。不禁止换宠。',
 yayu:'噬人：每次出招时气血过半是人面，不过半是兽性。兽性时伤害 +20%、受伤 +10%，四招换成吸血的兽性版本；吸血回到半血以上又变回人面。',
 zaochi:'雷盾：接下对方两次出招，受伤 −20%，蓄力和会心按 ×1，挡下冰封和麻痹；成年开场带 1 次、化形带 2 次。矛锋：每次挨打、卸力或挡控 +1（最多 3），挺矛和雷矛消耗，每层 +25%，有矛锋时穿过护体。',
 jiuying:'九首：幼崽 3 头、成年 6 头、化形 9 头，水火交替。两色相差不超过 1 时受伤 −15%、按水火双系挨打；否则只按多数系挨打。断首：一招打掉超过上限 25% 时，超出部分只吃 40%，并斩下多数系一个头（幼崽 1、成年 2、化形 3 次）。',
 jinwu:'悬日：最多幼崽 1、成年 2、化形 3 轮，化形开场带 1 轮；每次出招后每轮日灼烤对方上限的 2%（不看防御，护体减半；首领有抗性，一场最多是直接伤害的 25%）。射日：被会心命中或被同一招第 2 段起命中时落 1 轮日。',
 tiangou:'食月：对方回的血被天狗吞走 25%，记为月食，留给天狗食月。逆势：气血比例低于对方时伤害 +10%。',
};

/** 一只凶水灵宠在场上的状态；存进约战房间，必须是普通数据。 */
export type XiongshuiState={mane?:number;rage?:boolean;spin?:number;furl?:number;shield?:number;spear?:number;
 water?:number;fire?:number;cut?:number;suns?:number;eaten?:number;/** 修蛇擦身即缠后，下一击的倍数 */next?:number};
/** 一招之内挨打一方的临时记录，招式结束（xiongshuiAfter）就删掉。 */
export type XiongshuiHit={seg:number;took:number;sever?:boolean;blocked?:boolean;unload?:number;caught?:boolean;shed?:boolean;shot?:number};

const stageIndex=(f:Pick<Fighter,'stage'>)=>f.stage==='baby'?0:f.stage==='adult'?1:2;
/** 首领按普通身形算百分比（与 pet-battle-rules.ts bodyOf 相同）。 */
const body=(f:Pick<Fighter,'max'|'bulk'>)=>typeof f.bulk==='number'&&Number.isFinite(f.bulk)&&f.bulk>1?f.max/f.bulk:f.max;
const isBoss=(f:Fighter)=>(f as {petId?:string}).petId==='boss'||typeof f.bulk==='number'&&f.bulk>1;
const note=(step:{note?:string},s:string)=>{step.note=[step.note,s].filter(Boolean).join('，')};

/** 开战时（side）调用；第 70 版以前和别的种类什么也不做。 */
export function xiongshuiInit(p:Side,v:number){
 const k=p.f.kind;if(v<xiongshuiSince||!isXiongshui(k))return;
 const i=stageIndex(p.f),x:XiongshuiState={};
 if(k==='fengxi')x.mane=P.fengxi.mane[i];
 if(k==='dafeng'){x.spin=0;x.furl=0}
 if(k==='zaochi'){x.spear=0;x.shield=P.zaochi.open[i]}
 if(k==='jiuying'){const h=P.jiuying.heads[i];x.water=Math.ceil(h/2);x.fire=Math.floor(h/2);x.cut=0}
 if(k==='jinwu')x.suns=P.jinwu.open[i];
 if(k==='tiangou')x.eaten=0;
 p.xs=x;
}
/** 九婴多数系（相等时算水）。 */
export const jiuyingMajority=(x:XiongshuiState)=>(x.water??0)>=(x.fire??0)?'水' as const:'火' as const;
export const jiuyingBalanced=(x:XiongshuiState)=>Math.abs((x.water??0)-(x.fire??0))<=1;
/** 九婴挨打按什么属性：平衡时水火双系，否则只按多数系。别的灵宠返回空。 */
export function xiongshuiDefend(p:Pick<Side,'f'|'xs'>):('水'|'火')[]|undefined{
 if(p.f.kind!=='jiuying'||!p.xs)return;
 return jiuyingBalanced(p.xs)?['水','火']:[jiuyingMajority(p.xs)];
}
/** 九首齐吐出招按多数系。 */
export function xiongshuiStrike(p:Pick<Side,'xs'>,id:SkillId){if(id==='jyNine'&&p.xs?.water!==undefined)return jiuyingMajority(p.xs)}

/** 修蛇缠身判定（首领战也用）：被缠的一方还剩几次出招。 */
export const isBound=(p:Pick<Side,'xsBound'>)=>!!p.xsBound;
/** 给对方上缠身。 */
export function bind(p:Side){if(p.hp>0)p.xsBound=P.xiushe.bindTurns}
/** 猰貐兽性判定（首领战也用）：气血不过半就是兽性。 */
export const isBeast=(p:Pick<Side,'f'|'hp'>)=>p.f.kind==='yayu'&&p.hp<=p.f.max*P.yayu.line;
/** 战报文字，首领战沿用同一套写法。 */
export const xiongshuiNotes={bound:'缠身',pinned:'被缠住，躲不开',shed:'擦身即缠',beast:'兽性',human:'人面'} as const;

/** 招式开始：给挨打一方开一份本招记录。 */
export function xiongshuiStart(me:Side,foe:Side){if(me.xs||foe.xs||foe.xsBound)foe.xsHit={seg:0,took:0}}
/** 判闪避前：缠身的一方闪避作废，这一击 +30%。返回 true 表示闪避被挣破。 */
export function xiongshuiPin(foe:Side){
 if(!foe.xsBound||!foe.dodge)return false;
 if(foe.xsHit)foe.xsHit.caught=true;
 return true;
}
/** 闪避成功以后：躲开修蛇的一方被缠身。 */
export function xiongshuiDodged(me:Side,foe:Side){
 if(me.f.kind!=='xiushe'||!me.xs||foe.hp<=0)return;
 bind(foe);me.xs.next=P.xiushe.caught;
 if(foe.xsHit)foe.xsHit.shed=true;
}
/** 防御乘数：裂甲，掀天的无视防御。 */
export const xiongshuiDefense=(foe:Pick<Side,'xsRend'>,opts:StrikeOptions)=>(1-P.fengxi.rendDef*(foe.xsRend??0))*(1-(opts.xsPierce??0));
/** 攻击乘数：挣破闪避、擦身即缠、兽性、逆风、逆势。 */
export function xiongshuiAttack(me:Side,foe:Side){
 let m=1;
 if(foe.xsHit?.caught){foe.xsHit.caught=false;m*=P.xiushe.caught}
 if(!me.xs)return m;
 if(me.xs.next){m*=me.xs.next;me.xs.next=0}
 const k=me.f.kind;
 if(k==='yayu'&&isBeast(me))m*=P.yayu.dealt;
 if(k==='dafeng'){const r=foe.spd/(me.spd*P.dafeng.furlSpd**(me.xs.furl??0))-1;if(r>0)m*=1+Math.min(P.dafeng.windCap,r*P.dafeng.wind)}
 if(k==='tiangou'&&me.hp/me.f.max<foe.hp/foe.f.max)m*=P.tiangou.behind;
 return m;
}
/** 凿齿的雷盾是否举着。 */
export const shieldUp=(foe:Pick<Side,'xs'|'f'>)=>foe.f.kind==='zaochi'&&!!foe.xs?.shield;
const spearUp=(x:XiongshuiState)=>{x.spear=Math.min(P.zaochi.spearMax,(x.spear??0)+1)};
/** 雷盾卸力：蓄力倍数和会心都按 ×1，每卸一次矛锋 +1。返回实际用的倍数。 */
export function xiongshuiUnload(foe:Side,factor:number){
 if(factor<=1||!shieldUp(foe))return factor;
 spearUp(foe.xs!);if(foe.xsHit)foe.xsHit.unload=(foe.xsHit.unload??0)+1;
 return 1;
}
/** 挨打一方每段的伤害修正（护体之后、取整之前）。 */
export function xiongshuiTaken(foe:Side,_me:Side,dmg:number,opts:StrikeOptions){
 const h=foe.xsHit,x=foe.xs,k=foe.f.kind;
 const seg=h?h.seg++:0;
 if(!x)return dmg;
 if(k==='xiushe'&&seg>=1)dmg*=P.xiushe.scale;
 if(k==='fengxi'&&x.mane)dmg*=1-P.fengxi.maneCut*x.mane;
 if(k==='yayu'&&isBeast(foe))dmg*=P.yayu.taken;
 if(k==='zaochi'&&x.shield){
  if(!foe.guard&&!opts.breakWard)dmg*=1-P.zaochi.ward;
  if(h&&!h.blocked){h.blocked=true;spearUp(x)}
 }
 if(k==='jiuying'&&h){
  if(jiuyingBalanced(x))dmg*=P.jiuying.balanced;
  const cap=body(foe.f)*P.jiuying.cap;
  if(!isBoss(foe.f)&&h.took+dmg>cap&&(x.cut??0)<P.jiuying.cuts[stageIndex(foe.f)]){
   const room=Math.max(0,cap-h.took);dmg=room+(dmg-room)*P.jiuying.excess;h.sever=true;
  }
  h.took+=dmg;
 }
 return dmg;
}
/** 射日：金乌被会心或被同一招第 2 段起打中，落 1 轮日。 */
export function xiongshuiShot(foe:Side,crit:boolean){
 const h=foe.xsHit,x=foe.xs;
 if(foe.f.kind!=='jinwu'||!x?.suns||!h)return;
 if(crit||h.seg>=2){x.suns--;h.shot=(h.shot??0)+1}
}
/** 回血税：缠身减半，天狗食月吞走一部分。看这一步记下的 heal。 */
export function xiongshuiHealTax(me:Side,foe:Side,step:{heal?:number;note?:string}){
 const gained=step.heal??0;if(gained<=0||!me.xsBound&&!(foe.f.kind==='tiangou'&&foe.xs))return;
 let lose=0;
 if(me.xsBound)lose=Math.round(gained*P.xiushe.healCut);
 if(foe.f.kind==='tiangou'&&foe.xs&&foe.hp>0){
  const eat=Math.round((gained-lose)*P.tiangou.steal),before=foe.hp;
  foe.hp=Math.min(foe.f.max,foe.hp+eat);foe.xs.eaten=(foe.xs.eaten??0)+eat;lose+=eat;
  if(eat)note(step,'食月吞下 '+eat+(foe.hp>before?'':'（天狗气血已满）'));
 }
 if(!lose)return;
 if(me.xsBound)note(step,'缠身，回血减半');
 me.hp=Math.max(1,me.hp-lose);step.heal=Math.max(0,gained-lose);
}
type Strike=(power:number,opts?:StrikeOptions)=>BattleHit;
/** 八只的本命招结算（没有被调校整招改写时）。 */
export function castXiongshui(me:Side,foe:Side,id:XiongshuiMove,mult:number|undefined,step:{note?:string;heal?:number},hits:BattleHit[],strike:Strike){
 const x=me.xs!,k=me.f.kind,i=stageIndex(me.f);
 const landed=()=>hits.some(h=>h.damage>0);
 const extra:StrikeOptions={};
 let m=mult??0;
 if(k==='dafeng'&&id!=='dfFurl'){x.spin=(x.spin??0)+1;if(x.spin%3===0){m*=P.dafeng.third;extra.breakWard=true;note(step,'第三旋·摧屋')}}
 if(k==='fengxi'&&x.rage&&mult!==undefined){m*=P.fengxi.rage;x.rage=false;note(step,'狂奔')}
 const beast=isBeast(me),heal=(n:number)=>{const b=me.hp;me.hp=Math.min(me.f.max,me.hp+Math.round(n));if(me.hp>b)step.heal=(step.heal??0)+me.hp-b};
 switch(id){
  case 'fxTusk':case 'fxQuake':{
   const lift=id==='fxQuake'&&foe.armor>0;
   hits.push(strike(m,extra));
   if(landed()&&foe.hp>0){if(lift)foe.armor=0;foe.xsRend=Math.min(P.fengxi.rendMax[i],(foe.xsRend??0)+(lift?2:1));note(step,(lift?'驱散防御，':'')+'裂甲 '+foe.xsRend+'/'+P.fengxi.rendMax[i])}
   break}
  case 'fxMane':x.mane=P.fengxi.mane[i];x.rage=false;me.armor=Math.max(me.armor,2);note(step,'岩鬃重铸');break;
  case 'fxRush':{const r=foe.xsRend??0;hits.push(strike(m*(1+P.fengxi.rush*r),extra));if(landed()&&r){foe.xsRend=0;note(step,'引爆裂甲 '+r+' 层')}break}
  case 'dfFurl':me.guard=Math.max(me.guard,1);x.furl=Math.min(P.dafeng.furlMax,(x.furl??0)+1);note(step,'敛翼');break;
  case 'dfLift':hits.push(strike(m,{...extra,xsPierce:foe.spd>me.spd?P.dafeng.lift:0}));break;
  case 'xsCoil':hits.push(strike(m,extra));if(landed()&&foe.hp>0){bind(foe);note(step,xiongshuiNotes.bound)}break;
  case 'xsCrush':hits.push(strike(m*(foe.xsBound?P.xiushe.crush:1),extra));break;
  case 'xsSwallow':{const bound=!!foe.xsBound,h0=foe.hp;hits.push(strike(m,extra));if(bound)heal((h0-foe.hp)*P.xiushe.drain);break}
  case 'yyHoof':case 'yyMask':case 'yyBurn':case 'yyDevour':{
   const [human,wild,drain]=P.yayu.forms[id],h0=foe.hp;
   hits.push(strike(m/human*(beast?wild:human),extra));
   const dealt=h0-foe.hp;
   if(beast){if(drain)heal(dealt*drain)}
   else if(id==='yyMask'&&landed()&&foe.hp>0){foe.weak=P.yayu.maskWeak;note(step,'对方攻击下降')}
   else if(id==='yyDevour')heal(body(me.f)*P.yayu.devourHeal);
   if(id==='yyBurn'&&landed()&&foe.hp>0){foe.burn=P.yayu.burnTurns;foe.burnBy='spark';note(step,'灼烧')}
   note(step,beast?xiongshuiNotes.beast:xiongshuiNotes.human);break}
  case 'zcShield':x.shield=P.zaochi.shieldTurns;note(step,'举雷盾');break;
  case 'zcSpear':case 'zcBolt':{const s=x.spear??0;hits.push(strike(m*(1+P.zaochi.spear*s),s?{...extra,breakWard:true}:extra));if(s){x.spear=0;note(step,'矛锋 '+s+' · 凿穿')}break}
  case 'jyFrost':hits.push(strike(m,extra));if(landed()&&(x.fire??0)>0){x.fire!--;x.water!++;note(step,heads(x))}break;
  case 'jyBlaze':hits.push(strike(m,extra));if(landed()){if((x.water??0)>0){x.water!--;x.fire!++;note(step,heads(x))}if(foe.hp>0){foe.burn=Math.max(foe.burn,P.jiuying.burnTurns);foe.burnBy='spark'}}break;
  case 'jyNine':{const most=Math.max(x.water??0,x.fire??0);hits.push(strike(m/P.jiuying.nineBase*(P.jiuying.nineBase+P.jiuying.nineHead*most),extra));note(step,'齐吐·'+jiuyingMajority(x)+' '+most+' 首');break}
  case 'jwRise':hits.push(strike(m,extra));x.suns=Math.min(P.jinwu.suns[i],(x.suns??0)+1);note(step,'悬日 '+x.suns);break;
  case 'jwStride':hits.push(strike(m*(1+P.jinwu.stride*(x.suns??0)),extra));break;
  case 'jwFall':{const s=x.suns??0;hits.push(strike(m*(1+P.jinwu.fall*s/xiongshuiPower.jwFall),extra));x.suns=0;if(s)note(step,s+' 轮日一起坠落');break}
  case 'tgHowl':{hits.push(strike(m,extra));if(landed()&&foe.hp>0){
   if(foe.charged||foe.tiger){foe.charged=false;delete foe.tiger;note(step,'吞掉蓄力')}
   else if(foe.guard){foe.guard=0;note(step,'吞掉护体')}
   else if(foe.dodge){foe.dodge=false;note(step,'吞掉闪避')}
   else if(foe.armor){foe.armor=0;note(step,'吞掉防御提升')}}break}
  case 'tgStar':hits.push(strike(m,extra));if(landed())heal(body(me.f)*P.tiangou.star);break;
  case 'tgEclipse':{const bonus=Math.min(P.tiangou.eclipseCap,(x.eaten??0)/body(me.f)*P.tiangou.eclipse);hits.push(strike(m*(1+bonus),extra));if(x.eaten)note(step,'月食 +'+pct(bonus)+'%');x.eaten=0;break}
  default:hits.push(strike(m,extra));
 }
}
const heads=(x:XiongshuiState)=>'水首 '+x.water+' · 火首 '+x.fire;
/** 这一方实际出了一招以后（被控制没出成招不算）：缠身计数、悬日灼烤、雷盾、岩鬃、断首、射日的战报。返回灼烤打掉的气血。 */
/** limit：首领抗性（pet-duel-rules.ts bossShareCap），首领战里按这一场的直接伤害限住灼烤。 */
export function xiongshuiAfter(me:Side,foe:Side,hits:BattleHit[],step:{note?:string},limit?:(raw:number)=>number):number{
 const h=foe.xsHit,y=foe.xs;
 if(h?.shed)note(step,xiongshuiNotes.shed);
 if(me.xsBound){if(me.dodge){me.dodge=false;note(step,xiongshuiNotes.pinned)}me.xsBound--;if(!me.xsBound)delete me.xsBound}
 if(y&&foe.f.kind==='zaochi'&&y.shield){
  if(h?.unload)note(step,'雷盾卸力 · 矛锋 '+y.spear);
  if(foe.stunned){foe.stunned=false;foe.iced=false;spearUp(y);note(step,'雷盾挡下控制 · 矛锋 '+y.spear)}
  y.shield--;
 }
 if(y&&foe.f.kind==='fengxi'&&y.mane&&hits.some(x=>x.damage>0)){y.mane--;if(!y.mane){y.rage=true;note(step,'岩鬃碎尽，下一击狂奔')}else note(step,'岩鬃碎裂（剩 '+y.mane+'）')}
 if(y&&foe.f.kind==='jiuying'&&h?.sever){y.cut=(y.cut??0)+1;if((y.water??0)>=(y.fire??0))y.water!--;else y.fire!--;note(step,'断首（剩 '+((y.water??0)+(y.fire??0))+' 头）')}
 if(h?.shot)note(step,'射落 '+h.shot+' 轮日');
 delete foe.xsHit;
 let scorch=0;
 if(me.f.kind==='jinwu'&&me.xs?.suns&&foe.hp>0&&!foe.clear){
  scorch=Math.round(body(foe.f)*P.jinwu.scorch*me.xs.suns);if(foe.guard)scorch=Math.round(scorch/2);
  // 首领战「不能秒杀」：首领这一招剩下的额度也管灼烤
  const cap=foe as {capLeft?:number};
  scorch=Math.min(foe.hp,Math.max(1,scorch),cap.capLeft??Infinity);if(cap.capLeft!==undefined)cap.capLeft-=scorch;
  const full=scorch;if(limit)scorch=limit(scorch);
  foe.hp-=scorch;if(scorch)note(step,'悬日灼烤 '+scorch+(scorch<full?'（首领抗性）':''));else if(full)note(step,'首领抗性 · 灼烤无效');
 }
 return scorch;
}
/** 约战里换下场：裂甲、缠身清空，雷盾放下。头、日、岩鬃、矛锋、月食留着。 */
export function xiongshuiLeave(p:Side){
 delete p.xsRend;delete p.xsBound;delete p.xsHit;
 if(p.xs?.shield)p.xs.shield=0;
 if(p.xs?.next)p.xs.next=0;
}
/** 自动出招（自动斗法、团体斗法、守家）。 */
export function xiongshuiChoice(me:Side,foe:Side,ready:Skill[],rand:()=>number):Skill|undefined{
 const x=me.xs;if(!x)return;
 const k=me.f.kind,find=(id:XiongshuiMove)=>ready.find(s=>s.id===id);
 if(k==='zaochi'){
  if((x.spear??0)>=2||x.spear&&!x.shield){const b=find('zcBolt')??find('zcSpear');if(b)return b}
  const shield=find('zcShield');
  if(!x.shield&&shield&&(foe.charged||foe.tiger==='ready'||rand()<.6))return shield;
 }
 if(k==='xiushe'){const s=foe.xsBound?find('xsSwallow')??find('xsCrush'):find('xsCoil');if(s)return s}
 if(k==='jinwu'){if(x.suns===P.jinwu.suns[stageIndex(me.f)]){const f=find('jwFall');if(f)return f}else{const r=find('jwRise');if(r&&rand()<.7)return r}}
 if(k==='fengxi'){
  if((foe.xsRend??0)>=P.fengxi.rendMax[stageIndex(me.f)]){const r=find('fxRush');if(r)return r}
  const mane=find('fxMane');if(!x.mane&&mane&&rand()<.6)return mane;
 }
 if(k==='tiangou'&&(foe.charged||foe.tiger||foe.guard||foe.dodge)){const h=find('tgHowl');if(h)return h}
 if(k==='jiuying'){const n=find('jyNine');if(n&&Math.abs((x.water??0)-(x.fire??0))>=3)return n}
 if(k==='yayu'&&isBeast(me)){const d=find('yyDevour')??find('yyMask');if(d)return d}
}
/** 约战状态条。 */
export function xiongshuiStatus(p:Pick<Side,'f'|'xs'|'xsRend'|'xsBound'|'hp'>){
 const x=p.xs,marks:string[]=[];
 if(p.xsRend)marks.push('裂甲 '+p.xsRend);
 if(p.xsBound)marks.push('缠身 '+p.xsBound);
 if(!x)return marks.join(' · ');
 switch(p.f.kind){
  case 'fengxi':marks.push(x.mane?'岩鬃 '+x.mane:x.rage?'狂奔就绪':'岩鬃已碎');break;
  case 'dafeng':marks.push('旋 '+((x.spin??0)%3+1)+'/3'+(x.furl?' · 敛翼 '+x.furl:''));break;
  case 'yayu':marks.push(isBeast(p)?'兽性':'人面');break;
  case 'zaochi':marks.push((x.shield?'雷盾 '+x.shield+' · ':'')+'矛锋 '+(x.spear??0));break;
  case 'jiuying':marks.push(heads(x)+(jiuyingBalanced(x)?' · 水火既济':' · 多数'+jiuyingMajority(x)));break;
  case 'jinwu':marks.push('悬日 '+(x.suns??0));break;
  case 'tiangou':if(x.eaten)marks.push('月食 '+x.eaten);break;
 }
 return marks.join(' · ');
}
/** 约战出招按钮上的提示。 */
export function xiongshuiHint(me:Pick<Side,'f'|'xs'|'hp'|'spd'>,foe:Pick<Side,'xsRend'|'xsBound'|'f'|'xs'|'spd'>,id:SkillId){
 const x=me.xs,marks:string[]=[];
 if(x&&isXiongshuiMove(id)&&!me.f.sheet?.[id]?.replace){
  if(id==='fxRush'&&foe.xsRend)marks.push('引爆 '+foe.xsRend+' 层 +'+pct(P.fengxi.rush*foe.xsRend)+'%');
  if(me.f.kind==='dafeng'&&id!=='dfFurl'&&((x.spin??0)+1)%3===0)marks.push('第三旋·摧屋');
  if((id==='xsCrush'||id==='xsSwallow')&&foe.xsBound)marks.push('对方缠身');
  if(me.f.kind==='yayu'&&id in P.yayu.forms)marks.push(isBeast(me)?'兽性 ×'+P.yayu.forms[id][1]:'人面');
  if((id==='zcSpear'||id==='zcBolt')&&x.spear)marks.push('矛锋 +'+pct(P.zaochi.spear*x.spear)+'% · 凿穿');
  if(id==='jyNine')marks.push('×'+(P.jiuying.nineBase+P.jiuying.nineHead*Math.max(x.water??0,x.fire??0)).toFixed(1)+'·'+jiuyingMajority(x));
  if(id==='jwStride'&&x.suns)marks.push('+'+pct(P.jinwu.stride*x.suns)+'%');
  if(id==='jwFall')marks.push('×'+(xiongshuiPower.jwFall+P.jinwu.fall*(x.suns??0)).toFixed(2));
  if(id==='tgEclipse'&&x.eaten)marks.push('月食 +'+pct(Math.min(P.tiangou.eclipseCap,x.eaten/body(me.f)*P.tiangou.eclipse))+'%');
 }
 if(foe.f.kind==='zaochi'&&foe.xs?.shield)marks.push('对方雷盾：蓄力和会心按 ×1');
 return marks.join(' · ');
}

/** 七只当首领时建议带的招（首领战框架接到 pet-raid-rules.ts raidBossKit）。天狗不当首领。 */
export const xiongshuiBossKit:Partial<Record<XiongshuiKind,{arts:string[];skills:Record<string,number>;moves:string[]}>>={
 fengxi:{arts:['budong'],skills:{budong:5},moves:['fxTusk','fxMane','fxQuake','budong']},
 dafeng:{arts:[],skills:{},moves:['dfBasic','dfFurl','dfLift','dfStorm']},
 xiushe:{arts:[],skills:{},moves:['xsFang','xsCoil','xsCrush','xsSwallow']},
 yayu:{arts:[],skills:{},moves:['yyHoof','yyMask','yyBurn','yyDevour']},
 zaochi:{arts:[],skills:{},moves:['zcChisel','zcShield','zcSpear','zcBolt']},
 jiuying:{arts:[],skills:{},moves:['jyBite','jyFrost','jyBlaze','jyNine']},
 jinwu:{arts:[],skills:{},moves:['jwBeak','jwRise','jwStride','jwFall']},
};
