/** 三势秘术平衡（斗法规则第 67 版，docs/PET_SKILLS.md「三势相克」）：化形 Lv.20、技能全 Lv.5，每只随机带两本能学的系统秘术，
 * 和同稀有度的随机对手互打。按每本书统计携带方的胜率和势克次数，看有没有一本独强或白给。
 * 运行：node_modules/.bin/tsx scripts/pet-stance-sim.ts [场数] [版本] */
import {artsFor,edgeOf,fight,petDefense,petMaxHp,petArts,skillsAt,type ArtId,type Fighter} from '../lib/domain/pet-battle-rules';
import {doubleProtection} from '../lib/domain/pet-practice-books';
import {stanceOf} from '../lib/domain/pet-stances';
import {petKinds,type PetKind} from '../lib/domain/pet-catalog';
const n=Number(process.argv[2]??20000),v=Number(process.argv[3]??67),level=20,stage='ascend' as const;
const kinds=petKinds.filter(k=>k!=='puni');
let seed=12345;const rand=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
const pick=<T,>(a:readonly T[])=>a[Math.floor(rand()*a.length)];
function pet(kind:PetKind):Fighter{
 const max=petMaxHp(kind,stage,level),own=skillsAt(kind,stage).map(s=>s.id),legal=artsFor(kind,undefined,{v});
 const carry:ArtId[]=[];
 for(let t=0;t<20&&carry.length<2;t++){const a=pick(legal);if(!carry.includes(a)&&!doubleProtection([...carry,a]))carry.push(a)}
 const skills:Fighter['skills']={};for(const id of [...own,...carry])skills[id]=5;
 return {kind,stage,level,hp:max,max,defense:petDefense(kind,stage,level),skills,arts:carry,moves:[...carry,own[1],own[0]]};
}
const win:Record<string,[number,number]>={},tag:Record<string,number>={},kindWin:Record<string,[number,number]>={};let counters=0,fights=0;
for(let i=0;i<n;i++){
 const ka=pick(kinds),kb=pick(kinds.filter(k=>k!==ka&&edgeOf(k)===edgeOf(ka)));if(!kb)continue;
 const a=pet(ka),b=pet(kb),r=fight(a,b,i*7919+13,v);fights++;
 for(const [f,side] of [[a,0],[b,1]] as const){const kw=kindWin[f.kind]??=[0,0];kw[1]++;if(r.winner===side)kw[0]++;for(const id of f.arts??[]){const w=win[f.kind+'|'+id]??=[0,0];w[1]++;if(r.winner===side)w[0]++}}
 for(const st of r.steps){if(st.note?.includes('势克')){counters++;const k=st.move;tag[k]=(tag[k]??0)+1}}
}
// 同种灵宠里带这本和不分书时的胜率差，按携带次数加权，去掉「哪些灵宠能学」的影响。
const lift:Record<string,[number,number]>={};
for(const [key,[w,t]] of Object.entries(win)){const [kind,id]=key.split('|'),[kw,kt]=kindWin[kind];const l=lift[id]??=[0,0];l[0]+=(w/t-kw/kt)*t;l[1]+=t}
const rows=Object.entries(lift).map(([id,[d,t]])=>[id,d/t,t] as const).sort((x,y)=>y[1]-x[1]);
console.log(`v${v} ${fights} 场，平均每场势克 ${(counters/fights).toFixed(2)} 次`);
for(const [id,d,t] of rows)console.log(`${petArts[id as ArtId].name.padEnd(5,'　')} ${stanceOf(id)??'-'}  同种胜率差 ${(d*100>=0?'+':'')}${(d*100).toFixed(1)}%  携带 ${t}  势克 ${tag[id]??0}`);
