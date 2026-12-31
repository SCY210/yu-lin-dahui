import test from 'node:test';
import assert from 'node:assert/strict';
import {courtGreeting,courtSceneKeys,courtScenes,isCourtScene} from '../lib/court-scenes';

test('球场主题只接受已登记的值，各自的标题与主色独立',()=>{
  assert.deepEqual(courtSceneKeys.map(k=>courtScenes[k].label),['星羽夜航','橘子球社','落日海岸']);
  assert.equal(new Set(courtSceneKeys.map(k=>courtScenes[k].color)).size,3);
  for(const key of courtSceneKeys)assert.equal(isCourtScene(key),true);
  for(const other of ['','wuxia','classic','__proto__','constructor','https://example.invalid','STARFLIGHT',null,42])assert.equal(isCourtScene(other),false);
});

test('首页问候按马德里当地时间，覆盖冬令时和夏令时',()=>{
  for(const [stamp,expected] of [
    ['2027-01-03T03:59Z','晚上好'],['2027-01-03T04:00Z','早上好'],
    ['2027-01-03T10:59Z','早上好'],['2027-01-03T11:00Z','下午好'],
    ['2027-06-03T15:59Z','下午好'],['2027-06-03T16:00Z','晚上好'],
  ])assert.equal(courtGreeting(Date.parse(stamp)),expected);
});
