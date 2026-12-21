import {petRarities,type PetKind,type PetRarity} from './pet-catalog';

/** 灵蛋召唤（docs/PET_SUMMON.md，2026-12-21 宗主）：灵宠园唯一的买蛋方式，照《寻灵》的召唤（U29 方案，宗主 2026-12-20 定数值）。
 * 花灵兽币召出一颗还没孵的灵蛋：先按稀有度分档抽，再在这一档里平分。这里只有蛋池、数值和抽取算法，服务端和页面共用，
 * 不改任何存档（扣币、发蛋、保底计数在 lib/domain/pets.ts petSummon）。 */

/** 蛋池（共 60 种）：不含限定灵宠（宗主 2026-12-21「召唤不能出限定灵宠」）。限定的是谱尼和只能宗主赠送的
 * （六角、灵鸭、灵兔、星穗灵鹿、朏朏、潮铃水豚、玄曜九尾、珍珠灵猫、两只天狮兽）。首领战的凶水八宠和圣诞四宠能召
 * （宗主 2026-12-21「网页版的首领战的是可以出的」，和《寻灵》横屏一样）。
 * 每一档都写明，不从图鉴推导：新灵宠不会自动进池，要进池就改这里和 tests/pet-summon.test.ts。 */
export const petSummonPool:Record<PetRarity,readonly PetKind[]>={
 R:['qing','fire','water','mink','pangolin'],
 SR:['dragon','phoenix','qilin','tiger','turtle','kun','fairy','psyduck','pikachu','wolf','panda','leopard','huodou','wenyao',
  'lanternmouse','qingliox','dewrabbit','cloudsheep','dawnrooster','nightdog','springpig',
  'fengxi','dafeng','xiushe','yayu','zaochi','tiangou','snowpuff','pinehog'],
 SSR:['fuzhu','bifang','dijiang','feiyue','qinglong','zhuque','zhulong','qiongqi','taowu','taotie','xiezhi','pixiu','feilian','dangkang',
  'wakingtiger','raindragon','incensesnake','emberhorse','thundermonkey','giftcoon'],
 SP:['arceus','baize','kui','jiuying','jinwu','polardeer'],
};
export const petSummonKinds:readonly PetKind[]=petRarities.flatMap(r=>petSummonPool[r]);
export const inSummonPool=(kind:string)=>(petSummonKinds as readonly string[]).includes(kind);

/** 宗主 2026-12-20 定的数值：一抽 100 灵兽币，十连 1000；四档 62% / 30% / 6.5% / 1.5%（千分数）；连续 40 抽没出 SSR 或 SP，
 * 第 40 抽必出其一；十连里至少一颗 SR 以上。 */
export const petSummon={price:100,ten:10,pity:40,rates:{R:620,SR:300,SSR:65,SP:15} as Record<PetRarity,number>} as const;
export const petSummonName='灵蛋召唤';
/** 一位球友只留最近这么多颗的召唤记录（至少留最新的一次）。 */
export const summonLogEggs=30;
const high=(r:PetRarity)=>r==='SSR'||r==='SP';

/** 服务端随机数（[0,1)）：用 Web Crypto，不用 Math.random。 */
export function secureRandom(){
 const box=new Uint32Array(1);crypto.getRandomValues(box);
 return box[0]/0x100000000;
}
const pick=<T,>(list:readonly T[],roll:number)=>list[Math.min(list.length-1,Math.max(0,Math.floor(roll*list.length)))];
/** 在给定的几档里按原来的比例抽一档。从最稀有的往下数，浮点误差不会多给稀有档。 */
function tier(among:readonly PetRarity[],roll:number):PetRarity{
 const total=among.reduce((n,r)=>n+petSummon.rates[r],0);
 let left=Math.min(total-1,Math.max(0,Math.floor(roll*total)));
 for(const r of [...among].reverse()){if(left<petSummon.rates[r])return r;left-=petSummon.rates[r]}
 return among[0];
}
/** 抽 count 颗。misses 是这之前连续多少抽没出 SSR 或 SP：到第 pity 抽必出 SSR 或 SP（保底），出了就归零。
 * 十连的最后一颗，前九颗都是 R 时只在 SR 以上里抽。每颗用两个随机数：一个定档，一个定种类。 */
export function summonDraw(misses:number,count:number,random:()=>number){
 const eggs:{kind:PetKind;rarity:PetRarity;guaranteed:boolean}[]=[];
 for(let i=0;i<count;i++){
  const pity=misses+1>=petSummon.pity,floor=count===petSummon.ten&&i===count-1&&eggs.every(e=>e.rarity==='R');
  const rarity=pity?tier(['SSR','SP'],random()):floor?tier(['SR','SSR','SP'],random()):tier(petRarities,random());
  eggs.push({kind:pick(petSummonPool[rarity],random()),rarity,guaranteed:pity||floor});
  misses=high(rarity)?0:misses+1;
 }
 return {eggs,misses};
}
/** 公示用：每一档的概率（百分数）和档内每只的概率。 */
export const summonOdds=()=>petRarities.map(rarity=>({rarity,rate:petSummon.rates[rarity]/10,each:petSummon.rates[rarity]/10/petSummonPool[rarity].length,kinds:petSummonPool[rarity]}));
