import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {petCatalog,petDrawPool,petEggOdds,petElementsOf,petGrade,petRarity,sameElement} from '../lib/domain/pet-catalog';
import {fight,petMaxHp,petSkills} from '../lib/domain/pet-battle-rules';
import {petTalents,petWeeklyLimit} from '../lib/domain/pet-buffs';

// 常见雷、土灵宠（2026-12-15 宗主：50 灵蛋里常见的只有风火水，雷、土灵宠喂不到同属性的蛋、升级难）
const added=[['mink','紫电灵貂','雷'],['pangolin','岩甲灵鲮','土']] as const;

test('紫电灵貂、岩甲灵鲮进免费领取和宝阁灵蛋的常见池，五种基础属性的常见灵宠各一只、各 14%',()=>{
 for(const [kind,label,element] of added){
  const info=petCatalog.find(p=>p.id===kind)!;
  assert.equal(info.label,label);assert.equal(info.element,element);assert.equal(info.pool,'draw');
  assert.equal(petGrade[kind],'白');assert.equal(petRarity[kind],'R');
  assert.ok(petDrawPool.includes(kind));
 }
 const common=petEggOdds.filter(o=>petDrawPool.includes(o.kind));
 assert.deepEqual(common.map(o=>petElementsOf(o.kind)[0]).sort(),['水','火','土','雷','风'].sort());
 for(const o of common)assert.ok(Math.abs(o.chance-.14)<1e-9);
 // 每种基础属性在 50 灵蛋里都有常见的蛋可喂
 const share=(e:string)=>petEggOdds.filter(o=>petElementsOf(o.kind).includes(e)).reduce((n,o)=>n+o.chance,0);
 for(const e of ['风','火','水','雷','土'])assert.ok(share(e)>=.14-1e-9,e);
 assert.ok(sameElement('mink','dragon')&&sameElement('mink','tiger')&&sameElement('pangolin','qilin')&&sameElement('pangolin','turtle'));
 assert.ok(!sameElement('mink','water')&&!sameElement('pangolin','fire'));
});

test('两只都有四招（含一招闪避或护体）、天赋和常见灵宠同档；对常见灵宠平均胜率在 40%～60%',()=>{
 assert.deepEqual(petSkills.mink.map(s=>s.id),['claw','soar','zap','thunder']);
 assert.deepEqual(petSkills.pangolin.map(s=>s.id),['butt','shell','quake','mountain']);
 for(const [kind] of added){
  const t=petTalents[kind]!;assert.equal(t.adult,1);assert.equal(t.ascend,2);assert.equal(petWeeklyLimit[kind],3);
 }
 const commons=['qing','fire','water','mink','pangolin'],n=400;
 for(const stage of ['baby','adult','ascend'] as const)for(const [a] of added){
  let w=0,c=0;
  for(const b of commons){if(a===b)continue;
   for(let i=0;i<n;i++){const ma=petMaxHp(a,stage,5),mb=petMaxHp(b as never,stage,5),flip=i%2===1;
    const r=flip?fight({kind:b as never,stage,level:5,hp:mb,max:mb},{kind:a,stage,level:5,hp:ma,max:ma},i*7919+13):fight({kind:a,stage,level:5,hp:ma,max:ma},{kind:b as never,stage,level:5,hp:mb,max:mb},i*7919+13);
    if((r.winner===0)!==flip)w++;c++}}
  assert.ok(w/c>.4&&w/c<.6,`${a} ${stage} ${(w/c*100).toFixed(1)}%`);
 }
});

test('三阶模型和小图都在：模型登记同一个种类，舞台名录能读到',()=>{
 const stage=readFileSync('public/lingchong/stage.html','utf8');
 for(const [kind,label] of added){
  const js=readFileSync(`public/lingchong/pets/${kind}.js`,'utf8');
  assert.ok(js.includes(`LP.${kind} = {`)&&js.includes(`label: '${label}'`)&&js.includes(`modelId='${kind}'`));
  assert.ok(stage.includes(`['${kind}', 'pets/${kind}.js?v=`));
  for(const form of ['baby','adult','ascend'])assert.ok(existsSync(`public/lingchong/icons/${kind}-${form}.webp`),kind+form);
 }
});
