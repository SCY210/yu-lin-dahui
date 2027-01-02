import {raw} from './store';
import type {State} from './domain/types';

// 灵宠搬到寻灵（寻灵仓库 docs/PET_DATA_SPLIT.md）：切换时在库里写一行 settings(id='pet-split')，
// 从那一刻起羽林大会不再改任何灵宠数据：维护不跑灵宠的结算，定时发放跳过灵兽币和灵宠道具，灵宠接口回 410，
// 万一还有写入要改灵宠，save() 整批拒绝。删掉这一行就恢复原样（退回用）。
export const petFreezeKey='pet-split';
const ttl=10_000;
let cached:{db:D1Database;until:number;frozen:boolean}|undefined;
/** 灵宠是否已冻结。同一个 isolate 里缓存 10 秒；切换脚本写入开关后至少等一分钟再导出。 */
export async function petsFrozen(db:D1Database=raw()){
 const now=Date.now();
 if(cached&&cached.db===db&&cached.until>now)return cached.frozen;
 const frozen=!!await db.prepare('SELECT 1 AS x FROM settings WHERE id=?').bind(petFreezeKey).first();
 cached={db,until:now+ttl,frozen};
 return frozen;
}
export function forgetPetFreeze(){cached=undefined}

const stable=(v:unknown):string=>v===null||typeof v!=='object'?JSON.stringify(v)??'null':Array.isArray(v)?`[${v.map(stable).join(',')}]`
 :`{${Object.keys(v as object).filter(k=>(v as Record<string,unknown>)[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable((v as Record<string,unknown>)[k])).join(',')}}`;
/** 内容相同就算没变。写入的副本大多与原值同序，先比原文，只有不同才按键名排序再比一次。 */
const unchanged=(a:unknown,b:unknown)=>a===b||JSON.stringify(a)===JSON.stringify(b)||stable(a)===stable(b);
/** 灵宠相关的设置：和导入脚本 scripts/split/pet-split.mjs 用同一条规则。 */
export const isPetSettingKey=(key:string)=>/^pet|^lingxu$|^lingyuan$|^tarn/.test(key);
type RewardPlan=NonNullable<State['settings']['rewardSchedules']>[number];
export const isPetRewardPlan=(plan:RewardPlan)=>{const r=plan.reward as {currency?:string;petItem?:string};return r.currency==='pet'||!!r.petItem};

/** 这次写入改了哪样灵宠数据；没改就是 null。 */
export function petChangeIn(previous:State,next:State):string|null{
 const before=new Map(previous.players.map(p=>[p.id,p.pets]));
 for(const p of next.players)if(!unchanged(p.pets,before.get(p.id)))return '灵宠';
 const known=new Set(previous.treasureLedger.map(r=>r.id));
 if(next.treasureLedger.some(r=>r.currency==='pet'&&!known.has(r.id)))return '灵兽币';
 const a=previous.settings as Record<string,unknown>,b=next.settings as Record<string,unknown>;
 for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(isPetSettingKey(k)&&!unchanged(a[k],b[k]))return '灵宠设置';
 const pet=(s:State)=>stable((s.settings.rewardSchedules??[]).filter(isPetRewardPlan))+stable((s.settings.redPackets??[]).filter(r=>r.currency==='pet'));
 if(pet(previous)!==pet(next))return '灵兽币红包或定时发放';
 return null;
}
/** 灵宠的接口：冻结以后在羽林大会一律 410。 */
export function petApi(pathname:string){return /^\/api\/(pet-[a-z-]+|lingyuan)(\/|$)/.test(pathname)}
