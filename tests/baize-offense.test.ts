import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atlasWard,canRebirth,carrySkillLevels,fight,movesOf,petMaxHp,side,skillsAt,skillDamageFactor,type Fighter,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelHit,startDuel} from '../lib/domain/pet-duel-rules';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {fightLearning,carriedMoves,skillLevel} from '../lib/domain/pet-skills';
import type {PetKind,PetRecord} from '../lib/domain/pet-catalog';

const fighter=(kind:PetKind)=>{
 const max=petMaxHp(kind,'ascend',20);
 return {kind,stage:'ascend' as const,level:20,hp:max,max,petId:kind,name:kind};
};
const duel=(seed=1)=>startDuel([{playerId:'a',pets:[fighter('baize')]},{playerId:'b',pets:[fighter('turtle')]}],seed,45);
function play(st:ReturnType<typeof duel>,skill:SkillId){
 st.turn=0;
 return applyDuelMove(st,0,{type:'skill',skill})[0];
}

test('白泽化形四招皆可主动出手，旧修炼和配招按原槽位承接，不写回旧存档',()=>{
 const old:PetRecord={kind:'baize',id:'z',at:1,affinity:3000,source:'raid',skills:{basic:2,plume:5,cry:3,pojun:5},arts:['pojun'],loadout:['plume','cry','rebirth','pojun']};
 const before=structuredClone(old);
 assert.deepEqual(carriedMoves(old,'ascend'),['reveal','siphon','edict','pojun']);
 assert.equal(skillLevel(old,'reveal'),5);
 assert.equal(fightLearning(old,'ascend').skills?.siphon,3);
 assert.equal(carrySkillLevels('baize',{cry:3,siphon:4})?.siphon,4);
 assert.equal(skillLevel(old,'edict'),1);
 assert.deepEqual(old,before);
 assert.equal(skillDamageFactor(5,45,'baize'),1.4);
 assert.deepEqual(skillsAt('baize','baby',45).map(s=>s.id),['basic','reveal']);
 assert.deepEqual(skillsAt('baize','adult',45).map(s=>s.id),['basic','reveal','siphon']);
 assert.deepEqual(skillsAt('baize','ascend',44).map(s=>s.id),['basic','plume','cry','rebirth']);
 assert.equal(canRebirth(fighter('baize'),44),true);
 assert.equal(canRebirth(fighter('baize'),45),false);
 assert.equal(canRebirth(fighter('phoenix'),45),true);
 const st=duel();st.sides[0].pets[0].hp=1;st.turn=1;
 const fatal=applyDuelMove(st,1,{type:'skill',skill:'slam'})[0];
 assert.ok(fatal.down&&!fatal.rise);
});

test('白泽图开局护身、受击减伤，照骨识破护体，破妄穿防并耗尽层数',()=>{
 const st=duel(),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 assert.equal(me.insight,1);
 assert.equal(atlasWard(me,45),.15);
 assert.equal(atlasWard(me,44),0);
 const copy=()=>structuredClone(st);
 const plain=copy();plain.sides[0].pets[0].insight=0;
 const base=duelHit(plain,plain.sides[1].pets[0],plain.sides[0].pets[0],1);
 me.insight=2;
 assert.ok(base.damage>0&&Math.abs(duelHit(st,foe,me,1).damage-base.damage*.7)<=1);
 me.insight=0;foe.guard=1;
 assert.match(play(st,'reveal').note!,/白泽图 2\/2/);
 const uncharged=copy();uncharged.sides[0].pets[0].insight=0;
 const burst=play(st,'edict'),normal=play(uncharged,'edict');
 assert.equal(burst.name,'破妄·万象天诛');
 assert.ok(burst.hits![0].damage>normal.hits![0].damage*1.35);
 assert.equal(me.insight,0);
});

test('归元印只吸实际扣血，观微尊重免伤，失手和控制不会免费补图回血',()=>{
 const st=duel(),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 me.hp=10;foe.hp=10;
 assert.equal(play(st,'siphon').heal,6);
 assert.equal(me.hp,16);
 const blocked=duel(),p=blocked.sides[0].pets[0],q=blocked.sides[1].pets[0];
 p.hp-=90;q.clear=2;
 const hit=play(blocked,'edict');
 assert.equal(hit.hits![0].immune,true);assert.equal(q.hp,q.f.max);
 assert.equal(hit.heal,Math.round(p.f.max*.2));assert.equal(p.insight,2);assert.equal(p.cd.edict,0);
 p.stunned=true;q.clear=0;
 assert.ok(play(blocked,'edict').stunned);assert.equal(p.insight,2);
 for(let seed=1;seed<200;seed++){
  const miss=duel(seed),z=miss.sides[0].pets[0];z.hp-=90;
  const action=play(miss,'siphon');
  if(!action.hits![0].miss)continue;
  assert.equal(z.insight,1);assert.equal(action.heal,undefined);assert.ok(z.cd.siphon);return;
 }
 assert.fail('未覆盖失手');
});

test('首领仍使用旧技能和原伤害，出战白泽可破妄，旧战报和其他灵宠不变',()=>{
 const boss={...bossFighter({kind:'baize',name:'白泽',level:100,max:100000,hp:100000,boost:.9,guard:3}),aoe:3,noElement:true};
 assert.deepEqual(movesOf(boss,45),movesOf(boss,44));
 assert.equal(side(boss,45).insight,undefined);
 const a=fighter('tiger'),b=fighter('phoenix');
 for(let seed=1;seed<=12;seed++){
  assert.deepEqual(raidFight([a,b],boss,seed,45),raidFight([a,b],boss,seed,44));
  assert.deepEqual(fight(a,b,seed,45),fight(a,b,seed,44));
 }
 const result=raidFight([fighter('baize')],boss,1,45);
 assert.ok(result.steps.some(x=>x.by===0&&x.name?.startsWith('破妄·')));
 assert.ok(!result.steps.some(x=>x.rise));
});

test('等阶满修白泽用输出配招能赢过玄武和双雷六角，旧版对照使用相同种子',()=>{
 const full=(kind:PetKind,moves:SkillId[]):Fighter=>({...fighter(kind),skills:Object.fromEntries(moves.map(id=>[id,5])),
  moves,arts:moves.filter(id=>['pojun','sanmei','xuanbing','shenlei','budong'].includes(id)) as Fighter['arts']});
 const white=full('baize',['siphon','edict','sanmei','pojun']);
 for(const foe of [full('turtle',['coil','mountain','budong','pojun']),full('axolotl',['zap','laser','xuanbing','shenlei'])]){
  let wins=0,oldWins=0,drawn=0;
  const old=full('baize',['plume','cry','sanmei','pojun']);
  for(let i=0;i<500;i++){
   const flip=i%2,seed=(Math.imul(i+1,0x9e3779b1)+371)>>>0;
   const run=(a:Fighter,v:number)=>flip?fight(foe,a,seed,v):fight(a,foe,seed,v);
   const r=run(white,45);
   wins+=Number(r.winner===flip);oldWins+=Number(run(old,44).winner===flip);
   drawn+=Number(r.steps.some(x=>x.by===flip&&x.name==='破妄·万象天诛'));
  }
  assert.ok(wins>300&&wins>oldWins&&wins<500&&drawn>200,foe.kind+' '+[wins,oldWins,drawn]);
 }
});
