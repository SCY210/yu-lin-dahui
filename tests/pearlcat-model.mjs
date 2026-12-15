// 用游戏自身的 Three.js 跑真实蒙皮，而不是凭贴图或源文件中出现的字符串判定。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import vm from 'node:vm';
const context=vm.createContext({window:{}});
const read=file=>readFileSync('public/lingchong/'+file);
for(const file of ['three.min.js','kit.js','pets/pearlcat.js','spirit-fx.js'])vm.runInContext(read(file).toString(),context);
const T=context.THREE,K=context.window.LingPetKit(T),pet=context.window.LingPets.pearlcat,fx=context.window.LingSkillArt;
const allowed=['basic','pearlTwins','pearlWall','pearlTide','pearlCounter'];
assert.ok(gzipSync(read('pets/pearlcat.js')).length<35000);
assert.throws(()=>pet.build(K,'unlisted'));
const scores=[];
for(const [stage,budget] of [['baby',28000],['adult',31000],['ascend',35000]]){
 const model=pet.build(K,stage),root=model.g,meshes=[],mat=new Set(),bones=new Map(),palettes=new Set();
 const icon=read('icons/pearlcat-'+stage+'.webp');
 assert.equal(icon.toString('ascii',8,12),'WEBP');assert.ok(icon.length<24000);
 let tris=0;
 root.traverse(o=>{
  if(o.isBone)bones.set(o.name,o);
  if(!o.isMesh)return;
  meshes.push(o);mat.add(o.material);palettes.add(o.skeleton);
  assert.ok(o.isSkinnedMesh);assert.ok(['head','belly','wing','tail'].includes(o.userData.part));
  const geo=o.geometry,{position,skinWeight,skinIndex}=geo.attributes;
  for(const a of Object.values(geo.attributes)){assert.equal(a.count,position.count);assert.ok(a.array.every(Number.isFinite))}
  for(let i=0;i<position.count;i++){
   let total=0;
   for(let j=0;j<4;j++){
    const weight=skinWeight.array[4*i+j];assert.ok(weight>=-1e-6&&weight<=1.000001);
    assert.ok(skinIndex.array[4*i+j]<o.skeleton.bones.length);total+=weight;
   }
   assert.ok(Math.abs(total-1)<1e-5);
  }
  assert.ok(geo.index.array.every(v=>v<position.count));tris+=geo.index.count/3;
 });
 assert.ok(tris<=budget&&(scores.length===0||scores.at(-1)<tris));
 scores.push(tris);assert.ok(meshes.length<=8);assert.equal(palettes.size,1);assert.equal(mat.size,2);
 for(const key of ['Head','Malar','Fore-1','Fore1','Hind-1','Hind1','Pinna-1','Pinna1','Wing-1','Wing1','SilkenTrain','Stole','Pendant'])assert.ok(bones.has(key),key);
 assert.equal(model.bookMotion('attack'),false);
 const at=t=>{model.update(t,.03);root.updateMatrixWorld(true)};
 at(0);
 const point=new T.Vector3(),world=node=>node.getWorldPosition(new T.Vector3());
 // 正面沿身体的横向量两侧肩羽的真实展幅。把向后伸出的翼尖、长飘带误算作横向宽度会掩盖单侧被挡的问题。
 const wing=root.getObjectByName('wingSilk');
 const {position,skinIndex,tint}=wing.geometry.attributes;
 const lateral=new T.Vector3(-Math.cos(model.walkYaw),0,Math.sin(model.walkYaw));
 const spans=[-1,1].map(s=>{
  const joint=bones.get('Wing'+s),origin=world(joint);
  let span=0;
  for(let i=0;i<position.count;i++){
   if(wing.skeleton.bones[skinIndex.getX(i)]!==joint||tint.getW(i)<=-1)continue;
   wing.boneTransform(i,point).applyMatrix4(wing.matrixWorld).sub(origin);
   span=Math.max(span,s*lateral.dot(point));
  }
  return span;
 });
 assert.ok(Math.min(...spans)>{baby:.24,adult:.47,ascend:.66}[stage],stage+' 肩羽外展不足');
 assert.ok(Math.min(...spans)>.93*Math.max(...spans),stage+' 左右肩羽失衡');
 // 吊坠可以摆动，靠耳朵的一端必须始终落在同一个花扣上。
 const pin=()=>bones.get('Head').worldToLocal(world(bones.get('Pendant')));
 const startPin=pin();
 // 从实际蒙皮后的珠饰取样。花簪要落在两侧耳根，珠穗起点应接到右侧的金丝上。
 const ornaments=root.getObjectByName('headCoat');
 const invHead=bones.get('Head').matrixWorld.clone().invert();
 const sides=new Set();
 let pearlHigh=-Infinity,pearlLow=Infinity,gap=Infinity;
 const {tint:finish,skinIndex:mount}=ornaments.geometry.attributes;
 for(let i=0;i<finish.count;i++){
  const kind=finish.getW(i);
  if(kind<15||ornaments.skeleton.bones[mount.getX(i)]!==bones.get('Head'))continue;
  ornaments.boneTransform(i,point).applyMatrix4(ornaments.matrixWorld).applyMatrix4(invHead);
  if(kind===15&&point.y<24&&Math.abs(point.x)>45)sides.add(Math.sign(point.x));
  if(kind===16){pearlHigh=Math.max(pearlHigh,point.y);pearlLow=Math.min(pearlLow,point.y)}
  if(kind===17)gap=Math.min(gap,point.distanceTo(startPin));
 }
 assert.equal(sides.size,2,stage+' 耳侧缺少花簪');
 assert.ok(pearlHigh>78&&pearlLow<52,stage+' 主珠和珠托不完整');
 assert.ok(gap<2,stage+' 金丝与珠穗之间有空隙');
 // 额钿和两边的颊饰必须随脸走。以脸部朝向为基准，检查回眸和转身时珠子是否侵入瞳孔。
 const mask=bones.get('Malar');
 function checkFace(){
  const invMask=mask.matrixWorld.clone().invert();
  const front=new T.Vector3(0,0,1).transformDirection(mask.matrixWorld);
  const yaw=-Math.atan2(front.x,front.z);
  const regions=new Set();
  const {wind}=ornaments.geometry.attributes;
  const {glintL,glintR}=ornaments.material.uniforms;
  const eyes=[glintL.value,glintR.value],scale=new T.Vector3().setFromMatrixScale(mask.matrixWorld).x;
  const views=[-78,-60,-30,0,30,60,78].map(deg=>{
   const a=yaw+deg*Math.PI/180;
   return {c:Math.cos(a),s:Math.sin(a),targets:eyes.filter((_,k)=>deg*(k?1:-1)<=35)};
  });
  for(let i=0;i<finish.count;i++){
   const k=finish.getW(i);
   if(k<11)continue;
   ornaments.boneTransform(i,point).applyMatrix4(ornaments.matrixWorld);
   if(k===20){
    assert.equal(ornaments.skeleton.bones[mount.getX(i)],mask);
    const p=point.clone().applyMatrix4(invMask);
    if(Math.abs(p.x)<6&&p.y>10&&p.y<30)regions.add('brow');
    if(Math.abs(p.x)>24&&p.y< -13)regions.add(Math.sign(p.x));
   }
   const radius=k===18||k===19?wind.getZ(i)/mask.parent.scale.x:0;
   for(const {s,c,targets} of views)for(const e of targets){
    const x=(point.x-e.x)/scale,y=(point.y-e.y)/scale,z=(point.z-e.z)/scale,d=c*z-s*x;
    if(d+radius<=0)continue;
    assert.ok(Math.hypot(c*x+s*z,y-.04*d)-radius>6.3,stage+' 脸饰遮挡眼睛');
   }
  }
  assert.equal(regions.size,3,stage+' 额钿或颊饰缺失');
 }
 checkFace();
 model.head.rotation.set(.05,1.3,-.74);at(.42);
 checkFace();
 assert.ok(pin().distanceTo(startPin)<1e-5,stage+' 转头时珠穗脱离花扣');
 model.head.rotation.set(0,0,0);at(0);
 const mouth=world(model.mouth),paw=world(model.hand),canopy=world(bones.get('Pendant'));
 assert.ok(model.bookMotion('paw'));at(0);at(.81);assert.ok(model.bookBusy);
 assert.ok(world(model.hand).distanceTo(paw)>.08);assert.ok(world(bones.get('Pendant')).distanceTo(canopy)>.01);
 assert.ok(pin().distanceTo(startPin)<1e-5,stage+' 抬爪时珠穗脱离花扣');
 at(1.7);assert.equal(model.bookBusy,false);assert.ok(model.bookMotion('steps'));at(2);at(2.12);
 const legNames=['Fore-1','Fore1','Hind-1','Hind1'];
 const changed=new Set();
 for(const t of [2.41,3.01,3.63,4.21]){at(t);for(const n of legNames)if(Math.abs(bones.get(n).rotation.z)>.02)changed.add(n)}
 assert.equal(changed.size,4);at(5.3);assert.equal(model.bookBusy,false);
 model.jaw.rotation.x=.45;model.update(5.51,.02,{act:'eat'});assert.ok(world(model.mouth).distanceTo(mouth)>.01);model.jaw.rotation.x=0;
 at(0);
 // 图鉴宽窄、横屏、拖转一周：对经过实际蒙皮的点做透视投影。
 let worst=0;
 const pts=[];
 for(const m of meshes){
  const n=m.geometry.attributes.position.count,stride=process.env.PEARL_FULL?1:7;
  for(let i=0;i<n;i+=stride){
   m.boneTransform(i,point).applyMatrix4(m.matrixWorld);
   pts.push(point.x,point.y-model.frameY,point.z);
  }
 }
 for(const aspect of [.72,.8,1.35,2.16])for(let i=0;i<36;i++){
  const yaw=i*Math.PI/18,view=model.bookView(aspect,yaw),a=Math.cos(yaw),b=Math.sin(yaw);
  const theta=Math.atan2(view.y-model.frameY,view.z),c=Math.cos(theta),s=Math.sin(theta);
  for(let j=0;j<pts.length;j+=3){
   const x=a*pts[j]+b*pts[j+2]-view.x,y=pts[j+1]+model.frameY-view.y,z=-b*pts[j]+a*pts[j+2]-view.z;
   const h=-(z*c+y*s)*Math.tan(17.5*Math.PI/180);
   if(h<=0)throw Error('invalid camera');
   worst=Math.max(worst,Math.abs(x)/aspect/h,Math.abs(y*c-z*s)/h);
  }
 }
 assert.ok(worst<.998,stage+': '+worst);
 // 近景必须跟着头部转，切回全身后恢复原来的取景。
 for(const aspect of [.72,1.15,2.16]){
  for(const yaw of [0,.8,-1.25,Math.PI]){
   const full=model.bookView(aspect,yaw);
   assert.ok(model.bookMotion('face'));
   const view=model.bookView(aspect,yaw);
   assert.ok(view.z-view.targetZ<full.z);
   assert.equal(model.bookView(aspect,yaw),view);
   const camera=new T.PerspectiveCamera(35,aspect,.05,30);
   camera.position.set(view.x,view.y,view.z);
   camera.lookAt(view.x,view.targetY,view.targetZ);camera.updateMatrixWorld(true);
   const top=world(bones.get('Head')).applyAxisAngle(new T.Vector3(0,1,0),yaw).project(camera);
   assert.ok(Math.abs(top.x)<.04&&Math.abs(top.y)<.22,stage+' 脸饰近景偏离头部');
   assert.ok(model.bookMotion('full'));assert.deepEqual(model.bookView(aspect,yaw),full);
  }
 }
 const parts=[...meshes.map(o=>o.geometry),...mat];
 let disposed=0;
 for(const o of parts)o.addEventListener('dispose',()=>disposed++);
 root.userData.dispose();root.userData.dispose();assert.equal(disposed,parts.length);
 console.log('pearlcat',stage,tris,'triangles,',meshes.length,'batches,',worst.toFixed(3),'max projected radius');
}
const origin=new T.Vector3(-1,1,0),foe=new T.Vector3(1,.75,0);
const build=(move,outcomes,reduced=false)=>fx.create(T,'pearlcat',move,origin,foe,{outcomes,n:outcomes.length,reduced,miss:!outcomes.includes('hit')});
assert.equal(fx.native('tiger','pearlCounter'),false);
for(const move of allowed)assert.ok(fx.native('pearlcat',move));
const end=art=>{
 const a=art.mesh.geometry.getAttribute('anchor');let far=0;
 for(let i=0;i<a.count;i++)far=Math.max(far,a.getX(i));
 return far;
};
for(const move of allowed){
 const art=build(move,['hit']);assert.ok(art.quiet);
 assert.equal(art.guard,move==='pearlWall');
 assert.equal(end(art),art.guard?0:1);
 assert.ok(art.mesh.geometry.index.count<2400);
 art.step(.17);assert.equal(art.mesh.material.uniforms.elapsed.value,.17);
 art.mesh.userData.recycle();
 const missed=build(move,['dodge']);assert.ok(end(missed)<.75);
 missed.mesh.userData.recycle();
}
const one=build('pearlTwins',['hit']),both=build('pearlTwins',['hit','hit']),mixed=build('pearlTwins',['dodge','hit']);
assert.ok(one.duration<both.duration);
assert.ok(one.mesh.geometry.index.count<mixed.mesh.geometry.index.count);
assert.ok(mixed.mesh.geometry.index.count<both.mesh.geometry.index.count);
const full=build('pearlTide',['hit']),soft=build('pearlTide',['hit'],true);
assert.ok(soft.duration<full.duration);assert.ok(soft.mesh.geometry.index.count<full.mesh.geometry.index.count);
for(const art of [one,both,mixed,full,soft])art.mesh.userData.recycle();
fx.clear();
console.log('PASS pearlcat: three forms, shared skinning, independent animation, book framing, disposal, five effects and truncated/missed hits');
