import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createContext,runInContext} from 'node:vm';

type VertexAttribute={count:number;array:Float32Array};
type RenderNode={
 isMesh?:boolean;
 parent:unknown;
 geometry:{
  getIndex():{count:number};
  attributes:Record<string,VertexAttribute>;
  addEventListener(name:'dispose',fn:()=>void):void;
 };
 material:{uniforms:{steps:{value:unknown}}};
};

function runtime(){
 const stable=Object.freeze({name:'流焰马'});
 const window={LingPets:{emberhorse:stable}};
 const ctx=createContext({window});
 for(const path of ['three.min.js','kit.js','shanhai.js','zodiac/zodiac-kit.js','zodiac/thunder-monkey.js']){
  runInContext(readFileSync('public/lingchong/'+path,'utf8'),ctx,{filename:path});
 }
 const K=ctx.window.LingPetKit(ctx.THREE??ctx.window.THREE);
 assert.equal(ctx.window.LingPets.emberhorse,stable);
 assert.deepEqual(Object.keys(ctx.window.LingPets).filter(k=>k!=='emberhorse'),['thundermonkey']);
 return {K,pet:ctx.window.LingPets.thundermonkey};
}

test('掣雷猴三阶独立构造，额纹、指节与弧尾参与预览，轻量档只降细分',()=>{
 const {pet,K}=runtime();
 assert.deepEqual(Object.values(pet.egg),[0xc3a17e,0x6a8bab,0xa6cde2]);
 assert.throws(()=>pet.build(K,'egg'),/只支持/);
 const heights:number[]=[];
 for(const stage of ['baby','adult','ascend']){
  const count:number[]=[];
  for(const compact of [false,true]){
   const m=pet.build(K,stage,{touch:true,compact});
   assert.equal(m.g.userData.zodiacForm,stage);assert.equal(m.g.userData.zodiacKind,'thundermonkey');
   const box=K.bounds(m.g);
   if(!compact)heights.push(box.max.y);
   let faces=0,drawCalls=0,dispose=0;
   const tailMeshes:RenderNode[]=[];
   m.g.traverse((o:RenderNode)=>{
    if(!o.isMesh)return;drawCalls++;
    faces+=o.geometry.getIndex().count/3;
    const attrs=o.geometry.attributes,xyz=attrs.position.array;
    assert.ok(xyz.every(Number.isFinite));assert.equal(attrs.pigment.count,attrs.position.count);
    if(o.parent===m.tail){tailMeshes.push(o);assert.equal(attrs.gait.count,attrs.position.count);}
    o.geometry.addEventListener('dispose',()=>dispose++);
   });
   assert.equal(tailMeshes.length,1);const primary=tailMeshes[0];
   assert.ok(faces>500&&faces<(compact?8200:62000),String(faces));
   assert.ok(drawCalls<=(compact?26:51),String(drawCalls));
   for(const action of ['walk','look','signature']){
    assert.ok(m.bookMotion(action));
    m.g.updateMatrixWorld(true);
    const wrist=Array.from<number>(m.hand.matrixWorld.elements),head=Array.from<number>(m.head.children[0].matrixWorld.elements);
    const tail=JSON.stringify(primary.material.uniforms.steps.value);
    for(let i=0;i<14;i++)m.update(i/50,1/50,{});
    m.g.updateMatrixWorld(true);
    assert.ok(wrist.some((n,i)=>n!==m.hand.matrixWorld.elements[i]));
    assert.ok(head.some((n,i)=>n!==m.head.children[0].matrixWorld.elements[i]));
    assert.notEqual(JSON.stringify(primary.material.uniforms.steps.value),tail);
   }
   m.g.userData.dispose();m.g.userData.dispose();assert.equal(dispose,drawCalls);
   count.push(faces);
  }
  assert.ok(count[1]<count[0]*.37);
 }
 assert.ok(heights[0]+.22<heights[1]&&heights[1]+.22<heights[2]);
});
