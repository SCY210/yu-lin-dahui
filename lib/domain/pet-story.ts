import {z} from 'zod';
import {battleRulesVersion,petDefense,petMaxHp,type SkillId,type FightStage,type ArtId} from './pet-battle-rules';
import {duelWaitingFor,readySkills,type DuelFighter} from './pet-duel-rules';
import {battleInfo} from './pet-trial';
import {manualFight,type ManualMove} from './pet-manual-battle';
import {storyNodes,storyStart,storyCoins,type StoryNode} from './pet-story-script';

export const storyInput=z.discriminatedUnion('type',[
 z.object({type:z.literal('continue'),rev:z.number().int().nonnegative().safe()}).strict(),
 z.object({type:z.literal('choose'),rev:z.number().int().nonnegative().safe(),choice:z.string().min(1).max(40)}).strict(),
 z.object({type:z.literal('begin'),rev:z.number().int().nonnegative().safe()}).strict(),
 z.object({type:z.literal('move'),rev:z.number().int().nonnegative().safe(),skill:z.string().min(1).max(40)}).strict(),
 z.object({type:z.literal('switch'),rev:z.number().int().nonnegative().safe(),to:z.number().int().min(0).max(1)}).strict(),
 z.object({type:z.literal('retreat'),rev:z.number().int().nonnegative().safe()}).strict(),
 z.object({type:z.literal('claim'),rev:z.number().int().nonnegative().safe()}).strict(),
]);
export type StoryInput=z.infer<typeof storyInput>;
type Attempt={seed:number;version:number;ours:DuelFighter[];theirs:DuelFighter[];moves:ManualMove[]};
export type StoryState={version:1;rev:number;node:string;clues:string[];found?:string[];branch?:'witness'|'record'|'sealed';mistakes?:number;hint?:string;losses:number;attempt?:Attempt;last?:{win:boolean;text:string};claimed?:true;startedAt?:number;finishedAt?:number};
export const initialStory=(start=storyStart):StoryState=>({version:1,rev:0,node:start,clues:[],losses:0});
export function stampStory(previous:StoryState,next:StoryState,now:number){
 if(previous.rev===0&&previous.startedAt===undefined)next.startedAt=now;
 if(previous.node!=='done'&&next.node==='done'&&next.finishedAt===undefined)next.finishedAt=now;
 return next;
}
type Kind=DuelFighter['kind'];
const kits:Partial<Record<Kind,SkillId[]>>={
 fire:['foxfire','ember','sanmei','pojun'],qing:['gust','breeze','tailwind','pojun'],water:['veil','surge','nourish','xuanbing'],turtle:['coil','mountain','budong','pojun'],
 qilin:['jade','quake','bliss','pojun'],dragon:['scale','roar','thunder','shenlei'],arceus:['jade','quake','bliss','pojun'],
};
function pet(kind:Kind,name:string,level:number,side:'loan'|'npc',i:number,stage:FightStage='ascend',ratio=1,boost=1):DuelFighter{
 const max=Math.round(petMaxHp(kind,stage,level)*ratio);
 const moves=kits[kind], arts=moves?.filter((x):x is ArtId=>['pojun','xuanbing','shenlei','sanmei','budong'].includes(x));
 return {kind,stage,level,hp:max,max,name,petId:side+'-'+i,defense:petDefense(kind,stage,level),boost,
  ...(moves?{moves,arts,skills:Object.fromEntries(moves.map(x=>[x,side==='loan'?5:3]))}:{})};
}
type Spec={ours:Kind[];theirs:[Kind,string,number,number][];hint:string};
const encounters:Record<string,Spec>={
 ink:{ours:['qing'],theirs:[['water','界线墨影',.78,.72]],hint:'用疾风维持压力；清风护羽只在需要保险时用。'},
 paper:{ours:['water'],theirs:[['fire','守柜纸狮',.9,.85]],hint:'水招克火；冰封成功后，下一招用伤害而不是连着补血。'},
 hound:{ours:['turtle'],theirs:[['dragon','巡档兽',.86,.75]],hint:'雷不擅长破土，玄蛇缠会持续扣血。已无险情时打镇岳。'},
 current:{ours:['qing','water'],theirs:[['turtle','网前潮灵',1,.87],['fire','潮眼',.8,.82]],hint:'第一只是土，用风；第二只是火，留灵鲤在那个阶段。'},
 defend:{ours:['turtle','water'],theirs:[['tiger','守桥兽',.91,.89],['fire','断缆焰',.9,.85]],hint:'对虎先留护体，见到蓄力别空放；火出来时可以换灵鲤。'},
 expose:{ours:['phoenix','qing'],theirs:[['kun','卷阁墨云',.92,.88],['turtle','旧制影兽',.9,.85]],hint:'灵凰的火克风，收拾第一只后可以让青雀对土。'},
 drum:{ours:['fire'],theirs:[['qing','失声小锣',.88,.8]],hint:'风怕火；用狐火优先抢压力。'},
 wax:{ours:['qing'],theirs:[['turtle','护印偶',.86,.84]],hint:'青雀的风招克土；留强招破掉对方血线。'},
 cold:{ours:['phoenix','water'],theirs:[['kun','冷鸦',.87,.86],['fire','冻窗灯影',.87,.86]],hint:'灵凰火招压风，水宠压火，换宠会占一次动作。'},
 mirage:{ours:['dragon','water'],theirs:[['water','借声蜃',.93,.84],['dragon','雷幕回声',.83,.82]],hint:'雷招先打水怪；对方换成雷后可继续用灵龙，或找空隙让灵鲤补控。'},
 public:{ours:['water','phoenix'],theirs:[['fire','火封瓣',.89,.8],['kun','风钟兽',.94,.85]],hint:'水对火，火对风；两个借宠分开留给各自对手。'},
 knot:{ours:['qing','phoenix'],theirs:[['turtle','旧结甲影',.91,.84],['kun','翻桩风影',.91,.86]],hint:'先借风打土，保留火宠应付风。'},
 map:{ours:['turtle','qing'],theirs:[['dragon','雷印回影',.91,.85],['turtle','土印回影',.86,.8]],hint:'雷不擅破土，玄武稳住第一段；让青羽灵雀用风打第二段。'},
 spare:{ours:['phoenix','water'],theirs:[['kun','旧场风影',.93,.89],['fire','旧球火影',.9,.86]],hint:'火打风，水打火；不必让先锋硬吃下一只。'},
 sealed:{ours:['dragon','qing'],theirs:[['water','抄卷水障',.92,.84],['turtle','外栏守墨',.9,.8]],hint:'雷破水，风破土。注意别把同一卷塞给两个岗位。'},
 keeper:{ours:['arceus','water'],theirs:[['qilin','最后一块负碑',1,.92],['fire','两岸锣影',1,.88]],hint:'阿尔宙斯会在开场定系，先主动用制裁；尾声的火交给灵鲤。'},
};
function open(spec:Spec,s:StoryState,seed:number):Attempt{
 const relief=s.losses>=2?1.27:s.losses===1?1.1:1;
 return {seed,version:battleRulesVersion,moves:[],
  ours:spec.ours.map((k,i)=>pet(k,['借用先锋','借用后援'][i],20,'loan',i,'ascend',relief)),
  theirs:spec.theirs.map(([k,n,h,b],i)=>pet(k,n,20,'npc',i,'ascend',h,b))};
}
const run=(a:Attempt)=>manualFight(a.ours,a.theirs,a.seed,a.version,a.moves);
type StoryGraph=Readonly<Record<string,StoryNode>>;
const has=(nodes:StoryGraph,s:StoryState,ids?:string[])=>!ids||ids.every(id=>s.found?.includes(id)||!!nodes[id]?.clue&&s.clues.includes(nodes[id].clue!));
function visit(nodes:StoryGraph,s:StoryState,to:string){
 s.node=to;delete s.attempt;delete s.last;delete s.hint;delete s.mistakes;s.losses=0;
 const clue=nodes[s.node]?.clue;if(clue&&!s.clues.includes(clue))s.clues.push(clue);
 if(clue){const found=s.found??=[];if(!found.includes(to))found.push(to)}
}
export function stepStory(previous:StoryState,cmd:StoryInput,seed:()=>number,nodes:StoryGraph=storyNodes){
 const s=structuredClone(previous),node=nodes[s.node];
 if(!node)throw Error('剧情存档无法读取');
 if(cmd.type==='claim'&&s.claimed)return s;
 if(cmd.rev!==s.rev)throw Error('剧情进度已变化，请同步后继续');
 const fail=()=>{throw Error('当前章节不能这么做')};
 function settle(attempt:Attempt){
  const r=run(attempt);
  if(!r.end)return;
  const win=r.end.winner===0;
  if(win)visit(nodes,s,node.next!);else{delete s.attempt;s.losses++}
  s.last={win,text:win?'借宠已收回，下一幕已解锁。':'借宠已收回。可以重试；不会扣出征次数、正式气血或灵兽币。'};
 }
 switch(cmd.type){
  case 'continue':if(!node.next||node.fight||node.choices)fail();visit(nodes,s,node.next!);break;
  case 'choose':{
   const choice=node.choices?.find(x=>x.id===cmd.choice);if(!choice)fail();
   if(!has(nodes,s,choice?.requires))throw Error(choice?.missing??'还缺一项证据');
   if(choice?.wrong){s.hint=choice.wrong;s.mistakes=(s.mistakes??0)+1;break}
   if(!choice?.to)fail();
   if(choice?.branch){if(s.branch)fail();s.branch=choice.branch}
   visit(nodes,s,choice!.to!);break;
  }
  case 'begin':
   if(!node.fight||s.attempt)fail();
   s.attempt=open(encounters[node.fight!],s,seed());delete s.last;settle(s.attempt);break;
  case 'retreat':
   if(!s.attempt)fail();delete s.attempt;
   s.last={win:false,text:'已收回借宠，可以从这场战斗开头再挑战。'};break;
  case 'move':case 'switch':{
   if(!s.attempt)fail();
   const a=s.attempt!;if(a.moves.length>=110)fail();
   a.moves.push(cmd.type==='move'?{type:'skill',skill:cmd.skill as SkillId}:{type:'switch',to:cmd.to});
   settle(a);
   break;
  }
  case 'claim':if(s.node!=='done')fail();s.claimed=true;break;
 }
 s.rev++;return s;
}
export function viewStory(s:StoryState,nodes:StoryGraph=storyNodes,reward=storyCoins){
 const node=nodes[s.node];
 const fight=s.attempt?run(s.attempt):null;
 const a=fight?.sides[0],b=fight?.sides[1];
 const roster=(side:NonNullable<typeof a>)=>side.pets.map(x=>({name:x.name,kind:x.f.kind,species:battleInfo(x.f.kind)?.label??x.f.kind,hp:x.hp,max:x.f.max}));
 const battle=fight&&a&&b?{
  ours:roster(a),theirs:roster(b),active:[a.active,b.active],replace:fight.replace===0,
  actions:duelWaitingFor(fight)===0&&fight.replace!==0?readySkills(fight,0).map(x=>({id:x.id,name:x.name,effect:x.effect})):[],
  switches:a.pets.flatMap((x,i)=>i!==a.active&&x.hp>0?[{to:i,name:x.name}]:[]),
  log:fight.steps.slice(-7).map(x=>({name:x.name??'',side:x.by,note:x.note??'',hits:x.hits?.map(h=>h.miss?'落空':h.immune?'免伤':String(h.damage))??[],heal:x.heal??0,down:!!x.down})),
 }:null;
 const receipt=s.branch==='sealed'?'你选择先公开案号、密封署名。':s.branch==='record'?'你选择让两岸先看见卷宗。':s.branch==='witness'?'你选择先接证人上岸。':undefined;
 const lines=s.node==='done'&&receipt?[...node.lines,receipt]:node.lines;
 return {rev:s.rev,node:s.node,chapter:node.chapter,title:node.title,lines,done:s.node==='done',clues:s.clues,branch:s.branch,
  hint:s.hint,last:s.last,reward,claimed:!!s.claimed,losses:s.losses,battle,
  canContinue:!!node.next&&!node.fight&&!node.choices,canBegin:!!node.fight&&!s.attempt,tactic:node.fight?encounters[node.fight].hint:undefined,
  court:node.court,options:node.choices?.map(c=>({id:c.id,label:c.label,...(!has(nodes,s,c.requires)?{locked:c.missing??'还缺一项证据'}:{})}))??[]};
}
export type StoryView=ReturnType<typeof viewStory>;
