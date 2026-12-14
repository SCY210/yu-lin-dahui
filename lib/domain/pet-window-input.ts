import {z} from 'zod';
import {isClubOwner} from './ownership';
import {maxWinWindows,winWindowProblem} from './pet-win-windows';
import {fail,type Account,type State} from './types';

/** 服务端统一校验星期、区间、重叠与最大段数；两份时段独立授权、独立保存。 */
export const winWindowsInput=z.array(z.object({days:z.array(z.number().int().min(1).max(7)).min(1).max(7),start:z.string().length(5),end:z.string().length(5)}).strict()).max(maxWinWindows).superRefine((rows,ctx)=>{
 const message=winWindowProblem(rows);if(message)ctx.addIssue({code:'custom',message});
});

export const dungeonHoursInput=z.object({
 revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),
 windows:winWindowsInput.nullable()
}).strict();

export function changeDungeonHours(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以调整暮羽开放时段');
 const before=s.settings.petDungeonHours??{revision:0},edit=dungeonHoursInput.parse(input);
 if(edit.revision!==before.revision)fail('409: 暮羽开放时段已更新，请重新打开核对');
 // null 是明确恢复默认的操作。保留修订号，防止旧编辑器重新覆盖新配置。
 const after={revision:before.revision+1,...(edit.windows===null?{}:{windows:edit.windows})};
 s.settings.petDungeonHours=after;
 const reason=edit.windows===null?'恢复暮羽异闻默认开放时段':edit.windows.length?'调整暮羽开放时段，共 '+edit.windows.length+' 段':'暂停暮羽异闻新入场';
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petDungeonHours',reason,changes:{before,after}});
}
