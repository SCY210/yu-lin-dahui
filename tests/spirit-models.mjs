import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync('public/lingchong/'+file,'utf8');
const version=read('stage.html').match(/kit\.js\?v=(\w+)/)[1];
for(const page of ['stage','arena','garden','desk','raid']){
  const html=read(page+'.html');
  assert.ok(html.includes('kit.js?v='+version),page);
  assert.ok(html.replace('kit.js?v='+version,'').includes('?v='+version),page);
}
for(const kind of ['tiger','dragon','duck','turtle','phoenix','baize','kun','huodou','wenyao','feilian','dangkang','kui']){
  const window={},ctx=vm.createContext({window});
  // 桌宠和斗法可能只加载单只灵宠。
  for(const file of ['three.min.js','kit.js','pets/'+kind+'.js'])vm.runInContext(read(file),ctx,{filename:file});
  const K=window.LingPetKit(ctx.THREE??window.THREE);
  assert.ok(read('stage.html').includes('pets/'+kind+'.js?v='+version));
  const shapes=new Set();
  for(const stage of ['baby','adult','ascend']){
    const b=window.LingPets[kind].build(K,stage);
    assert.equal(b.mouth.parent,b.head);
    assert.ok(b.jaw.parent&&b.hand.parent&&b.top.parent);
    assert.equal(b.wings.length,2);
    assert.equal(b.eyes.length,2);
    const parts=new Set(),modes=new Set();
    let shaderChecked=false;
    let meshes=0,triangles=0;
    b.g.traverse(o=>{
      if(!o.isMesh)return;
      meshes++;
      const geo=o.geometry;
      triangles+=(geo.index?.count??geo.attributes.position.count)/3;
      parts.add(o.userData.part);
      const grain=geo.attributes.grain;
      if(grain){
        assert.equal(grain.count,geo.attributes.position.count);
        for(let i=0;i<grain.count;i++)modes.add(grain.getZ(i));
        if(!shaderChecked){
          const shader={...K.THREE.ShaderLib.phong};
          o.material.onBeforeCompile(shader);
          assert.match(shader.vertexShader,/vLocal=position/);
          assert.match(shader.fragmentShader,/c=enamelEye/);
          shaderChecked=true;
        }
      }
      for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite),kind+' '+stage);
    });
    for(const part of ['head','belly','wing','tail'])assert.ok(parts.has(part),kind+' '+part);
    assert.ok(shaderChecked&&modes.has(5),kind+' '+stage+' 弧面眼睛');
    if(kind==='dragon')assert.ok(modes.has(6));
    if(kind==='tiger')assert.ok(modes.has(10)&&modes.has(11));
    if(kind==='duck')assert.ok(modes.has(9));
    assert.ok(meshes<70&&triangles<38000,kind+' '+stage+' 模型预算');
    shapes.add(triangles);
    const poses=new Set();
    for(const t of [0,.48,1.14,4.2]){
      b.wings.forEach(w=>{w.rotation.z=w.userData.s*(b.hover?.42:.06);});
      b.update(t,1/30,{walkSpeed:t<1?.7:0,sleep:t>4});
      const box=K.bounds(b.g),pose=[];
      assert.ok(!box.isEmpty()&&[...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
      b.g.traverse(o=>{if(o.isGroup&&!o.userData.fx)pose.push(...o.rotation.toArray().slice(0,3));});
      poses.add(pose.join(','));
    }
    assert.ok(poses.size>1,kind+' '+stage+' 关节动画');
    if(kind==='duck'){
      const folded=b.wings[0].children[0].rotation.y;
      for(let j=0;j<20;j++)b.update(2+j/30,1/30,{act:'cast'});
      assert.ok(Math.abs(b.wings[0].children[0].rotation.y-folded)>.6,'出招时展开双翼');
      for(let j=0;j<30;j++)b.update(4+j/30,1/30,{});
      assert.ok(Math.abs(b.wings[0].children[0].rotation.y-folded)<.08,'收翅还原');
    }
    const icon=readFileSync('public/lingchong/icons/'+kind+'-'+stage+'.webp');
    assert.equal(icon.toString('ascii',8,12),'WEBP');
    assert.ok(icon.length>1000);
  }
  assert.equal(shapes.size,3);
}
console.log('十二只灵宠的 36 个模型、互动关节、动画、网格和图标通过');
