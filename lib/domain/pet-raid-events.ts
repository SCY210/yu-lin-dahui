import {petGrade,petGrades,type PetKind} from './pet-catalog';
import {counters,edgeFactor,elementsOf,seededRandom,type Element,type FightStage} from './pet-battle-rules';
import {duelElementEdge} from './pet-duel-rules';
import {madridDateTime} from '../time-planning';

/** 首领战的活动（docs/PET_RAID.md，2026-12-15 宗主）：原来只有昆仑一场（白泽降临），现在宗主开启时选活动。
 * 昆仑照旧（lib/domain/pet-raid.ts 的 raidCast、raidDefaults，存档没有 event）；凶水 · 九婴是第二场，存档带 event:'jiuying'。
 * 这里只放纯函数和常量：服务器（pet-raid.ts）、战斗（pet-raid-rules.ts）和手机页面用同一份，算出一样的结果。 */
export const raidEventIds=['kunlun','jiuying','xmas'] as const;
export type RaidEventId=typeof raidEventIds[number];
export type RaidRole='护法'|'首领'|'五害'|'射日'|'守关'|'雪橇';
/** decoy 是假霜鹿（吃控制，露馅的破绽），horns 是极夜驯鹿断角（不吃控制）；战斗里没有别的特殊招（pet-raid-xmas.ts） */
export type RaidMechKind='fengxi'|'dafeng'|'xiushe'|'yayu'|'zaochi'|'jiuying'|'sun'|'decoy'|'horns';
export const raidEvents:Record<RaidEventId,{name:string;title:string}>={
 kunlun:{name:'昆仑',title:'白泽降临 · 昆仑首领战'},
 jiuying:{name:'凶水 · 九婴',title:'凶水 · 九婴'},
 xmas:{name:'霜鹿劫礼',title:'霜鹿劫礼 · 圣诞首领战'},
};
/** 按功勋排名、有机制和大招的活动：凶水 · 九婴和霜鹿劫礼（昆仑按伤害排名） */
export const meritEvent=(r:{event?:string})=>r.event==='jiuying'||r.event==='xmas';

/** 占位灵宠（2026-12-15）：八只凶水灵宠进图鉴以前，首领和奖励的灵蛋用现有灵宠代替。现在八只都在 pet-catalog.ts 里，
 * 不再占位；以后的活动要占位时照样写在这里，别处都经过 jiuyingKind。已经开打的一场照开打时存下的首领打完。 */
export const jiuyingStandIns:Readonly<Record<string,PetKind>>={};
export const jiuyingKind=(id:string)=>(jiuyingStandIns[id]??id) as PetKind;

/** 九婴活动的关卡：五害依次出场，再是九婴；九婴倒下后开启隐藏关「射日」（金乌，没有血条，比伤害打到活动结束）。都是 Lv.100。 */
export type JiuyingStage={id:string;name:string;role:RaidRole;mech:RaidMechKind;level:number;boost:number;guard:number;/** 默认气血（射日没有） */hp?:number;aoe?:number;aoeName?:string};
export const jiuyingStages:readonly JiuyingStage[]=[
 {id:'fengxi',name:'封豨',role:'五害',mech:'fengxi',level:100,boost:1,guard:4,hp:650000,aoe:4,aoeName:'山崩冲撞'},
 {id:'dafeng',name:'大风',role:'五害',mech:'dafeng',level:100,boost:1,guard:1,hp:500000,aoe:3,aoeName:'摧屋狂风'},
 {id:'xiushe',name:'修蛇',role:'五害',mech:'xiushe',level:100,boost:1,guard:1.2,hp:1150000,aoe:4,aoeName:'巨尾横扫'},
 {id:'yayu',name:'猰貐',role:'五害',mech:'yayu',level:100,boost:1.05,guard:1.5,hp:2400000,aoe:4,aoeName:'烈焰践踏'},
 {id:'zaochi',name:'凿齿',role:'五害',mech:'zaochi',level:100,boost:1.05,guard:1.5,hp:1200000,aoe:4,aoeName:'雷霆震地'},
 {id:'jiuying',name:'九婴',role:'首领',mech:'jiuying',level:100,boost:1.25,guard:2,hp:4500000,aoe:3,aoeName:'九首吐息'},
 {id:'jinwu',name:'金乌',role:'射日',mech:'sun',level:100,boost:1.25,guard:1,aoe:3,aoeName:'金乌焚天'},
];
export const jiuyingLeadIndex=jiuyingStages.findIndex(x=>x.role==='首领');
/** 开启时的默认气血在各关的 hp：按八只凶水灵宠的真实数值和线上练度模拟（2026-12-15），冷淡出手量约 150 次/天时五害各约大半天、
 * 九婴约 2.5 天；各关难度不同，所以气血不一样。射日没有血条，金乌用一个打不完的气血（sunHp），伤害照算，气血不扣。
 * 宗主开启时可以改九婴的气血（以前的表单还能把五害统一改成 guardianHp），开打以后每一关都能实时调。 */
export const jiuyingDefaults={price:5,bossHp:4500000,sunHp:100000000,days:7} as const;

/** 九婴活动的规则数字（宗主可以改，petRaidEdit 的 tune；没改过就是这些）。 */
export type JiuyingTune={
 /** 封豨破甲：每多一个出过手的人，防御倍数降这么多，最低 fengxiFloor */fengxiPer:number;fengxiFloor:number;
 /** 修蛇：每 bindEvery 招缠住一只灵宠；同伴打修蛇累计到被缠那只气血上限的 bindRescue 倍就救出来 */bindEvery:number;bindRescue:number;
 /** 猰貐：首领的招式按打掉灵宠气血的 drain 回血；气血不到 frenzyAt 进入噬人，它的伤害 ×frenzyHit，挨打 ×frenzyTaken */drain:number;frenzyAt:number;frenzyHit:number;frenzyTaken:number;
 /** 凿齿：举盾、挺矛各 shieldMinutes 分钟轮换（从凿齿出场算起，先举盾）；举盾时灵宠伤害 ×shieldTaken，挺矛时每次打中按伤害的 spearCounter 反击 */shieldMinutes:number;shieldTaken:number;spearCounter:number;
 /** 九婴：全宗 regrowMinutes 分钟没人斩下新头，就长回一个头（回一段血） */regrowMinutes:number;
 /** 凶水潮汐：每小时换一次弱点属性，那一系的招式伤害 ×tideMult */tideMult:number;
 /** 羿弓：蓄力期间 bowNeed 位不同的球友出过手就蓄满，之后 bowMinutes 分钟开打的每一场伤害 ×bowMult */bowNeed:number;bowMinutes:number;bowMult:number;
 /** 逆势加成最高几倍 */edgeMax:number;
 /** 每人每天最多出手几次（2026-12-15 宗主可调），0 是不限 */dailyCap:number;
 /** 出手次数和斗法的出征次数共用（2026-12-15 宗主可开关）：1 开，0 关 */shareSorties:number;
 /** 每几回合首领放一次大招（2026-12-15 宗主） */roundCap:number;/** 大招打掉每只灵宠当前气血的几成 */roundHit:number;
 /** 特攻（2026-12-15 宗主，当天改成每小时换）：每小时（马德里时间整点）抽 featCount 种灵宠，带它们出战的那只攻击 ×featAtk、防御 ×featGuard */featCount:number;featAtk:number;featGuard:number;
 /** 功勋 = meritBase + meritPer×(加成后伤害)^meritPow；每人每天前 dailyFull 次全额，之后 ×dailyLate */meritBase:number;meritPer:number;/** 伤害的几次方（2026-12-15 宗主可调）：0.5 是开根号，越大越看重伤害，1 就是按伤害 */meritPow:number;dailyFull:number;dailyLate:number;
 /** 功勋里程碑和各自的灵兽币；第一个里程碑另发天狗灵蛋 */milestones:number[];milestoneCoins:number[];
 /** 阶段奖励：每倒下一害（含九婴），这一关出过手的人各 stageCoins 灵兽币；每一害的灵蛋 stageEggs 颗，按这一关出手次数加权抽签 */stageCoins:number;stageEggs:number;
 /** 九婴灵蛋的第二颗：在功勋达到 lotteryMerit 的人里抽（不含已经拿到九婴灵蛋的）；金乌灵蛋：射日伤害第 1 名一颗，再在其余射日出过手的人里抽 sunLottery 颗 */lotteryMerit:number;sunLottery:number;
};
export const jiuyingTuneDefaults:Readonly<JiuyingTune>={fengxiPer:0.1,fengxiFloor:1,bindEvery:4,bindRescue:0.5,drain:0.3,frenzyAt:0.5,frenzyHit:1.5,frenzyTaken:1.3,
 shieldMinutes:20,shieldTaken:0.3,spearCounter:0.3,regrowMinutes:30,tideMult:1.5,bowNeed:8,bowMinutes:10,bowMult:2,edgeMax:3,dailyCap:0,shareSorties:0,roundCap:20,roundHit:0.5,featCount:3,featAtk:1.5,featGuard:1.5,
 meritBase:500,meritPer:40,meritPow:0.5,dailyFull:8,dailyLate:0.5,milestones:[1000,5000,20000],milestoneCoins:[200,500,1000],stageCoins:300,stageEggs:2,lotteryMerit:5000,sunLottery:1};
export const tuneOf=(r:{tune?:Partial<JiuyingTune>}):JiuyingTune=>({...jiuyingTuneDefaults,...r.tune});

/** 一场出手开打时首领身上带的机制（存在这一场的首领上，回放照这一场来；数字开打时抄进来，之后宗主改了也不变）。 */
export type RaidMech={kind:RaidMechKind;/** 凶水潮汐：这一场的弱点属性和倍数 */tide?:Element;tideMult?:number;
 bindEvery?:number;bindRescue?:number;drain?:number;frenzyAt?:number;frenzyHit?:number;frenzyTaken?:number;
 phase?:'shield'|'spear';shieldTaken?:number;spearCounter?:number;/** 九婴每个头是水还是火，从外往里斩 */heads?:HeadElement[];
 /** 不吃控制（九婴、金乌，2026-12-15 宗主）：冰封、麻痹、声东击西对它无效，也不受五行克制（首领上带 noElement）。存在这一场上，之前开打的场次照旧 */steady?:true};
export type HeadElement='水'|'火';

const hour=3600000,minute=60000;
const mix=(seed:number,k:number)=>{let x=(seed^Math.imul(k+1,0x9e3779b1))>>>0;x=Math.imul(x^(x>>>16),0x85ebca6b)>>>0;x=Math.imul(x^(x>>>13),0xc2b2ae35)>>>0;return (x^(x>>>16))>>>0};
/** 从字符串得一个种子（抽签按用途分开，互不影响） */
export function seedOf(seed:number,tag:string){let h=0x811c9dc5^seed;for(const c of tag){h^=c.charCodeAt(0);h=Math.imul(h,0x01000193)>>>0}return h>>>0}

/** 凶水潮汐：从活动开始起每小时换一次弱点属性，和上一小时不同；按存下的种子推出来，手机和服务器一样。 */
export const tideElements:readonly Element[]=['水','火','风','土','雷'];
export function tideAt(seed:number,start:number,t:number){
 const h=Math.max(0,Math.floor((t-start)/hour));let i=seed%tideElements.length;
 for(let k=1;k<=h;k++)i=(i+1+mix(seed,k)%(tideElements.length-1))%tideElements.length;
 return {element:tideElements[i],next:start+(h+1)*hour};
}
/** 凿齿从出场起举盾、挺矛轮换，各 minutes 分钟，先举盾 */
export function zaochiPhase(stageStart:number,t:number,minutes:number){
 const len=Math.max(1,minutes)*minute,k=Math.max(0,Math.floor((t-stageStart)/len));
 return {phase:(k%2===0?'shield':'spear') as 'shield'|'spear',next:stageStart+(k+1)*len};
}
/** 九婴九首：血条分九段，一段一个头；还剩几个头看气血落在第几段 */
export const jiuyingHeadCount=9;
export const headsOf=(hp:number,max:number)=>hp<=0?0:Math.min(jiuyingHeadCount,Math.ceil(hp*jiuyingHeadCount/max-1e-9));
export const headSegment=(max:number)=>Math.ceil(max/jiuyingHeadCount);
/** 九个头各是水还是火（五比四，哪系多、怎么排按种子） */
export function jiuyingHeads(seed:number):HeadElement[]{
 // 总是五水四火（2026-12-15）：和九婴模型的九个头（五个水首、四个火首）对得上；斩首的先后按种子打乱
 const rand=seededRandom(seedOf(seed,'heads'));
 const xs:HeadElement[]=[...Array(5).fill('水'),...Array(4).fill('火')];
 for(let i=xs.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[xs[i],xs[j]]=[xs[j],xs[i]]}
 return xs;
}
/** 吐息用剩下的头里占多数的那一系；一样多时看最外面那个头（下一个要被斩的） */
export function breathOf(heads:readonly HeadElement[],alive:number):HeadElement{
 const left=heads.slice(0,Math.max(1,alive)),w=left.filter(x=>x==='水').length,f=left.length-w;
 return w>f?'水':f>w?'火':left[left.length-1];
}
/** 吐息打一只灵宠的五行倍数（和约战的克制倍数一样，按灵宠自己的属性） */
export function breathEdge(el:Element,kind:PetKind,bv:number){
 const ys=elementsOf(kind,bv);let n=ys.reduce((n,y)=>n+(counters(el,y,bv)?1:counters(y,el,bv)?-1:0),0);if(ys.includes(el))n=Math.min(n,0);
 return edgeFactor(n,duelElementEdge);
}
/** 九婴长头（2026-12-15）：从 mark（最近一次斩头、长头或九婴出场）起每 every 分钟查一次，气血不满就长回一段；返回推进到 until 的结果 */
export function regrowUntil(hp:number,max:number,mark:number,until:number,minutes:number){
 const every=Math.max(1,minutes)*minute,seg=headSegment(max);let grew=0;
 while(mark+every<=until){mark+=every;if(hp<max){hp=Math.min(max,hp+seg);grew++}}
 return {hp,mark,grew};
}

/** 本队强度（逆势加成用）：每只灵宠 等级 × 形态系数（幼崽 0.6、成年 1、化形 1.4，和气血上限同比例）× 品级系数（白 1 起每高一品 ×1.2），全队加起来。
 * 加起来而不是平均：多派灵宠强度就高，少派换不来更高的加成；派几只弱的凑数也拉不低。 */
export const powerStage:Record<FightStage,number>={baby:0.6,adult:1,ascend:1.4};
export function petPower(f:{kind:string;stage:FightStage;level:number}){
 const g=petGrades.indexOf(petGrade[f.kind as PetKind]??'白');
 return Math.max(1,f.level)*powerStage[f.stage]*1.2**Math.max(0,g);
}
export const teamPower=(team:readonly {kind:string;stage:FightStage;level:number}[])=>Math.round(team.reduce((n,f)=>n+petPower(f),0)*10)/10;
/** 道友的实力（羿之慈心用，2026-12-15 宗主：只带一只灵宠就被当成弱队、蹭到加持）：自己最强 rosterSize 只灵宠的强度之和，不看这一次带了几只 */
export const rosterSize=6;
export const rosterPower=(pets:readonly {kind:string;stage:FightStage;level:number}[])=>teamPower([...pets].sort((a,b)=>petPower(b)-petPower(a)).slice(0,rosterSize));
export function median(xs:readonly number[]){const ys=[...xs].sort((a,b)=>a-b),m=ys.length>>1;return !ys.length?0:ys.length%2?ys[m]:(ys[m-1]+ys[m])/2}
/** 逆势加成：全宗已参战队伍（每人最近一队，不含自己）强度的中位数 ÷ 本队强度，1–edgeMax 倍，按一位小数；没人参战过是 1 */
/** 羿之慈心按功勋名次（2026-12-15 宗主：第 1 名没有，从第 2 名起有，越往后越高，最后一名 edgeMax 倍，人人都有体验感）。
 * rank 是自己的名次，last 是最后一名的名次（还没上榜的排在最后一名之后）；按两位小数，第 2 名起至少 1.01。 */
export function edgeByRank(rank:number,last:number,edgeMax:number){
 if(rank<=1||last<=1||edgeMax<=1)return 1;
 const x=1+(edgeMax-1)*Math.min(1,(rank-1)/(last-1));
 return Math.min(edgeMax,Math.max(1.01,Math.round(x*100)/100));
}
export function edgeOf(mine:number,others:readonly number[],edgeMax:number){
 if(!others.length||mine<=0)return 1;
 return Math.min(edgeMax,Math.max(1,Math.round(median(others)/mine*10)/10));
}
/** 功勋：每次出手保底 meritBase，加 meritPer×(加成后伤害)^meritPow（默认 0.5 即 √）；当天第 dailyFull 次以后 ×dailyLate */
export const meritOf=(dealt:number,full:boolean,t:Pick<JiuyingTune,'meritBase'|'meritPer'|'dailyLate'>&{meritPow?:number})=>Math.round((t.meritBase+t.meritPer*Math.max(0,dealt)**(t.meritPow??0.5))*(full?1:t.dailyLate));
/** 「一天」按项目统一的马德里当地日界线（lib/time-planning.ts，山海试炼、扶持也是） */
export const raidDay=(t:number)=>madridDateTime(t).slice(0,10);
/** 特攻换人的那一个小时（马德里时间，如 2026-12-15T13；2026-12-15 宗主：每日特攻改成每小时） */
export const raidHour=(t:number)=>madridDateTime(t).slice(0,13);

/** 特攻：这一小时（键是 raidHour）从 pool（宗里有人孵出来的种类）里等概率抽 count 种，同一场同一小时结果不变 */
export const featuredDraw=(seed:number,day:string,pool:readonly string[],count:number)=>weightedDraw(pool.map(id=>({id,w:1})),count,seedOf(seed,'feat:'+day));

/** 加权抽签，不放回：按编号排好再抽，同样的种子同样的结果 */
export function weightedDraw(entries:readonly {id:string;w:number}[],count:number,seed:number){
 const rand=seededRandom(seed),pool=entries.filter(x=>x.w>0).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),won:string[]=[];
 while(won.length<count&&pool.length){
  const total=pool.reduce((n,x)=>n+x.w,0);let roll=rand()*total,i=0;
  while(i<pool.length-1&&roll>=pool[i].w){roll-=pool[i].w;i++}
  won.push(pool[i].id);pool.splice(i,1);
 }
 return won;
}

/** 第 i 关从什么时候开始：第一关是活动开始，之后是上一关首领倒下那一刻（凿齿的姿态、九婴的长头都从这里算） */
export const stageStartOf=(r:{at:number;bosses:readonly {downAt?:number}[]},i:number)=>i<=0?r.at:r.bosses[i-1]?.downAt??r.at;
/** 九婴活动按时间变的（实时条件读取的边界，lib/club-read-cache.ts）：结束时间、潮汐换属性、羿弓窗口结束、凿齿换姿态（九婴不再长头，2026-12-15） */
export function raidClockAt(r:{at:number;endAt:number;stage:number;event?:string;seed?:number;wonAt?:number;stoppedAt?:number;tune?:Partial<JiuyingTune>;
 bosses:readonly {mech?:string;downAt?:number;hp:number;max:number}[];bow?:{fired:readonly {until:number}[]};jy?:{mark:number}},now:number):number[]{
 if(!meritEvent(r)||r.wonAt||r.stoppedAt!==undefined)return [];
 const t=tuneOf(r),b=r.bosses[r.stage],out=[r.endAt];
 // 霜鹿劫礼没有潮汐；体力、挂灯的冷却页面自己按时刻算，不经过服务器
 if(r.event!=='xmas')out.push(tideAt(r.seed??0,r.at,now).next);
 const bow=r.bow?.fired[r.bow.fired.length-1];if(bow)out.push(bow.until);
 if(b?.mech==='zaochi')out.push(zaochiPhase(stageStartOf(r,r.stage),now,t.shieldMinutes).next);
 return out;
}
