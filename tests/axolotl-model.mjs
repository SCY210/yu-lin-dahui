import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const load=file=>readFileSync('public/lingchong/'+file,'utf8');
const window={}, ctx=vm.createContext({window});
for(const f of ['three.min.js','kit.js','pets/axolotl.js'])vm.runInContext(load(f),ctx);
const T=ctx.THREE??window.THREE,K=window.LingPetKit(T),pet=window.LingPets.axolotl;
const version=load('stage.html').match(/pets\/axolotl\.js\?v=(\w+)/)[1];
for(const page of ['garden','desk','arena','raid'])assert.ok(load(page+'.html').includes('?v='+version));
assert.ok(load('stage.html').includes('id="crawlBtn"'));
let calls=0;
T.ImageLoader.prototype.loadAsync=async url=>{
  calls++;
  if(calls===1)throw Error('断网');
  assert.equal(url,'models/axolotl-eye.webp?v='+version);
  const bytes=readFileSync('public/lingchong/models/axolotl-eye.webp');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  return {width:384,height:240};
};
await assert.rejects(pet.prepare(K),/断网/);
await Promise.all([pet.prepare(K),pet.prepare(K)]);
assert.equal(calls,2);

const v=new T.Vector3(),cam=new T.Vector3(0,1.9,6),ray=new T.Raycaster();
for(const stage of ['baby','adult','ascend']){
  const icon=readFileSync('public/lingchong/icons/axolotl-'+stage+'.webp');
  assert.equal(icon.toString('ascii',8,12),'WEBP');
  for(const high of [false,true]){
    const b=pet.build(K,stage,{high}),{g,crawl}=b;
    assert.equal(b.eyes.length,2);
    assert.equal(crawl.feet.length,4);
    assert.equal(b.mouth.parent,b.head);
    const parts=new Set(),meshes=[],resources=new Set();
    let tris=0,gills=0;
    g.traverse(o=>{
      if(o.name==='樱鳃')gills++;
      if(!o.isMesh)return;
      meshes.push(o);parts.add(o.userData.part);
      resources.add(o.geometry);
      for(const m of [].concat(o.material)){resources.add(m);resources.add(m.socketPigment);}
      const {attributes,index}=o.geometry;
      for(const a of Object.values(attributes))assert.ok(a.array.every(Number.isFinite));
      assert.ok(index.array.every(i=>i<attributes.position.count));
      tris+=index.count/3;
    });
    assert.equal(gills,6);
    assert.deepEqual(parts,new Set(['head','wing','tail','belly']));
    console.log(stage,high?'高清':'轻量',tris,meshes.length);
    assert.ok(tris<(high?200000:35000)&&meshes.length<30);
    g.updateMatrixWorld(true);
    ray.set(cam,b.head.getWorldPosition(v).sub(cam).normalize());
    assert.equal(ray.intersectObject(g,true)[0].object.userData.part,'head');
    g.rotation.y=-b.walkYaw;
    const planted=new Map(),swung=new Set();
    for(let n=0;n<290;n++){
      b.update(n/60,1/60,{act:n<190?'crawl':null});
      const k=crawl.amount**2*(3-2*crawl.amount);
      g.position.set(0,b.lift*(1-k),crawl.distance);
      g.updateMatrixWorld(true);
      if(n%35===0)for(const m of meshes){
        const p=m.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
          assert.ok(v.y>-.003&&Number.isFinite(v.x+v.y+v.z),'不穿地');
        }
      }
      if(k!==1)continue;
      for(const paw of crawl.feet){
        paw.getWorldPosition(v);
        if(v.y>.043*g.scale.y){planted.delete(paw);swung.add(paw);continue;}
        if(planted.has(paw))assert.ok(planted.get(paw).distanceTo(v)<.003,'支撑爪不滑动');
        else planted.set(paw,v.clone());
      }
      assert.ok(planted.size>=2);
    }
    assert.equal(swung.size,4);
    assert.ok(crawl.distance>1&&crawl.amount===0,'爬行后收回姿势');
    let disposed=0;
    for(const item of resources)item.addEventListener('dispose',()=>disposed++);
    g.userData.dispose();g.userData.dispose();
    assert.equal(disposed,resources.size);
  }
}
console.log('樱冠六角三阶双精度、贴图重试、触摸、步态及资源释放通过');
