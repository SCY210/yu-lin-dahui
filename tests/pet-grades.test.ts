import {test} from 'node:test';
import assert from 'node:assert/strict';
import {petGrade,petGrades,petKinds,type PetKind} from '../lib/domain/pet-catalog';
import {battleRulesVersion,fight,gradeAdvantage,gradeUntil,petMaxHp,type FightStage} from '../lib/domain/pet-battle-rules';
import {startDuel,duelWaitingFor,timeoutMove,applyDuelMove,duelMovesAt} from '../lib/domain/pet-duel-rules';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';

// 品级压制只在 v42、v43 两版里有，v44 起撤回（2026-12-13 群主「太强制性了影响平衡」）。下面按 v43 验证老战报照原样回放，最后验证 v44 起没有压制。
const old=(a:Parameters<typeof gradeAdvantage>[0],b:Parameters<typeof gradeAdvantage>[1],v=43)=>gradeAdvantage(a,b,v);
function pet(kind:PetKind,stage:FightStage,level:number){
 const max=petMaxHp(kind,stage,level);
 return {kind,stage,level,max,hp:max,petId:kind,name:kind};
}
test('七品齐全，逐档要求等级和成长阶段同时达标',()=>{
 assert.deepEqual(new Set(Object.values(petGrade)),new Set(petGrades));
 assert.deepEqual(petKinds.filter(k=>petGrade[k]==='传说').sort(),['arceus','puni']);
 for(const kind of ['feiyue','baize','fuzhu','bifang','dijiang'] as const){
  assert.equal(petGrade[kind],'金');
  assert.equal(old(pet(kind,'baby',1),pet('feiyue','ascend',100)),undefined);
 }
 for(const a of petKinds)for(const b of petKinds){
  const gap=petGrades.indexOf(petGrade[b])-petGrades.indexOf(petGrade[a]);
  if(gap<0)continue;
  const high=pet(b,'baby',20);
  for(const [stage,lead] of [['baby',0],['adult',1],['ascend',2]] as const)for(const extra of [0,9,10,19,20,29,30,39,40,80]){
   const required=[[0,0,0],[20,10,10],[40,30,20]][gap]?.[lead]??Infinity;
   const low=pet(a,stage,20+extra),blocked=extra<required;
   assert.equal(old(low,high),blocked?1:undefined);
   assert.equal(old(high,low),blocked?0:undefined);
   assert.equal(old(low,high,41),undefined);
  }
 }
 assert.equal(old(pet('dragon','ascend',50),pet('puni','adult',20)),undefined);
 assert.equal(old(pet('dragon','ascend',49),pet('puni','adult',20)),1);
 assert.equal(old(pet('dragon','ascend',30),pet('feiyue','adult',20)),undefined);
});
test('金品对传说，同阶段高 20 级可挑战，阶段落后仍受限',()=>{
 for(const stage of ['baby','adult','ascend'] as const){
  const high=pet('puni',stage,20);
  assert.equal(old(pet('feiyue',stage,39),high),1);
  assert.equal(old(pet('feiyue',stage,40),high),undefined);
  assert.equal(old(high,pet('feiyue',stage,40)),undefined);
 }
 assert.equal(old(pet('feiyue','adult',100),pet('puni','ascend',1)),1);
});
test('跨品限制在实战生效，达到门槛后可取胜；旧版、同品战斗不变',()=>{
 const high={...pet('duck','baby',20),hp:1},low=pet('fire','adult',29);
 const allowed={...pet('fire','adult',30),boost:20};
 for(let seed=1;seed<=20;seed++){
  const r=fight(low,high,seed,43);
  assert.equal(r.winner,1);assert.ok(r.hp[1]>=1);
  assert.equal(fight(high,low,seed,43).winner,0);
  // 只对比同为 7% 失手的版本；第 47 版起命中不同会改变后续随机序列。
  for(const v of [43,46]){
   assert.deepEqual(fight(allowed,high,seed,v),fight(allowed,high,seed,40));
   assert.deepEqual(fight(low,pet('qing','adult',29),seed,v),fight(low,pet('qing','adult',29),seed,40));
  }
 }
 assert.ok(Array.from({length:20},(_,i)=>fight(allowed,high,i,43).winner).includes(0));
});
test('约战按换宠后的组合重算，未越级不能靠耗尽招数取胜，首领战不受影响',()=>{
 const high={...pet('duck','baby',20),hp:1},low=pet('fire','adult',29),equal=pet('moon','baby',20);
 const start=()=>{const st=startDuel([{playerId:'a',pets:[low,equal]},{playerId:'b',pets:[high]}],7);st.bv=43;return st};
 const st=start();st.turn=0;
 st.sides[0].pets[0].atk=100000;
 applyDuelMove(st,0,timeoutMove(st,0));
 assert.equal(st.sides[1].pets[0].hp,1);assert.equal(Boolean(st.end),false);
 st.turn=0;applyDuelMove(st,0,{type:'switch',to:1});
 st.sides[0].pets[1].atk=100000;
 for(let n=0;n<10&&!st.end;n++){const i=duelWaitingFor(st)!;applyDuelMove(st,i,timeoutMove(st,i))}
 assert.equal(st.end?.winner,0);
 const limit=start();limit.turn=0;
 for(const side of limit.sides)side.moves=duelMovesAt(limit.bv)-1;
 for(let n=0;n<2;n++){const i=duelWaitingFor(limit)!;applyDuelMove(limit,i,timeoutMove(limit,i))}
 assert.equal(limit.end?.winner,1);assert.equal(limit.end?.reason,'limit');
 const boss=bossFighter({kind:'baize',name:'白泽',level:20,hp:1,max:100,boost:1,guard:1});
 const team=[pet('fire','ascend',100)];
 assert.deepEqual(raidFight(team,boss,123),raidFight(team,boss,123,40));
});
test('v44 起撤回品级压制：跨品照常打，打倒就输，回合耗尽按剩余气血算',()=>{
 assert.equal(battleRulesVersion,47);assert.equal(gradeUntil,44);
 for(const a of petKinds)for(const b of petKinds)assert.equal(gradeAdvantage(pet(a,'baby',1),pet(b,'ascend',100)),undefined);
 const high={...pet('duck','baby',20),hp:1},low=pet('fire','adult',29);
 for(let seed=1;seed<=20;seed++)assert.equal(fight(low,high,seed).winner,0,'the 1 hp 绿 pet falls to the 白 one');
 const st=startDuel([{playerId:'a',pets:[low]},{playerId:'b',pets:[high]}],7);st.turn=0;st.sides[0].pets[0].atk=100000;
 for(let n=0;n<20&&!st.end;n++){const i=duelWaitingFor(st)!;applyDuelMove(st,i,timeoutMove(st,i))}
 assert.equal(st.end?.winner,0,'and in a duel too');assert.equal(st.sides[1].pets[0].hp,0);
});
