import {z} from 'zod';
import {fieldIds,fields,fieldWeight,isFieldId,type FieldId,type FieldSettings} from './pet-fields';
import {isClubOwner} from './ownership';
import {fail,type Account,type State} from './types';

/** 宗主的斗法场地设置（docs/PET_FIELDS.md）：开关、每块场地出现的权重、在一段时间里固定一块场地。只有宗主能改，副宗主不行。
 * 改了从下一场开打起生效；已经开打或打完的场次照原来的场地回放。 */
export const fieldWeightMax=100,fieldFixMaxHours=72;
const weight=z.number().int().min(0).max(fieldWeightMax);
export const petFieldsInput=z.object({
 enabled:z.boolean(),
 /** 不发的场地用默认权重 */
 weights:z.object(Object.fromEntries(fieldIds.map(id=>[id,weight.optional()])) as Record<FieldId,z.ZodOptional<typeof weight>>).strict().optional(),
 /** 固定一块场地几小时；null 或不发是不固定 */
 fixed:z.object({field:z.string().refine(isFieldId),hours:z.number().int().min(1).max(fieldFixMaxHours)}).strict().nullable().optional(),
}).strict();

export function petFields(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以改斗法场地');
 const c=petFieldsInput.parse(input),before=fieldView(s,now);
 const weights=Object.fromEntries(fieldIds.flatMap(id=>{const w=c.weights?.[id];return w===undefined||w===fields[id].weight?[]:[[id,w]]})) as Partial<Record<FieldId,number>>;
 if(c.enabled&&!c.fixed&&fieldIds.every(id=>(weights[id]??fields[id].weight)===0))fail('至少要有一块场地的权重大于 0');
 const fixed=c.fixed?{field:c.fixed.field as FieldId,until:now+c.fixed.hours*3600_000}:undefined;
 const next:FieldSettings={...(c.enabled?{}:{off:true}),...(Object.keys(weights).length?{weights}:{}),...(fixed?{fixed}:{})};
 if(Object.keys(next).length)s.settings.petFields=next;else delete s.settings.petFields;
 const reason=!c.enabled?'关闭斗法场地，每场都是平地':fixed?`斗法场地固定为「${fields[fixed.field].name}」${c.fixed!.hours} 小时`:Object.keys(weights).length?'调整斗法场地出现权重':'斗法场地恢复默认';
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petFields',reason,changes:{before,after:fieldView(s,now)}});
}

/** 给所有球友看的：场地开没开、每块的权重（已折上默认值）、现在是不是固定了一块。 */
export function fieldView(s:Pick<State,'settings'>,now:number){
 const set=s.settings.petFields,fixed=set?.fixed&&now<set.fixed.until&&isFieldId(set.fixed.field)?set.fixed:null;
 return {off:!!set?.off,weights:Object.fromEntries(fieldIds.map(id=>[id,fieldWeight(id,set)])) as Record<FieldId,number>,fixed};
}
export type FieldView=ReturnType<typeof fieldView>;
