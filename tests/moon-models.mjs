// 验证实际运行的广寒灵兔脚本，不引入浏览器外的模型替身。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=file=>readFileSync('public/lingchong/'+file,'utf8');
for(const name of ['stage','desk','garden','arena','raid','tarn']){
  const html=read(name+'.html');
  assert.match(html,/styles\.js\?v=\w+&kunlun=\d+/,name);
  assert.ok(html.includes('&moon=2')&&html.includes('LingStyle.resolve'),name);
}
assert.ok(read('arena.html').includes('hop *= B.arenaBounce'));
function meshes(b){
  const list=[];
  b.g.traverse(o=>{if(o.isMesh)list.push(o)});
  return list;
}
function checkView(K,b,label){
  const shape=K.profile(b), turn=new K.THREE.Group(), point=K.V(), mat=new K.THREE.Matrix4();
  turn.add(b.g);turn.position.y=b.lift;
  for(const ratio of [342/264,286/360,480/280]){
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

const levels=new Map();
for(const [compact,mobile,limit] of [[false,false,31000],[false,true,18000],[true,true,9800]]){
  const storage=new Map(),window={LingMotion:{mobile}};
  const currentScript={src:'https://example.test/lingchong/styles.js?v=test&kunlun=2',dataset:{compact:String(compact)}};
  const ctx=vm.createContext({window,URL,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    document:{currentScript,createElement:()=>({})}});
  const run=file=>vm.runInContext(read(file),ctx,{filename:file});
  for(const file of ['three.min.js','kit.js','styles.js','pets/moon.js'])run(file);
  const K=window.LingPetKit(ctx.THREE),style=window.LingStyle,original=window.LingPets.moon;
  assert.ok(style.has('moon')&&style.chibiFor('moon')&&!style.chibiFor('wolf'));
  for(const chibi of [true,false]){
    style.select(chibi);
    const model=style.resolve('moon',original);
    // 切换时不影响已经绑定到同屏其他位置的造型。
    style.select(!chibi);
    for(const stage of ['baby','adult','ascend']){
      const label=(chibi?'chibi-':'')+'moon-'+stage;
      const b=model.build(K,stage),other=model.build(K,stage);
      assert.equal(b.g.userData.chibi,chibi,label);
      assert.equal(b.wings.length,2);
      assert.equal(b.eyes.length,2);
      assert.ok(b.mouth.parent&&b.jaw.parent&&b.hand.parent&&b.crest.parent&&b.tail.parent);
      assert.ok(b.arenaBounce>0&&b.arenaBounce<1);
      assert.equal(!!b.g.getObjectByName('披帛1'),stage!=='baby');
      assert.equal(!!b.g.getObjectByName('月晕'),stage==='ascend');
      assert.equal(!!b.g.getObjectByName('云座'),stage==='ascend');
      if(!chibi){
        const ear=b.g.getObjectByName('垂耳1').children[0].geometry.boundingBox.getSize(K.V());
        const face=b.head.children.find(x=>x.isMesh).geometry.boundingBox.getSize(K.V());
        assert.ok(ear.y>face.y*.78&&ear.x>face.x*.345,label+' 宽长耳');
        assert.ok(face.x>face.y*1.12,label+' 兔脸要宽过高度');
        assert.ok(b.mouth.position.z<face.x*.528,label+' 口鼻不过尖');
      }
      const list=meshes(b),others=meshes(other);
      assert.ok(list.length<=21,label);
      let triangles=0,freed=0;
      for(const [i,m] of list.entries()){
        assert.equal(m.geometry,others[i].geometry);
        assert.notEqual(m.material,others[i].material);
        triangles+=m.geometry.index.count/3;
        assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
        m.geometry.addEventListener('dispose',()=>freed++);
      }
      assert.ok(triangles>2700&&triangles<limit,label+' 面数 '+triangles);
      assert.ok(triangles<(levels.get(label)??Infinity));
      levels.set(label,triangles);
      if(!mobile){
        checkView(K,b,label);
        const content=read('icons/'+label+'.svg');
        const art=Buffer.from(content.match(/webp;base64,([^"]+)/)[1],'base64');
        assert.equal(art.toString('ascii',8,12),'WEBP');
        assert.equal(art.readUIntLE(24,3)+1,144);
        assert.equal(art.readUIntLE(27,3)+1,144);
      }
      for(const act of ['eat','lunge','hurt','heal','cast','catch','idle']){
        b.update(.66,.016,{act,pet:true,walkSpeed:.61});b.g.updateMatrixWorld(true);
        assert.ok(b.mouth.matrixWorld.elements.every(Number.isFinite));
        assert.equal(others[0].material.uniforms.pet.value,0);
      }
      b.g.userData.dispose();b.g.userData.dispose();
      assert.equal(freed,0);
      other.g.userData.dispose();assert.equal(freed,list.length);
    }
  }
  style.select(false);run('styles.js');assert.equal(window.LingStyle.chibiFor('moon'),false);
}
console.log('通过：广寒灵兔双造型、三阶段、三档采样、六个头像、造型偏好、关节互动与同屏回收。');
