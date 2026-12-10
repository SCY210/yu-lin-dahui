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
 for(const part of ['符箓 · 灵符','聚灵符','金钟符','续脉符','替死符','储物戒 2 张 · 本季已用 0 / 3','每种每季最多用 3 张','不影响修为、分组和羽币','灵符不再出售，只能从机缘匣抽到（紫档）。','在储物戒里使用'])assert.ok(page.includes(part),part);
 assert.ok(page.includes('聚灵符生效中 · 至'),'an active 聚灵符 shows until when');
 // 灵符只能从机缘匣抽到（2026-12-10）：柜台只读，不能买，也不在这里用（在储物戒里用）。
 assert.equal(buttons().length,0,'no buy, use or settings button for a member');assert.ok(!page.includes('购买'));assert.ok(!page.includes('200'),'no price is shown');
 // The owner sets only the quarterly limit; the payload is strict and has no prices.
 await mount(React.createElement(TalismanCounter,{data:data({canEdit:true}),open}));
 assert.equal(buttons().length,1);await act(()=>buttons().find(b=>text(b).includes('设置')).props.onClick());
 let form=forms.at(-1);assert.equal(form.action,'talismanSettings');assert.equal(form.title,'灵符每季张数');
 assert.deepEqual(form.values,{perQuarter:3});assert.deepEqual(form.fields.map(f=>f.key),['perQuarter']);
 assert.deepEqual(form.convert({...form.values,perQuarter:'2',price_double:'250'}),{perQuarter:2});assert.ok(form.description.includes('灵符不再出售'));
 // The bag lists only what is held or in force.
 await mount(React.createElement(TalismanBag,{data:data(),open}));
 assert.deepEqual(renderer.root.findAll(n=>n.type==='strong').map(text),['聚灵符 × 1','金钟符 × 2','续脉符 × 1']);
 // Using one stays in the bag: one held, none in force and the quarterly limit not reached.
 assert.equal(byLabel('使用聚灵符').props.disabled,true,'in force');assert.equal(text(byLabel('使用聚灵符')),'生效中');
 assert.equal(byLabel('使用续脉符').props.disabled,true,'quarterly limit reached');assert.equal(text(byLabel('使用续脉符')),'本季已用满');
 await act(()=>byLabel('使用金钟符').props.onClick());
 form=forms.at(-1);assert.equal(form.action,'talismanUse');assert.deepEqual(form.convert(form.values),{kind:'shield'});assert.ok(form.description.includes('本季度第 1 / 3 张金钟符'));assert.ok(form.description.includes('用了不能撤回'));
 await mount(React.createElement(TalismanBag,{data:data({items:[item('proxy','替死符',100,0,0)]}),open,onOpenShop:()=>forms.push('shop')}));
 assert.ok(text(renderer.toJSON()).includes('还没有灵符，灵符只能从机缘匣抽到。'));assert.equal(text(buttons()[0]),'去宝阁启匣');await act(()=>buttons()[0].props.onClick());assert.equal(forms.at(-1),'shop');
 // The seal names what is in force.
 await mount(React.createElement(TalismanSeal,{list:[{kind:'double',usedAt:0,until},{kind:'proxy',usedAt:0}]}));
 const seal=renderer.root.findByProps({className:'tl-seal'});assert.equal(text(seal),'聚替');assert.ok(seal.props.title.includes('替死符生效中 · 等下一次触发'));
 await mount(React.createElement(TalismanSeal,{list:[]}));assert.equal(renderer.toJSON(),null);
 console.log('PASS talismans UI: read-only counter (draw-only, no buying), owner sets only the quarterly limit, use from the bag with a strict payload, bag contents and the name seal');
}finally{if(renderer)await act(()=>renderer.unmount())}
