/** 灵兽世界 (docs/PET_WORLD.md)：横屏的 3D 小山谷，种灵田、采集、探索、炼丹和六个小游戏。这里只放页面和服务器共用的名字、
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
/** 喂灵宠：自己五行的果子 ×1.5（双系看任一系，雪按水算，圣灵和全系都算），同心果不分五行，都是 ×1 */
export const favourite=1.5;
export const fruitAffinity=(crop:CropId,elements:readonly string[])=>{
 const c=crops[crop];if(!c.affinity)return 0;
 return Math.round(c.affinity*(c.element&&(elements.includes(c.element)||c.element==='水'&&elements.includes('雪')||elements.includes('圣灵')||elements.includes('全'))?favourite:1));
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
export type GameId='fish'|'herb'|'bug'|'dig'|'hop'|'star';
export type ZoneId='village'|'farm'|'spring'|'bamboo'|'flower'|'cave'|'mist'|'creek'|'peak'|'ruins'|'grove'|'maple'|'lake'|'frost';
/** max：最多能打到几分；minMs：一局最少要这么久；tiers：三档奖励的分数线；perScoreMs：每得一分最少要这么久（有的才查）。超出范围的结算直接拒绝。 */
export const games:Record<GameId,{name:string;zone:ZoneId;max:number;minMs:number;perScoreMs?:number;tiers:[number,number,number];how:string;hint:string}>={
 fish:{name:'灵泉垂钓',zone:'spring',max:100,minMs:5000,tiers:[30,55,80],how:'浮漂下沉时马上点一下，再按住让鱼停在绿区里。',hint:'浮漂一沉就点；之后按住往上、松开往下，让鱼留在绿区。'},
 herb:{name:'竹林采药',zone:'bamboo',max:60,minMs:25000,tiers:[8,18,30],how:'30 秒里点亮起来的药草，别点紫色的毒草。',hint:'绿的是药草，点一下 +1；紫的是毒草，点到 −2。'},
 bug:{name:'捕灵蝶',zone:'flower',max:80,minMs:25000,tiers:[10,22,36],how:'30 秒里手指划过去兜住灵蝶，彩蝶分高。',hint:'手指（或鼠标）划过灵蝶就兜住：白蝶 +1，彩蝶 +3。'},
 dig:{name:'古洞挖宝',zone:'cave',max:16,minMs:2000,tiers:[2,5,99],how:'扫雷的规矩：数字是周围八格里有几处塌方。第一下一定安全，会挖开一大片；宝物埋在没有塌方的格子下面。',hint:'数字是周围八格里塌方的处数。认准是塌方就插旗（长按，或切到「插旗」再点）；挖到塌方这局就结束，挖到的宝物照算。'},
 hop:{name:'镜湖踏波',zone:'lake',max:120,minMs:25000,perScoreMs:200,tiers:[14,28,44],how:'30 秒里踩着荷叶往前跳：前面的荷叶左右漂，漂到正前方时点一下。',hint:'荷叶漂到中间那道光里再点：正中 +2，偏一点 +1，没对上会落水，要等一下才能再跳。连着跳中，荷叶会漂得更快。'},
 star:{name:'雪岭观星',zone:'frost',max:90,minMs:12000,perScoreMs:500,tiers:[10,20,32],how:'星星按顺序亮一遍，记住了照着顺序点回去；每过一关多一颗星。点错三次或 75 秒到了就结束。',hint:'先看：星星一颗一颗亮起来，中间有线连着。等提示「该你了」再按同样的顺序点，点对一颗 +1。三盏灯是三次点错的机会。'},
};
export const gameIds=Object.keys(games) as GameId[];
/** 古洞挖宝的三种洞 (扫雷)：cols×rows 格，traps 处塌方，gems 块宝物埋在安全的格子下。分数 = 挖到的宝物 + 全部清完的 bonus。
 * tiers 是三档的分数线（浅洞到不了最高档）；rich 越大，玄铁、月华草种子、雾谷路引越容易出；winMs 是全部清完最少要这么久。 */
export type DigLevel='shallow'|'deep'|'secret';
export const digLevels:Record<DigLevel,{name:string;cols:number;rows:number;traps:number;gems:number;bonus:number;minMs:number;winMs:number;tiers:[number,number,number];rich:number}>={
 shallow:{name:'浅洞',cols:8,rows:8,traps:12,gems:6,bonus:2,minMs:2000,winMs:4000,tiers:[2,5,99],rich:1},
 deep:{name:'深洞',cols:12,rows:8,traps:18,gems:9,bonus:3,minMs:3000,winMs:10000,tiers:[3,6,12],rich:1.3},
 secret:{name:'秘洞',cols:16,rows:8,traps:28,gems:12,bonus:4,minMs:4000,winMs:20000,tiers:[3,7,11],rich:1.6},
};
export const digLevelIds=Object.keys(digLevels) as DigLevel[];
export const tierOf=(game:GameId,score:number,level:DigLevel='shallow')=>(game==='dig'?digLevels[level]:games[game]).tiers.filter(t=>score>=t).length;
export const tierNames=['没上榜','小有收获','收获不错','满载而归'] as const;
/** 稀有的东西每周（马德里周一零点换）从小游戏和采集点最多拿这么多；到了上限换成后面那样普通的。地标的一次性奖励不算在里面。
 * 数是照每周炼丹上限定的：回元丹 5 + 伏魔丹 5 要 10 株月华草、5 条金鳞鱼、5 块玄铁，所以拼命玩的人刚好够炼满，再多也没用。 */
export type RareKey='goldfish'|'rainbow'|'iron'|'s:yuehua'|'s:tongxin';
export const rareCaps:Record<RareKey,{cap:number;instead:BagKey}>={goldfish:{cap:6,instead:'fish'},rainbow:{cap:6,instead:'dust'},iron:{cap:6,instead:'stone'},'s:yuehua':{cap:10,instead:'huanhun'},'s:tongxin':{cap:4,instead:'wudao'}};
export const rareKeys=Object.keys(rareCaps) as RareKey[];

/* ---------- 地图：96×80 格，x 向东、y 向南。西北那 64×40 是第一版的山谷，位置没动；东边和南边是 2026-12 扩出来的，最南一排（枫林、镜湖、雪岭）是第三次加的 ---------- */
export const mapSize={w:96,h:80} as const;
export type Zone={name:string;x0:number;y0:number;x1:number;y1:number;/** 要先解锁才能进 */locked?:true;hint:string};
export const zones:Record<ZoneId,Zone>={
 village:{name:'灵宠村',x0:23,y0:12.5,x1:41,y1:27.5,hint:'这里是灵宠村：炼丹房和杂货铺直接用，别的房子走进去回到灵宠园。'},
 farm:{name:'自家灵田',x0:43,y0:12.5,x1:61,y1:29,hint:'这是你家的灵田：走到空地旁边按「互动」种下种子，熟了再来收。'},
 spring:{name:'灵泉',x0:23,y0:1.5,x1:41,y1:11,hint:'灵泉到了：走到钓台按「互动」开始垂钓。'},
 bamboo:{name:'竹林',x0:3,y0:11.5,x1:21,y1:39.5,hint:'竹林里药草多：药篓旁边可以玩采药，深处还藏着一个洞口。'},
 flower:{name:'花海',x0:21,y0:29.5,x1:62,y1:38.5,hint:'花海到了：走到花台按「互动」捕灵蝶。'},
 cave:{name:'古洞',x0:3,y0:1.5,x1:17,y1:10,locked:true,hint:'古洞里能挖宝：走到矿镐旁边按「互动」。'},
 mist:{name:'雾谷',x0:44,y0:1.5,x1:61,y1:11,locked:true,hint:'雾谷到了：这里的采集点最稀有，雾里还藏着地标。'},
 creek:{name:'溪谷',x0:64,y0:2.5,x1:93,y1:21.5,hint:'溪谷到了：小溪从瀑布潭流下来，过了木桥，对岸还有东西。'},
 peak:{name:'观云台',x0:66,y0:24.5,x1:93,y1:40,hint:'观云台到了：东边是云海，走到亭子里看看。'},
 ruins:{name:'古战场',x0:47,y0:43,x1:93,y1:57.5,hint:'这里是古战场遗迹：断柱和残剑之间藏着地标。'},
 grove:{name:'灵树林',x0:4,y0:43,x1:43,y1:57.5,hint:'灵树林到了：林子中间有一棵千年灵树。'},
 maple:{name:'丹枫林',x0:4,y0:61,x1:32,y1:77.5,hint:'丹枫林到了：一林子红叶，林子里有座老丹炉，还有人在枫树下摆了棋。'},
 lake:{name:'镜湖',x0:35,y0:61,x1:63,y1:77.5,hint:'镜湖到了：走到北岸的渡口按「互动」，踩着荷叶踏波。'},
 frost:{name:'雪岭',x0:66,y0:61,x1:93,y1:77.5,hint:'雪岭到了：山上终年有雪，走到观星台按「互动」认星星。'},
};
export const zoneIds=Object.keys(zones) as ZoneId[];
/** 各处之间的路：只有这些缺口能走过去。前 7 条是第一版的，中间 7 条通到扩出来的四处，最后 5 条通到最南一排；need 是要先解锁的地方 */
export const ways:{x0:number;y0:number;x1:number;y1:number;need?:'cave'|'mist'}[]=[
 {x0:41,y0:17,x1:43,y1:23},{x0:30,y0:11,x1:34,y1:12.5},{x0:21,y0:17,x1:23,y1:23},{x0:30,y0:27.5,x1:34,y1:29.5},{x0:20,y0:29.6,x1:23,y1:31},
 {x0:6.5,y0:10,x1:9.5,y1:11.5,need:'cave'},{x0:51,y0:11,x1:54,y1:12.5,need:'mist'},
 {x0:61,y0:16,x1:64,y1:20},{x0:77,y0:21.5,x1:81,y1:24.5},{x0:77,y0:40,x1:81,y1:43},{x0:53,y0:38.5,x1:57,y1:43},{x0:30,y0:38.5,x1:34,y1:43},{x0:10,y0:39.5,x1:14,y1:43},{x0:43,y0:48,x1:47,y1:52},
 {x0:16,y0:57.5,x1:20,y1:61},{x0:53,y0:57.5,x1:57,y1:61},{x0:78,y0:57.5,x1:82,y1:61},{x0:32,y0:67,x1:35,y1:71},{x0:63,y0:67,x1:66,y1:71},
];
export const zoneAt=(x:number,y:number):ZoneId|null=>zoneIds.find(z=>x>=zones[z].x0&&x<=zones[z].x1&&y>=zones[z].y0&&y<=zones[z].y1)??null;
/** 村里的房子：to 是走进去回到竖屏灵宠园的哪一页；没有 to 的在世界里直接用 */
export type SiteId='treasury'|'arena'|'library'|'warehouse'|'gate'|'alchemy'|'shop'|'board'|'well'|'basket'|'fish'|'herb'|'bug'|'dig'|'hop'|'star';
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
 hop:{name:'渡口',x:49,y:64.8,act:'踏波',game:'hop',zone:'lake'},
 star:{name:'观星台',x:80,y:70.5,act:'观星',game:'star',zone:'frost'},
};
/** 12 块灵田的位置：4 列 3 行 */
export const plotSpots=Array.from({length:plotsMax},(_,i)=>({x:47+(i%4)*2.3,y:17.4+Math.floor(i/4)*2.6}));

/** 地标：每处第一次点开给一次性奖励，记进探索图录；全部找到得一个称号（只是名字） */
export type MarkShape='stele'|'statue'|'tree'|'sword'|'lamp'|'cave'|'cart'|'altar'|'doll'|'pillar'|'shrine'|'hut'|'pavilion'|'pine'|'banner'|'bigtree'|'ring'|'qin'|'furnace'|'chess'|'boat'|'lotus';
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
 // 2026-12 扩出来的地方：奖励还是种子和药草，不给灵兽币
 {id:'b4',name:'听竹石琴',zone:'bamboo',x:8,y:36.5,shape:'qin',text:'石琴没有弦，风过竹林的时候它自己会响。',gain:{'s:yuehua':1}},
 {id:'h3',name:'蜂鸣花架',zone:'flower',x:55,y:34,shape:'altar',text:'花架上爬满了藤，蜜蜂把花粉留在了石台上。',gain:{wudao:2}},
 {id:'k1',name:'瀑下石龛',zone:'creek',x:67.6,y:8.2,shape:'shrine',text:'瀑布旁边的小石龛，里面供着一捧湿漉漉的草药。',gain:{huanhun:2,'s:yuehua':1}},
 {id:'k2',name:'渔翁草庐',zone:'creek',x:88.4,y:6.4,shape:'hut',text:'草庐里没有人，门口的鱼篓还是满的。',gain:{fish:2,'s:tongxin':1}},
 {id:'p1',name:'观云亭',zone:'peak',x:88.4,y:32,shape:'pavilion',text:'亭子外面就是云海，石桌上有人留下两粒种子。',gain:{'s:tongxin':1,'s:yuehua':1}},
 {id:'p2',name:'迎客松',zone:'peak',x:69.4,y:28,shape:'pine',text:'一棵斜着长的老松，枝头挂着一只小布袋。',gain:{'s:yuehua':1}},
 {id:'r1',name:'断戟残阵',zone:'ruins',x:56,y:47.4,shape:'sword',text:'插在地上的断戟围成一圈，中间压着几块灵石。',gain:{stone:2}},
 {id:'r2',name:'破军战旗',zone:'ruins',x:71,y:54.4,shape:'banner',text:'旗面只剩半幅，旗杆底下埋着一粒种子。',gain:{'s:tongxin':1}},
 {id:'r3',name:'英灵碑林',zone:'ruins',x:88,y:47,shape:'stele',text:'一排石碑，名字早就磨平了，碑前的草却长得很好。',gain:{'s:tongxin':1,'s:yuehua':1}},
 {id:'g1',name:'千年灵树',zone:'grove',x:23.5,y:50,shape:'bigtree',text:'几个人都抱不过来的老树，树根之间结着两颗同心果的种子。',gain:{'s:tongxin':2}},
 {id:'g2',name:'萤火石环',zone:'grove',x:8.4,y:54.2,shape:'ring',text:'一圈矮石头，天一暗萤火虫就绕着它转。',gain:{'s:yuehua':1,wudao:2}},
 // 第三次加的最南一排
 {id:'x1',name:'丹霞古炉',zone:'maple',x:12,y:69,shape:'furnace',text:'半人高的老丹炉，炉膛早就凉了，炉底还剩几味没用完的药。',gain:{chizhi:2,huanhun:1}},
 {id:'x2',name:'红叶诗碑',zone:'maple',x:26,y:64.6,shape:'stele',text:'碑上的诗被落叶盖住了一半，只认得出「霜」和「归」两个字。',gain:{'s:yuehua':1}},
 {id:'x3',name:'枫下棋局',zone:'maple',x:8,y:74.4,shape:'chess',text:'石桌上一盘没下完的棋，黑子比白子多一颗。棋盒里放着两粒种子。',gain:{'s:tongxin':1,wudao:1}},
 {id:'l1',name:'望湖亭',zone:'lake',x:59.4,y:63.8,shape:'pavilion',text:'亭子正对着湖心，栏杆上晾着一串鱼干。',gain:{fish:2}},
 {id:'l2',name:'卧波石舫',zone:'lake',x:38.6,y:74.6,shape:'boat',text:'一条石头雕的船，半截泡在水里，从来没有开动过。',gain:{'s:tongxin':1}},
 {id:'n1',name:'冰晶莲台',zone:'frost',x:70,y:64.6,shape:'lotus',text:'冰里冻着一朵莲花的样子，摸上去却不冷。',gain:{'s:yuehua':1,stone:1}},
 {id:'n2',name:'雪中剑冢',zone:'frost',x:89.6,y:74.4,shape:'sword',text:'雪地里插着十几把旧剑，剑柄上都系着红绳。',gain:{stone:2,dust:1}},
];
export const explorerTitle='山海行者';

/* ---------- 每日采集点：每天马德里零点换一批，位置由（日期、球友编号）推出来，服务器和手机算法一样 ---------- */
const forageSpots:Record<'bamboo'|'flower'|'spring'|'home'|'mist'|'creek'|'peak'|'ruins'|'grove'|'maple'|'lake'|'frost',[number,number][]>={
 bamboo:[[6,19],[9,24],[14,17],[16,22],[7,28],[12,29],[18,14.5],[6,33.6],[16.4,37]],
 flower:[[25,32.5],[30,36.5],[36,32],[40,36.5],[48,32.6],[59,36.6]],
 spring:[[25.5,8.6],[28,3.4],[36.5,3.6],[39,5.6]],
 home:[[24.6,25.6],[40.2,25.4],[45,21],[53,27.6]],
 mist:[[46.5,8.6],[51,3.6],[54,8],[57,4],[59.6,9.6]],
 creek:[[68,13.6],[75,4.6],[83,8],[90.4,10.4],[86,18.6],[71,19]],
 peak:[[70,36.6],[84.6,27],[90,37.4],[74,31]],
 ruins:[[51,54.6],[62,45.4],[67,50.6],[80,55.4],[90.4,53]],
 grove:[[9,46],[16,54.6],[31,46.4],[37,54.4],[29,55.6]],
 maple:[[7,64],[14.6,75.4],[22,71],[28.4,74.6],[22.6,63.2],[9.4,66.2]],
 lake:[[37,63],[44.6,62.6],[60.6,75.4],[41,76.4],[60,68.6]],
 frost:[[68.6,74.6],[75,63.2],[86,64],[90.6,68.4],[74,75.6]],
};
const foragePick:[keyof typeof forageSpots,number][]=[['bamboo',3],['flower',1],['spring',1],['home',1],['mist',2],['creek',1],['peak',1],['ruins',1],['grove',1],['maple',2],['lake',1],['frost',1]];
export const foragePerDay=foragePick.reduce((n,[,k])=>n+k,0);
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
export type WorldRecord={v:1;/** 包括换随行在内，每次写入都推进自己的小版本。 */seq?:number;parcels?:WorldParcels;/** 这一周从小游戏和采集点拿到的稀有物，按 rareCaps 封顶；week 和 brew.week 一起换 */rare?:{week:number;n:Partial<Record<RareKey,number>>};plots:(Plot|null)[];bag:Partial<Record<BagKey,number>>;zones:('cave'|'mist')[];marks:string[];
 forage:{day:string;ids:string[];held?:Record<string,WorldItems>};games:{day:string;n:Partial<Record<GameId,number>>;/** 上一次结算的时刻：一局打不了那么快 */at?:Partial<Record<GameId,number>>};
 brew:{week:number;n:Partial<Record<PillId,number>>};fed:{day:string;n:Record<string,number>};deco:{owned:DecoId[];placed:DecoId[]};petId?:string;log:WorldEvent[]};
export const logKeep=20;
export type WorldPet={id:string;kind:string;stage:string;name:string;level:number;/** 五行，喂果子 ×1.5 看这个 */elements:string[];fed:number;capped:boolean;remaining?:number};
export type WorldStatus={basis?:string;parcels?:WorldParcels;/** 这一周已经拿到的稀有物（上限见 rareCaps） */rare?:Partial<Record<RareKey,number>>;day:string;now:number;resetAt:number;weekResetAt:number;rules:WorldRules;/** 只有宗主 */canEdit?:true;balance:number;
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
 z.object({action:z.literal('game'),game:z.enum(gameIds as [GameId,...GameId[]]),score:z.number().int().min(0).max(1000),ms:z.number().int().min(0).max(3600000),level:z.enum(digLevelIds as [DigLevel,...DigLevel[]]).optional(),requestId:id,actor}).strict(),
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
