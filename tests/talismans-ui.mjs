import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['app/talismans.tsx'],outfile:'.test-output/talismans-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}});
const {default:TalismanCounter,TalismanBag,TalismanSeal}=await import(pathToFileURL(resolve('.test-output/talismans-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const effect='用后下一个输掉的计分小局不扣积分。',until=Date.UTC(2035,0,3,14);
const item=(kind,name,price,held,used,active=null)=>({kind,name,effect,price,held,used,active});
function data({balance=150,canEdit=false,items}={}){
 return {treasureShop:{balance,talismans:{perQuarter:3,canEdit,items:items??[item('double','聚灵符',200,1,1,{kind:'double',usedAt:until-3600000,until}),item('shield','金钟符',60,2,0),item('streak','续脉符',120,1,3),item('proxy','替死符',100,0,0)]}}};
}
let renderer;const forms=[];
const open=(title,action,values,fields,convert,description)=>forms.push({title,action,values,fields,convert,description});
async function mount(element){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(element)})}
const buttons=()=>renderer.root.findAllByType('button');
const byLabel=label=>buttons().find(b=>b.props['aria-label']===label);
try{
 await mount(React.createElement(TalismanCounter,{data:data(),open}));
 const page=text(renderer.toJSON());
 for(const part of ['符箓 · 灵符','聚灵符','金钟符','续脉符','替死符','储物戒 2 张 · 本季已用 0 / 3','每种每季最多用 3 张','不影响修为、分组和羽币'])assert.ok(page.includes(part),part);
 assert.ok(page.includes('聚灵符生效中 · 至'),'an active 聚灵符 shows until when');
 // Buying needs the coins; using needs one held, none in force and the quarterly limit not reached.
 assert.equal(byLabel('购买聚灵符 · 200 羽币').props.disabled,true,'150 coins cannot buy a 200 talisman');
 assert.equal(byLabel('购买金钟符 · 60 羽币').props.disabled,false);
 assert.equal(byLabel('使用聚灵符（生效中）').props.disabled,true);
 assert.equal(byLabel('使用续脉符（本季已用满）').props.disabled,true);
 assert.equal(byLabel('使用替死符（储物戒里没有）').props.disabled,true);
 assert.equal(buttons().some(b=>text(b).includes('设置')),false,'only the owner sees the settings');
 await act(()=>byLabel('购买金钟符 · 60 羽币').props.onClick());
 let form=forms.at(-1);assert.equal(form.action,'talismanBuy');assert.deepEqual(form.values,{kind:'shield',expectedPrice:60});assert.deepEqual(form.convert(form.values),{kind:'shield',expectedPrice:60});
 assert.ok(form.description.includes('买后剩余 90 羽币'));
 await act(()=>byLabel('使用金钟符').props.onClick());
 form=forms.at(-1);assert.equal(form.action,'talismanUse');assert.deepEqual(form.convert(form.values),{kind:'shield'});assert.ok(form.description.includes('本季度第 1 / 3 张金钟符'));assert.ok(form.description.includes('用了不能撤回'));
 // The owner edits prices and the quarterly limit in one form; the payload is strict.
 await mount(React.createElement(TalismanCounter,{data:data({canEdit:true}),open}));
 await act(()=>buttons().find(b=>text(b).includes('设置')).props.onClick());
 form=forms.at(-1);assert.equal(form.action,'talismanSettings');
 assert.deepEqual(form.convert({...form.values,price_double:'250',perQuarter:'2'}),{prices:{double:250,shield:60,streak:120,proxy:100},perQuarter:2});
 // The bag lists only what is held or in force.
 await mount(React.createElement(TalismanBag,{data:data(),open}));
 assert.deepEqual(renderer.root.findAll(n=>n.type==='strong').map(text),['聚灵符 × 1','金钟符 × 2','续脉符 × 1']);
 await mount(React.createElement(TalismanBag,{data:data({items:[item('proxy','替死符',100,0,0)]}),open,onOpenShop:()=>forms.push('shop')}));
 assert.ok(text(renderer.toJSON()).includes('还没有灵符'));await act(()=>buttons()[0].props.onClick());assert.equal(forms.at(-1),'shop');
 // The seal names what is in force.
 await mount(React.createElement(TalismanSeal,{list:[{kind:'double',usedAt:0,until},{kind:'proxy',usedAt:0}]}));
 const seal=renderer.root.findByProps({className:'tl-seal'});assert.equal(text(seal),'聚替');assert.ok(seal.props.title.includes('替死符生效中 · 等下一次触发'));
 await mount(React.createElement(TalismanSeal,{list:[]}));assert.equal(renderer.toJSON(),null);
 console.log('PASS talismans UI: counter prices and states, buy and use confirmations with strict payloads, owner settings, bag contents and the name seal');
}finally{if(renderer)await act(()=>renderer.unmount())}
