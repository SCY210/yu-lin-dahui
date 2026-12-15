// node tests/crystallion-model.mjs：真实三维网格、骨骼、图鉴取景和已结算招式，不读取玩家数据。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import vm from 'node:vm';
const ctx=vm.createContext({window:{}});
const read=f=>readFileSync('public/lingchong/'+f);
for(const f of ['three.min.js','kit.js','pets/crystallion.js','spirit-fx.js'])vm.runInContext(read(f).toString(),ctx);
const T=ctx.THREE,K=ctx.window.LingPetKit(T),pet=ctx.window.LingPets.crystallion,fx=ctx.window.LingSkillArt;
assert.equal(pet.label,'晶甲天狮兽');assert.equal(pet.element,'土');
assert.ok(gzipSync(read('pets/crystallion.js')).length<24576);
assert.throws(()=>pet.build(K,'other'));
let last=0;
for(const [stage,budget] of [['baby',22000],['adult',28000],['ascend',35000]]){
  const icon=read('icons/crystallion-'+stage+'.webp');
  assert.equal(icon.toString('ascii',8,12),'WEBP');assert.ok(icon.length<24000);
  const b=pet.build(K,stage),meshes=[],bones=new Map(),mats=new Set(),palettes=new Set();
  const v=new T.Vector3(),cloud=[],unique=new Set();
  let tris=0;
  b.g.traverse(m=>{
    if(m.isBone)bones.set(m.name,m);
    if(!m.isMesh)return;
    assert.ok(m.isSkinnedMesh);meshes.push(m);mats.add(m.material);palettes.add(m.skeleton);
    const {position:p,skinIndex:ids,skinWeight:weights}=m.geometry.attributes;
    for(const a of Object.values(m.geometry.attributes)){
      assert.equal(a.count,p.count);assert.ok(a.array.every(Number.isFinite));
    }
    assert.equal(ids.array.BYTES_PER_ELEMENT,1);assert.equal(weights.array.BYTES_PER_ELEMENT,1);
    tris+=p.count/3;
    for(let i=0;i<p.count;i++){
      const idx=ids.getX(i);
      assert.ok(idx<m.skeleton.bones.length);
      // 每块金属甲绑定一个关节：可把重复的面顶点合并为骨骼局部点来验整个动作。
      assert.equal(weights.getX(i),1);
      assert.equal(Math.abs(weights.getY(i))+Math.abs(weights.getZ(i))+Math.abs(weights.getW(i)),0);
      v.fromBufferAttribute(p,i);
      const key=idx+':'+v.x+':'+v.y+':'+v.z;
      if(unique.has(key))continue;
      unique.add(key);v.applyMatrix4(m.skeleton.boneInverses[idx]);
      cloud.push([m.skeleton.bones[idx],v.x,v.y,v.z]);
    }
  });
  assert.ok(tris>last&&tris<=budget);last=tris;
  assert.equal(palettes.size,1);assert.equal(meshes.length,6);assert.equal(mats.size,6);
  for(const name of ['Skull','Mandible','WingRoot1','WingRoot-1','Primaries1','Remiges-1','Plume2',
    'FootFore1','FootFore-1','FootHind1','FootHind-1'])assert.ok(bones.has(name),name);
  const at=(t,st={})=>{b.update(t,.033,st);b.g.updateMatrixWorld(true)};
  const world=o=>o.getWorldPosition(new T.Vector3());
  at(0);
  const mouth=world(b.mouth);
  assert.equal(b.bookMotion('unknown'),false);
  assert.ok(b.bookMotion('roar'));at(0);at(1.03);
  assert.ok(b.bookBusy&&bones.get('Mandible').rotation.x>.49);
  assert.ok(world(b.mouth).distanceTo(mouth)>.03);
  at(2.2);assert.ok(!b.bookBusy);
  assert.ok(b.bookMotion('wings'));at(0);at(.52);
  assert.ok(bones.get('WingRoot1').rotation.z>.16&&bones.get('WingRoot-1').rotation.z<-.16);
  assert.ok(b.bookMotion('walk'));at(0);
  const moved=new Set();
  for(const t of [.44,.58,.92,1.52]){
    at(t);
    for(const [name,o] of bones)if(name.startsWith('Brachium')&&Math.abs(o.rotation.x)>.1)moved.add(name);
  }
  assert.equal(moved.size,4);at(3.2);assert.ok(!b.bookBusy);
  at(3.31,{act:'eat'});assert.ok(bones.get('Mandible').rotation.x>.12);
  at(3.51,{act:'lunge',phase:.5,skill:'lionClaw'});assert.ok(bones.get('BrachiumFore1').rotation.x<-.34);
  at(3.61,{act:'buff',phase:.5,skill:'lionWing'});assert.ok(bones.get('WingRoot1').rotation.z>.1);
  at(3.71,{act:'cast',phase:.5,skill:'lionBreak'});assert.ok(bones.get('WingRoot1').rotation.z>.1);
  at(0);
  const skull=world(bones.get('Skull'));
  const ray=new T.Raycaster(skull.clone().add(new T.Vector3(0,0,4)),new T.Vector3(0,0,-1));
  assert.ok(ray.intersectObject(b.g,true).some(p=>p.part==='head'));

  // 真正的相机俯角与 35° 透视。水平极值用圆周切线，纵向极值在深度两端，覆盖连续 360°。
  let worst=0;
  const tan=Math.tan(17.5*Math.PI/180);
  for(const action of ['idle','walk','wings','roar']){
    if(action!=='idle')b.bookMotion(action);
    for(const t of [0,.24,.46,.62,.93,1.29,1.72,2.13,2.50,3]){
      at(t);
      const views=[.73,1.26,2.17].map(aspect=>{
        const {x,y,z}=b.bookView(aspect,0);assert.equal(x,0);
        const dist=Math.hypot(y-b.frameY,z);
        return [dist,z/dist,(y-b.frameY)/dist,aspect];
      });
      let bottom=Infinity;
      for(const [bone,x,y,z] of cloud){
        v.set(x,y,z).applyMatrix4(bone.matrixWorld);
        const r=Math.hypot(v.x,v.z),dy=v.y-b.frameY;bottom=Math.min(bottom,v.y);
        assert.ok(r<=b.viewRadius,'radial frame too small');
        for(const [d,c,s,aspect] of views){
          const sep=d-s*dy,near=sep-c*r,far=sep+c*r;
          assert.ok(near>0);
          worst=Math.max(worst,r/(tan*aspect*Math.sqrt(near*far)),Math.abs(c*dy-s*r)/(tan*near),Math.abs(c*dy+s*r)/(tan*far));
        }
      }
      assert.ok(bottom>-.002&&bottom<.08,action+' foot='+bottom);
    }
  }
  assert.ok(worst<.98,stage+' clipped: '+worst);
  const resources=[...mats,...meshes.map(m=>m.geometry)];
  let disposed=0;
  for(const o of resources)o.addEventListener('dispose',()=>disposed++);
  b.g.userData.dispose();b.g.userData.dispose();assert.equal(disposed,resources.length);
  console.log(stage,tris,'triangles,',meshes.length,'mesh batches,',bones.size,'bones,',worst.toFixed(3),'max projected extent');
}
const start=new T.Vector3(-1,.8,0),end=new T.Vector3(1,.91,0);
for(const move of ['lionClaw','lionWing','lionPounce','lionBreak']){
  assert.ok(fx.native('crystallion',move));assert.ok(!fx.native('tiger',move));
  const guard=move==='lionWing',near=move==='lionClaw'||move==='lionPounce';
  for(const reduced of [false,true])for(const outcome of ['hit','dodge','blocked']){
    const a=fx.create(T,'crystallion',move,start,end,{outcomes:[outcome],strike:true,reduced,n:1});
    assert.equal(a.guard,guard);assert.equal(a.near,near);assert.ok(a.quiet);
    const geo=a.mesh.geometry,anchor=geo.getAttribute('anchor');
    assert.ok(geo.index.count/3<700);
    for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite));
    let progress=0;
    for(let j=0;j<anchor.count;j++)progress=Math.max(progress,anchor.getX(j));
    if(guard){
      assert.equal(a.land,.28);
      let delayed=false;
      const brush=geo.getAttribute('brush');
      for(let j=0;j<anchor.count;j++)if(anchor.getX(j)===0&&brush.getZ(j)>a.land)delayed=true;
      assert.ok(delayed,'missed light strike must still bring up the shield');
    }
    if(outcome==='hit')assert.equal(progress,1);
    else assert.ok(progress<.7);
    a.step(.23);assert.equal(a.mesh.material.uniforms.elapsed.value,.23);a.mesh.userData.recycle();
  }
}
const old=fx.create(T,'crystallion','lionWing',start,end,{n:0,strike:false,outcomes:['hit']});
assert.equal(old.land,0);const oldAnchor=old.mesh.geometry.getAttribute('anchor');
for(let i=0;i<oldAnchor.count;i++)assert.equal(oldAnchor.getX(i),0);
old.mesh.userData.recycle();fx.clear();
console.log('crystallion: four moves × three outcomes × both motion settings');
