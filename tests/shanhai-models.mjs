import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync('public/lingchong/'+file,'utf8');
for (const kind of ['fuzhu','bifang','dijiang']) {
  // 桌宠和斗法按种类单独加载，不能依赖另一只灵兽注册的函数。
  const window = {}, ctx = vm.createContext({window});
  for (const file of ['three.min.js','kit.js','pets/'+kind+'.js']) vm.runInContext(read(file),ctx,{filename:file});
  const K = window.LingPetKit(ctx.THREE ?? window.THREE), pet = window.LingPets[kind];
  assert.ok(read('stage.html').includes('pets/'+kind+'.js'));
  const shapes = new Set();
  for (const stage of ['baby','adult','ascend']) {
    const b = pet.build(K,stage);
    assert.equal(b.mouth.parent,b.head);
    assert.ok(b.top.parent && b.hand.parent && b.jaw.parent);
    assert.equal(b.wings.length,kind==='dijiang'?4:2);
    assert.equal(b.eyes.length,kind==='dijiang'?0:2);
    let limbs = 0, triangles = 0, meshes = 0;
    const parts = new Set();
    b.g.traverse(o=>{
      if (o.name===(kind==='fuzhu'?'antler':'foot')) limbs++;
      if (!o.isMesh) return;
      meshes++;
      triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count)/3;
      parts.add(o.userData.part);
    });
    assert.equal(limbs,{fuzhu:4,bifang:1,dijiang:6}[kind]);
    for (const part of ['head','belly','wing','tail']) assert.ok(parts.has(part),kind+' '+part);
    assert.ok(triangles<35000 && meshes<400,kind+' '+stage+' 模型预算');
    shapes.add(triangles);
    for (const t of [0,1.3,5]) {
      b.wings.forEach(w=>{w.rotation.z=w.userData.s*(b.hover?0.42:0.06)});
      b.update?.(t,1/30,{sleep:t>4});
      const box = K.bounds(b.g);
      assert.ok(!box.isEmpty() && [...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
    }
    const icon=readFileSync('public/lingchong/icons/'+kind+'-'+stage+'.webp');
    assert.equal(icon.toString('ascii',8,12),'WEBP');
    assert.ok(icon.length>1000);
  }
  assert.equal(shapes.size,3);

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
  vm.runInContext(read('desk.html').split('<script>')[1].split('</script>')[0],ctx);
  await loader.onload();
  assert.equal(events[0].type,'desk:ready');
  assert.ok(events[0].height>0 && events[0].height<=1);
}
console.log('山海三灵的九种形态、互动节点、动画、模型预算和图标通过');
