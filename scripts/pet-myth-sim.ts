/** 山海试用：和演武场一样先配招再用 manualFight。只构造本机副本，不请求练习次数或战绩。
 * npx esbuild scripts/pet-myth-sim.ts --bundle --platform=node --format=esm --outfile=.test-output/myths.mjs
 * node .test-output/myths.mjs [每对种子数=128] [等级=20] [技能等级=1] [种子起点=0] */
import {practiceLineups,practicePet} from '../lib/client/pet-practice';
import {battleRulesVersion,skillMaxLevel,type FightStage} from '../lib/domain/pet-battle-rules';
import {petKinds,petMaxLevel} from '../lib/domain/pet-catalog';
import {battleGrade,battleInfo,type BattleKind} from '../lib/domain/pet-trial';
import {mythSkills,type MythKind,type MythMove} from '../lib/domain/pet-myths';
import {manualFight,type ManualMove} from '../lib/domain/pet-manual-battle';

const [n=128,level=20,skill=1,offset=0]=process.argv.slice(2).map(Number);
if(![n,level,skill,offset].every(Number.isSafeInteger)||n<1||level<1||level>petMaxLevel||skill<1||skill>skillMaxLevel||offset<0)throw Error('参数应为有效的种子数、等级、技能等级和种子起点');
const trial=Object.keys(mythSkills) as MythKind[];
const roster:BattleKind[]=[...trial,...petKinds.filter(k=>['红','金','传说'].includes(battleGrade[k]))];

// 固定两手后交还托管，双方轮流当玩家。只是同一套出招脚本，不等于真人胜率。
function opening(stage:FightStage):Record<MythKind,[MythMove,MythMove]>{
 const baby=stage==='baby',top=stage==='ascend';
 return {
  dijiang:['djPair',top?'djDrum':'djTap'],bifang:['bfWarn',top?'bfSky':'bfBeak'],
  fuzhu:['fzMark',top?'fzFlood':'fzFord'],qinglong:['qlRise',top?'qlSea':'qlRipple'],
  zhuque:['zqSend',top?'zqSky':baby?'zqSpark':'zqCall'],zhulong:[baby?'zlHour':'zlNight',top?'zlEclipse':'zlDay'],
  qiongqi:['qqSnarl',top?'qqHunt':baby?'qqBite':'qqWing'],taowu:['twRush',baby?'twFang':'twStand'],
  taotie:top?['ttFeast','ttBite']:['ttBite',baby?'ttSnap':'ttMeal'],
  xiezhi:['xzAsk',top?'xzJudge':baby?'xzTap':'xzMirror'],pixiu:['pxStore',top?'pxVault':'pxCoin'],
  huodou:['hdSpit',top?'hdBlaze':baby?'hdBite':'hdGulp'],wenyao:['wyLeap',top?'wySky':baby?'wyFin':'wyDive'],
  feilian:['flGale',top?'flEight':baby?'flPeck':'flCalm'],dangkang:['dkBrace',top?'dkHarvest':baby?'dkTusk':'dkFeast'],
  kui:['kuDrum',top?'kuStorm':baby?'kuStep':'kuRoar'],
 };
}
const score=()=>({won:0,total:0});
type Score=ReturnType<typeof score>;
function add(s:Score,won:boolean){s.total++;if(won)s.won++}
const show=(s:Score)=>s.total?(s.won/s.total*100).toFixed(1)+'% ('+s.total+')':'无样本';

function run(stage:FightStage){
 const plans=opening(stage);
 const pets=roster.map((kind,i)=>{
  const p=practicePet(kind,stage,level,'calm',i<trial.length);
  p.skills=Object.fromEntries(p.moves.map(m=>[m,skill]));
  return p;
 });
 const results=trial.map(()=>({overall:score(),same:score(),first:score(),second:score(),control:score(),up:score(),manual:score()}));
 let auto=0,manual=0;
 for(let a=0;a<trial.length;a++)for(let b=a+1;b<roster.length;b++){
  const same=battleGrade[roster[a]]===battleGrade[roster[b]],both=b<trial.length;
  const pair=Math.imul(a+1,0x85ebca6b)^Math.imul(b+1,0xc2b2ae35);
  for(const [i,j] of [[a,b],[b,a]]){
   const [mine,theirs]=practiceLineups([[pets[i]],[pets[j]]],1);
   for(let r=1;r<=n;r++){
    const seed=(pair^Math.imul(offset+r,0x9e3779b1))>>>0;
    const play=(moves:ManualMove[],finish=true)=>manualFight(mine,theirs,seed,battleRulesVersion,moves,finish);
    const st=play([]),first=st.steps.find(s=>s.kind==='skill')?.by;
    if(!st.end||first===undefined)throw Error('练习未正常结束');
    auto++;
    for(const [side,k,other] of [[0,i,j],[1,j,i]]){
     const result=results[k];if(!result)continue;
     const won=st.end.winner===side;
     if(same){
      add(result.overall,won);add(both?result.same:result.control,won);
      if(both)add(first===side?result.first:result.second,won);
     }else if(battleGrade[roster[other]]==='传说'||battleGrade[roster[k]]==='红')add(result.up,won);
    }
    if(!both||!same)continue;
    const moves:ManualMove[]=[];
    for(const move of plans[trial[i]]){
     if(play(moves,false).end)break;
     moves.push({type:'skill',skill:move});
    }
    const scripted=play(moves);
    if(!scripted.end)throw Error('手动练习未正常结束');
    add(results[i].manual,scripted.end.winner===0);manual++;
   }
  }
 }
 console.log(stage+' · 托管 '+auto+' 场 · 手动两招后托管 '+manual+' 场');
 console.log('试用名录\t同品合计\t同品试用\t其中先手\t其中后手\t同品图鉴\t对更高品\t手动开局对同品试用');
 for(const [i,r] of results.entries())console.log([battleInfo(trial[i])!.label,...[r.overall,r.same,r.first,r.second,r.control,r.up,r.manual].map(show)].join('\t'));
}
console.log('练习规则 v'+battleRulesVersion+' · 温和 Lv.'+level+' · 默认本命 Lv.'+skill+' · 每对 '+n+' 种子换边（起点 '+offset+'）');
for(const stage of ['baby','adult','ascend'] as const)run(stage);
