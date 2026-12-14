import {z} from 'zod';
import {isClubOwner} from './ownership';
import {isScroll,reservedScrollName} from './pet-practice-books';
import {fail,type State,type Account} from './types';
import {petKinds,petInfo} from './pet-catalog';
import {artIds,petArts,skillsAt,skillEffectId,type ArtId,type SkillId} from './pet-battle-rules';
import {artElements,editKey,hostile,statuses,timed,triggers,type CraftedId,type Design,type Studio} from './pet-design';

const percent=z.number().min(0).max(100),power=z.number().min(0).max(8);
const draft=z.object({
 replace:z.boolean(),power:power.optional(),power5:power.optional(),heal:percent.optional(),heal5:percent.optional(),
 drain:percent.optional(),crit:percent.optional(),bonus:power.optional(),cool:z.number().int().min(0).max(12).optional(),
 hits:z.number().int().min(1).max(5).optional(),pierce:z.boolean().optional(),status:z.enum(statusesKeys()).optional(),
 turns:z.number().int().min(1).max(5).optional(),trigger:z.enum(Object.keys(triggers) as [keyof typeof triggers,...(keyof typeof triggers)[]]).optional(),
 threshold:percent.optional(),chance:percent.optional()
}).strict();
function statusesKeys(){return Object.keys(statuses) as [keyof typeof statuses,...(keyof typeof statuses)[]]}
const revision=z.number().int().nonnegative();
const key=z.string().min(1).max(40);
const inputSchema=z.discriminatedUnion('type',[
 z.object({type:z.literal('atlas'),revision,values:z.object({opening:z.number().int().min(0).max(2),ward:z.number().min(0).max(40),burst:z.number().min(0).max(200),pierce:percent,immuneHeal:percent,observe:z.boolean()}).strict().nullable()}).strict(),
 z.object({type:z.literal('skin'),revision,values:z.object({threshold:percent,heal:percent}).strict().nullable()}).strict(),
 z.object({type:z.literal('edit'),revision,kind:z.union([z.enum(petKinds),z.literal('art')]),skill:key,rule:draft.nullable()}).strict(),
 z.object({type:z.literal('create'),revision,id:key.optional(),name:z.string().trim().regex(/^[\p{Script=Han}a-zA-Z0-9·]{2,14}$/u,'秘术名限 2 至 14 个汉字、字母、数字或间隔号'),
  element:z.enum(artElements),active:z.boolean(),rule:draft}).strict(),
]);
function validate(rule:Design,passive:boolean,basic:boolean){
 if(passive){
  if(!rule.heal||Object.keys(rule).some(k=>!['replace','heal'].includes(k))||rule.replace)fail('涅槃只能调整复活气血，且必须大于 0');
  return;
 }
 if(basic&&rule.cool)fail('普通攻击不能有冷却');
 if(rule.power5!==undefined&&(rule.power===undefined||rule.power5<rule.power))fail('请填写初始倍率，满级倍率不能更小');
 if(rule.heal5!==undefined&&(rule.heal===undefined||rule.heal5<rule.heal))fail('请填写初始回复，满级回复不能更小');
 if(!rule.replace){
  if(Object.keys(rule).length===1)fail('至少调整一个数值');
  if(Object.keys(rule).some(k=>!['replace','power','power5','heal','heal5','cool','drain','crit'].includes(k)))fail('请先切换到改写效果');
  if(rule.power===0)fail('去掉攻击请使用改写效果');
  return;
 }
 const status=rule.status??'none',trigger=rule.trigger??'cast';
 if(!rule.power&&!rule.heal&&!rule.bonus&&status==='none')fail('至少设置一种伤害、回复或状态');
 if(basic&&!rule.power)fail('普通攻击需要保留伤害');
 if(!rule.power&&(rule.power5||(!rule.bonus&&(rule.drain||rule.pierce||rule.crit!==undefined||hostile(status)))||(rule.hits??1)>1||['crit','miss','immune','hit'].includes(trigger)))fail('此效果需要先设置攻击倍率');
 if((trigger==='miss'||trigger==='immune')&&(hostile(status)||rule.drain))fail('未命中时不能吸血或给对方施加状态');
 if(timed(status)&&!rule.turns)fail('请填写持续回合');
 if((trigger==='low'||trigger==='execute')&&!rule.threshold)fail('请填写气血门槛');
 if(!rule.power&&rule.chance===0)fail('这招不会生效，请调整触发几率');
}

export function saveSkillDesign(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以调校技能与制作秘术');
 const c=inputSchema.parse(input);
 const old=s.settings.petStudio;
 if(c.revision!==(old?.revision??0))fail('409: 技能已经更新，请刷新后再调整');
 const studio:Studio={...old,revision:c.revision+1,edits:{...old?.edits},arts:{...old?.arts}};
 let label:string,target:string,before:unknown,after:unknown;
 if(c.type==='atlas'||c.type==='skin'){
  target=c.type;label=c.type==='atlas'?'昆仑白泽 · 白泽图与观微':'樱冠六角 · 透明';
  before=studio[c.type];after=c.values;
  if(!c.values)delete studio[c.type];
  else if(c.type==='atlas')studio.atlas=c.values;
  else studio.skin=c.values;
 }else if(c.type==='edit'){
  const move=c.kind==='art'?!isScroll(c.skill)&&artIds.includes(c.skill as ArtId)?petArts[c.skill as ArtId]:undefined:skillsAt(c.kind,'ascend').find(x=>x.id===c.skill);
  if(!move)fail('没有这个技能');
  target=editKey(c.kind,c.skill);
  label=(c.kind==='art'?'通用设置':petInfo(c.kind)!.label)+' · '+move.name;
  before=studio.edits[target];after=c.rule;
  if(c.rule){
   validate(c.rule,skillEffectId(c.skill as SkillId)==='rebirth',move.cd===0);
   if(c.kind!=='baize'&&c.rule.trigger==='full')fail('只有白泽可以选满图触发');
   studio.edits[target]=c.rule;
  }else{
   if(!before)fail('这招已是原始设置');
   delete studio.edits[target];
  }
 }else{
  const id=(c.id??'art_'+crypto.randomUUID().replaceAll('-','')) as CraftedId;
  if(c.id&&!Object.hasOwn(studio.arts,id))fail('没有这门自制秘术');
  if(!c.id&&Object.keys(studio.arts).length>=24)fail('最多保存 24 门自制秘术，可编辑已有秘术');
  if(!c.rule.replace||!c.rule.cool||c.rule.trigger==='full')fail('自制秘术需要设置效果和冷却，不能使用白泽专属条件');
  validate(c.rule,false,false);
  // 系统试招不能通过同名配方冒充正式秘术；既有同名自制书仍可停用、调整或改名。
  if(reservedScrollName(c.name)&&studio.arts[id]?.name!==c.name)fail('已有同名秘术');
  if(Object.entries(studio.arts).some(([k,r])=>k!==id&&r.name===c.name)||Object.values(petArts).some(art=>art.name===c.name))fail('已有同名秘术');
  target=id;label=c.name;before=studio.arts[id];
  studio.arts[id]={...c.rule,name:c.name,element:c.element,active:c.active};
  after=studio.arts[id];
 }
 s.settings.petStudio=studio;
 s.audits.push({id:crypto.randomUUID(),actor:a.id,at:now,action:'petSkillDesign',reason:(c.type==='create'?c.id?'修改秘术':'制作秘术':after?'调校技能':'恢复原招')+' · '+label,
  changes:{target,revision:studio.revision,before:before??null,after}});
}
