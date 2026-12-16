import assert from 'node:assert/strict';
import test from 'node:test';
import {bossPierce,bossShare,petDefense,petMaxHp} from '../lib/domain/pet-battle-rules';
import {bossFighter,raidFight,type RaidFighter} from '../lib/domain/pet-raid-rules';

type Stage='baby'|'adult'|'ascend';
const team=(kind:'jinwu'|'fire'|'dragon'|'tiger',level:number,stage:Stage):RaidFighter[]=>Array.from({length:6},(_,i)=>{
 const max=petMaxHp(kind,stage,level);return {kind,stage,level,hp:max,max,defense:petDefense(kind,stage,level),petId:'t'+i,name:kind+i};
});
const boss=(guard:number)=>({...bossFighter({kind:'jiuying',name:'九婴',level:100,max:4500000,hp:4500000,boost:1.25,guard}),aoe:3,aoeName:'吐息'});
/** 一场里按气血上限扣在首领身上的（悬日灼烤、首领身上的灼烧中毒）和直接打出的。 */
function split(r:ReturnType<typeof raidFight>){
 let share=0,direct=0;
 for(const s of r.steps){
  if(s.by===0&&s.note)for(const m of s.note.matchAll(/悬日灼烤 (\d+)/g))share+=Number(m[1]);
  if(s.by===1&&s.kind==='burn')share+=s.burn??0;
  if(s.by===0&&s.hits)direct+=s.hits.reduce((n,h)=>n+(h.damage||0),0);
 }
 return {share,direct};
}

test('首领抗性：按气血上限扣的伤害一场最多是直接伤害的 25%',()=>{
 assert.equal(bossShare.ratio,.25);
 for(const [kind,level,stage] of [['jinwu',1,'baby'],['jinwu',30,'ascend'],['jinwu',100,'ascend'],['fire',1,'baby'],['fire',100,'ascend']] as const)
  for(const guard of [2,10])for(const seed of [7,77,777]){
   const r=raidFight(team(kind,level,stage),boss(guard),seed),{share,direct}=split(r);
   assert.equal(r.damage,share+direct,`${kind} Lv.${level} 合计对得上`);
   assert.ok(share<=Math.floor(direct*bossShare.ratio)+1,`${kind} Lv.${level} 护体 ${guard}: ${share} > ${direct}×25%`);
  }
});

test('首领抗性：弱队不再靠悬日灼烤拿大半伤害；旧战报照旧',()=>{
 const weak=split(raidFight(team('jinwu',1,'baby'),boss(10),7));
 assert.ok(weak.share<=weak.direct*bossShare.ratio+1);
 const old=split(raidFight(team('jinwu',1,'baby'),boss(10),7,bossShare.since-1));
 assert.ok(old.share>old.direct,'v75 及以前的战报按原来的灼烤重放');
});

test('每个首领都按普通身形算百分比（bulk > 1）',()=>{
 for(const max of [5000,4500000,100000000])assert.ok((bossFighter({kind:'jinwu',name:'金乌',level:100,max,hp:max,boost:1,guard:1}).bulk??0)>1);
});

test('首领破防上限：无视防御的招打首领最多无视一半防御；没有破防招的照旧',()=>{
 assert.equal(bossPierce.keep,.5);
 const thunder=(bv:number)=>raidFight(team('dragon',100,'ascend'),boss(10),7,bv).steps.filter(s=>s.by===0&&s.move==='thunder').flatMap(s=>s.hits??[]).filter(h=>!h.miss);
 const [before,after]=[thunder(bossPierce.since-1),thunder(bossPierce.since)];
 assert.ok(before.length&&after.length);
 const avg=(h:{damage:number}[])=>h.reduce((n,x)=>n+x.damage,0)/h.length;
 assert.ok(avg(after)<avg(before)*.8,`雷霆 ${avg(after)} 应明显低于 ${avg(before)}`);
 for(const seed of [7,77])assert.deepEqual(raidFight(team('tiger',100,'ascend'),boss(10),seed,bossPierce.since).steps.map(s=>s.hits?.map(h=>h.damage)),
  raidFight(team('tiger',100,'ascend'),boss(10),seed,bossPierce.since-1).steps.map(s=>s.hits?.map(h=>h.damage)));
});
