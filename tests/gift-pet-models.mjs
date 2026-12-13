// 读取实际 GLB 和 Three.js 加载器；图片仅在 Node 中替代解码，真实贴图另用浏览器验收。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
class ImageStub {
  width=1; height=1; listeners=new Map();
  addEventListener(type,fn){this.listeners.set(type,fn)}
  removeEventListener(type){this.listeners.delete(type)}
  set src(value){this.value=value;queueMicrotask(()=>{this.onload?.();this.listeners.get('load')?.({target:this})})}
}
const window={URL};
const context=vm.createContext({window,self:window,console,URL,Blob,TextDecoder,TextEncoder,Image:ImageStub,queueMicrotask,
  document:{createElementNS(){return new ImageStub()}},setTimeout,clearTimeout});
for(const file of ['three.min.js','kit.js','vendor/GLTFLoader.js','vendor/SkeletonUtils.js'])
  vm.runInContext(readFileSync('public/lingchong/'+file,'utf8'),context,{filename:file});
const T=context.THREE??window.THREE,K=window.LingPetKit(T),RealLoader=T.GLTFLoader,loads=new Map();
let failId=54;
T.GLTFLoader=class extends RealLoader {
  load(url,onLoad,onProgress,onError){
    const key=url.match(/\/(\d+|feiyue-(?:baby|adult|ascend))\.glb/)[1],id=Number(key)||key;loads.set(id,(loads.get(id)||0)+1);
    if(id===failId){failId=null;queueMicrotask(()=>onError(new Error('测试临时网络故障')));return}
    const bytes=readFileSync(`public/lingchong/models/${id}.glb`);
    this.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',onLoad,onError);
  }
};
// 预置本地加载器，prepare 不应触发远程脚本或模型请求。
for(const file of ['glb-pets.js','pets/fairy.js','pets/psyduck.js','pets/arceus.js','pets/pikachu.js','pets/feiyue.js'])vm.runInContext(readFileSync('public/lingchong/'+file,'utf8'),context,{filename:file});
function meshSignature(model){
  model.g.updateMatrixWorld(true);
  const hash=createHash('sha256');let count=0;
  model.g.traverse(m=>{
    if(!m.isMesh)return;
    m.skeleton?.update();const p=m.geometry.getAttribute('position'),v=new T.Vector3(),out=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);if(m.isSkinnedMesh)m.boneTransform(i,v);v.applyMatrix4(m.matrixWorld);
      assert.ok([v.x,v.y,v.z].every(Number.isFinite),'动作后顶点必须有限');v.toArray(out,i*3);
    }
    count+=p.count;hash.update(new Uint8Array(out.buffer));
  });
  assert.ok(count>1000&&count<200000,'模型保持适合手机的顶点规模');return hash.digest('hex');
}
function meshes(model){const result=[];model.g.traverse(o=>{if(o.isMesh)result.push(o)});return result}
assert.throws(()=>window.LingPets.fairy.build(K,'baby'),/先加载/);
await Promise.all([window.LingPets.fairy.prepare(K,'baby'),window.LingPets.fairy.prepare(K,'baby')]);
assert.equal(loads.get(173),1,'并发准备同种模型只加载一次');
await assert.rejects(window.LingPets.psyduck.prepare(K,'baby'),/临时网络故障/);
await window.LingPets.psyduck.prepare(K,'baby');assert.equal(loads.get(54),2,'加载失败可重试');
for(const kind of ['fairy','psyduck','arceus','pikachu']){
 const signatures=[];
 for(const stage of ['baby','adult','ascend']){
  const def=window.LingPets[kind];await def.prepare(K,stage);
  const model=def.build(K,stage),another=def.build(K,stage);
  for(const name of ['g','body','head','jaw','mouth','top','crest','tail','hand'])assert.ok(model[name]?.isObject3D,kind+'/'+stage+'/'+name);
  assert.equal(model.eyes.length,2);assert.equal(model.wings.length,2);
  const expected={fairy:{baby:173,adult:35,ascend:36},psyduck:{baby:54,adult:54,ascend:55},arceus:{baby:493,adult:493,ascend:493},pikachu:{baby:172,adult:25,ascend:26}}[kind][stage];
  assert.equal(model.g.userData.modelId,expected);
  const a=meshes(model),b=meshes(another);assert.ok(a.some(m=>m.isSkinnedMesh),'原模型须有可驱动蒙皮');
  for(let i=0;i<a.length;i++){
   assert.notEqual(a[i].material,b[i].material,'对战两只宠物的表情材质独立');
   if(a[i].material.map)assert.notEqual(a[i].material.map,b[i].material.map,'表情图集偏移独立');
   if(a[i].skeleton)assert.notEqual(a[i].skeleton.bones[0],b[i].skeleton.bones[0],'骨骼独立');
  }
  const before=meshSignature(model),otherBefore=meshSignature(another);signatures.push(before);
  model.head.rotation.set(.16,.3,.2);model.jaw.rotation.x=.3;model.eyes.forEach(e=>{e.scale.y=.12});
  model.wings.forEach(w=>{w.rotation.z=w.userData.s*.6});model.tail.rotation.y=.3;
  model.update(1,.03,{hop:.2,act:'lunge',pet:true});
  assert.notEqual(meshSignature(model),before,'关节必须带动真实网格');
  assert.equal(meshSignature(another),otherBefore,'一只互动不影响另一只');
  assert.ok(a.some(m=>m.material.map&&(m.material.map.offset.x!==0||m.material.map.offset.y!==0)),'闭眼或张嘴须改变实际贴图');
  const box=K.bounds(model.g),size=box.getSize(new T.Vector3());assert.ok([size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0));
  let releasedMaterials=0,releasedTextures=0,releasedGeometry=0;
  for(const mesh of a){mesh.material.addEventListener('dispose',()=>releasedMaterials++);mesh.material.map?.addEventListener('dispose',()=>releasedTextures++);mesh.geometry.addEventListener('dispose',()=>releasedGeometry++);}
  model.g.userData.dispose();assert.equal(releasedMaterials,a.length,'退出释放实例材质');assert.ok(releasedTextures>0,'退出释放实例纹理');assert.equal(releasedGeometry,0,'共享原模型几何仍可复用');
  assert.equal(meshSignature(another),otherBefore,'销毁一只不影响另一只');
  const icon=readFileSync(`public/lingchong/icons/${kind}-${stage}.webp`);assert.equal(icon.toString('ascii',0,4),'RIFF');assert.equal(icon.toString('ascii',8,12),'WEBP');assert.ok(icon.length>1000);
 }
 assert.equal(new Set(signatures).size,3,'三个阶段须有不同的实际姿态、比例或模型');
}
const sources=JSON.parse(readFileSync('public/lingchong/models/sources.json','utf8'));
for(const id of [173,35,36,54,55,493,172,25,26]){
 const bytes=readFileSync(`public/lingchong/models/${id}.glb`);assert.equal(bytes.toString('ascii',0,4),'glTF');
 const entry=sources.models.find(m=>m.id===id);assert.equal(entry.bytes,bytes.length);assert.equal(entry.sha256,createHash('sha256').update(bytes).digest('hex'),'资产与来源清单哈希一致');
 const metadata=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 assert.ok(!metadata.extensionsRequired?.includes('KHR_draco_mesh_compression'),'线上无需额外 Draco 解码器');
 assert.ok(metadata.images?.every(i=>i.bufferView!==undefined),'贴图随本地 GLB 提供');
}

// 绯月九尾的眼睑、耳朵和尾巴由模型自带的形态键与节点动画驱动。
const fox=window.LingPets.feiyue;
assert.equal(fox.label,'绯月九尾');
assert.throws(()=>fox.build(K,'baby'),/先加载/);
await assert.rejects(fox.prepare(K,'egg'),/形态未知/);
failId='feiyue-baby';
await assert.rejects(fox.prepare(K,'baby'),/临时网络故障/);
const foxHashes={
 baby:'d1e135d76b845dc70221a725768e978d126ec4c9722f1c2282a237eac4d6a51b',
 adult:'0d2239b60918bdc4bc42460bc815308e2ba7112ea8c1fcd85bd03392cc0a7827',
 ascend:'9d6b745cb2dc241a2228bc310d26ea846d987a5467e00517f16af9b5afa301d8'
};
for(const [stage,tails] of [['baby',1],['adult',3],['ascend',9]]){
 const id='feiyue-'+stage,bytes=readFileSync('public/lingchong/models/'+id+'.glb');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),foxHashes[stage]);
 const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 assert.equal(gltf.nodes.filter(n=>/^Tail\d+$/.test(n.name)).length,tails);
 assert.deepEqual(gltf.animations.map(a=>a.name),['Idle','Gaze','Bloom']);
 assert.ok(gltf.images.every(i=>i.bufferView!==undefined)&&gltf.buffers.every(b=>!b.uri),'贴图和模型不依赖外部资源');
 const icon=readFileSync('public/lingchong/icons/'+id+'.webp');
 assert.equal(icon.toString('ascii',8,12),'WEBP');
 await Promise.all([fox.prepare(K,stage),fox.prepare(K,stage)]);
 assert.equal(loads.get(id),stage==='baby'?2:1,'失败可重试，同阶段的并发加载只读一次');
 const a=fox.build(K,stage),b=fox.build(K,stage),one=meshes(a),two=meshes(b);
 assert.equal(a.g.userData.modelId,id);
 assert.deepEqual([...new Set(one.map(m=>m.userData.part))].sort(),['belly','head','tail','wing']);
 const skull=a.g.getObjectByName('Head'),other=b.g.getObjectByName('Head');
 const atRest=other.quaternion.clone();
 assert.ok(a.localBreathing);
 const neck=skull.parent,chest=neck.parent;
 assert.ok(neck.isBone&&chest.isBone,'胸部通过颈部带动头部');
 const tips=[];
 for(let i=1;i<=tails;i++){
  const parts=meshes({g:a.g.getObjectByName('Tail'+i)});
  const fur=parts[0],bones=fur.skeleton.bones;
  assert.equal(bones.length,4);
  assert.ok(parts.every(m=>m.isSkinnedMesh&&m.material.skinning&&m.skeleton===fur.skeleton),'尾毛和饰品共用骨骼');
  assert.notEqual(fur.skeleton,two.find(m=>m.name===fur.name).skeleton);
  const p=fur.geometry.attributes.position,v=new T.Vector3();
  let tip=0,base=0,max=-Infinity,min=Infinity;
  for(let j=0;j<p.count;j++){
   const d=v.fromBufferAttribute(p,j).lengthSq();
   if(d>max){max=d;tip=j}
   if(d<min){min=d;base=j}
  }
  tips.push({fur,tip,base});
 }
 function sample(){
  a.g.updateMatrixWorld(true);
  return tips.map(({fur,tip,base})=>{
   const {position}=fur.geometry.attributes;
   const delta=i=>fur.boneTransform(i,new T.Vector3()).sub(new T.Vector3().fromBufferAttribute(position,i));
   assert.ok(delta(base).length()<.0001,'尾根固定');
   return delta(tip);
  });
 }
 const start=sample(),chestY=chest.position.y;
 for(let i=0;i<20;i++)a.update(i/30,1/30,{});
 const bent=sample();
 assert.ok(bent.every((v,i)=>v.distanceTo(start[i])>.005),'无外部旋转时每根尾巴内部仍会弯曲');
 assert.ok(Math.abs(chest.position.y-chestY)>.001);
 assert.equal(other.parent.parent.position.y,chestY,'同场另一只保持自己的呼吸相位');
 if(stage==='adult')assert.ok(a.hand.parent.isBone&&Math.abs(a.hand.parent.position.y)>.005,'前爪带动球拍挂点');
 if(tails===9)assert.ok(tips[3].fur.skeleton.bones[2].quaternion.angleTo(tips[4].fur.skeleton.bones[2].quaternion)>.01,'相邻尾巴错峰');
 const torso=one.find(m=>m.morphTargetDictionary?.Stand===0);
 const standing=torso.geometry.morphAttributes.position[0],rest=torso.geometry.attributes.position;
 // 原模型各掌垫起始点。幼态趾掌一体，另两种形态各有 528 个掌垫顶点和三组趾尖。
 const paws={baby:[4352,8976,19465,24089],adult:[12544,9342,6450,3462],ascend:[15856,20192,43118,47454]}[stage];
 const feet=paws.map((_,j)=>a.g.getObjectByName('Paw'+j));
 const shader={uniforms:{},vertexShader:'#include <skinbase_vertex>',fragmentShader:''};
 torso.material.onBeforeCompile(shader);
 const corrections=shader.uniforms.ankleCorrection.value;
 assert.match(shader.vertexShader,/gl_VertexID/,'小腿和脚掌分别绕腕点运动');
 const inputs=new T.BufferAttribute(new Float32Array(standing.count*3),3);
 const skin={skeleton:torso.skeleton,bindMatrix:torso.bindMatrix,bindMatrixInverse:torso.bindMatrixInverse,
  geometry:{attributes:{...torso.geometry.attributes,position:inputs}}};
 const vertex=new T.Vector3(),tmp=new T.Vector3();
 function pawVertex(i,correction){
  // 按渲染顺序先混合站姿，再用当前脚掌骨旋转和平移，不能在蒙皮后直接加站姿偏移。
  vertex.fromBufferAttribute(rest,i).lerp(tmp.fromBufferAttribute(standing,i),torso.morphTargetInfluences[0]);
  if(correction)vertex.applyMatrix4(correction);
  inputs.setXYZ(i,vertex.x,vertex.y,vertex.z);
  return torso.boneTransform.call(skin,i,vertex).applyMatrix4(torso.matrixWorld);
 }
 function pawSample(start,j){
  let pad=Infinity,toe=Infinity;
  const end=start+(stage==='baby'?4624:1740);
  for(let i=start;i<end;i++){
   pawVertex(i,stage==='baby'&&i>=start+2822?corrections[j]:null);
   if(stage==='baby'||i<start+528)pad=Math.min(pad,vertex.y);
   else toe=Math.min(toe,vertex.y);
  }
  const point=vertex.clone();
  point.y=Math.min(pad,toe);
  return {point,pad,toe};
 }
 const steps=[],nods=[];
 const eyeLine=()=>skull.getObjectByName('EyeR').getWorldPosition(new T.Vector3())
  .sub(skull.getObjectByName('EyeL').getWorldPosition(new T.Vector3())).normalize();
 const sideways=new T.Vector3(Math.cos(a.walkYaw),0,-Math.sin(a.walkYaw));
 const forward=new T.Vector3(Math.sin(a.walkYaw),0,Math.cos(a.walkYaw));
 const muzzle=a.mouth.parent.position.clone().sub(skull.getObjectByName('EyeL').position.clone()
  .lerp(skull.getObjectByName('EyeR').position,.5)).normalize();
 const [minDown,maxDown]={baby:[.84,.96],adult:[.39,.53],ascend:[.49,.6]}[stage];
 for(let i=0;i<60;i++){
  a.update(i/30,1/30,{walkSpeed:.68});
  if(i<20)continue;
  a.g.updateMatrixWorld(true);
  assert.ok(eyeLine().angleTo(sideways)<.01,'行走时双眼水平，脸朝前，不随胸部左右歪斜');
  const shift=skull.position.clone().applyMatrix4(neck.matrix).sub(skull.position);
  assert.ok(shift.dot(forward)>.12*skull.position.y && shift.y<-.05*skull.position.y,'走路时从肩部向前伸颈并降低头部');
  const down=Math.asin(-muzzle.clone().applyQuaternion(skull.getWorldQuaternion(new T.Quaternion())).y);
  assert.ok(down>minDown&&down<maxDown,'口鼻相对双眼保持轻微低垂，点头时不仰头或埋头');
  nods.push(new T.Vector3(0,0,1).applyQuaternion(skull.getWorldQuaternion(new T.Quaternion())).y);
  steps.push(paws.map((k,j)=>pawSample(k,j).point));
 }
 assert.ok(Math.max(...nods)-Math.min(...nods)>.02,'保留随步伐轻轻点头的动作');
 for(const j of [0,1,2,3]){
  assert.ok(steps.some(s=>s[j].y>.05&&s[j^1].y<.025),'同侧肢对中的两爪交替落地');
  assert.ok(steps.some(s=>s[j].distanceTo(steps[0][j])>.08),'脚掌相对模型发生位移');
 }
 assert.ok(steps.every(s=>s.every(p=>Number.isFinite(p.y)&&p.y>-.01)),'脚掌不穿地');
 // 用同一个周期的四次落爪检查步序。支撑爪只沿行进方向后移，不随腰身横向滑动。
 const planted=[0,0,0,0],pushOff=[0,0,0,0],angles=feet.map(foot=>foot.quaternion.clone());
 const flexed=[0,0,0,0];
 const previous=feet.map(()=>new T.Vector3()),grounded=feet.map(()=>false);
 const landings=[],outer=a.g.getObjectByName('Tail'+tails),lastTail=outer.quaternion.clone();
 let glance=0;
 for(let i=0;i<150;i++){
  a.update(2+i/60,1/60,{walkSpeed:.68});
  const axis=eyeLine();
  assert.ok(Math.abs(axis.y)<.001,'侧看时双眼仍保持水平');
  glance=Math.max(glance,axis.angleTo(sideways));
  assert.ok(outer.quaternion.angleTo(lastTail)<.1,'长尾摆动连续，不能突然翻到腿前');
  lastTail.copy(outer.quaternion);
  a.g.updateMatrixWorld(true);
  const samples=paws.map(pawSample);
  if(stage!=='baby'&&i%5===0) paws.forEach((start,j)=>{
   const wrist=new T.Vector3(),pad=new T.Vector3();
   const ring=stage==='adult'?34:j%2?44:42;
   for(let k=start-ring;k<start;k++)wrist.add(pawVertex(k,corrections[j]));
   for(let k=start;k<start+528;k++)pad.add(pawVertex(k));
   assert.ok(wrist.divideScalar(ring).distanceTo(pad.divideScalar(528))<.008,'小腿末端对齐掌心');
   if(stage==='ascend'||j===0){
    const above=new T.Vector3();
    for(let k=start-7*ring;k<start-6*ring;k++)above.add(pawVertex(k,corrections[j]));
    const axis=above.divideScalar(ring).sub(wrist);
    assert.ok(axis.y>0&&Math.hypot(axis.x,axis.z)<.002,'腕部轴线对准掌心');
   }
  });
  samples.forEach(({point:p,pad,toe},j)=>{
   const down=p.y<.001;
   assert.ok(p.y>-.001,'落脚不穿地');
   if(pad<.001 && (stage==='baby'||toe<.004))planted[j]++;
   if(toe<.001&&pad>.006)pushOff[j]++;
   flexed[j]=Math.max(flexed[j],angles[j].angleTo(feet[j].quaternion));
   if(i&&down&&!grounded[j])landings.push(j);
   if(down&&grounded[j])assert.ok(Math.abs(p.dot(sideways)-previous[j].dot(sideways))<.0001,'落地爪不横滑');
   previous[j].copy(p);grounded[j]=down;
  });
 }
 assert.equal(new Set(landings.slice(0,4)).size,4,'慢走时四爪分别落地');
 assert.ok(planted.every(n=>n>20),'四只掌垫均有持续承重期');
 assert.ok(flexed.every(angle=>angle>.25),'四个脚腕都有屈伸');
 if(stage!=='baby')assert.ok(pushOff.every(n=>n>0),'抬掌后趾尖最后离地');
 assert.ok(glance>.1&&glance<.23&&eyeLine().angleTo(sideways)<.01,'短暂侧看后回正');
 for(let i=0;i<120;i++){
  a.update(4.5+i/30,1/30,{walkSpeed:1.35});
  if(i>=15)assert.ok(eyeLine().angleTo(sideways)<.01,'快速追球时始终朝前看');
 }
 assert.equal(two.find(m=>m.morphTargetDictionary?.Stand===0).morphTargetInfluences[0],0);
 for(let i=0;i<30;i++)a.update(i/30,1/30,{});
 assert.ok(torso.morphTargetInfluences[0]<.001,'停步收腿回到原姿势');
 assert.ok(feet.every(f=>f.quaternion.angleTo(new T.Quaternion())<.001),'停步后腕部回到原姿势');
 assert.ok(neck.position.length()<.001 && neck.quaternion.angleTo(new T.Quaternion())<.001,'停步恢复颈部姿势');
 if(stage!=='adult')assert.ok(eyeLine().y>.2,'停步后恢复原有歪头神态');
 for(let i=0;i<10;i++)a.update(i/30,1/30,{hop:.35,act:'hop'});
 assert.ok(torso.morphTargetInfluences[0]>.7,'腾空收腿');
 const iris=one.find(m=>m.material.name==='Iris');
 if(stage==='baby'){
  assert.ok(iris);
  a.update(.1,.1,{looking:true,look:{x:.8,y:.5}});
  assert.ok(iris.morphTargetInfluences[1]>.4,'视线响应手指');
 }
 a.head.rotation.y=.18;
 for(let i=0;i<30;i++)a.update(i/30,1/30,{act:'spin'});
 assert.ok(skull.quaternion.angleTo(atRest)>.01);
 assert.ok(other.quaternion.equals(atRest),'另一只不随之转头');
 const eye=one.find(m=>m.morphTargetDictionary?.Close!==undefined);
 a.update(1,.02,{sleep:true});
 assert.equal(eye.morphTargetInfluences[0],1,'睡眠时闭眼');
 assert.ok(two.find(m=>m.name===eye.name).morphTargetInfluences[0]<1);
 for(let i=0;i<140;i++)a.update(i/30,1/30,{act:i<5?'eat':null});
 const q=skull.quaternion.clone();
 const paused=sample();
 for(let i=0;i<60;i++)a.update(6,0,{});
 assert.ok(q.angleTo(skull.quaternion)<.001,'静止时不累积额外转角');
 assert.ok(sample().every((v,i)=>v.distanceTo(paused[i])<.0001),'暂停时尾尖不漂移');
 const box=K.bounds(a.g).expandByScalar(.24);
 for(const key of ['mouth','top','hand'])assert.ok(box.containsPoint(a[key].getWorldPosition(new T.Vector3())),key+' 在实际模型附近');
 assert.ok(eye.morphTargetInfluences[0]<1,'醒来后恢复表情');
 assert.notEqual(one[0].material,two[0].material);
 assert.equal(one[0].geometry,two[0].geometry);
 let released=0;
 one[0].geometry.addEventListener('dispose',()=>released++);
 a.g.userData.dispose();a.g.userData.dispose();
 assert.equal(released,0,'另一只仍然在用共享几何');
 b.update(.5,.05,{act:'hop'});b.g.userData.dispose();
 assert.equal(released,1,'最后一只退场才释放共享几何');
}
console.log('PASS 绯月九尾三阶模型、互动动画、共享资源与独立表情');

// 用桌宠页面的真实启动流程验证就绪通知。只替代绘制设备和浏览器事件循环，取景仍按模型的实际边界计算。
const desk=readFileSync('public/lingchong/desk.html','utf8').split('<script>').at(-1).split('</script>')[0];
for(const stage of ['egg','baby','ascend']){
 const replies=[];
 let script;
 const mock={
  THREE:{...T,WebGLRenderer:class{setPixelRatio(){}setClearColor(){}setSize(){}dispose(){}}},
  window,URLSearchParams,performance,location:{search:'?kind=feiyue&stage='+stage,origin:'https://club.example'},
  LingPetKit:()=>K,addEventListener(){},requestAnimationFrame:()=>1,ResizeObserver:class{observe(){}},
  parent:{postMessage:m=>replies.push(m)},
  document:{getElementById:()=>({clientWidth:138,clientHeight:163}),createElement:()=>({}),head:{appendChild:s=>{script=s}},addEventListener(){}}
 };
 vm.runInNewContext(readFileSync('public/lingchong/motion.js','utf8'),mock);
 vm.runInNewContext(desk,mock);
 assert.match(script.src,/^pets\/feiyue\.js\?v=/);
 await script.onload();
 assert.equal(replies.length,1);
 assert.equal(replies[0].type,'desk:ready');
 assert.ok(replies[0].height>0&&replies[0].height<=1);
}

// 在原舞台加载控制器上复现先慢后快、成长中切换、失败和重试，不复制其实现。
const stage=readFileSync('public/lingchong/stage.html','utf8');
const controller=stage.slice(stage.indexOf('let buildEpoch = 0;'),stage.indexOf('/* ---------- animation state'));
let attempts=[];
function makePet(){const g=new T.Group(),head=new T.Group(),top=new T.Group();g.add(head);head.add(top);return {g,head,top,hand:head,empty:true}}
const loading={style:{},textContent:'',appendChild(node){this.retry=node}};
const sandbox={THREE:T,B:null,cur:null,modelLoading:false,growPending:false,A:{},clock:()=>123,drag:null,shot:null,fruit:null,BASE_LINES:{},LINES:{},K,loading,kick:()=>{},
 stageEl:{dataset:{}},applyTheme:()=>{},root:new T.Group(),scene:new T.Scene(),basic:()=>new T.MeshBasicMaterial(),makeRacket:()=>new T.Group(),buildEgg:()=>makePet(),disposeTree:()=>{},resize:()=>{},ui:()=>{},clearTimeout,
 document:{createElement:()=>({})}};
sandbox.PETS={fairy:{prepare:()=>new Promise((resolve,reject)=>attempts.push({resolve,reject})),build:()=>{const p=makePet();p.g.name='fairy';return p}},psyduck:{build:()=>{const p=makePet();p.g.name='psyduck';return p}}};
sandbox.st={get stage(){return sandbox.cur?.stage||'egg'},hatch:6};sandbox.HATCH_FULL=6;
vm.createContext(sandbox);vm.runInContext(controller+'\nthis.buildPet=buildPet;',sandbox);
sandbox.cur={id:'a',kind:'fairy',stage:'baby'};const slow=sandbox.buildPet();assert.equal(sandbox.modelLoading,true);
sandbox.cur={id:'b',kind:'psyduck',stage:'adult'};assert.equal(await sandbox.buildPet(),true);
attempts.shift().resolve();assert.equal(await slow,false);assert.equal(sandbox.B.g.name,'psyduck','旧请求不能覆盖新选择');
sandbox.cur={id:'a',kind:'fairy',stage:'baby'};const failed=sandbox.buildPet();attempts.shift().reject(new Error('断网'));
assert.equal(await failed,false);assert.equal(sandbox.modelLoading,true);assert.equal(loading.style.display,'grid');assert.equal(typeof loading.retry.onclick,'function');
const retried=loading.retry.onclick();attempts.shift().resolve();assert.equal(await retried,true);assert.equal(sandbox.B.g.name,'fairy');assert.equal(sandbox.modelLoading,false);
assert.equal(sandbox.A.lastInteraction,123,'模型就绪后才开始计算空闲时间');
const sleepCode=stage.slice(stage.indexOf('const SLEEP_AFTER'),stage.indexOf('const tmp =',stage.indexOf('const SLEEP_AFTER')));
vm.runInContext(sleepCode+'\nthis.sleeping=sleeping;',sandbox);
for(const mood of ['normal','night']){
 sandbox.st.mood=mood;
 assert.equal(sandbox.sleeping(182.99),false,'昼夜均可正常互动');
 assert.equal(sandbox.sleeping(183),true,'连续空闲一分钟入睡');
}
for(const field of ['fruit','shot','drag']){
 sandbox[field]={moved:true};
 assert.equal(sandbox.sleeping(190),false,'进行中不入睡 '+field);
 sandbox[field]=null;
}
sandbox.B.egg=true;assert.equal(sandbox.sleeping(190),false,'灵蛋照常孵化');
assert.match(stage,/if \(h\.part\) return h\.part/,'射线采用蒙皮命中部位');
console.log('PASS 现成 GLB：十二形态、真实蒙皮变形、图集表情、独立双实例、去重与重试、过期请求隔离、十二张图标');
