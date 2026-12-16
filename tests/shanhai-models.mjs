import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync('public/lingchong/'+file,'utf8');
for (const kind of ['fuzhu','bifang','dijiang','qilin']) {
  // 桌宠和斗法按种类单独加载，不能依赖另一只灵兽注册的函数。
  const window = {}, ctx = vm.createContext({window});
  vm.runInContext(read('three.min.js'),ctx);
  for(const file of ['kit.js','shanhai.js','pets/'+kind+'.js'])new Function('window',read(file))(window);
  const K = window.LingPetKit(ctx.THREE ?? window.THREE), pet = window.LingPets[kind];
  assert.ok(read('stage.html').includes('pets/'+kind+'.js'));
  for(const scene of ['stage','desk','arena','garden','raid']){
    const html=read(scene+'.html');
    assert.match(html,/src="shanhai\.js\?v=\w+"/);
    assert.equal(html.includes('data-compact="true"'),['desk','garden','raid'].includes(scene));
  }
  const shapes = new Set();
  for (const stage of ['baby','adult','ascend']) for(const compact of [false,true]){
    const b = pet.build(K,stage,compact);
    assert.equal(b.mouth.parent,b.head);
    assert.ok(b.top.parent && b.hand.parent && b.jaw.parent);
    assert.equal(b.wings.length,kind==='dijiang'?4:2);
    assert.equal(b.eyes.length,kind==='dijiang'?0:2);
    let limbs = 0, triangles = 0, meshes = 0;
    const parts = new Set(),surfaces = new Set(),materials = new Set(),layers = [];
    const moving = {qilin:'尾束',fuzhu:'尾束',bifang:'初级飞羽',dijiang:'翎'}[kind];
    b.g.traverse(o=>{
      if(o.name===({qilin:'玉角',fuzhu:'玉角',bifang:'独足',dijiang:'踏歌'})[kind])limbs++;
      if(o.name===moving)layers.push(o);
      if (!o.isMesh) return;
      const {grain,position,normal}=o.geometry.attributes;
      if(grain){
        materials.add(o.material);
        assert.equal(grain.count,position.count);
        for(let i=0;i<grain.count;i++)surfaces.add(grain.getZ(i));
        for(const attr of [position,normal,grain])assert.ok(attr.array.every(Number.isFinite));
      }
      meshes++;
      triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count)/3;
      parts.add(o.userData.part);
    });
    assert.equal(limbs,{qilin:2,fuzhu:4,bifang:1,dijiang:6}[kind]);
    for (const part of ['head','belly','wing','tail']) assert.ok(parts.has(part),kind+' '+part);
    if(compact)assert.ok(triangles<35000,kind+' '+stage+' 多人场景保留原模型预算');
    else assert.ok(triangles>200000&&triangles<350000,kind+' '+stage+' 雕塑原型精度');
    if(!compact)shapes.add(triangles+'-'+b.modelHeight.toFixed(3));
    assert.ok(meshes<160,'分层后仍应按关节合批');
    assert.equal(materials.size,1,'同一只灵兽的细节共用材质');
    for(const mode of [0,1,2,3,4])assert.ok(surfaces.has(mode),kind+' 材质 '+mode);
    assert.ok(layers.length>=3,kind+' 有独立活动的毛束或羽片');
    const before=layers.map(x=>x.quaternion.clone());
    b.update(1.7,1/30,{walkSpeed:.7});
    assert.ok(new Set(layers.map((x,i)=>x.quaternion.angleTo(before[i]).toFixed(4))).size>=3,'各层错时摆动');
    for (const t of [0,1.3,5]) {
      b.wings.forEach(w=>{w.rotation.z=w.userData.s*(b.hover?0.42:0.06)});
      b.update?.(t,1/30,{sleep:t>4});
      const box = K.bounds(b.g);
      assert.ok(!box.isEmpty() && [...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
    }
    assert.ok(b.mouth.getWorldPosition(new K.THREE.Vector3()).toArray().every(Number.isFinite));
    const rest=K.bounds(b.g).getCenter(new K.THREE.Vector3()).y;
    for(let i=0;i<160;i++)b.update(i/25,.04,{walkSpeed:.72});
    const walking=K.bounds(b.g).getCenter(new K.THREE.Vector3()).y;
    assert.ok(Math.abs(walking-rest)<.4,kind+' 持续移动不会飘出桌宠窗口');
    if(kind==='fuzhu'||kind==='qilin'){
      if(kind==='qilin')assert.ok(surfaces.has(stage==='baby'?9:10),'麒麟玉鳞材质');
      const legs=b.g.getObjectByName(kind==='qilin'?'麟身':'雪身').children.filter(o=>o.isMesh&&o.geometry.attributes.gait);
      assert.equal(legs.length,1);
      const offsets=legs[0].material.uniforms.steps.value;
      assert.equal(offsets.length,4);
      assert.ok(offsets.every(p=>Number.isFinite(p.length())&&p.length()>.005));
      for(let i=0;i<40;i++)b.update(9+i/25,.04,{sleep:true});
      assert.ok(offsets.every(p=>p.length()<.001),'入睡后蹄位回到静止姿态');
    }
    const mesh=root=>{let first;root.traverse(o=>{if(o.isMesh&&!first)first=o});return first};
    if(!compact){
      const other=pet.build(K,stage);
      const a=mesh(b.g),c=mesh(other.g);
      assert.equal(a.geometry,c.geometry);
      assert.notEqual(a.material,c.material);
      const pose=other.g.getObjectByName(moving).quaternion.clone();
      b.update(3,.05,{act:'flap',walkSpeed:.66});
      assert.ok(other.g.getObjectByName(moving).quaternion.equals(pose));
      let freed=0;
      a.geometry.addEventListener('dispose',()=>freed++);
      b.g.userData.dispose();
      assert.equal(freed,0);
      other.g.userData.dispose();
      assert.equal(freed,1);
    }else b.g.userData.dispose();
    const icon=readFileSync('public/lingchong/icons/'+kind+'-'+stage+'.webp');
    assert.equal(icon.toString('ascii',8,12),'WEBP');
    assert.ok(icon.length>1000);
  }
  assert.equal(shapes.size,3,'三种形态各有独立的结构和比例');

  // 实际运行桌宠初始化，确认在手机窄窗也能把取景结果发回父页面。
  const events = [], canvas = {clientWidth:90,clientHeight:145};
  let loader;
  class Renderer {
    setPixelRatio() {}
    setClearColor() {}
    setSize() {}
  }
  Object.assign(ctx,{
    URLSearchParams, THREE:{...K.THREE,WebGLRenderer:Renderer}, LingPetKit:window.LingPetKit,
    location:{search:'?kind='+kind+'&stage=ascend',origin:'https://club.example'},
    parent:{postMessage:msg=>events.push(msg)},devicePixelRatio:1,performance,
    addEventListener(){},requestAnimationFrame:()=>1,ResizeObserver:class {observe() {}},
    document:{head:{appendChild:s=>{loader=s}},createElement:()=>({}),getElementById:()=>canvas,addEventListener(){}}
  });
  vm.runInContext(read('motion.js'),ctx);
  vm.runInContext(read('desk.html').split('<script>')[1].split('</script>')[0],ctx);
  await loader.onload();
  assert.equal(events[0].type,'desk:ready');
  assert.ok(events[0].height>0 && events[0].height<=1);
}
// 体表之后挂在同一节点的甲片也要有步态权重：缺一段时手机 GPU 会整块不画（2026-12-16 凿齿下半身消失）。
for(const kind of ['qilin','tiangou','zaochi']){
  const window={},ctx=vm.createContext({window});
  vm.runInContext(read('three.min.js'),ctx);
  for(const file of ['kit.js','shanhai.js','pets/'+kind+'.js'])new Function('window',read(file))(window);
  const K=window.LingPetKit(ctx.THREE??window.THREE),pet=window.LingPets[kind];
  for(const stage of ['baby','adult','ascend'])for(const compact of [false,true]){
    const label=kind+'-'+stage+(compact?'-远景':'');
    for(let round=0;round<2;round++){
      const b=pet.build(K,stage,compact);let skinned=0;
      b.g.traverse(o=>{
        const gait=o.isMesh&&o.geometry.attributes.gait;
        if(!gait)return;
        skinned++;
        assert.equal(gait.count,o.geometry.attributes.position.count,label+' 步态权重与顶点数');
      });
      assert.ok(skinned>0,label);
      if(round)b.g.userData.dispose?.();
    }
  }
}
console.log('山海三灵与碧玉麒麟的十二种形态、互动节点、动画、模型预算和图标、步态权重通过');
