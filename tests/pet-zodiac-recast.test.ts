import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createContext,runInContext} from 'node:vm';

type Model = {tag:string, g:{userData:Record<string,unknown>,scale:{x:number,y:number,z:number}}, bookMotion:(s:string)=>string};
type Build = ((k:object,stage:string,options:object)=>Model) & {prepare?:(k:object,stage:string)=>Promise<void>};
type ScriptTag = {src:URL,onload:(()=>void)|null,onerror:(()=>void)|null,remove:()=>void};
const runtime=readFileSync('public/lingchong/zodiac/runtime.js','utf8');
const parts={lanternmouse:'lanternMouse',dewrabbit:'dewRabbit',incensesnake:'incenseSnake',nightdog:'nightDog'};
const make=(tag:string) => ({
 tag,g:{userData:{},scale:{x:1,y:1,z:1},updateMatrixWorld(){}},head:{scale:{multiplyScalar(){}}},
 update(){},bookMotion:(action:string)=>action,
});
function fixture(){
 const window={LingPets:Object.fromEntries(Object.values(parts).map(base=>[base,{build:(_:object,stage:string)=>make(base+':'+stage)}])),
  ZodiacAscended:Object.fromEntries(Object.values(parts).map(base=>[base,{}])),LingZodiacRecast:{} as Record<string,Build>};
 const styles:ScriptTag[]=[];
 const document={currentScript:{src:'https://test.local/lingchong/zodiac/runtime.js'},createElement:()=>({remove(){}}),head:{appendChild:(n:ScriptTag)=>styles.push(n)}};
 const ctx=createContext({window,document,URL,setTimeout,clearTimeout});
 runInContext(runtime,ctx);
 const r = (kind:string)=>runInContext('window.LingZodiacVisual.register('+JSON.stringify(kind)+')',ctx) as void;
 Object.keys(parts).forEach(r);
 const get = (kind:string)=>window.LingPets[kind] as unknown as {prepare:(k:object,stage:string)=>Promise<void>,build:(k:object,stage:string)=>Model,stageNotes:{adult:string}};
 return {get,styles,window};
}
test('生肖养成模型：三个形态共享下载，脚本失败回退，允许重试',async()=>{
 const {get,styles,window}=fixture();
 const m=get('lanternmouse');const k={};
 const pending=['baby','adult','ascend'].map(stage=>m.prepare(k,stage));
 assert.equal(styles.length,1);
 assert.equal(styles[0].src.pathname,'/lingchong/zodiac/lantern-mouse-adult.js');
 assert.equal(styles[0].src.search,'?v=20261217growth1');
 styles[0].onerror!();await Promise.all(pending);assert.equal(m.build(k,'adult').tag,'lanternMouse:baby');
 assert.match(m.stageNotes.adult,/沿用幼崽/);
 const retry=m.prepare(k,'adult');assert.equal(styles.length,2);
 window.LingZodiacRecast.lanternmouse=(_,stage)=>make('new:'+stage);
 styles[1].onload!();await retry;await m.prepare(k,'ascend');await m.prepare(k,'baby');
 assert.equal(styles.length,2);
 for(const stage of ['baby','adult','ascend'])assert.equal(m.build(k,stage).tag,'new:'+stage);
 assert.match(m.stageNotes.adult,/六角灯/);
});
test('生肖养成模型：一个形态加载失败不影响其它形态，恢复后可再显示新版',async()=>{
 const {get,styles,window}=fixture();
 const s=get('incensesnake'), k={};
 const boot=s.prepare(k,'ascend');
 let broken=true;
 window.LingZodiacRecast.incensesnake=Object.assign(
   (_:object,stage:string)=>make('new:'+stage),
   {async prepare(_:object,stage:string){if(stage==='ascend'&&broken)throw new Error('test texture 404');}}
 );
 styles[0].onload!();await boot;await s.prepare(k,'adult');
 assert.equal(s.build(k,'ascend').tag,'incenseSnake:ascend');
 assert.equal(s.build(k,'adult').tag,'new:adult');
 broken=false;await s.prepare(k,'ascend');assert.equal(s.build(k,'ascend').tag,'new:ascend');
 assert.equal(styles.length,1);
 const d=get('nightdog'),dog=d.prepare(k,'ascend');
 window.LingZodiacRecast.nightdog=()=>{throw new Error('test failed mesh')};
 styles[1].onload!();await dog;assert.equal(d.build(k,'ascend').tag,'nightDog:ascend');
});
