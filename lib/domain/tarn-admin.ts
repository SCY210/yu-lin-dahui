import {z} from 'zod';
import {exchangeIds,exchangeLimits,initialTarnExchange,permanent} from './tarn-exchange';
import {isClubOwner} from './ownership';
import {initialTarnRewards,prizeLimits} from './tarn-rewards';
import {fail,type Account,type State} from './types';

const whole=(max:number)=>z.number().int().min(0).max(max);
const row=(max:number)=>z.union([
 z.tuple([whole(max),whole(max),whole(max)]),
 z.tuple([whole(max),whole(max),whole(max),whole(max),whole(max)])
]);
export const tarnRewardsInput=z.object({
 revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),
 base:row(prizeLimits.moon),marks:row(prizeLimits.marks),chance:row(prizeLimits.percent),
 daily:whole(prizeLimits.moon),risk:whole(prizeLimits.moon),doubleMarks:whole(prizeLimits.marks),
 overflow:whole(prizeLimits.moon),lunaChance:whole(prizeLimits.percent),lunaPity:z.number().int().min(1).max(prizeLimits.pity)
}).strict().refine(e=>e.base.length===e.marks.length&&e.marks.length===e.chance.length,'各境奖励须一一对应');

export function changeTarnRewards(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以调整落羽潭奖励');
 const before=s.settings.tarnRewards??initialTarnRewards,edit=tarnRewardsInput.parse(input);
 if(edit.revision!==before.revision||edit.base.length<before.base.length)fail('409: 落羽潭奖励已更新，请重新打开面板核对');
 const after={...edit,revision:before.revision+1};
 s.settings.tarnRewards=after;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petTarnRewards',reason:'调整落羽潭奖励，下一次正式入潭起生效',changes:{before,after}});
}

const offer=z.object({
 id:z.enum(exchangeIds),price:z.number().int().min(1).max(exchangeLimits.price),limit:whole(exchangeLimits.weekly)
}).strict().refine(item=>permanent(item.id)===(item.limit===0),'补给按周限购，永久光环仅可兑换一次');
export const tarnExchangeInput=z.object({
 revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),
 items:z.array(offer).min(1).max(exchangeIds.length).refine(items=>new Set(items.map(x=>x.id)).size===items.length,'同一奖励不能重复上架')
}).strict();

export function changeTarnExchange(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以调整月羽兑换');
 const before=s.settings.tarnExchange??initialTarnExchange,edit=tarnExchangeInput.parse(input);
 if(edit.revision!==before.revision)fail('409: 月羽小筑已更新，请重新打开面板核对');
 const after={...edit,revision:before.revision+1};
 s.settings.tarnExchange=after;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petTarnExchange',reason:'调整月羽小筑兑换奖励，保留当周已兑次数和已有光环',changes:{before,after}});
}
