import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

mkdirSync('.test-output',{recursive:true});
await build({entryPoints:['app/pet-battle.tsx'],outfile:'.test-output/pet-weekly-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error'});
const {PetBattleSection}=await import(pathToFileURL(resolve('.test-output/pet-weekly-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};
globalThis.document={addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.location={origin:'https://club.example'};
const calls=[];
let deny=true;
const run=async(action,input)=>{
 calls.push([action,input]);
 if(deny){deny=false;throw new Error('暂时无法存档')}
 return {ok:true};
};
const battle={pets:{},battles:[],opponents:[],sorties:{left:0,cap:5,next:null},limits:{fullMinutes:60,challengedPerDay:2}};
const scene=(week,storage=[])=>React.createElement(PetBattleSection,{run,busy:false,hub:{exit(){},raid(){}},open:()=>assert.fail('不能打开正式挑战'),data:{me:{id:'member1'},treasureShop:{pets:{weeklyTrial:{week,cleared:false,claimed:false,rewardCoins:500},items:[],storage,battle}}}});
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
let ui;
const page=()=>text(ui.toJSON());
const button=t=>ui.root.findAllByType('button').find(b=>text(b)===t||b.props['aria-label']===t);
const press=async b=>{assert.ok(b);assert.ok(!b.props.disabled,text(b));await act(async()=>b.props.onClick())};
const click=async t=>press(button(t));
const play=async line=>{
 for(const tok of line.split(' ')){
  await press(ui.root.findByProps({className:'pwk-allies'}).findAllByType('button')[Number(tok[0])]);
  await press(ui.root.findAllByType('button').find(b=>text(b).startsWith(tok.slice(1)+'耗')));
 }
};
try{
 await act(async()=>{ui=create(scene(2972))});
 assert.deepEqual(ui.root.findAllByType('button').map(b=>b.props['aria-label']).filter(Boolean),['剧情 · 失名夜','暮羽异闻','每周山海试炼','落羽潭','灵墟寻宝','灵园争霸']);
 assert.deepEqual(calls,[]);await click('每周山海试炼');
 const guide=ui.root.findByProps({className:'pet-playbook'});
 assert.equal(guide.type,'details');assert.ok(!guide.props.open);assert.ok(!guide.props.onToggle);
 assert.match(text(guide),/打断要清空韧性/);assert.match(text(guide),/首次通关时锁定/);assert.deepEqual(calls,[]);
 assert.match(page(),/守望潮碑/);assert.match(page(),/12月21日（周一）00:00/);
 await click('开始试炼');await play('0水幕 1焰盾');
 assert.match(page(),/只挡住了 4/);assert.deepEqual(calls,[]);
 await click('再试一次');await play('2蓄势 0水幕 2蓄势 1焰盾 2蓄势 0水幕 1焰盾');
 assert.match(page(),/暂时无法存档/);assert.ok(!button('领取奖励'));
 await click('重试存档');assert.deepEqual(calls[0],calls[1]);assert.deepEqual(calls[0][1].roster,[null,null,null]);
 const claim=button('领取奖励');
 await act(async()=>{claim.props.onClick();claim.props.onClick()});
 assert.match(page(),/已入储物戒/);
 assert.equal(calls.length,3);assert.deepEqual(calls[2],['petWeeklyClaim',{week:2972}]);
 await click('再练一次');await play('2蓄势 0水幕 2蓄势 1焰盾 2蓄势 0水幕 1焰盾');
 assert.equal(calls.length,3);assert.ok(!button('领取奖励'));
 await act(async()=>ui.update(scene(2973,[{name:'小澜',kind:'water',stage:'baby',id:'stored'}])));
 assert.ok(button('查看本周试炼'));await click('查看本周试炼');
 await act(async()=>ui.root.findByProps({'aria-label':'第1位灵宠'}).props.onChange({target:{value:'stored'}}));
 assert.match(page(),/仓库 · 水系/);
 await click('开始试炼');await play('0蓄势 1破势');assert.match(page(),/剩余韧性 2/);
 await play('2破势 0蓄势 1破势 2破势');
 assert.match(page(),/打断蓄雷 2\/2/);
 assert.deepEqual(calls[3][1].roster,['stored',null,null]);
 await click('‹ 返回副本');assert.ok(button('每周山海试炼'));
 console.log('PASS 山海试炼界面：无宠入口、战败重试、保存重试、防连点、领奖后重练、轮换、仓库影身、蓄力条');
}finally{await act(async()=>ui?.unmount());delete globalThis.document}
