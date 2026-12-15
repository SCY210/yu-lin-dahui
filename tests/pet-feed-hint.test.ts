import {test} from 'node:test';
import assert from 'node:assert/strict';
import {feedHint} from '../lib/client/pet-feed-hint';
import {petTrainingMaxLevel} from '../lib/domain/pet-catalog';

const duck={id:'d',kind:'duck',level:11};
const egg=(id:string,kind:string,more:object={})=>({id,kind,stage:'egg',source:'shop',...more});

test('喂灵蛋：蛋都不是同属性时写出各是什么属性', ()=>{
 const h=feedHint(duck,[{...duck,stage:'baby'},egg('a','qing'),egg('b','kun')]);
 assert.equal(h.sub,'无水属性蛋');
 assert.match(h.why,/密探灵鸭是水属性/);
 assert.match(h.why,/青羽灵雀（风）、北冥鲲鹏（风）/);
});

test('喂灵蛋：没有蛋、到上限、同属性的蛋不能喂掉', ()=>{
 assert.equal(feedHint(duck,[]).sub,'没有灵蛋');
 assert.equal(feedHint({...duck,level:petTrainingMaxLevel},[egg('a','water')]).sub,'已达上限');
 const gift=feedHint(duck,[egg('a','water',{source:'gift'}),egg('b','qing')]);
 assert.equal(gift.sub,'蛋不能喂');assert.match(gift.why,/宗主赠予的/);
 assert.match(feedHint(duck,[egg('a','zhulong',{bound:true})]).why,/绑定的/);
});

test('喂灵蛋：双属性的写「无同属性蛋」', ()=>{
 assert.equal(feedHint({id:'x',kind:'axolotl',level:3},[egg('a','qing')]).sub,'无同属性蛋');
});
