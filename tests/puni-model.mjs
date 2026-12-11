// 使用真实 GLB、Three.js 与蒙皮，不需要浏览器或线上账号。
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import{createHash}from'node:crypto';import vm from 'node:vm';
const window={URL},context=vm.createContext({window,self:window,console,URL,Blob,TextDecoder,TextEncoder,setTimeout,clearTimeout});
for(const f of ['three.min.js','kit.js','vendor/GLTFLoader.js','vendor/SkeletonUtils.js'])vm.runInContext(readFileSync('public/lingchong/'+f,'utf8'),context);
const T=context.THREE??window.THREE,K=window.LingPetKit(T),Loader=T.GLTFLoader;let loads=0,fail=true;
T.GLTFLoader=class extends Loader{load(url,ok,progress,no){assert.match(url,/\/lingchong\/models\/puni\.glb/);loads++;if(fail){fail=false;queueMicrotask(()=>no(Error('临时断网')));return}const b=readFileSync('public/lingchong/models/puni.glb');this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,no)}};
for(const f of ['glb-pets.js','pets/puni.js'])vm.runInContext(readFileSync('public/lingchong/'+f,'utf8'),context);
const pet=window.LingPets.puni;assert.throws(()=>pet.build(K,'baby'),/先加载/);await assert.rejects(pet.prepare(K,'baby'),/临时断网/);await Promise.all([pet.prepare(K,'adult'),pet.prepare(K,'ascend')]);assert.equal(loads,2);
function signature(model){model.g.updateMatrixWorld(true);const hash=createHash('sha256');let vertices=0;model.g.traverse(m=>{if(!m.isMesh||!m.visible)return;m.skeleton?.update();const p=m.geometry.attributes.position,v=new T.Vector3(),out=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(m.isSkinnedMesh)m.boneTransform(i,v);v.applyMatrix4(m.matrixWorld);assert.ok([v.x,v.y,v.z].every(Number.isFinite));v.toArray(out,i*3)}vertices+=p.count;hash.update(new Uint8Array(out.buffer))});assert.ok(vertices>15000&&vertices<45000);return hash.digest('hex')}
const stages=[];for(const stage of ['baby','adult','ascend']){const a=pet.build(K,stage),b=pet.build(K,stage);for(const key of ['g','body','head','tail','crest','jaw','mouth','top','hand'])assert.ok(a[key]?.isObject3D);assert.equal(a.eyes.length,2);assert.equal(a.wings.length,2);const before=signature(a),other=signature(b);stages.push(before);a.head.rotation.set(.16,.3,.2);a.wings.forEach(w=>w.rotation.z=w.userData.s*.6);a.tail.rotation.y=.3;a.eyes.forEach(e=>e.scale.y=.12);a.update(2,.03,{act:'lunge',hop:.2});assert.notEqual(signature(a),before);assert.equal(signature(b),other);const box=K.bounds(a.g);assert.ok(box.max.x-box.min.x<3&&box.max.y-box.min.y<2.2);a.g.userData.dispose();assert.equal(signature(b),other);b.g.userData.dispose()}
assert.equal(new Set(stages).size,3);
// 同样缩放到图标尺寸时仍必须有结构区别，不能只换大小、光环和浮印数量。
for(const [stage,pendants]of [['baby',0],['adult',2],['ascend',4]]){
 const model=pet.build(K,stage);let count=0,crowns=0;
 model.g.traverse(o=>{if(o.userData.growthLeaf==='pendant')count++;if(o.userData.growthCrown)crowns++});
 assert.equal(count,pendants,stage+' 卷纹垂叶数量');assert.equal(crowns,2,'双螺旋冠保留两股独立立体曲线');model.g.userData.dispose();
}
const grown=pet.build(K,'adult');let eternal;grown.g.traverse(m=>{if(m.userData.seal==='seal_eternal')eternal=m});assert.ok(eternal?.visible,'成年已开放的永恒封印必须有可见浮印');grown.update(1,.03,{act:'buff',skill:'seal_eternal'});assert.ok(eternal.material.emissiveIntensity>=1,'施放封印时对应真实网格亮起');grown.g.userData.dispose();
const info=JSON.parse(readFileSync('public/lingchong/models/puni-source.json','utf8'));assert.equal(createHash('sha256').update(readFileSync('public/lingchong/models/puni.glb')).digest('hex'),info.sha256);assert.ok(info.license.url.includes('/by/4.0/'));console.log('PASS 谱尼真实模型：失败可重试、并发缓存、三阶段、独立骨架材质、互动网格、范围及来源校验');
