import {battleRulesVersion,replayableFrom,type BattleHit,type BattleResult,type SkillId} from '../domain/pet-battle-rules';
import type {DuelState} from '../domain/pet-duel-rules';
import type {PetBattleLog} from '../domain/pet-catalog';

type Moment={at:string;who:0|1;what:string;facts:string[]};
type Candidate=Moment&{group:number;score:number;action:boolean;finish:boolean};
type Observed={by:0|1;name?:string;move?:SkillId;note?:string;passive?:boolean;hits?:BattleHit[];heal?:number;clearHeal?:number;burn?:number;down?:boolean;rise?:boolean;stunned?:boolean;foiled?:boolean;charmed?:boolean;clear?:0|1};

function observed(s:Observed,lost:number){
 const hits=s.hits??[],facts:string[]=[];
 if(lost>0)facts.push('对手气血净减 '+lost);
 if(hits.some(h=>h.missReason==='dodge'))facts.push('有攻击被闪避');
 if(hits.some(h=>h.missReason==='accuracy'))facts.push('有攻击失手');
 if(hits.some(h=>h.miss&&!h.missReason))facts.push('有攻击落空');
 if(hits.some(h=>h.immune))facts.push('有攻击被免伤');
 if(hits.some(h=>h.crit&&h.damage>0))facts.push('打出了会心');
 if(hits.some(h=>h.strong&&h.damage>0))facts.push('命中时有克制');
 if(hits.some(h=>h.weak&&h.damage>0))facts.push('命中时被克制');
 if(hits.some(h=>h.plateGuard))facts.push('触发石板护身');
 if((s.move==='edict'||s.move==='plume')&&s.name?.startsWith('破妄·')&&hits.some(h=>h.damage>0))facts.push('战报记载破妄命中');
 if(s.note==='虎踞蓄势'||s.note==='浴火重燃，下一击 ×2')facts.push('战报记载蓄力');
 if(s.heal)facts.push('回复 '+s.heal+' 点气血');
 if(s.clearHeal)facts.push('透明时回复 '+s.clearHeal+' 点气血');
 if(s.burn)facts.push('持续伤害 '+s.burn);
 if(s.rise)facts.push('出现重生或回溯');else if(s.down)facts.push('有灵宠倒下');
 if(s.charmed)facts.push('因魅惑没能出招');else if(s.stunned||s.foiled)facts.push('这次出招没能发动');
 if(s.clear!==undefined)facts.push('触发透明');
 return facts;
}

function major(candidates:Candidate[],settled:string):{moments:Moment[];settled:string;first:0|1|undefined}{
 const first=candidates.find(x=>x.action),last=candidates.find(x=>x.finish);
 const top=[...candidates].filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 const chosen=new Map<number,Moment>();
 for(const x of [last,first,...top]){
  if(!x)continue;
  const prior=chosen.get(x.group);
  const moment:Moment={at:x.at,who:x.who,what:x.what,facts:x===first?['战报记载的首个招式',...x.facts]:x.facts};
  if(prior){
   if(x===first&&prior.what===x.what&&prior.who===x.who)chosen.set(x.group,{...prior,facts:['战报记载的首个招式',...prior.facts]});
   continue;
  }
  chosen.set(x.group,moment);
  if(chosen.size===3)break;
 }
 return {first:first?.who,moments:[...chosen.entries()].sort((a,b)=>a[0]-b[0]).map(([,value])=>value),settled};
}

const side=(i:number)=>(1-i) as 0|1;
export const reviewVersion=(v:number)=>Number.isInteger(v)&&v>=replayableFrom&&v<=battleRulesVersion;

/** 只接受与结算相符的历史重放；不展示任意战报备注或技能面板里的隐藏加成。 */
export function battleReview(log:PetBattleLog,result:BattleResult|null){
 if(!reviewVersion(log.v)||!result||result.winner!==log.winner||result.knockout!==log.knockout)return;
 let prev:[number,number]=[log.attacker.hp,log.defender.hp];
 const finish=result.knockout?result.steps.findLastIndex(s=>s.down===true&&s.hp[side(result.winner)]===0):-1;
 const list=result.steps.map((s,i)=>{
  const foe=side(s.by),loss=Math.max(0,prev[foe]-s.hp[foe]),swing=Math.abs(s.hp[0]-prev[0])+Math.abs(s.hp[1]-prev[1]);
  prev=s.hp;
  const facts=observed(s,loss),action=!s.passive&&!s.burn&&!s.stunned&&!s.foiled;
  return {at:s.round===0?'开场':'第 '+s.round+' 回合',group:s.round,who:s.by,what:s.burn?'持续伤害':s.name,action,finish:i===finish,score:swing+facts.length,facts};
 });
 return major(list,result.knockout?'以击倒结束。':'打满回合，按这场规则用剩余气血判胜。');
}

export function teamBattleReview(log:PetBattleLog,st:DuelState|null){
 const end=st?.end,team=log.team;
 if(!reviewVersion(log.v)||!st||!end||!team||end.winner!==log.winner||(end.reason==='knockout')!==log.knockout||
  !st.sides.every((x,i)=>x.pets.length===team.ends[i]?.length&&x.pets.every((p,j)=>p.hp===team.ends[i][j])))return;
 let prev:[number[],number[]]=[team.attackers.map(x=>x.hp),team.defenders.map(x=>x.hp)];
 const finish=st.steps.findLastIndex(s=>end.reason==='knockout'&&s.down===true&&s.hp[side(end.winner)].every(x=>x===0)||end.reason==='forfeit'&&s.kind==='forfeit');
 const list=st.steps.map((s,i)=>{
  const foe=side(s.by),loss=s.hp[foe].reduce((n,h,j)=>n+Math.max(0,prev[foe][j]-h),0);
  const swing=s.hp.reduce((n,list,by)=>n+list.reduce((d,h,j)=>d+Math.abs(h-prev[by][j]),0),0);
  prev=s.hp;
  const facts=observed(s,loss);
  const what=s.kind==='forfeit'?'认输':s.kind==='replace'?'替补上场':s.kind==='switch'?'主动换宠':s.kind==='burn'?'承受持续伤害':s.name??'未能出招';
  return {at:'战报第 '+(i+1)+' 步',group:i,who:s.by,what,action:s.kind==='skill',finish:i===finish,
   score:swing+facts.length,facts};
 });
 return major(list,end.reason==='knockout'?'以一方全部倒下结束。':end.reason==='limit'?'打满步数，按这场规则用剩余气血判胜。':end.reason==='forfeit'?'以一方认输结束。':'以一方离场判负结束。');
}
export type BattleReview=NonNullable<ReturnType<typeof battleReview>>;
