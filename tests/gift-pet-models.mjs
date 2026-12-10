// 离线运行实际 Three.js 模型，验证六个阶段的几何和舞台交互契约。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const context=vm.createContext({window:{},console});
for(const file of ['three.min.js','kit.js','pets/fairy.js','pets/psyduck.js'])vm.runInContext(readFileSync('public/lingchong/'+file,'utf8'),context,{filename:file});
const T=context.THREE??context.window.THREE;
for(const kind of ['fairy','psyduck']){
 const signatures=[];
 for(const stage of ['baby','adult','ascend']){
  const K=context.window.LingPetKit(T),model=context.window.LingPets[kind].build(K,stage);
  for(const name of ['g','body','head','jaw','mouth','top','crest','tail','hand'])assert.ok(model[name]?.isObject3D,kind+'/'+stage+'/'+name);
  assert.equal(model.eyes.length,2);assert.equal(model.wings.length,2);assert.ok(model.wings.every(w=>w.userData.s===-1||w.userData.s===1));
  const hash=createHash('sha256'),parts=new Set();let vertices=0;
  model.g.traverse(o=>{
   if(o.userData.part)parts.add(o.userData.part);
   if(!o.geometry?.attributes.position)return;
   const positions=o.geometry.attributes.position.array;vertices+=positions.length/3;
   for(const n of positions)assert.ok(Number.isFinite(n),'顶点必须有限：'+kind+'/'+stage);
   hash.update(new Uint8Array(positions.buffer,positions.byteOffset,positions.byteLength));
  });
  assert.ok(vertices>1000&&vertices<200000,'模型保持适合单只手机舞台的几何规模');
  for(const part of ['head','belly','wing','tail'])assert.ok(parts.has(part),'保留触碰部位 '+part);
  signatures.push(hash.digest('hex'));
  // 舞台会按这些关节播放眨眼、低头、张嘴及挥手，施加动作之后仍须是有效三维模型。
  model.head.rotation.x=.15;model.body.rotation.x=.1;model.jaw.rotation.x=.3;
  model.eyes.forEach(e=>{e.scale.y=.12});model.wings.forEach(w=>{w.rotation.z=w.userData.s*.2});model.tail.rotation.y=.1;
  const box=K.bounds(model.g),size=box.getSize(new T.Vector3());assert.ok([size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0));
  const icon=readFileSync(`public/lingchong/icons/${kind}-${stage}.webp`);assert.equal(icon.toString('ascii',0,4),'RIFF');assert.equal(icon.toString('ascii',8,12),'WEBP');assert.ok(icon.length>1000);
 }
 assert.equal(new Set(signatures).size,3,'三个阶段须有不同的实际几何，不能只缩放或改颜色');
}
console.log('PASS 六阶段灵宠模型：离线加载、独立几何、有限顶点、互动关节、动作后边界及六张 WebP 图标');
