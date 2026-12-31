import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realmStageRows} from '../lib/client/realm-stages';
import {realmProgress,realms} from '../lib/domain/realm-rating';

test('七个境界的二十二个阶段与真实修为进度计算一致，边界没有空隙',()=>{
 const rows=realmStageRows();assert.deepEqual(rows.map(r=>r.realm),realms.map(r=>r.name));
 assert.equal(rows.reduce((sum,row)=>sum+row.stages.length,0),22);
 for(const [index,row] of rows.entries()){
  assert.deepEqual(row.stages.map(s=>s.stage),row.realm==='炼虚'?['初期','中期','后期','圆满']:['初期','中期','后期']);
  if(index)assert.equal(row.stages[0].from,rows[index-1].stages.at(-1)!.to+1);
  for(const stage of row.stages){
   const low=stage.from??-1000,high=stage.to===Infinity?2000:stage.to;
   for(let score=low;score<=high;score++)assert.equal(realmProgress(score,index).stage,stage.stage,row.realm+' '+score);
  }
  for(let i=1;i<row.stages.length;i++)assert.equal(row.stages[i].from,row.stages[i-1].to+1);
 }
 assert.deepEqual(rows[0].stages,[{stage:'初期',from:null,to:600},{stage:'中期',from:601,to:650},{stage:'后期',from:651,to:699}]);
 assert.deepEqual(rows.find(r=>r.realm==='金丹')?.stages,[{stage:'初期',from:1000,to:1050},{stage:'中期',from:1051,to:1100},{stage:'后期',from:1101,to:1149}]);
});
