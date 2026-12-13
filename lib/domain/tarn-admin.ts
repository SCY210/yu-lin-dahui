import {z} from 'zod';
import {isClubOwner} from './ownership';
import {initialTarnRewards,prizeLimits} from './tarn-rewards';
import {fail,type Account,type State} from './types';

const whole=(max:number)=>z.number().int().min(0).max(max);
const triple=(max:number)=>z.tuple([whole(max),whole(max),whole(max)]);
export const tarnRewardsInput=z.object({
 revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),
 base:triple(prizeLimits.moon),marks:triple(prizeLimits.marks),chance:triple(prizeLimits.percent),
 daily:whole(prizeLimits.moon),risk:whole(prizeLimits.moon),doubleMarks:whole(prizeLimits.marks),
 overflow:whole(prizeLimits.moon),lunaChance:whole(prizeLimits.percent),lunaPity:z.number().int().min(1).max(prizeLimits.pity)
}).strict();

export function changeTarnRewards(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以调整落羽潭奖励');
 const before=s.settings.tarnRewards??initialTarnRewards,edit=tarnRewardsInput.parse(input);
 if(edit.revision!==before.revision)fail('409: 落羽潭奖励已更新，请重新打开面板核对');
 const after={...edit,revision:before.revision+1};
 s.settings.tarnRewards=after;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petTarnRewards',reason:'调整落羽潭奖励，下一次正式入潭起生效',changes:{before,after}});
}
