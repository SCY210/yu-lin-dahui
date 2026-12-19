import {petInfo,type PetKind} from './pet-catalog';

/** 每周山海试炼只用灵宠的主系和试炼专属招式。它不是斗法，不读取正式战力、血量、品级或次数。 */
export const weeklyLoans=['water','fire','qing'] as const;
export type TrialTeam=readonly [PetKind,PetKind,PetKind];
export type TrialSlot=0|1|2;
export const trialSlots=[0,1,2] as const;
export const trialSkills=['guard','focus','mend','strike','clean','lead','rest'] as const;
export type TrialSkill=typeof trialSkills[number];
export type TrialMove={slot:TrialSlot;skill:TrialSkill};
export const trialLimit=9;
type TrialWave={hit:number;heavy?:true;charge?:number;release?:true;fog?:number};
export type Challenge={
 id:'stone'|'break'|'road';name:string;enemy:PetKind;goal:string;progress:string;need:number;
 tip:string;hp:number;waves:TrialWave[];skills:TrialSkill[];
};
const challenges:Challenge[]=[
 {id:'stone',name:'守望潮碑',enemy:'taowu',goal:'守住七轮，三次重击都要挡掉至少 5 点伤害。',progress:'挡住重击',need:3,
  tip:'平潮时蓄势，下一轮换灵宠开盾。水幕能挡 5 点，焰盾蓄势后能挡 6 点。',hp:12,skills:['guard','focus','mend'],
  waves:[{hit:3},{hit:6,heavy:true},{hit:3},{hit:7,heavy:true},{hit:2},{hit:7,heavy:true},{hit:4}]},
 {id:'break',name:'截断惊雷',enemy:'xiezhi',goal:'三次蓄雷中打断两次。每次只有两轮，必须把韧性打到 0。',progress:'打断蓄雷',need:2,
  tip:'蓄雷前先蓄势。火系和风系接力破势，可削 4＋2＋3 点韧性。只开盾挡雷不算打断。',hp:14,skills:['strike','focus','guard'],
  waves:[{hit:2},{hit:0,charge:8},{hit:7,release:true},{hit:3},{hit:0,charge:9},{hit:7,release:true},{hit:2},{hit:0,charge:8},{hit:7,release:true}]},
 {id:'road',name:'雾渡青丘',enemy:'qiongqi',goal:'八轮内护送幼兽走过四段山道。连续两段必须换不同的灵宠领路。',progress:'护送路程',need:4,
  tip:'瘴气会积累，每层每轮额外伤 1 点，护盾挡不住。先清瘴再赶路，遇伏可以开盾。',hp:21,skills:['lead','clean','guard','rest'],
  waves:[{hit:1,fog:1},{hit:3,fog:1},{hit:1},{hit:4,fog:2},{hit:1},{hit:3,fog:1},{hit:4,fog:1},{hit:1}]},
];
/** madridWeek 的第 2972 周始于马德里 2026-12-14 周一。按当地日历周轮换，不用固定毫秒倒计时。 */
export const weeklyChallenge=(week:number)=>challenges[((week-2972)%3+3)%3];
export function weeklyDates(week:number){
 const label=(offset:number)=>{const d=new Date((week*7-3+offset)*86400000);return (d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日'};
 return {from:label(0),to:label(6),next:label(7)};
}
const traits={
 水:{ward:'水幕',block:5,force:2,purge:2},土:{ward:'石壁',block:6,force:2,purge:1},
 风:{ward:'风障',block:3,force:3,purge:3},火:{ward:'焰盾',block:4,force:4,purge:1},
 雷:{ward:'雷障',block:3,force:5,purge:1},圣:{ward:'灵障',block:4,force:3,purge:2},雪:{ward:'雪幕',block:5,force:2,purge:2},
};
export function trialTrait(kind:PetKind){
 const element=petInfo(kind)!.element[0] as keyof typeof traits;
 return {element:element==='圣'?'圣灵':element,...traits[element]};
}
// 只做常数次阵容检查，不在手机上搜索通关路径。三只借宠总能过关。
export function trialTeamIssue(c:Challenge,team:TrialTeam){
 const roles=team.map(trialTrait);
 if(c.id==='stone'&&roles.every(t=>t.block<4))return '这队护盾偏弱，换入水系或土系，或恢复借宠。';
 if(c.id==='break'){
  const [a,b]=roles.map(t=>t.force).sort((a,b)=>b-a);
  if(a+b<6)return '两只灵宠的破势合计至少要有 6 点，试试火系或雷系。';
 }
 if(c.id==='road'&&roles.every(t=>t.purge<2))return '雾太浓，需要一只清瘴至少 2 层的灵宠，试试水系或风系。';
 return '';
}
export type TrialRun={
 turn:number;hp:number;progress:number;energy:number[];boost:number;fog:number;charge:number;
 last?:TrialSlot;phase:'play'|'win'|'lose';reason:string;logs:string[];invalid?:string;
};
const incomingFog=(state:TrialRun,wave:TrialWave)=>state.fog+(wave.fog??0);
const charging=(state:TrialRun,wave:TrialWave)=>wave.charge??state.charge;
/** 按行动前显示的本轮情况检查，服务端重放与界面禁用走完全相同的前置条件。 */
export function trialChoice(c:Challenge,s:TrialRun,team:TrialTeam,{slot,skill}:TrialMove){
 const t=trialTrait(team[slot]),wave=c.waves[s.turn],fog=incomingFog(s,wave);
 const option=(name:string,cost:number,detail:string,why='')=>({name,cost,detail,why:why||(s.energy[slot]<cost?'灵力不足，换同伴上场':'')});
 switch(skill){
  case 'guard':return option(t.ward,2,'抵挡 '+(t.block+s.boost)+' 点直接伤害');
  case 'focus':return option('蓄势',0,'下轮'+(c.id==='stone'?'护盾':'破势或护盾')+' +2，不叠加');
  case 'mend':return option('补碑',1,'受击前恢复 4 点碑力',s.hp===c.hp?'碑力已满':'');
  case 'strike':return option('破势',2,'削减 '+(t.force+s.boost)+' 点韧性',!charging(s,wave)?'尚未蓄雷':'');
  case 'lead':return option('领路',1,'护送幼兽前进一段',fog>=2?'瘴气过浓，需先清瘴':s.last===slot?'上段由它领路，需换同伴':'');
  case 'clean':return option('清瘴',2,'驱散 '+t.purge+' 层瘴气',!fog?'没有瘴气':'');
  case 'rest':return option('调息',0,'本轮全队各回 1 点灵力');
 }
}
export function trialForecast(c:Challenge,s:TrialRun){
 const w=c.waves[s.turn],next=c.waves[s.turn+1];
 if(!w||s.phase!=='play')return null;
 const forecast=(wave:TrialWave)=>wave.charge?'蓄雷 · 韧性 '+wave.charge:wave.release?'落雷 · 未打断伤 '+wave.hit:
  (wave.fog?'瘴气 +'+wave.fog+' · ':'')+(wave.heavy?'重击':'突袭')+' '+wave.hit;
 return {now:forecast(w),next:next?forecast(next):'本轮结束',fog:incomingFog(s,w),charge:charging(s,w)};
}
/** 一次挑战最多九步。周次、阵容和动作由服务端验证，不接受客户端的胜负、进度、气血或伤害。 */
export function replayTrial(c:Challenge,team:TrialTeam,moves:readonly TrialMove[]):TrialRun{
 const s:TrialRun={turn:0,hp:c.hp,progress:0,energy:[2,2,2],boost:0,fog:0,charge:0,phase:'play',reason:'',logs:[]};
 if(moves.length>c.waves.length)return {...s,invalid:'行动超出本关轮数'};
 for(const move of moves){
  const {slot,skill}=move;
  if(s.phase!=='play'||!c.skills.includes(skill)||!trialSlots.includes(slot))return {...s,invalid:'本轮不能这样行动'};
  const choice=trialChoice(c,s,team,move);
  if(choice.why)return {...s,invalid:choice.why};
  const wave=c.waves[s.turn],kind=team[slot],t=trialTrait(kind),notes=[petInfo(kind)!.label+' · '+choice.name];
  const shield=skill==='guard'?t.block+s.boost:0;
  let hit=wave.hit;
  s.energy=s.energy.map((n,i)=>slot===i&&skill!=='rest'?n-choice.cost:Math.min(2,n+1));
  if(c.id==='stone'){
   if(skill==='mend'){const heal=Math.min(4,c.hp-s.hp);s.hp+=heal;notes.push('补碑 +'+heal)}
   if(wave.heavy){
    if(shield>=5){s.progress++;notes.push('挡住重击')}
    else s.reason='重击只挡住了 '+shield+' 点，需要至少 5 点。下次在重击前蓄势，留灵力开盾。';
   }
  }else if(c.id==='break'){
   s.charge=charging(s,wave);
   if(skill==='strike'){
    const force=Math.min(t.force+s.boost,s.charge);
    s.charge-=force;notes.push('削韧 '+force);
    if(!s.charge){s.progress++;hit=0;notes.push('蓄雷打断')}
   }
   if(wave.release&&s.charge){
    notes.push('还剩 '+s.charge+' 点韧性，落雷未被打断');
    s.charge=0;
    if(s.progress+c.waves.slice(s.turn+1).filter(w=>w.charge).length<c.need)s.reason='剩下的蓄雷次数不够了。蓄势后让两只灵宠连续破势。';
   }
  }else{
   s.fog=incomingFog(s,wave);
   if(skill==='lead'){s.progress++;s.last=slot;notes.push('前进一段')}
   if(skill==='clean'){const purge=Math.min(s.fog,t.purge);s.fog-=purge;notes.push('清瘴 '+purge+' 层')}
   if(s.fog)notes.push('瘴伤 '+s.fog);
   if(s.progress+c.waves.length-s.turn-1<c.need)s.reason='山道封闭前已来不及走完四段。瘴气低于两层时换同伴领路。';
  }
  s.boost=skill==='focus'?2:0;
  const blocked=Math.min(shield,hit),damage=hit-blocked+s.fog;
  if(blocked)notes.push('挡伤 '+blocked);
  notes.push('受伤 '+damage);
  s.hp=Math.max(0,s.hp-damage);
  s.logs.push(notes.join('，'));
  s.turn++;
  if(!s.hp)s.reason=c.id==='stone'?'潮碑已碎。平潮时可以用补碑恢复碑力。':c.id==='break'?'雷击耗尽了阵心。先看落雷倒计时，优先把韧性打空。':'幼兽气血耗尽。用清瘴免去持续伤害，伏击时记得开盾。';
  if(s.reason)s.phase='lose';
  else if(s.progress>=c.need&&(c.id!=='stone'||s.turn===c.waves.length))s.phase='win';
  else if(s.turn===c.waves.length){s.phase='lose';s.reason='已到最后一轮，本周目标还差 '+(c.need-s.progress)+' 次。'}
 }
 return s;
}
