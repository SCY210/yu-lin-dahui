/* Shared by the server rules (avatar-frames.ts) and the avatar on the page; no dependencies, so the client stays light. */
/** 机缘匣 come in separate boxes (常驻、圣诞、新年、十二生肖、十二星座). One draw from a box costs that box's price and opens
 * one prize from frameDrawOdds below: a frame from that box the member does not own yet (gold, with a pity count), a 灵符
 * a 灵宠丹药 or 羽币. A new frame is worn at once; owned frames can be switched or taken off. A box with no frames yet is not on sale. */
export const frameBoxes=[
 {id:'classic',name:'天机匣',price:30},
 {id:'xmas',name:'瑞雪匣',price:30},
 {id:'newyear',name:'新岁匣',price:30},
 {id:'zodiac',name:'灵兽匣',price:30},
 {id:'star',name:'星宿匣',price:30},
] as const;
export type FrameBoxId=typeof frameBoxes[number]['id'];
export const avatarFrames=[
 {id:'ink-feather',box:'classic',name:'墨羽流云',note:'乌木鎏金框，五片描金墨羽螺旋飘转，水墨云气缓旋。'},
 {id:'bamboo-wind',box:'classic',name:'竹林听风',note:'翠玉框缠金丝竹节，墨竹随风起伏，落叶与萤光飞过。'},
 {id:'vermilion-phoenix',box:'classic',name:'朱雀涅槃',note:'赤金火纹框镶红宝石，朱雀展翅，长翎环抱，烈焰升腾。'},
 {id:'cinnabar-seal',box:'classic',name:'金石朱印',note:'鎏金回纹框托玉玺、垂玉璧，「羽林」玉印定时落下。'},
 {id:'moon-mountain',box:'classic',name:'山月听潮',note:'月光石框，满月高悬，繁星流星，江水发光、仙鹤掠月。'},
 {id:'sea-trident',box:'classic',name:'海神三叉戟',note:'金色神器框，三叉戟电光闪耀，金羽双翼扇动，海浪翻涌。'},
 {id:'xmas-a',box:'xmas',name:'圣夜 · 金铃',note:'冬青花环缠金丝灯串，红丝绒蝴蝶结垂一对金铃，挂着羽毛球圣诞挂球。'},
 {id:'xmas-b',box:'xmas',name:'糖霜 · 姜饼小侠',note:'糖拐杖框淋满糖霜，姜饼小侠挥拍挑球，炸出漫天彩糖。'},
 {id:'xmas-c',box:'xmas',name:'瑞鹿 · 星夜',note:'平安夜冰晶星环，驯鹿雪橇拖着星尘掠过，点亮顶上的圣诞金星。'},
 {id:'newyear-a',box:'newyear',name:'爆竹 · 纳福',note:'朱门框倒挂福字，两串爆竹齐鸣，福字翻转，羽毛球宫灯高挂。'},
 {id:'newyear-b',box:'newyear',name:'子夜 · 星火',note:'紫珐琅十二时辰表圈，子时一到，羽毛球烟花在四周绽放。'},
 {id:'newyear-c',box:'newyear',name:'窗花 · 羊开泰',note:'剪纸窗花花环缓转，卷角山羊徽章，红梅与盘长结相伴。'},
 {id:'zodiac-rat',box:'zodiac',name:'子鼠',note:'红绳串起古铜银钱成框，小银鼠攀钱绕尾，铜钱翻亮撒金币。'},
 {id:'zodiac-ox',box:'zodiac',name:'丑牛',note:'粗壮牛角合抱成框顶，鼻环垂印、麦穗缠框，牛角一顶麦浪翻。'},
 {id:'zodiac-tiger',box:'zodiac',name:'寅虎',note:'虎皮斑纹框顶踞王字虎头，三道爪痕，虎目一亮啸声震框。'},
 {id:'zodiac-rabbit',box:'zodiac',name:'卯兔',note:'满月为框，兔耳出月，桂枝缠绕，玉兔云上捣药。'},
 {id:'zodiac-dragon',box:'zodiac',name:'辰龙',note:'翡翠金鳞龙盘成框，龙首托珠，四爪抓框。'},
 {id:'zodiac-snake',box:'zodiac',name:'巳蛇',note:'墨绿紫纹灵蛇自盘成框，昂首吐信，双莲相伴。'},
 {id:'zodiac-horse',box:'zodiac',name:'午马',note:'朱漆鎏金马蹄铁框，金马跃出，火焰鬃尾翻飞。'},
 {id:'zodiac-goat',box:'zodiac',name:'未羊',note:'羊毛云团框配双螺旋羊角，嫩草小花点缀。'},
 {id:'zodiac-monkey',box:'zodiac',name:'申猴',note:'桃枝弯成框挂满仙桃，灵猴单手吊枝荡秋千。'},
 {id:'zodiac-rooster',box:'zodiac',name:'酉鸡',note:'雄鸡尾羽开屏成框，金冠雄鸡立顶，背后旭日霞光。'},
 {id:'zodiac-dog',box:'zodiac',name:'戌狗',note:'栗棕皮项圈缀铜铃，小狗趴框摇尾，蓝爪印绕一圈。'},
 {id:'zodiac-pig',box:'zodiac',name:'亥猪',note:'粉瓷福猪存钱罐作框，金元宝投币，铜钱四溅。'},
 {id:'star-aries',box:'star',name:'白羊座',note:'鎏金螺旋羊角卷成框，金红火焰绕身，羊角燃起火环。'},
 {id:'star-taurus',box:'star',name:'金牛座',note:'象牙牛角托起昴星团，玫瑰金叶花环绕框，玫瑰齐放。'},
 {id:'star-gemini',box:'star',name:'双子座',note:'左金日右银月镜像双半框，双星追逐，合璧相撞迸光。'},
 {id:'star-cancer',box:'star',name:'巨蟹座',note:'珊瑚蟹壳框双钳抱框，月夜浪花里藏着巨蟹星图。'},
 {id:'star-leo',box:'star',name:'狮子座',note:'太阳光芒般的金色狮鬃框，狮首镇顶，一吼鬃毛怒张。'},
 {id:'star-virgo',box:'star',name:'处女座',note:'麦穗白花编成花环，白金缎带结，花瓣化作星雨。'},
 {id:'star-libra',box:'star',name:'天秤座',note:'玫瑰紫大理石金框，框顶天平轻摆，归正时两盘同亮。'},
 {id:'star-scorpio',box:'star',name:'天蝎座',note:'暗紫甲壳框，蝎尾过顶悬针，双钳护框，尾针一刺红波四散。'},
 {id:'star-sagittarius',box:'star',name:'射手座',note:'紫焰星框，满弦长弓作框，放箭绕框一周拖出火色星尾。'},
 {id:'star-capricorn',box:'star',name:'摩羯座',note:'羊角镇山岩，鱼尾破海浪，山海一线贯通。'},
 {id:'star-aquarius',box:'star',name:'水瓶座',note:'倾瓶泻星河，流水绕身成环，星光水珠四溅。'},
 {id:'star-pisces',box:'star',name:'双鱼座',note:'青鱼与珊瑚鱼首尾相接环游成框，气泡升腾。'},
 // 升级款不进机缘匣：只能由 upgrade.from 那一款花 upgrade.price 羽币升级得到，升级后原款换成升级款（frameUpgrade）。
 {id:'abyss-trident',box:'classic',name:'沧溟神戟',note:'海神三叉戟的升级版：鎏金荆棘环托起沧溟之门，三叉神戟电光跳动，三层蓝焰巨翼扇动。',upgrade:{from:'sea-trident',price:150},look:'classic'},
] as const satisfies readonly {id:string;box:FrameBoxId;name:string;note:string;upgrade?:{from:string;price:number};look?:'classic'}[];
export type AvatarFrameId=typeof avatarFrames[number]['id'];
export type AvatarFrame=typeof avatarFrames[number];
/** 机缘匣奖池（docs/TREASURE_SHOP.md）：每启匣一次按权重（合计 1000）开出一档奖励。金档是灵环，只出这个机缘匣里自己还没有的款；
 * 紫档是一张灵符，直接收进储物戒；蓝、绿、白档是羽币，按盒价的固定比例返还（取整到 5，至少 5）；「空空如也」什么也不出。2026-12-09 群主调整：每抽 30 羽币，灵环 5%，空空如也 30%。
 * 2026-12-10 宗主要求灵宠丹药也能抽到：还魂丹（蓝档）4%、回春丹（绿档）6%，收进储物戒的丹药里，这 10% 从 5 羽币的白档里匀出（15%→5%）。同一个机缘匣连续
 * frameDrawPity-1 次没出灵环时，下一抽必出灵环（天道酬勤），出了灵环就重新计数。 */
export const frameDrawPity=10;
export type FramePrizeTier='gold'|'purple'|'blue'|'green'|'white'|'none';
/** 灵宠丹药 a draw may open (lib/domain/pet-battle-rules.ts battlePotions), kept in the member's pets.potions. */
export type FramePotion='heal'|'revive';
export const framePotionNames:Record<FramePotion,string>={heal:'回春丹',revive:'还魂丹'};
export const framePotionEffects:Record<FramePotion,string>={heal:'灵宠服下回复 50% 气血。',revive:'灵宠服下回满气血并解除重伤。'};
export const framePrizeTiers:{tier:FramePrizeTier;name:string}[]=[{tier:'gold',name:'金'},{tier:'purple',name:'紫'},{tier:'blue',name:'蓝'},{tier:'green',name:'绿'},{tier:'white',name:'白'},{tier:'none',name:'空'}];
export const frameDrawOdds=[
 {tier:'gold',weight:50},
 {tier:'purple',talisman:'double',weight:20},
 {tier:'purple',talisman:'streak',weight:45},
 {tier:'purple',talisman:'proxy',weight:50},
 {tier:'purple',talisman:'shield',weight:105},
 {tier:'blue',share:2/3,weight:95},
 {tier:'blue',potion:'revive',weight:40},
 {tier:'green',share:1/3,weight:185},
 {tier:'green',potion:'heal',weight:60},
 {tier:'white',share:2/15,weight:50},
 {tier:'none',weight:300},
] as const satisfies readonly ({tier:'gold';weight:number}|{tier:'none';weight:number}|{tier:'purple';talisman:string;weight:number}|{tier:'blue'|'green'|'white';share:number;weight:number}|{tier:'blue'|'green';potion:FramePotion;weight:number})[];
export const frameDrawTotalWeight=frameDrawOdds.reduce((n,o)=>n+o.weight,0);
export type FrameDrawOdd=typeof frameDrawOdds[number];
/** The 羽币 a coin prize pays for a box of this price. */
export function framePrizeCoins(price:number,share:number){return Math.max(5,Math.round(price*share/5)*5)}
/** One draw, as kept on the member (the latest few) and shown in their own shop view. `batch` is set on every draw of a
 * 十连启匣: the request id of the whole 十连, so the shop can show the ten together. */
export type FrameDrawRecord={requestId:string;box:FrameBoxId;at:number;tier:FramePrizeTier;frameId?:AvatarFrameId;talisman?:string;coins?:number;potion?:FramePotion;batch?:string};
/** The 常驻 box price, kept for older clients that read treasureShop.frameBox. */
export const frameBoxPrice=frameBoxes[0].price;
/** A drawn frame the member does not want can be sold back for this many 羽币; it leaves the collection and can be drawn again. */
export const frameSellPrice=50;
const frameIds=avatarFrames.map(f=>f.id) as [AvatarFrameId,...AvatarFrameId[]];
export function isAvatarFrame(id:unknown):id is AvatarFrameId{return typeof id==='string'&&(frameIds as string[]).includes(id)}
export function frameName(id:string){return avatarFrames.find(f=>f.id===id)?.name??'灵环'}
/** The frames a box can draw; an upgrade-only frame (with `upgrade`) is never in a box. */
export function framesInBox(box:FrameBoxId):AvatarFrame[]{return avatarFrames.filter(f=>f.box===box&&!('upgrade' in f))}
/** The upgrade offered for a frame, if any: the frame it becomes, its name and the 羽币 it costs. */
export function frameUpgradeFor(id:string):{to:AvatarFrameId;name:string;price:number}|undefined{
 for(const f of avatarFrames)if('upgrade' in f&&f.upgrade.from===id)return {to:f.id,name:f.name,price:f.upgrade.price};
}
/** The frame an upgrade-only frame was upgraded from (it takes that frame's place in its box), or the id itself. */
export function frameBase(id:AvatarFrameId):AvatarFrameId{
 const f=avatarFrames.find(f=>f.id===id);return f&&'upgrade' in f?f.upgrade.from:id;
}
/** A frame with look:'classic' shows its 清雅原版 (round, original colours) in every theme, 水墨江湖 included, and the
 * avatar inside it stays round there too. */
export function frameAlwaysClassic(id:string){const f=avatarFrames.find(f=>f.id===id);return !!f&&'look' in f&&f.look==='classic'}
/** Boxes on sale: those with at least one frame, in shelf order. */
export function openFrameBoxes(){return frameBoxes.filter(b=>framesInBox(b.id).length>0)}
/** The worn frame shown on a member's avatar; an unknown or unowned id shows nothing. */
export function wornFrame(p:{avatarFrame?:string;avatarFrames?:{id:string}[]}|undefined):AvatarFrameId|undefined{
 const id=p?.avatarFrame;return isAvatarFrame(id)&&(p?.avatarFrames??[]).some(f=>f.id===id)?id:undefined;
}
