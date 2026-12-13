import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync('public/lingchong/'+file,'utf8');
const layers={wolf:'霜月',leopard:'雪花',panda:'太极'};
const kinds=Object.keys(layers), shapes=new Map();
for(const page of ['stage','arena','desk','garden','raid']){
  const html=read(page+'.html');
  const script=html.match(/<script src="styles\.js\?v=\w+&kunlun=\d+"[^>]*>/)?.[0];
  assert.ok(script&&html.includes('shanhai.js?v='),page);
  assert.equal(script.includes('data-compact="true"'),['desk','garden','raid'].includes(page),page);
  assert.ok(!html.includes('src="kunlun.js'),page+' 按需加载');
}

function checkView(K,b,label){
  const shape=K.profile(b), turn=new K.THREE.Group(), point=K.V(), mat=new K.THREE.Matrix4();
  turn.add(b.g);turn.position.y=b.lift;
  for(const ratio of [342/264,286/360]){
    const {y,distance}=K.stageView(shape,ratio,b.frameY);
    const cam=new K.THREE.PerspectiveCamera(35,ratio,.1,60);
    cam.position.set(0,1.9,distance);cam.lookAt(0,y,0);cam.updateMatrixWorld(true);
    const view=new K.THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    for(let i=0;i<8;i++){
      turn.rotation.y=i*Math.PI/4;turn.updateMatrixWorld(true);
      const box=new K.THREE.Box3();
      b.g.traverseVisible(o=>{
        if(!o.isMesh)return;
        mat.multiplyMatrices(view,o.matrixWorld);
        const p=o.geometry.attributes.position;
        for(let j=0;j<p.count;j+=Math.ceil(p.count/250))box.expandByPoint(point.fromBufferAttribute(p,j).applyMatrix4(mat));
      });
      assert.ok(box.min.x>-.98&&box.max.x<.98&&box.min.y>-.98&&box.max.y<.98,label+' 转身越界 '+JSON.stringify(box));
    }
  }
  turn.remove(b.g);
}

for(const [compact,mobile] of [[false,false],[false,true],[true,true]]){
  const scripts=[], window={LingMotion:{mobile}}, currentScript={src:'https://example.test/lingchong/styles.js?v=test&kunlun=1',dataset:{compact:String(compact)}};
  const ctx=vm.createContext({window,URL,localStorage:{getItem(){},setItem(){}},
    document:{currentScript,head:{appendChild:s=>scripts.push(s)},createElement:()=>({})}});
  const run=file=>vm.runInContext(read(file),ctx,{filename:file});
  for(const f of ['three.min.js','kit.js','shanhai.js','styles.js',...kinds.map(k=>'pets/'+k+'.js')])run(f);
  const K=window.LingPetKit(ctx.THREE), style=window.LingStyle;
  const models=kinds.map(id=>style.resolve(id,window.LingPets[id]));
  assert.equal(scripts.length,0);
  const failed=models[0].prepare();
  scripts.pop().onerror();
  await assert.rejects(failed);
  const ready=models.map(m=>m.prepare());
  assert.equal(scripts.length,1,'不同护法共享一次加载，失败后可重试');
  const script=scripts.pop();
  assert.match(script.src,/^kunlun\.js\?v=\w+$/);
  style.select(true); // 已经确定的写实请求不会在脚本到达时换成 Q 版。
  run('kunlun.js');
  script.onload();
  await Promise.all(ready);

  for(const [i,kind] of kinds.entries())for(const stage of ['baby','adult','ascend']){
    const model=models[i],label=kind+'-'+stage, b=model.build(K,stage);
    assert.ok(b.g.userData.kunlun&&b.trialFraming&&b.hand.parent&&b.top.parent&&b.jaw.parent,label);
    assert.equal(b.eyes.length,2);
    assert.equal(b.wings.length,2);
    assert.equal(b.mouth.parent,b.head);
    const meshes=[],parts=new Set();
    let triangles=0;
    b.g.traverse(o=>{
      if(!o.isMesh)return;
      meshes.push(o);parts.add(o.userData.part);
      const {position,grain,normal,pigment}=o.geometry.attributes;
      assert.equal(position.count,grain.count);
      for(const a of [position,grain,normal,pigment])assert.ok(a.array.every(Number.isFinite),label);
      triangles+=o.geometry.index.count/3;
    });
    assert.deepEqual(parts,new Set(['head','wing','tail','belly']),label);
    assert.equal(new Set(meshes.map(m=>m.material)).size,1,label);
    assert.ok(meshes.length<=36,label+' 关节合批');
    if(compact)assert.ok(triangles<8000&&triangles<shapes.get(label)/4,label+' 小窗面数');
    else if(mobile)assert.ok(triangles>5000&&triangles<19500&&triangles<shapes.get(label)/2,label+' 触屏近景面数');
    else{
      assert.ok(triangles>20000&&triangles<71000,label+' 写实面数');
      shapes.set(label,triangles);
      const icon=name=>readFileSync('public/lingchong/icons/'+name+'.webp');
      const art=Buffer.from(readFileSync('public/lingchong/icons/'+(label)+'.svg','utf8').match(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/)?.[1]??'','base64');
      assert.equal(art.toString('ascii',8,12),'WEBP');
      assert.ok(art.length>1000&&!art.equals(icon('chibi-'+label)),label+' 双头像');
    }
    checkView(K,b,label);
    const extra=stage==='ascend'&&b.g.getObjectByName(layers[kind]);
    const start=extra&&extra.quaternion.clone();
    if(stage==='ascend')assert.ok(extra,label);
    const twin=model.build(K,stage), second=[];
    twin.g.traverse(o=>{if(o.isMesh)second.push(o)});
    assert.equal(meshes.length,second.length);
    b.g.updateMatrixWorld(true);twin.g.updateMatrixWorld(true);
    for(const [j,m] of meshes.entries()){
      assert.equal(m.geometry,second[j].geometry,label+' 同阶共享几何');
      assert.notEqual(m.material,second[j].material,label+' 独立受击');
      assert.notEqual(m.parent,second[j].parent,label+' 独立动作');
      assert.ok(m.matrixWorld.equals(second[j].matrixWorld),label+' 共享几何对应同一关节');
    }
    for(let n=0;n<30;n++)b.update(n/30,1/30,{walkSpeed:.8,act:'cast'});
    if(extra)assert.ok(extra.quaternion.angleTo(start)>.01,label+' 化形法相会动');
    assert.ok(b.mouth.getWorldPosition(K.V()).toArray().every(Number.isFinite));
    let freed=0;
    for(const m of meshes)m.geometry.addEventListener('dispose',()=>freed++);
    b.g.userData.dispose();b.g.userData.dispose();
    assert.equal(freed,0,label+' 同伴仍使用几何');
    twin.g.userData.dispose();
    assert.equal(freed,meshes.length,label+' 最后一只离场回收');
  }
  assert.equal(scripts.length,0);
}
console.log('通过：昆仑三护法 9 个写实形态、触屏近景和小窗模型、双头像、加载重试、转身取景和同屏资源回收');
