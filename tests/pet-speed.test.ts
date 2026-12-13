import {test} from 'node:test';
import assert from 'node:assert/strict';
import {battleRulesVersion,side} from '../lib/domain/pet-battle-rules';
import {petKinds} from '../lib/domain/pet-catalog';
import {natureIds} from '../lib/domain/pet-natures';
import {practiceBeasts} from '../lib/domain/pet-trial';
import {speedUnits} from '../lib/domain/pet-initiative';
import {petBattleSpeed,petSpeedLabel,speedText} from '../lib/domain/pet-speed';

test('灵宠速度：每种、每阶、每种性格都与实际出战一致；等级不加速',()=>{
 const seen=new Map<string,number>();
 for(const kind of [...petKinds,...practiceBeasts.map(p=>p.id)]){
  for(const stage of ['baby','adult','ascend'] as const){
   for(const nature of [undefined,...natureIds]){
    const pet={kind,stage,nature},speed=petBattleSpeed(pet)!,text=speedText(speed);
    assert.match(text,/^\d+\.\d{3,4}$/);
    for(const level of [1,25,100]){
     const combat=side({...pet,level,hp:100,max:100},battleRulesVersion).spd;
     assert.equal(speedUnits(speed),speedUnits(combat));
     assert.equal(speedUnits(Number(text)),speedUnits(combat));
    }
    if(seen.has(text))assert.equal(seen.get(text),speedUnits(speed),'不同速度不能显示成同速');
    seen.set(text,speedUnits(speed));
   }
  }
 }
});
test('图鉴速度不猜性格，有额外精度就显示；灵蛋和未知记录不显示虚构数字',()=>{
 assert.equal(petSpeedLabel({kind:'fire',stage:'baby'}),'基础速度 10.500');
 assert.equal(petSpeedLabel({kind:'fire',stage:'baby',nature:'nimble'}),'速度 11.760');
 assert.equal(petSpeedLabel({kind:'xiezhi',stage:'ascend',nature:'nimble'}),'速度 12.0848');
 assert.equal(petSpeedLabel({kind:'fire',stage:'egg'}),'');
 assert.equal(petSpeedLabel({kind:'unknown',stage:'adult'}),'');
 assert.equal(speedText(undefined),'');
});

test('白虎备战显示当前 10.300；旧房与首领模式各自读原 10.800，缓存不串',()=>{
 const tiger={kind:'tiger',stage:'ascend'} as const;
 assert.equal(petSpeedLabel(tiger,50),'基础速度 10.800');
 assert.equal(petSpeedLabel(tiger),'基础速度 10.300');
 assert.equal(petSpeedLabel(tiger,battleRulesVersion,{raid:true}),'基础速度 10.800');
 assert.equal(petSpeedLabel({...tiger,nature:'swift'}),'速度 11.330');
});
