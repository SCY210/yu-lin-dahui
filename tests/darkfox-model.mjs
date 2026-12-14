// 玄曜九尾：逐阶段验证骨骼、毛层、动作、视野及资源释放。用仓库 Three.js 真实网格，不依赖图像快照。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const full=process.env.FOX_TEST_FULL==='1';
const ctx=vm.createContext({window:{}});
for (const path of ['three.min.js','kit.js','pets/darkfox.js']){
  vm.runInContext(readFileSync('public/lingchong/'+path,'utf-8'),ctx);
}
const T=ctx.THREE,K=ctx.window.LingPetKit(T),fox=ctx.window.LingPets.darkfox;
for (const stage of ['old','new','egg'])assert.throws(()=>fox.build(K,stage));
for(const [stage,n,label] of [['baby',1,'一'],['adult',3,'三'],['ascend',9,'九']]){
console.log(stage);
const preview=fox.build(K,stage),root=preview.g, meshes=[], owned=new Set();
let tris=0;
root.traverse(m=>{
  if(!m.isMesh)return;
  meshes.push(m);owned.add(m.geometry);owned.add(m.material);
  tris+=m.geometry.index.count/3;
  const attrs=m.geometry.attributes;
  for(const a of Object.values(attrs))assert.ok(a.array.every(Number.isFinite),m.name);
  assert.ok(m.geometry.index.array.every(i=>i<attrs.position.count));
});
assert.ok(meshes.length<=13&&tris<=35000);
const sheet=K.profile(preview);
assert.ok(Number.isFinite(sheet.radius+sheet.height));
const tails=root.getObjectByName('玄曜·'+label+'尾');
assert.ok(tails?.isSkinnedMesh);
const bones=tails.skeleton.bones, atlas=tails.material.uniforms.furMap.value;
assert.equal(atlas.image.width,256);assert.equal(atlas.image.height,128);
assert.ok(atlas.generateMipmaps);owned.add(atlas);
assert.equal(bones.length,n*3);
for(const mesh of meshes)if(mesh!==meshes.at(-1))assert.equal(mesh.material.uniforms.furMap.value,atlas);
const {skinWeight:w,skinIndex:s}=tails.geometry.attributes;
const used=new Set();
for(let i=0;i<w.count;i++){
  assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)-1)<1e-5);
  for(const get of ['getX','getY','getZ'])if(w[get](i)>.005)used.add(s[get](i));
}
assert.deepEqual(used,new Set(bones.map((_,i)=>i)));
for(let i=0;i<n;i++){
  assert.equal(bones[3*i+2].parent,bones[3*i+1]);
  assert.equal(bones[3*i+1].parent,bones[3*i]);
}
const movers=['左耳','右耳','颈','右前足','左前足','右后足','左后足','夜水蓝牡丹'].map(n=>root.getObjectByName(n)).concat(bones);
const pose=(t,name='front')=>{
  preview.pose(name,0);preview.update(t,.04);root.updateMatrixWorld(true);
  return movers.map(obj=>obj.matrixWorld.clone());
};
// 近正面观赏时，鼻尖、鼻梁和双眼都不得没入胸鬃；同时覆盖低头和踏花。
const muzzle=root.getObjectByName('玄曜·面盘'),collar=root.getObjectByName('浮墨·胸鬃');
const probes=[[0,-43,160],[0,-28,135],[0,-12,110],[-36,1,92],[36,1,92],[-51,8,83],[51,8,83],[-21,-5,96],[21,-5,96],[-16,-25,130],[16,-25,130],[-15,-40,145],[15,-40,145]];
const viewEye=new T.Vector3(),ray=new T.Raycaster(),up=new T.Vector3(0,1,0);
let hit=0,probed=0,closest=Infinity;
for(const a of ['front','fan','bloom'])for(const nod of [0,.10])for(const t of [0,.25,.35,.49,.64,.78,.85,.94,1.08,1.18,1.41,1.65,1.89]){
  preview.head.rotation.x=nod;pose(t,a);
  for(const yaw of [-.35,0,.35]){
    const view=preview.bookView(.8,yaw);
    viewEye.set(view.x,view.y,view.z).applyAxisAngle(up,-yaw);
    for(const [x,y,z] of probes){
      const shape=n===1?1:n===3?.26:0;
      const target=muzzle.localToWorld(new T.Vector3(x,y+shape*Math.max(0,Math.min(14,(z-90)*.24)),z-shape*.5*Math.max(0,z-92))),dir=target.clone().sub(viewEye);
      const distance=dir.length();
      ray.set(viewEye,dir.normalize());
      const far=ray.intersectObject(collar,false)[0]?.distance??Infinity;
      const clearance=far-distance;
      closest=Math.min(closest,clearance);
      if(clearance<-.00001)hit++;
      probed++;
    }
  }
}
preview.head.rotation.x=0;pose(0);
console.log({hit,probed,closest});
assert.equal(hit,0,'踏花和低头时胸毛不遮住眼睛或鼻梁');

const start=pose(0),later=pose(.81);
movers.forEach((m,i)=>assert.ok(!later[i].equals(start[i]),m.name+' 应随动'));
assert.ok(!pose(.81,'bloom')[3].equals(later[3]));
assert.ok(!pose(.81,'fan')[8].equals(later[8]));
// 除了骨链数量，还约束主镜头读形和侧面纵深，避免回退成九条平行纸片。
const tips=new Map(), uv=tails.geometry.attributes.uv;
for(let i=0;i<uv.count;i++){
  const id=s.getX(i)/3;
  if(uv.getY(i)>.999&&!tips.has(id))tips.set(id,i);
}
assert.equal(tips.size,n);
pose(0);
const tipPositions=[...tips.values()].map(i=>tails.boneTransform(i,new T.Vector3()).applyMatrix4(tails.matrixWorld));
const depths=tipPositions.map(p=>p.z),depthSpan=Math.max(...depths)-Math.min(...depths);
assert.ok(n===1||depthSpan>(n===9?1.15:.30),'尾梢分层纵深不足');
const camFront=new T.PerspectiveCamera(35,.8,.1,60),frontView=preview.bookView(.8,0);
camFront.position.set(frontView.x,frontView.y,frontView.z);camFront.lookAt(frontView.x,preview.frameY,0);camFront.updateMatrixWorld();
let tipGap=Infinity;
for(const [i,p] of tipPositions.entries()){
  p.project(camFront);
  for(const q of tipPositions.slice(0,i))tipGap=Math.min(tipGap,Math.hypot((q.x-p.x)*.8,q.y-p.y));
}
console.log({depthSpan,tipGap});
assert.ok(tipGap>.10,'正面相邻金梢间距至少是画面高度的 5%');
// 验证 9 根主梢和外层长毛在实际动作中的空间占位；水平方向和纵深都考虑。
// 末段 12% 用各自包围盒检查，两两包围盒分离即可证明这些末梢没有相交。
const ends=Array.from({length:n},()=>[]),box=ends.map(()=>new T.Box3());
for(let j=0;j<uv.count;j++)if(uv.getY(j)>=.88)ends[s.getX(j)/3].push(j);
const startP=new T.Vector3(),gap3=(a,b)=>Math.hypot(
  ...['x','y','z'].map(k=>Math.max(0,b.min[k]-a.max[k],a.min[k]-b.max[k])));
let safe=Infinity,screen=Infinity;
for(const a of ['front','fan','bloom'])for(let frame=0;frame<=60;frame++){
  pose(frame/24,a);
  for(const [i,ids] of ends.entries()){
    box[i].makeEmpty();
    for(const id of ids) box[i].expandByPoint(tails.boneTransform(id,startP).applyMatrix4(tails.matrixWorld));
  }
  const pos=[...tips.values()].map(j=>tails.boneTransform(j,new T.Vector3()).applyMatrix4(tails.matrixWorld).project(camFront));
  for(let i=1;i<n;i++)for(let j=0;j<i;j++){
    safe=Math.min(safe,gap3(box[i],box[j]));
    screen=Math.min(screen,Math.hypot(.8*(pos[i].x-pos[j].x),pos[i].y-pos[j].y));
  }
}
console.log({safe,screen});
assert.ok(safe>.03,'动作中尾梢包围盒不得相碰');
assert.ok(screen>.055,'主视角金梢在动作中保持可辨');
// 四肢共用连续皮肤；只检查实际被绘制的顶点，不数 UV 预留点。
const stride=root.getObjectByName('玄曜·身步');
assert.ok(stride?.isSkinnedMesh);
const gait=stride.geometry, gaitAttrs=gait.attributes;
const countP=gaitAttrs.position.count, linked=new Int32Array(countP);
const array=gait.index.array, usedGait=new Set(array), paws=[[],[],[],[]];
for(let i=0;i<countP;i++)linked[i]=i;
const findGroup=i=>linked[i]===i?i:(linked[i]=findGroup(linked[i]));
for(let i=0;i<array.length;i+=3){
  const first=findGroup(array[i]);
  linked[findGroup(array[i+1])]=first;
  linked[findGroup(array[i+2])]=first;
}
const groups=new Map();
for(const k of usedGait){
  const id=findGroup(k), limb=gaitAttrs.skinIndex.getY(k);
  if(!groups.has(id))groups.set(id,new Set());
  const wt=gaitAttrs.skinWeight;
  assert.ok(Math.abs(wt.getX(k)+wt.getY(k)-1)<1e-5);
  if(wt.getX(k)>.01)groups.get(id).add(0);
  if(wt.getY(k)>.99){
    groups.get(id).add(limb);
    if(limb>0&&gaitAttrs.position.getY(k)<(n===1?116:n===3?178:220))paws[limb-1].push(k);
  }
}
assert.equal([...groups.values()].filter(g=>g.size===5).length,1,'脊线、四肢应是同一连续网面');
assert.ok(paws.every(arr=>arr.length>80));
const contact=paws.map(()=>new T.Box3()), pin=new T.Vector3();
let closestFoot=Infinity,maxPad=-Infinity,minPad=Infinity, footChecked=0;
for(const a of ['front','fan','bloom'])for(let frame=0;frame<=60;frame++){
  pose(frame/24,a);
  for(const [i,ids] of paws.entries()){
    const pad=contact[i].makeEmpty();
    for(const k of ids)pad.expandByPoint(stride.boneTransform(k,pin).applyMatrix4(stride.matrixWorld));
    if(i>0){
      minPad=Math.min(minPad,pad.min.y);maxPad=Math.max(maxPad,pad.min.y);
      for(let j=0;j<i;j++)closestFoot=Math.min(closestFoot,gap3(pad,contact[j]));
    }
  }
  footChecked++;
}
console.log({footChecked,closestFoot,minPad,maxPad});
assert.ok(minPad>=-.002&&maxPad<.006,'三只支撑足均需落地');
assert.ok(closestFoot>.055,'动作期间四肢末段需分离');
// 在主视角与两侧、背面逐帧投影真实网格。水波透明地面不参与裁切判定。
const p=new T.Vector3(),cam=new T.PerspectiveCamera(35,1,.1,60);
let peakX=0,peakY=0,checks=0;
for(const a of ['front','fan','bloom']){
  for(const t of full?[0,.3,.5,.62,.75,.9,1.07,1.19,1.42,1.76,2,2.4]:[0,.62,.94,1.42]){
    pose(t,a);
    const points=[];
    for(const m of meshes){
      if(m.material.transparent)continue;
      const pos=m.geometry.attributes.position;
      for(let i=0;i<pos.count;i+=full?1:7){
        if(m.isSkinnedMesh)m.boneTransform(i,p);
        else p.fromBufferAttribute(pos,i);
        p.applyMatrix4(m.matrixWorld);
        assert.ok(Number.isFinite(p.x+p.y+p.z));
        assert.ok(p.y>=-.002,m.name+' 不穿地 '+p.y);
        points.push(p.clone());
      }
    }
    const matrix=new T.Matrix4(),rotation=new T.Matrix4();
    for(const aspect of full?[.46,.55,.69,.81,1,1.22,1.77,2.1,2.4]:[.46,.81,1,2.4])for(let i=0;i<48;i+=full?1:4){
      checks++;const yaw=i*Math.PI/24, view=preview.bookView(aspect,yaw);
      cam.aspect=aspect;
      cam.position.set(view.x,view.y,view.z);
      cam.lookAt(view.x,preview.frameY,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();
      matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(rotation.makeRotationY(yaw));
      for(const point of points){
        p.copy(point).applyMatrix4(matrix);
        peakX=Math.max(peakX,Math.abs(p.x)); peakY=Math.max(peakY,Math.abs(p.y));
      }
    }
  }
}
console.log({tris,calls:meshes.length,bones:bones.length,checks,peakX,peakY});
assert.ok(peakX<1 && peakY<1,'任意视角不切尾尖和四足');
assert.equal(preview.bookMotion('attack'),false);
for(const cmd of ['fan','bloom']){
  assert.ok(preview.bookMotion(cmd));assert.equal(preview.bookBusy,true);
  preview.update(17,.04);preview.update(17.7,.04);assert.equal(preview.bookBusy,true);
  preview.update(19,.04);assert.equal(preview.bookBusy,false);
}
let count=0;
owned.forEach(r=>r.addEventListener('dispose',()=>count++));
root.userData.dispose();root.userData.dispose();assert.equal(count,owned.size);
console.log('PASS',stage);
}
