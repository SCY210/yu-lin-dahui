// 灵宠模型走 gzip 副本：.gz 解开和 .glb 逐字节相同；浏览器能解 gzip 时只取 .gz，取不到或已被中间层解开时照样能用。
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import vm from 'node:vm';
const checked=spawnSync(process.execPath,['scripts/gzip-pet-models.mjs','--check'],{encoding:'utf8'});
assert.equal(checked.status,0,checked.stderr);
// 图片只在 Node 里替代解码（同 tests/gift-pet-models.mjs）
class ImageStub{width=1;height=1;listeners=new Map();addEventListener(t,fn){this.listeners.set(t,fn)}removeEventListener(t){this.listeners.delete(t)}set src(v){this.value=v;queueMicrotask(()=>{this.onload?.();this.listeners.get('load')?.({target:this})})}}
const read=f=>{const b=readFileSync('public/lingchong/'+f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
function page({fail=false,decoded=false}={}){
  const fetched=[],loaded=[],window={URL};
  const fetch=async url=>{fetched.push(url);if(fail)return new Response('',{status:404});const f=url.replace(/^\/lingchong\//,'').replace(/\?.*$/,'');return new Response(decoded?read(f.replace(/\.gz$/,'')):read(f))};
  const context=vm.createContext({window,self:window,console,URL,Blob,Response,fetch,DecompressionStream,TextDecoder,TextEncoder,setTimeout,clearTimeout,queueMicrotask,Image:ImageStub,document:{createElementNS(){return new ImageStub()}}});
  for(const f of ['three.min.js','kit.js','vendor/GLTFLoader.js','vendor/SkeletonUtils.js'])vm.runInContext(readFileSync('public/lingchong/'+f,'utf8'),context);
  const T=context.THREE??window.THREE,Real=T.GLTFLoader;
  T.GLTFLoader=class extends Real{load(url,ok,progress,no){loaded.push(url);this.parse(read(url.replace(/^\/lingchong\//,'').replace(/\?.*$/,'')),'',ok,no)}};
  for(const f of ['glb-pets.js','pets/pikachu.js','pets/puni.js','pets/feiyue.js','pets/chaoling.js'])vm.runInContext(readFileSync('public/lingchong/'+f,'utf8'),context);
  return {K:window.LingPetKit(T),pets:window.LingPets,fetched,loaded};
}
const meshes=m=>{let n=0,v=0;m.g.traverse(x=>{if(x.isMesh){n++;v+=x.geometry.attributes.position.count}});return [n,v]};
const zipped=page(),plain=page({fail:true}),through=page({decoded:true});
for(const p of [zipped,plain,through])await Promise.all([p.pets.pikachu.prepare(p.K,'adult'),p.pets.puni.prepare(p.K,'baby'),p.pets.feiyue.prepare(p.K,'adult')]);
assert.deepEqual(zipped.fetched.sort(),['/lingchong/models/25.glb.gz?v=20261213plush1','/lingchong/models/feiyue-adult.glb.gz?v=20261213plush1','/lingchong/models/puni.glb.gz?v=20261213plush1']);
assert.deepEqual(zipped.loaded,[],'能解 gzip 就不再取原文件');
assert.deepEqual(plain.loaded.sort(),['/lingchong/models/25.glb?v=20261213plush1','/lingchong/models/feiyue-adult.glb?v=20261213plush1','/lingchong/models/puni.glb?v=20261213plush1'],'取不到 .gz 退回原 .glb');
assert.deepEqual(through.loaded,[],'中间层已经解开也能直接用');
for(const [kind,stage] of [['pikachu','adult'],['puni','baby'],['feiyue','adult']]){
  const [a,b,c]=[zipped,plain,through].map(p=>meshes(p.pets[kind].build(p.K,stage)));
  assert.deepEqual(a,b);assert.deepEqual(c,b);assert.ok(b[1]>0);
}
// 鉴赏模型不预取其他阶段。两阶都能靠原始 .glb 退回；仅允许三种只读动作。
for(const p of [zipped,plain,through]){
  const pet=p.pets.chaoling;
  const before=p.fetched.length;
  await assert.rejects(pet.prepare(p.K,'ascend'));
  assert.equal(p.fetched.length,before);
  for(const [index,stage] of ['adult','baby'].entries()){
    await Promise.all([pet.prepare(p.K,stage),pet.prepare(p.K,stage)]);
    assert.equal(p.fetched.length,before+index+1);
    assert.ok(p.fetched.at(-1).includes('/chaoling-'+stage+'-w2.glb.gz?'));
    if(p===plain)assert.ok(p.loaded.at(-1).includes('/chaoling-'+stage+'-w2.glb?'));
    const b=pet.build(p.K,stage);
    assert.equal(meshes(b)[0],3);
    b.update(0,0);
    const start=b.g.position.clone();
    assert.equal(b.bookMotion('feed'),false);
    assert.ok(b.bookMotion('walk'));assert.equal(b.bookMotion('walk'),false);
    for(let i=1;i<=160;i++)b.update(i/40,1/40);
    assert.ok(!b.bookBusy&&start.distanceTo(b.g.position)>.35);
    for(const action of ['probe','shake']){
      assert.ok(b.bookMotion(action));
      for(let i=1;i<=90;i++)b.update(i/40,1/40);
      assert.equal(b.bookBusy,false);
    }
    b.g.userData.dispose();
  }
}
console.log('PASS 灵宠模型 gzip：副本与原文件一致，优先取 .gz，失败退回原 .glb');
