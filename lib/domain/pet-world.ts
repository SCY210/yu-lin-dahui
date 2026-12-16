/** 灵兽世界 (docs/PET_WORLD.md)：横屏的 3D 小山谷，种灵田、采集、探索、炼丹和四个小游戏。这里只放页面和服务器共用的名字、
 * 地图、规则和视图类型，不引用斗法等大模块；服务器上的动作在 lib/domain/pet-world-play.ts。
 * 三条底线：世界里不产灵兽币；灵兽币只能买普通种子、扩灵田和摆件；走路和小游戏都在手机上算，只有有结果的动作才发请求。 */
import {z} from 'zod';

/* ---------- 物品 ---------- */
export type Element='火'|'水'|'风'|'土'|'雷';
export type CropId='zhuyan'|'bibo'|'qinglan'|'jinsui'|'zidian'|'tongxin'|'chizhi'|'huanhun'|'wudao'|'yuehua';
export type MaterialId='fish'|'goldfish'|'dust'|'rainbow'|'stone'|'iron';
export type ItemId=CropId|MaterialId;
/** 背包里的东西：作物和材料按自己的名字存，种子在前面加 `s:` */
export type BagKey=ItemId|`s:${CropId}`;
const hour=3600000;
export type Crop={name:string;kind:'fruit'|'herb';/** 种子价钱；没有就是不卖，只能探索和小游戏得 */price?:number;grow:number;/** 一块地收几个 */yield:number;element?:Element;/** 喂灵宠加的亲密 */affinity?:number;rare?:true;color:number};
export const crops:Record<CropId,Crop>={
 zhuyan:{name:'朱焰果',kind:'fruit',price:6,grow:4*hour,yield:2,element:'火',affinity:8,color:0xe2553a},
 bibo:{name:'碧波莲子',kind:'fruit',price:6,grow:4*hour,yield:2,element:'水',affinity:8,color:0x4aa3d8},
 qinglan:{name:'青岚果',kind:'fruit',price:6,grow:4*hour,yield:2,element:'风',affinity:8,color:0x62c08a},
 jinsui:{name:'金穗果',kind:'fruit',price:6,grow:4*hour,yield:2,element:'土',affinity:8,color:0xd9a63c},
 zidian:{name:'紫电莓',kind:'fruit',price:6,grow:4*hour,yield:2,element:'雷',affinity:8,color:0x9a6ad8},
 tongxin:{name:'同心果',kind:'fruit',grow:24*hour,yield:1,affinity:40,rare:true,color:0xf08fb0},
 chizhi:{name:'赤芝',kind:'herb',price:4,grow:3*hour,yield:2,color:0xc9482f},
 huanhun:{name:'还魂草',kind:'herb',price:8,grow:8*hour,yield:2,color:0x6fd0b0},
 wudao:{name:'悟道花',kind:'herb',price:8,grow:6*hour,yield:2,color:0xe8c8f0},
 yuehua:{name:'月华草',kind:'herb',grow:12*hour,yield:1,rare:true,color:0xcfe4ff},
};
export const cropIds=Object.keys(crops) as CropId[];
export const sellSeeds=cropIds.filter(c=>crops[c].price!==undefined);
export const materials:Record<MaterialId,{name:string;rare?:true;from:string}>={
 fish:{name:'灵鱼',from:'灵泉垂钓'},goldfish:{name:'金鳞鱼',rare:true,from:'灵泉垂钓'},
 dust:{name:'蝶粉',from:'捕灵蝶'},rainbow:{name:'七彩蝶粉',rare:true,from:'捕灵蝶'},
 stone:{name:'灵石',from:'古洞挖宝'},iron:{name:'玄铁',rare:true,from:'古洞挖宝'},
};
export const materialIds=Object.keys(materials) as MaterialId[];
export const bagCap=99;
export const seedKey=(c:CropId)=>('s:'+c) as BagKey;
export const isSeed=(k:string):k is `s:${CropId}`=>k.startsWith('s:')&&k.slice(2) in crops;
export const itemName=(k:string)=>isSeed(k)?crops[k.slice(2) as CropId].name+'种子':k in crops?crops[k as CropId].name:k in materials?materials[k as MaterialId].name:k==='pass'?'雾谷路引':k;
export const gainsText=(g:Record<string,number>|undefined)=>Object.entries(g??{}).filter(([,n])=>n>0).map(([k,n])=>`${itemName(k)} ×${n}`).join('、');
/** 喂灵宠：自己五行的果子 ×1.5（双系看任一系，圣灵和全系都算），同心果不分五行，都是 ×1 */
export const favourite=1.5;
export const fruitAffinity=(crop:CropId,elements:readonly string[])=>{
 const c=crops[crop];if(!c.affinity)return 0;
 return Math.round(c.affinity*(c.element&&(elements.includes(c.element)||elements.includes('圣灵')||elements.includes('全'))?favourite:1));
};

/* ---------- 灵田 ---------- */
export const plotsStart=6,plotsMax=12,waterCut=.25;
export type Plot={crop:CropId;at:number;/** 熟的时刻；浇过水会提前 */ready:number;watered?:true};

/* ---------- 炼丹 ---------- */
export type PillId='heal'|'revive'|'wisdom'|'regen'|'raid';
export const pills:Record<PillId,{name:string;recipe:Partial<Record<ItemId,number>>;use:string}>={
 heal:{name:'回春丹',recipe:{chizhi:2,fish:1},use:'回一半气血，存进储物戒'},
 revive:{name:'还魂丹',recipe:{huanhun:2,fish:1,stone:1},use:'气血回满、治好重伤，存进储物戒'},
 wisdom:{name:'悟道丹',recipe:{wudao:1,dust:2},use:'修炼技能用，存进储物戒'},
 regen:{name:'回元丹',recipe:{yuehua:1,chizhi:2},use:'存入储物戒，服后气血恢复 ×2，1 小时'},
 raid:{name:'伏魔丹',recipe:{yuehua:1,goldfish:1,iron:1},use:'存入储物戒，服后首领战伤害 ×2，1 小时'},
};
export const pillIds=Object.keys(pills) as PillId[];

/* ---------- 摆件 ---------- */
export type DecoId='lantern'|'chime'|'fence'|'pond'|'pavilion'|'statue';
export const decos:Record<DecoId,{name:string;price:number;x:number;y:number}>={
 lantern:{name:'石灯',price:200,x:46,y:15.6},chime:{name:'风铃',price:300,x:58.4,y:23},fence:{name:'竹篱',price:400,x:51.5,y:26.6},
 pond:{name:'锦鲤池',price:800,x:57.6,y:26.4},pavilion:{name:'小亭',price:2000,x:46.4,y:25.6},statue:{name:'灵玉雕像',price:5000,x:51.5,y:14.9},
};
export const decoIds=Object.keys(decos) as DecoId[];

/* ---------- 小游戏 ---------- */
export type GameId='fish'|'herb'|'bug'|'dig';
export type ZoneId='village'|'farm'|'spring'|'bamboo'|'flower'|'cave'|'mist';
/** max：最多能打到几分；minMs：一局最少要这么久；tiers：三档奖励的分数线。超出范围的结算直接拒绝。 */
export const games:Record<GameId,{name:string;zone:ZoneId;max:number;minMs:number;tiers:[number,number,number];how:string;hint:string}>={
 fish:{name:'灵泉垂钓',zone:'spring',max:100,minMs:5000,tiers:[30,55,80],how:'浮漂下沉时马上点一下，再按住让鱼停在绿区里。',hint:'浮漂一沉就点；之后按住往上、松开往下，让鱼留在绿区。'},
 herb:{name:'竹林采药',zone:'bamboo',max:60,minMs:25000,tiers:[8,18,30],how:'30 秒里点亮起来的药草，别点紫色的毒草。',hint:'绿的是药草，点一下 +1；紫的是毒草，点到 −2。'},
 bug:{name:'捕灵蝶',zone:'flower',max:80,minMs:25000,tiers:[10,22,36],how:'30 秒里手指划过去兜住灵蝶，彩蝶分高。',hint:'手指（或鼠标）划过灵蝶就兜住：白蝶 +1，彩蝶 +3。'},
 dig:{name:'古洞挖宝',zone:'cave',max:10,minMs:2000,tiers:[2,4,7],how:'8×8 的格子里挖宝，数字是周围八格里有几块宝；挖到塌方就结束。',hint:'数字是周围八格里宝物的块数。挖到塌方就结束，见好可以收工。'},
};
export const gameIds=Object.keys(games) as GameId[];
export const tierOf=(game:GameId,score:number)=>games[game].tiers.filter(t=>score>=t).length;
export const tierNames=['没上榜','小有收获','收获不错','满载而归'] as const;
/** 古洞挖宝的格子（页面自己生成，结算只报挖到几块） */
export const digBoard={size:8,treasures:10,traps:7} as const;

/* ---------- 地图：64×40 格，x 向东、y 向南 ---------- */
export const mapSize={w:64,h:40} as const;
export type Zone={name:string;x0:number;y0:number;x1:number;y1:number;/** 要先解锁才能进 */locked?:true;hint:string};
export const zones:Record<ZoneId,Zone>={
 village:{name:'灵宠村',x0:23,y0:12.5,x1:41,y1:27.5,hint:'这里是灵宠村：炼丹房和杂货铺直接用，别的房子走进去回到灵宠园。'},
 farm:{name:'自家灵田',x0:43,y0:12.5,x1:61,y1:29,hint:'这是你家的灵田：走到空地旁边按「互动」种下种子，熟了再来收。'},
 spring:{name:'灵泉',x0:23,y0:1.5,x1:41,y1:11,hint:'灵泉到了：走到钓台按「互动」开始垂钓。'},
 bamboo:{name:'竹林',x0:3,y0:11.5,x1:21,y1:31,hint:'竹林里药草多：药篓旁边可以玩采药，深处还藏着一个洞口。'},
 flower:{name:'花海',x0:21,y0:29.5,x1:43,y1:38.5,hint:'花海到了：走到花台按「互动」捕灵蝶。'},
 cave:{name:'古洞',x0:3,y0:1.5,x1:17,y1:10,locked:true,hint:'古洞里能挖宝：走到矿镐旁边按「互动」。'},
 mist:{name:'雾谷',x0:44,y0:1.5,x1:61,y1:11,locked:true,hint:'雾谷到了：这里的采集点最稀有，雾里还藏着地标。'},
};
export const zoneIds=Object.keys(zones) as ZoneId[];
export const zoneAt=(x:number,y:number):ZoneId|null=>zoneIds.find(z=>x>=zones[z].x0&&x<=zones[z].x1&&y>=zones[z].y0&&y<=zones[z].y1)??null;
/** 村里的房子：to 是走进去回到竖屏灵宠园的哪一页；没有 to 的在世界里直接用 */
export type SiteId='treasury'|'arena'|'library'|'warehouse'|'gate'|'alchemy'|'shop'|'board'|'well'|'basket'|'fish'|'herb'|'bug'|'dig';
export type Site={name:string;x:number;y:number;act:string;to?:'treasure'|'battle'|'book'|'storage'|'raid';game?:GameId;zone:ZoneId};
export const sites:Record<SiteId,Site>={
 treasury:{name:'宝阁',x:25.6,y:15.4,act:'去宝阁',to:'treasure',zone:'village'},
 arena:{name:'斗法擂台',x:38.6,y:15.6,act:'去斗法',to:'battle',zone:'village'},
 gate:{name:'山门',x:32,y:13.6,act:'去首领战',to:'raid',zone:'village'},
 library:{name:'藏书阁',x:25.2,y:21.6,act:'看图鉴',to:'book',zone:'village'},
 warehouse:{name:'仓库',x:38.8,y:21.6,act:'去仓库',to:'storage',zone:'village'},
 alchemy:{name:'炼丹房',x:28.2,y:26,act:'炼丹',zone:'village'},
 shop:{name:'杂货铺',x:35.8,y:26,act:'逛杂货铺',zone:'village'},
 board:{name:'告示板',x:34.6,y:17.2,act:'看告示',zone:'village'},
 well:{name:'水井',x:57.6,y:16,act:'给灵田浇水',zone:'farm'},
 basket:{name:'收获筐',x:57.6,y:19.6,act:'收下熟了的',zone:'farm'},
 fish:{name:'钓台',x:32,y:9.6,act:'垂钓',game:'fish',zone:'spring'},
 herb:{name:'药篓',x:11,y:21,act:'采药',game:'herb',zone:'bamboo'},
 bug:{name:'花台',x:32,y:34,act:'捕灵蝶',game:'bug',zone:'flower'},
 dig:{name:'矿镐',x:9.4,y:5.6,act:'挖宝',game:'dig',zone:'cave'},
};
/** 12 块灵田的位置：4 列 3 行 */
export const plotSpots=Array.from({length:plotsMax},(_,i)=>({x:47+(i%4)*2.3,y:17.4+Math.floor(i/4)*2.6}));

/** 地标：每处第一次点开给一次性奖励，记进探索图录；全部找到得一个称号（只是名字） */
export type MarkShape='stele'|'statue'|'tree'|'sword'|'lamp'|'cave'|'cart'|'altar'|'doll'|'pillar';
export type Mark={id:string;name:string;zone:ZoneId;x:number;y:number;shape:MarkShape;text:string;gain?:Partial<Record<BagKey,number>>;unlock?:'cave'|'mist'};
export const marks:Mark[]=[
 {id:'v1',name:'宗门古碑',zone:'village',x:24.4,y:19,shape:'stele',text:'碑上刻着开宗那年的名字，字缝里长出一株嫩芽。',gain:{'s:tongxin':1}},
 {id:'v2',name:'祈愿石灯',zone:'village',x:39.8,y:19.4,shape:'lamp',text:'灯里的火不知是谁添的，一直没灭。',gain:{'s:yuehua':1}},
 {id:'f1',name:'老灵树',zone:'farm',x:59.6,y:14.2,shape:'tree',text:'灵田边最老的一棵树，树洞里藏着几粒种子。',gain:{'s:tongxin':1}},
 {id:'f2',name:'稻草灵偶',zone:'farm',x:44.6,y:27.6,shape:'doll',text:'替你看田的稻草人，口袋里有东西。',gain:{'s:yuehua':1}},
 {id:'s1',name:'听泉石像',zone:'spring',x:25.4,y:4,shape:'statue',text:'石像侧着耳朵，像在听水声。',gain:{'s:tongxin':1}},
 {id:'s2',name:'月牙残碑',zone:'spring',x:38.6,y:8.6,shape:'stele',text:'半截石碑，月光好的晚上会发亮。',gain:{'s:yuehua':2}},
 {id:'b1',name:'竹影残剑',zone:'bamboo',x:5.6,y:16,shape:'sword',text:'一把断剑插在竹根下，剑穗还是新的。',gain:{'s:tongxin':1}},
 {id:'b2',name:'风铃古竹',zone:'bamboo',x:17.6,y:28,shape:'tree',text:'最粗的那根竹子上挂满了风铃。',gain:{'s:yuehua':1}},
 {id:'b3',name:'幽洞洞口',zone:'bamboo',x:8,y:12.8,shape:'cave',text:'竹林深处的石壁上有个洞口，往里走就是古洞。',unlock:'cave'},
 {id:'h1',name:'蝶冢花台',zone:'flower',x:23.6,y:35.6,shape:'altar',text:'花台上落满了蝶翅，风一吹像下雪。',gain:{'s:tongxin':1}},
 {id:'h2',name:'百花灵树',zone:'flower',x:40.6,y:32.6,shape:'tree',text:'一棵树上开着一百种花。',gain:{'s:yuehua':1}},
 {id:'c1',name:'石乳龙柱',zone:'cave',x:5,y:3.6,shape:'pillar',text:'钟乳石长成了龙的样子。',gain:{'s:yuehua':2}},
 {id:'c2',name:'上古矿车',zone:'cave',x:14.4,y:8,shape:'cart',text:'矿车里压着一张发黄的路引。',unlock:'mist'},
 {id:'m1',name:'雾中仙鹤像',zone:'mist',x:48,y:5,shape:'statue',text:'雾里立着一只石鹤，翅膀上有露水。',gain:{'s:tongxin':2}},
 {id:'m2',name:'无字天碑',zone:'mist',x:58,y:7,shape:'stele',text:'碑上一个字也没有，摸上去是暖的。',gain:{'s:tongxin':2,'s:yuehua':2}},
];
export const explorerTitle='山海行者';

/* ---------- 每日采集点：每天马德里零点换一批，位置由（日期、球友编号）推出来，服务器和手机算法一样 ---------- */
const forageSpots:Record<'bamboo'|'flower'|'spring'|'home'|'mist',[number,number][]>={
 bamboo:[[6,19],[9,24],[14,17],[16,22],[7,28],[12,29],[18,14.5]],
 flower:[[25,32.5],[30,36.5],[36,32],[40,36.5]],
 spring:[[25.5,8.6],[28,3.4],[36.5,3.6],[39,5.6]],
 home:[[24.6,25.6],[40.2,25.4],[45,21],[53,27.6]],
 mist:[[46.5,8.6],[51,3.6],[54,8],[57,4],[59.6,9.6]],
};
const foragePick:[keyof typeof forageSpots,number][]=[['bamboo',3],['flower',1],['spring',1],['home',1],['mist',2]];
export type ForageSpot={id:string;zone:ZoneId;x:number;y:number};
function hashOf(text:string){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function mulberry(seed:number){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function forageOf(day:string,playerId:string):ForageSpot[]{
 const r=mulberry(hashOf(day+'|'+playerId)),out:ForageSpot[]=[];
 for(const [group,count] of foragePick){
  const order=forageSpots[group].map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(const i of order.slice(0,count)){const [x,y]=forageSpots[group][i];out.push({id:group+'-'+i,zone:zoneAt(x,y)??'village',x,y})}
 }
 return out;
}

/* ---------- 宗主能改的规则 ---------- */
export type WorldRules={seeds:Record<string,number>;plots:number[];deco:Record<DecoId,number>;gamesPerDay:number;brew:Record<PillId,number>;fedPerDay:number};
export const defaultWorldRules:WorldRules={
 seeds:Object.fromEntries(sellSeeds.map(c=>[c,crops[c].price!])),
 plots:[300,600,1000,1500,2000,3000],
 deco:Object.fromEntries(decoIds.map(d=>[d,decos[d].price])) as Record<DecoId,number>,
 gamesPerDay:5,brew:{heal:14,revive:7,wisdom:14,regen:5,raid:5},fedPerDay:6,
};
const price=(max:number)=>z.number().int().min(1).max(max);
export const worldRulesInput=z.object({
 seeds:z.object(Object.fromEntries(sellSeeds.map(c=>[c,price(1000)]))).strict(),
 plots:z.array(price(100000)).length(plotsMax-plotsStart),
 deco:z.object(Object.fromEntries(decoIds.map(d=>[d,price(1000000)]))).strict(),
 gamesPerDay:z.number().int().min(0).max(20),
 brew:z.object(Object.fromEntries(pillIds.map(p=>[p,z.number().int().min(0).max(50)]))).strict(),
 fedPerDay:z.number().int().min(0).max(20),
}).strict();
export const worldRulesOf=(s:{settings:{petWorld?:WorldRules}}):WorldRules=>s.settings.petWorld??defaultWorldRules;

/* ---------- 记录和视图 ---------- */
export type WorldItems=Partial<Record<BagKey,number>>;
export type WorldParcels=Partial<Record<GameId,{id:string;items:WorldItems}>>;
export type WorldEventKind='use'|'claim'|'plant'|'water'|'harvest'|'forage'|'mark'|'game'|'brew'|'feed'|'buy'|'expand'|'deco'|'place';
export type WorldEvent={id:string;at:number;kind:WorldEventKind;text:string;gains?:Record<string,number>;/** 花掉的灵兽币 */spent?:number;game?:GameId;score?:number;tier?:number;rewarded?:boolean;unlocked?:'cave'|'mist';mark?:string;affinity?:number};
/** 每位球友一条（D1 表 pet_world）。按天、按周的计数带着日期，过了就当清零，不用定时任务。 */
export type WorldRecord={v:1;/** 包括换随行在内，每次写入都推进自己的小版本。 */seq?:number;parcels?:WorldParcels;plots:(Plot|null)[];bag:Partial<Record<BagKey,number>>;zones:('cave'|'mist')[];marks:string[];
 forage:{day:string;ids:string[];held?:Record<string,WorldItems>};games:{day:string;n:Partial<Record<GameId,number>>;/** 上一次结算的时刻：一局打不了那么快 */at?:Partial<Record<GameId,number>>};
 brew:{week:number;n:Partial<Record<PillId,number>>};fed:{day:string;n:Record<string,number>};deco:{owned:DecoId[];placed:DecoId[]};petId?:string;log:WorldEvent[]};
export const logKeep=20;
export type WorldPet={id:string;kind:string;stage:string;name:string;level:number;/** 五行，喂果子 ×1.5 看这个 */elements:string[];fed:number;capped:boolean;remaining?:number};
export type WorldStatus={basis?:string;parcels?:WorldParcels;day:string;now:number;resetAt:number;weekResetAt:number;rules:WorldRules;/** 只有宗主 */canEdit?:true;balance:number;
 plots:(Plot|null)[];bag:Partial<Record<BagKey,number>>;zones:('cave'|'mist')[];marks:string[];title?:string;
 forage:(ForageSpot&{taken:boolean;held?:WorldItems})[];games:Record<GameId,number>;brewed:Record<PillId,number>;deco:WorldRecord['deco'];
 /** 灵宠园里现在有几颗、最多几颗；回元丹、伏魔丹是还剩多久 */potions:{heal:number;revive:number;wisdom:number;regen:number;raid:number;healMax:number;wisdomMax:number;regenUntil:number;raidUntil:number};
 petId?:string;pets:WorldPet[];log:WorldEvent[];last?:WorldEvent};

/** 只在宗门版本、世界版本、日期与客户端一致时省略未变化的背包灵宠、余额和记录。 */
export type WorldStep=Omit<WorldStatus,'canEdit'|'balance'|'pets'|'potions'|'petId'|'log'>;
export type WorldPatch=WorldStep&{patch:true;last:WorldEvent};
export function applyWorldPatch(st:WorldStatus,p:WorldPatch):WorldStatus{
 const {patch,...changes}=p;
 if(!patch||!changes.last||!changes.basis)throw Error('世界进度需要重新读取');
 return {...st,...changes,log:changes.last.rewarded===false?st.log:[changes.last,...st.log.filter(e=>e.id!==changes.last?.id)].slice(0,logKeep)};
}

const id=z.string().uuid(),actor=z.string().min(1).max(200).optional(),plots=z.array(z.number().int().min(0).max(plotsMax-1)).min(1).max(plotsMax);
const crop=z.enum(cropIds as [CropId,...CropId[]]);
export const worldAction=z.discriminatedUnion('action',[
 z.object({action:z.literal('plant'),plots,crop,requestId:id,actor}).strict(),
 z.object({action:z.literal('water'),plots,requestId:id,actor}).strict(),
 z.object({action:z.literal('harvest'),plots,requestId:id,actor}).strict(),
 z.object({action:z.literal('forage'),spot:z.string().min(1).max(20),requestId:id,actor}).strict(),
 z.object({action:z.literal('mark'),mark:z.string().min(1).max(8),requestId:id,actor}).strict(),
 z.object({action:z.literal('game'),game:z.enum(gameIds as [GameId,...GameId[]]),score:z.number().int().min(0).max(1000),ms:z.number().int().min(0).max(3600000),requestId:id,actor}).strict(),
 z.object({action:z.literal('place'),deco:z.enum(decoIds as [DecoId,...DecoId[]]),on:z.boolean(),requestId:id,actor}).strict(),
 z.object({action:z.literal('pet'),petId:z.string().min(1).max(80),actor}).strict(),
 z.object({action:z.literal('buy'),crop,count:z.number().int().min(1).max(bagCap),price:z.number().int().min(1),requestId:id,actor}).strict(),
 z.object({action:z.literal('expand'),price:z.number().int().min(1),requestId:id,actor}).strict(),
 z.object({action:z.literal('deco'),deco:z.enum(decoIds as [DecoId,...DecoId[]]),price:z.number().int().min(1),requestId:id,actor}).strict(),
 z.object({action:z.literal('feed'),petId:z.string().min(1).max(80),crop,count:z.number().int().min(1).max(20),requestId:id,actor}).strict(),
 z.object({action:z.literal('brew'),pill:z.enum(pillIds as [PillId,...PillId[]]),count:z.number().int().min(1).max(50).optional(),requestId:id,actor}).strict(),
 z.object({action:z.literal('use'),pill:z.enum(['regen','raid']),requestId:id,actor}).strict(),
 z.object({action:z.literal('claim'),game:z.enum(gameIds as [GameId,...GameId[]]),parcel:id,release:z.boolean().optional(),requestId:id,actor}).strict(),
 z.object({action:z.literal('rules'),rules:worldRulesInput,actor}).strict(),
]);
export type WorldAction=z.infer<typeof worldAction>;
/** 只动世界这一条记录的动作：不读写宗门主数据的写锁，按原内容条件更新这一行 */
export const worldOnly=(a:WorldAction['action'])=>a==='plant'||a==='water'||a==='harvest'||a==='forage'||a==='mark'||a==='game'||a==='place'||a==='pet'||a==='claim';
