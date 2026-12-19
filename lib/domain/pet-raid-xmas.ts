import {madridDateTime,madridEpoch} from '../time-planning';
import {seededRandom} from './pet-battle-rules';
import type {PetKind} from './pet-catalog';
import {seedOf,type JiuyingTune,type RaidMechKind,type RaidRole} from './pet-raid-events';

/** 霜鹿劫礼 · 七关（docs/PET_RAID.md，2026-12-19 宗主）：第三场首领战活动，存档带 event:'xmas'。
 * 凶水 · 九婴 21 小时就打完了（出手不限次、倍数叠到百倍）。这一场首领一个接一个，不按天开门，靠这几条防刷：
 * 出手要体力（攒到上限就不再涨，按小时恢复）、所有倍数合计封顶、气血按上一关出手的人数和快慢定、雪晶单场有上限。
 * 名次不发灵蛋：出手按伤害得雪晶，四只新灵宠都在活动小铺用雪晶换。这里只有纯函数和常量，服务器和手机用同一份。 */
export type XmasStage={id:string;kind:PetKind;name:string;role:RaidRole;mech:RaidMechKind;guard:number;/** 首领伤害倍数 */boost:number;/** 每位出手的道友摊到的气血 */perHead:number;/** 一场出手大约打多少伤害，雪晶按它折算 */ref:number;aoeName:string;/** 这一关的玩法，一句话 */title:string;rule:string};
export const xmasStages:readonly XmasStage[]=[
 {id:'snowpuff',kind:'snowpuff',name:'滚雪糯团',role:'守关',mech:'fengxi',guard:3,boost:1.2,perHead:80000,ref:4400,aoeName:'漫天飞雪',title:'凿冰',rule:'它裹着一身厚冰。每多一位道友出手，防御就永久降一截，人越多越好打。'},
 {id:'pinehog',kind:'pinehog',name:'缀灯松猬',role:'守关',mech:'zaochi',guard:1.5,boost:1.2,perHead:68000,ref:3600,aoeName:'彩灯乱闪',title:'彩灯明灭',rule:'灯亮时晃得睁不开眼，伤害减半；灯灭时伤害全额，但打中它会漏电反击。看准时机再出手。'},
 {id:'wolf',kind:'wolf',name:'霜月白狼',role:'守关',mech:'dafeng',guard:1.5,boost:1.2,perHead:150000,ref:8000,aoeName:'暴风雪',title:'暴风雪',rule:'每次暴风雪都打到全队，还把出手顺序吹乱，慢吞吞的灵宠也可能抢到先手。'},
 {id:'giftcoon',kind:'giftcoon',name:'窃礼灵狸',role:'守关',mech:'xiushe',guard:1.5,boost:1.2,perHead:124000,ref:6200,aoeName:'礼物乱飞',title:'偷宠',rule:'它会把你的一只灵宠装进口袋，装着时动不了。同伴打够伤害，才能把它抢回来。'},
 {id:'decoy',kind:'duck',name:'极夜驯鹿？',role:'守关',mech:'decoy',guard:1.5,boost:1.2,perHead:115000,ref:5600,aoeName:'极光……嘎？',title:'真假霜鹿',rule:'驯鹿提前现身？总觉得哪里不对劲。打倒它，看看到底是谁。'},
 {id:'polardeer',kind:'polardeer',name:'极夜驯鹿',role:'首领',mech:'horns',guard:1.5,boost:1.3,perHead:120000,ref:5000,aoeName:'极光倾泻',title:'断角 · 上',rule:'气血打掉一半断第一角，打倒断第二角。每断一角，打过它的道友都能领灵兽币。'},
 {id:'polardeer',kind:'polardeer',name:'极夜驯鹿 · 化形',role:'首领',mech:'horns',guard:1.5,boost:1.45,perHead:138000,ref:4800,aoeName:'极光倾泻',title:'断角 · 下',rule:'角又长出来了，还更亮。断第三角、第四角，把礼物全抢回来！'},
];
/** 假驯鹿没倒以前按 kind 显示，被打倒以后露出真身 */
export const xmasDecoy={kind:'polardeer' as PetKind,id:'duck',name:'密探灵鸭'} as const;
/** 雪橇：七关都打完以后，剩下的时间用体力追它。没有血条，只赚功勋、礼盒和一半雪晶 */
export const xmasSleigh={id:'dewrabbit',kind:'dewrabbit' as PetKind,name:'雪橇逃兔',role:'雪橇' as RaidRole,mech:'sun' as RaidMechKind,guard:1.5,boost:1.2,ref:5600,hp:100000000,aoeName:'甩你一脸雪'};
export const xmasLevel=100,xmasAoe=3;

/** 整场多少天：第 xmasDays 天的 21:00（马德里时间）结算，首领没打完也结算 */
export const xmasDays=8,xmasEndHour='21:00';
/** 气血按上一关出手的人数算，至少按 xmasMinHead 位；第一关还没有人数，按 xmasFirstHead 位 */
export const xmasMinHead=8,xmasFirstHead=16;
/** 一场出手所有倍数（宗主加成、伏魔丹、慈心、钟声、礼盒里的铃铛）乘起来最多几倍 */
export const xmasMaxMult=3;
/** 圣诞袜：出手满几次，发多少灵兽币 */
export const xmasSock={hits:3,coins:500} as const;
/** 每断一角，打过这一关首领的人各得多少灵兽币 */
export const xmasHornCoins=200;
/** 结算时煤最多的那一位 */
export const xmasCoalKing=300;
export const xmasDefaults={price:0} as const;
/** 规则数字沿用九婴活动的那一套（JiuyingTune），开启时写进这一场的 tune，宗主一样能改。这一场里 dailyCap 是体力上限，regrowMinutes 是多少分钟恢复一点体力；
 * 潮汐、特攻、里程碑和抽签不用 */
export const xmasTune:Partial<JiuyingTune>={fengxiPer:0.15,fengxiFloor:1.5,bindEvery:4,bindRescue:0.5,shieldMinutes:20,shieldTaken:0.5,spearCounter:0.3,
 tideMult:1,bowNeed:8,bowMinutes:10,bowMult:2,edgeMax:2,dailyCap:10,regrowMinutes:20,shareSorties:0,roundCap:20,roundHit:0.5,featCount:0,featAtk:1,featGuard:1,
 meritBase:300,meritPer:40,meritPow:0.5,dailyFull:0,dailyLate:1,milestones:[],milestoneCoins:[],stageCoins:300,stageEggs:0,lotteryMerit:0,sunLottery:0};
/** 宗主能改的几项 */
export const xmasTuneKeys=['dailyCap','regrowMinutes','bowNeed','bowMinutes','bowMult','edgeMax','fengxiPer','fengxiFloor','shieldMinutes','shieldTaken','spearCounter','bindEvery','bindRescue','roundCap','roundHit','meritBase','meritPer','meritPow','stageCoins'] as const satisfies readonly (keyof JiuyingTune)[];

const day=86400000,hour=3600000;
const dayAfter=(date:string,n:number)=>new Date(Date.parse(date+'T00:00:00Z')+n*day).toISOString().slice(0,10);
export const xmasEndAt=(start:number)=>madridEpoch(dayAfter(madridDateTime(start).slice(0,10),xmasDays)+'T'+xmasEndHour);
/** 这一关首领的气血：每位摊到的 × 上一关出手人数 × 难度（nextEase），取整到百 */
export const xmasHp=(stage:number,head:number,ease=1)=>Math.round(xmasStages[stage].perHead*Math.max(xmasMinHead,Math.min(60,Math.round(head)))*ease/100)*100;
/** 难度跟着上一关的快慢走：打得太快就加气血，打得太久就减。累计在 0.3–5 之间 */
export function nextEase(ease:number,took:number){
 const x=took<3*hour?1.8:took<6*hour?1.5:took<12*hour?1.25:took>42*hour?.5:took>28*hour?.7:1;
 return Math.round(Math.min(5,Math.max(.3,ease*x))*100)/100;
}

/** 开场每人先有几点体力：一开场就是满的，能连着打个痛快（2026-12-19 宗主：恢复太慢会让人不想玩） */
export const xmasOpenEnergy=10;
/** 体力：存下「那一刻有几点、从什么时候算起」，满了以后不再涨。没出过手的人从开场的 xmasOpenEnergy 点起算 */
export type Energy={n:number;at:number};
export function energyNow(stored:Energy|undefined,opened:number,max:number,minutes:number,now:number){
 const e=stored??{n:Math.min(max,xmasOpenEnergy),at:opened};
 const step=minutes*60000,gain=Math.max(0,Math.floor((now-e.at)/step)),n=Math.max(e.n,Math.min(max,e.n+gain));
 if(n>=max)return {n,at:now,next:null as number|null};
 const at=e.at+gain*step;return {n,at,next:at+step as number|null};
}

/** 雪晶：一场出手按伤害的平方根折算，伤害差四倍，雪晶只差一倍；单场 2–7，每天（马德里日界线）前 6 次翻倍。原来一天最多 110，当天取消（宗主）。
 * 体力恢复快，能打很多次；翻倍的前几次照顾每天只来一会儿的人，一直刷的人由体力拦着 */
export const flakeRule={per:4,min:2,max:7,/** 每天前几次翻倍 */first:6,firstMult:2,/** 追雪橇减半 */sleigh:.5,/** 一关打倒，出过手的人各得 */down:20} as const;
export function flakesOf(dealt:number,ref:number,sleigh=false,first=false){
 if(dealt<=0)return 0;
 const n=Math.max(flakeRule.min,Math.min(flakeRule.max,flakeRule.per*Math.sqrt(dealt/ref)));
 return Math.max(1,Math.round(n*(sleigh?flakeRule.sleigh:1)*(first?flakeRule.firstMult:1)));
}

/** 协力小游戏（挂灯、抓小贼）按时段开，不用每晚都来（2026-12-19 宗主）：活动第几天（开启那天是 0）、几点到几点（马德里时间）。
 * 九婴那次晚上 8 点到 12 点人最齐（每小时 13–16 人）。首领和出手不受影响。 */
export const coopRule={days:[0,2,4,5,7],from:20,to:24} as const;
export type CoopWindow={from:number;to:number};
export function coopWindows(start:number,endAt:number):CoopWindow[]{
 const date=madridDateTime(start).slice(0,10);
 return coopRule.days.map(n=>({from:madridEpoch(dayAfter(date,n)+`T${coopRule.from}:00`),to:Math.min(endAt,madridEpoch(dayAfter(date,n+1)+'T00:00'))})).filter(w=>w.to>start&&w.from<endAt);
}
/** 这一刻开着的那一次，和下一次 */
export const coopAt=(list:readonly CoopWindow[],now:number)=>({open:list.find(w=>now>=w.from&&now<w.to)??null,next:list.find(w=>w.from>now)??null});
/** 点灯：全宗给圣诞树挂灯，灯够一档首领就弱一截。每人隔 cool 才能再挂，一次开放最多 perDay 盏；换一关重新点。need 是「每位应到的人几盏」 */
export const treeRule={cool:40*60000,perDay:4,flakes:2,guard:.3,
 tiers:[{need:1,name:'一层亮',effect:'首领护体被晃散，防御 −0.3'},{need:2,name:'两层亮',cut:.08,effect:'首领气血削掉 8%'},{need:3,name:'满树亮',cut:.1,effect:'首领气血再削掉 10%'}]} as const;
export const treeNeed=(tier:number,head:number)=>Math.max(tier+2,Math.ceil(treeRule.tiers[tier].need*Math.max(xmasMinHead,head)));
/** 削气血最多削到还剩这么多，最后一下留给出手的人 */
export const treeFloor=.05;

/** 抓礼物小贼：六个藏身处，每次开放一人找一次；找错的地方大家都看得见，下一位就少一个。找到了，这一轮找过的人都有份，树上多挂几盏灯，小贼换个地方再藏 */
export const thiefSpots=['烟囱里','雪堆后','圣诞树上','礼物堆里','雪橇底下','门廊灯下'] as const;
export const thiefRule={search:2,share:5,finder:5,lamps:3} as const;
export const thiefAt=(seed:number,round:number)=>Math.floor(seededRandom(seedOf(seed,'thief:'+round))()*thiefSpots.length);

/** 活动小铺：只收雪晶。定价按大家 12 月 19 日的真实队伍模拟（中等队伍整场约得多少）：每天 20 次以上约 990，每天 10–12 次约 670，每天 5–6 次约 480，
 * 每天 2–3 次约 295，隔天打 5 次约 270；强队再多一成左右、弱队少两到三成。四只一套正好 1000，天天多来的能集齐，偶尔来的稳拿一只。
 * 灵蛋每种每人一颗；活动结束以后再开 xmasShopDays 天 */
export const xmasShopDays=3;
/** 道具（2026-12-19 宗主：小铺东西再多一点）：按现价折算，一个雪晶大约抵 6–6.5 灵兽币，比换灵兽币的 5 略划算，所以都限量。
 * 道具全部换满要 288 雪晶，还是灵蛋优先；剩下的零头也总有东西能换 */
export type XmasGood='wisdom'|'break'|'quicken'|'peach'|'pill'|'fruit';
export type XmasItem={id:string;name:string;price:number;limit:number;kind?:PetKind;coins?:number;balls?:number;/** 放进储物戒的道具 */good?:XmasGood;n?:number;note:string};
export const xmasShop:readonly XmasItem[]=[
 {id:'egg-snowpuff',kind:'snowpuff',name:'滚雪糯团灵蛋',price:140,limit:1,note:'水 · SR · 又厚又稳'},
 {id:'egg-pinehog',kind:'pinehog',name:'缀灯松猬灵蛋',price:140,limit:1,note:'雷 · SR · 会漏电'},
 {id:'egg-giftcoon',kind:'giftcoon',name:'窃礼灵狸灵蛋',price:280,limit:1,note:'风 · SSR · 又快又滑'},
 {id:'egg-polardeer',kind:'polardeer',name:'极夜驯鹿灵蛋',price:440,limit:1,note:'雪 · SP · 会扔雪球、拆礼盒、开雪橇'},
 {id:'wisdom',good:'wisdom',n:3,name:'悟道丹 ×3',price:14,limit:5,note:'修炼技能、学秘术'},
 {id:'break',good:'break',n:1,name:'破境丹',price:25,limit:2,note:'灵宠马上长大一阶'},
 {id:'quicken',good:'quicken',n:1,name:'催灵火',price:8,limit:4,note:'巢里的灵蛋马上孵好'},
 {id:'peach',good:'peach',n:2,name:'蟠桃 ×2',price:16,limit:5,note:'每个加 60 亲密'},
 {id:'pill',good:'pill',n:1,name:'化形丹',price:8,limit:2,note:'成年灵宠化形用'},
 {id:'fruit',good:'fruit',n:10,name:'灵果 ×10',price:8,limit:5,note:'加亲密、回气血'},
 {id:'coins',coins:100,name:'100 灵兽币',price:20,limit:10,note:'用不完的雪晶换这个'},
 {id:'ball',balls:1,name:'一个雪球',price:5,limit:10,note:'砸谁谁顶雪帽'},
];

/** 每天（马德里日界线）前几次出手有礼盒；出手次数多，不封顶灵兽币会发太多 */
export const giftPerDay=10;
/** 礼盒：出手打完掉一个（打到了首领才有），抽什么由这一场的种子和出手编号决定，重算结果一样。w 是权重 */
export type GiftKind='coins'|'fruit'|'ball'|'bell'|'coal';
export type Gift={kind:GiftKind;n:number};
export const giftTable:readonly (Gift&{w:number})[]=[
 {kind:'coins',n:20,w:28},{kind:'coins',n:50,w:12},{kind:'coins',n:200,w:2},{kind:'fruit',n:2,w:18},
 {kind:'ball',n:1,w:22},{kind:'bell',n:1,w:10},{kind:'coal',n:1,w:8},
];
/** 攒够几块煤换多少灵兽币（圣诞老人心软了） */
export const coalSwap={need:3,coins:100} as const;
/** 铃铛：下一场出手的倍数 */
export const bellMult=1.5;
export function giftOf(seed:number,goId:string):Gift{
 const total=giftTable.reduce((n,x)=>n+x.w,0);let roll=seededRandom(seedOf(seed,'gift:'+goId))()*total;
 for(const {w,...g} of giftTable){if(roll<w)return g;roll-=w}
 return {kind:'ball',n:1};
}
export const giftName=(g:Gift)=>g.kind==='coins'?`${g.n} 灵兽币`:g.kind==='fruit'?`${g.n} 个灵果`:g.kind==='ball'?'一个雪球':g.kind==='bell'?`铃铛（下一场伤害 ×${bellMult}）`:'一块煤';
/** 每人的账：开了几个礼盒、煤、雪球、铃铛、最近一个开出什么；雪晶的余额和累计、今天靠出手得了多少、小铺换过什么 */
export type XmasBag={boxes:number;coal:number;balls:number;bells:number;last?:Gift&{at:number;swap?:true};flakes:number;earned:number;day?:{day:string;n:number;/** 今天打了几次（前 flakeRule.first 次雪晶翻倍） */k?:number};bought?:Record<string,number>};
export type XmasState={/** 每一关首领按多少人、多大难度算的气血 */stages:{head:number;ease:number}[];bags:Record<string,XmasBag>;/** 圣诞袜领过的人 */socks:Record<string,true>;/** 每人的体力 */energy:Record<string,Energy>;
 /** 这一关的圣诞树：挂了几盏、亮到第几档 */tree:{lamps:number;tier:number};/** 每人今天挂了几盏、最近一盏什么时候 */lit:Record<string,{day:string;n:number;at:number}>;
 /** 抓小贼：第几轮、找错的地方、这一轮找过的人 */thief:{round:number;out:number[];by:string[];/** 最近一次抓到 */last?:{at:number;by:string;spot:number;n:number}};/** 每人最近哪一天找过、找的哪里 */sought:Record<string,{day:string;spot:number;hit:boolean}>;
 /** 身上挂着雪球的人：谁砸的、什么时候；下一次出手时顶着雪帽上场，然后清掉 */snow:Record<string,{by:string;at:number}>;
 /** 最近的雪球 */throws:{at:number;by:string;to:string}[];/** 断角记录 */horns:{n:number;at:number;by:string;players:string[]}[];/** 结算：煤最多的人 */coalKing?:{playerId:string;coal:number}};
export const emptyXmas=():XmasState=>({stages:[{head:xmasFirstHead,ease:1}],bags:{},socks:{},energy:{},tree:{lamps:0,tier:0},lit:{},thief:{round:0,out:[],by:[]},sought:{},snow:{},throws:[],horns:[]});
export const emptyBag=():XmasBag=>({boxes:0,coal:0,balls:0,bells:0,flakes:0,earned:0});
/** 断的是第几角：第六关是一、二，第七关是三、四 */
export const hornNo=(stage:number,half:boolean)=>(stage-5)*2+(half?1:2);
