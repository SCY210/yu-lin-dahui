// 灵宠模型走 gzip 副本：.gz 解开和 .glb 逐字节相同；浏览器能解 gzip 时只取 .gz，取不到或已被中间层解开时照样能用。
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import vm from 'node:vm';
const checked=spawnSync(process.execPath,['scripts/gzip-pet-models.mjs','--check'],{encoding:'utf8'});
assert.equal(checked.status,0,checked.stderr);
// 图片只在 Node 里替代解码（同 tests/gift-pet-models.mjs）
class ImageStub{width=1;height=1;listeners=new Map();addEventListener(t,fn){this.listeners.set(t,fn)}removeEventListener(t){this.listeners.delete(t)}set src(v){this.value=v;queueMicrotask(()=>{this.onload?.();this.listeners.get('load')?.({target:this})})}}
const read=f=>{const b=readFileSync('public/lingchong/'+f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
function page({fail=false,decoded=false,compact=false}={}){
  const fetched=[],loaded=[],window={URL};
  const fetch=async url=>{fetched.push(url);if(fail)return new Response('',{status:404});const f=url.replace(/^\/lingchong\//,'').replace(/\?.*$/,'');return new Response(decoded?read(f.replace(/\.gz$/,'')):read(f))};
  const context=vm.createContext({window,self:window,console,URL,Blob,Response,fetch,DecompressionStream,TextDecoder,TextEncoder,setTimeout,clearTimeout,queueMicrotask,Image:ImageStub,document:{querySelector(){return compact?{dataset:{compact:'true'}}:null},createElementNS(){return new ImageStub()}}});
  for(const f of ['three.min.js','kit.js','vendor/GLTFLoader.js','vendor/SkeletonUtils.js'])vm.runInContext(readFileSync('public/lingchong/'+f,'utf8'),context);
  const T=context.THREE??window.THREE,Real=T.GLTFLoader;
  vm.runInContext(readFileSync('public/lingchong/pets/emberhorse.js','utf8'),context);
  T.GLTFLoader=class extends Real{load(url,ok,progress,no){loaded.push(url);this.parse(read(url.replace(/^\/lingchong\//,'').replace(/\?.*$/,'')),'',ok,no)}};
  for(const f of ['glb-pets.js','regalia.js','pets/jinwu.js','pets/jiuying.js','pets/pikachu.js','pets/puni.js','pets/feiyue.js','pets/chaoling.js','pets/feifei.js'])vm.runInContext(readFileSync('public/lingchong/'+f,'utf8'),context);
  return {K:window.LingPetKit(T),pets:window.LingPets,fetched,loaded};
}
const meshes=m=>{let n=0,v=0;m.g.traverse(x=>{if(x.isMesh){n++;v+=x.geometry.attributes.position.count}});return [n,v]};
const zipped=page(),plain=page({fail:true}),through=page({decoded:true});
assert.ok(meshes(zipped.pets.pikachu.build(zipped.K,'adult'))[1]>0);
assert.deepEqual(zipped.fetched,[],'霆针灵猬不请求旧 GLB');
for(const p of [zipped,plain,through])await Promise.all([p.pets.puni.prepare(p.K,'baby'),p.pets.feiyue.prepare(p.K,'adult')]);
assert.deepEqual(zipped.fetched.sort(),['/lingchong/models/feiyue-adult.glb.gz?v=20261213plush1','/lingchong/models/puni.glb.gz?v=20261213plush1']);
assert.deepEqual(zipped.loaded,[],'能解 gzip 就不再取原文件');
assert.deepEqual(plain.loaded.sort(),['/lingchong/models/feiyue-adult.glb?v=20261213plush1','/lingchong/models/puni.glb?v=20261213plush1'],'取不到 .gz 退回原 .glb');
assert.deepEqual(through.loaded,[],'中间层已经解开也能直接用');
for(const [kind,stage] of [['puni','baby'],['feiyue','adult']]){
  const [a,b,c]=[zipped,plain,through].map(p=>meshes(p.pets[kind].build(p.K,stage)));
  assert.deepEqual(a,b);assert.deepEqual(c,b);assert.ok(b[1]>0);
}
// 流焰马按需加载三套体态。腕关节独立，扬蹄时重心后移，后蹄保留接地点。
for(const compact of [false,true]){
 const {K,pets,fetched}=page(),D=pets.emberhorse,T=K.THREE;
 await assert.rejects(D.prepare(K,'egg',compact));
 const sizes=[],statures=[];
 for(const stage of ['baby','adult','ascend']){
  const before=fetched.length;
  await Promise.all([D.prepare(K,stage,compact),D.prepare(K,stage,compact)]);
  assert.equal(fetched.length,before+1);
  assert.ok(fetched.at(-1).includes('/emberhorse-'+stage+'-fire1'+(compact?'-lite':'')+'.glb.gz?'));
  assert.ok(readFileSync('public/lingchong/icons/emberhorse-'+stage+'.webp').length>3000);
  const a=D.build(K,stage,{compact}),b=D.build(K,stage,{compact});
  const [calls,vertices]=meshes(a);sizes.push(vertices);statures.push(a.modelHeight);
  assert.ok(calls<=12&&vertices<(compact?68000:184000)&&vertices>15000);
  assert.equal(a.g.userData.zodiacForm,stage);assert.equal(a.g.userData.zodiacKind,'emberhorse');
  assert.equal(a.prototypeFx.legs.length,4);assert.ok(a.bookView(.72).z>0);
  const node=name=>a.g.getObjectByName(name);
  for(const name of ['earL','eyeL','eyeR','mane0','tail7','tassel','foreL1','hindR3']){
   assert.ok(node(name)?.isBone);assert.notEqual(node(name),b.g.getObjectByName(name));
  }
  const pos=o=>o.getWorldPosition(new T.Vector3()),heights=()=>a.prototypeFx.legs.map(l=>pos(l.foot).y);
  const ray=new T.Raycaster(new T.Vector3(0,a.centerY,5),new T.Vector3(0,0,-1));
  a.g.updateMatrixWorld(true);
  assert.ok(ray.intersectObject(a.g,true).some(o=>o.part==='belly'));
  assert.equal(a.bookMotion('constructor'),false);
  assert.equal(a.bookMotion('signature'),true);
  assert.equal(b.bookBusy,false);assert.equal(a.bookBusy,true);
  b.g.userData.dispose();b.g.userData.dispose();
  const floor=heights(),lift=[0,0];
  for(let i=1;i<=116;i++){
   a.update(i/30,1/30);
   const p=heights();
   for(let j=0;j<2;j++)lift[j]=Math.max(lift[j],p[j]-floor[j]);
   for(let j=2;j<4;j++)assert.ok(Math.abs(p[j]-floor[j])<.001,stage+' 后蹄悬空');
  }
  assert.ok(lift.every(v=>v>.107));assert.equal(a.bookBusy,false);
  assert.ok(a.bookMotion('walk'));const moved=Array(4).fill(false);
  for(let i=1;i<=117;i++){
   a.update(i/30,1/30);const p=heights();
   assert.ok(p.some((v,j)=>Math.abs(v-floor[j])<.001));
   for(let j=0;j<4;j++)if(p[j]>floor[j]+.037)moved[j]=true;
  }
  assert.ok(moved.every(Boolean));assert.ok(a.bookMotion('look'));
  const stare=pos(a.mouth);
  for(let i=1;i<=29;i++)a.update(i/30,1/30);
  assert.ok(pos(a.mouth).distanceTo(stare)>.018);
  assert.ok(a.bookMotion('idle'));assert.equal(a.bookBusy,false);
  for(const opts of [{walkSpeed:1.26},{sleep:true},{pet:true},{act:'lunge',phase:.41},{act:'cast',phase:.56}]){
   a.update(7,1/30,opts);a.g.updateMatrixWorld(true);
   a.g.traverse(o=>{if(o.isBone)assert.ok(o.matrixWorld.elements.every(Number.isFinite))});
  }
  a.g.userData.dispose();
 }
 assert.equal(new Set(sizes).size,3);
 assert.ok(statures[2]>statures[1]&&statures[1]>statures[0]);
}
await plain.pets.emberhorse.prepare(plain.K,'adult');
assert.match(plain.loaded.at(-1),/emberhorse-adult-fire1\.glb\?/);
console.log('PASS 流焰马三阶：两档精度、同场独立动作、四蹄步态与扬蹄着地');
// 朏朏三阶共用一个资源，每只各自驱动眼睑、耳尖和尾链。换宠释放旧模型不能打断仍在场的另一只。
for(const p of [zipped,plain,through]){
  const pet=p.pets.feifei,stages=['baby','adult','ascend'];
  const before=p.fetched.length;
  await assert.rejects(pet.prepare(p.K,'egg'));
  await Promise.all(stages.map(stage=>pet.prepare(p.K,stage)));
  assert.equal(p.fetched.length,before+1);
  assert.match(p.fetched.at(-1),/\/feifei\.glb\.gz\?/);
  if(p===plain)assert.match(p.loaded.at(-1),/\/feifei\.glb\?/);
  const [baby,adult,ascend]=stages.map(stage=>pet.build(p.K,stage));
  assert.ok(baby.modelHeight<adult.modelHeight&&adult.modelHeight<ascend.modelHeight);
  assert.notEqual(adult.g.getObjectByName('Tail29'),ascend.g.getObjectByName('Tail29'));
  const [parts,vertices]=meshes(adult);
  assert.ok(parts<70&&vertices>30000&&vertices<80000);
  const profile=p.K.profile(adult);
  assert.ok(profile.height>1.5&&profile.height<2&&profile.radius<2);
  assert.equal(adult.bookMotion('feed'),false);
  const paw=adult.g.getObjectByName('FR-Paw'),tail=adult.g.getObjectByName('Tail29');
  const at=n=>{adult.g.updateMatrixWorld(true);return n.getWorldPosition(new p.K.THREE.Vector3())};
  const idleTail=at(tail);
  let t=0;
  for(const name of ['walk','run','jump','crawl','sit','stand']){
    assert.ok(adult.bookMotion(name));
    const sitting=name==='sit'||name==='stand';
    const joint=sitting?adult.g.getObjectByName('Hip'):paw,start=at(joint),front=at(paw);
    let extent=0;
    for(let i=0;i<130;i++){
      t+=1/30;adult.update(t,1/30);
      extent=Math.max(extent,start.distanceTo(at(joint)));
      if(name==='crawl'&&i===25)assert.ok(adult.crawl.amount>.92&&adult.crawl.distance>0);
      if(name==='run'&&i===20)assert.ok(at(tail).distanceTo(idleTail)>.72);
    }
    if(sitting){
      assert.ok(extent>.25,name+' 应当带动髋部');
      assert.ok(front.distanceTo(at(paw))<.08,'起坐时前足留在原处');
    }else assert.ok(extent>.06,name+' 应当带动足尖');
    assert.equal(adult.bookBusy,false);
  }
  baby.g.userData.dispose();baby.g.userData.dispose();
  const eyes=[];
  adult.g.traverse(o=>{if(o.isMesh&&o.userData.coat===11)eyes.push(o)});
  assert.ok(eyes.length);
  adult.update(t,1/30,{sleep:true});
  assert.equal(eyes[0].morphTargetInfluences[0],1);
  for(let i=0;i<21;i++)adult.update(t+=1/30,1/30);
  assert.ok(eyes[0].morphTargetInfluences[0]<.1);
  adult.g.userData.dispose();ascend.g.userData.dispose();
}
// 潮铃水豚不预取其他阶段，三阶都可回退原始模型。图鉴可做六种动作，正式实例靠宿主驱动。
for(const p of [zipped,plain,through]){
  const pet=p.pets.chaoling;
  const before=p.fetched.length;
  await assert.rejects(pet.prepare(p.K,'egg'));
  await assert.rejects(pet.prepare(p.K,'constructor'));
  assert.equal(pet.egg.shell,0xc0e8d3);
  assert.equal(p.fetched.length,before);
  for(const [index,stage] of ['adult','baby','ascend'].entries()){
    await Promise.all([pet.prepare(p.K,stage),pet.prepare(p.K,stage)]);
    assert.equal(p.fetched.length,before+index+1);
    assert.ok(p.fetched.at(-1).includes('/chaoling-'+stage+'-plush1.glb.gz?'));
    if(p===plain)assert.ok(p.loaded.at(-1).includes('/chaoling-'+stage+'-plush1.glb?'));
    const b=pet.build(p.K,stage,{book:true});
    const live=pet.build(p.K,stage);
    assert.ok(readFileSync('public/lingchong/icons/chaoling-'+stage+'-plush1.webp').length>0);
    const mainParts=stage==='ascend'?4:3;
    assert.equal(meshes(live)[0],mainParts,'小尺寸实例只画主体');
    assert.equal(meshes(b)[0],mainParts+1,'图鉴有独立的短绒层');
    assert.ok(meshes(b)[1]<132000);
    const fluff=b.g.getObjectByName('短绒').geometry;
    assert.ok(fluff.attributes.tuft.array.every(n=>Number.isFinite(n)&&Math.abs(n)<.8));
    for(let i=0;i<fluff.attributes.tuft.count;i+=3)assert.ok(fluff.attributes.tuft.getX(i+2)<.026);
    const first=b.g.getObjectByName('forepaw_L');
    assert.notEqual(first,live.g.getObjectByName('forepaw_L'));
    assert.equal(live.bookMotion,undefined);
    assert.ok(live.walkPace>0&&live.forwardYaw===live.walkYaw);
    live.update(0,0);
    const paw=live.g.getObjectByName('forepaw_L'),loc=()=>paw.getWorldPosition(new p.K.THREE.Vector3());
    const atRest=loc();
    for(let i=1;i<=12;i++)live.update(i/40,1/40,{walkSpeed:.45});
    assert.ok(atRest.distanceTo(loc())>.003&&live.g.position.length()===0,'普通舞台抬掌但不重复平移');
    live.update(.32,.02,{act:'cast',phase:.46,skill:'tideShake'});
    live.g.updateMatrixWorld(true);
    const ray=new p.K.THREE.Raycaster(new p.K.THREE.Vector3(0,live.centerY,5),new p.K.THREE.Vector3(0,0,-1));
    assert.ok(ray.intersectObject(live.g,true).some(hit=>['head','belly'].includes(hit.part)));
    live.g.userData.dispose();
    assert.equal(p.fetched.length,before+index+1,'同形态复用加载，卸载另一实例不影响图鉴');
    b.update(0,0);
    const start=b.g.position.clone();
    assert.equal(b.bookMotion('feed'),false);
    assert.ok(b.bookMotion('walk'));assert.equal(b.bookMotion('walk'),false);
    for(let i=1;i<=160;i++)b.update(i/40,1/40);
    assert.ok(!b.bookBusy&&start.distanceTo(b.g.position)>.35);
    const joint=(name)=>b.g.getObjectByName(name);
    const pos=name=>joint(name).getWorldPosition(new p.K.THREE.Vector3());
    for(const action of ['probe','shake','hug','wave','doze']){
      const bone={probe:'head',shake:'bell',hug:'heart',wave:'forepaw_R',doze:'head'}[action];
      const origin=pos(bone);let movement=0;
      assert.ok(b.bookMotion(action));
      for(let i=1;i<=145;i++){
        b.update(i/40,1/40);
        movement=Math.max(movement,pos(bone).distanceTo(origin));
      }
      assert.ok(movement>.02,stage+' '+action+' 应当带动 '+bone);
      assert.equal(b.bookBusy,false);
    }
    b.g.userData.dispose();
  }
}
console.log('PASS 灵宠模型 gzip：副本与原文件一致，优先取 .gz，失败退回原 .glb');
// 凶水双灵的原画色已烘焙入三维网格。不加载其他形态，骨骼状态不能串到同场的另一只。
for(const variant of [false,true]){
 for(const kind of ['jinwu','jiuying']){
  const pageUnderTest=page({compact:variant});
  const {K,pets,fetched}=pageUnderTest,pet=pets[kind],T=K.THREE;
  await assert.rejects(pet.prepare(K,'egg'));
  for(const [index,stage] of ['baby','adult','ascend'].entries()){
   const before=fetched.length;
   await Promise.all([pet.prepare(K,stage),pet.prepare(K,stage)]);
   assert.equal(fetched.length,before+1);
   const id=kind+'-'+stage+'-regalia1';
   assert.ok(fetched.at(-1).includes('/'+id+(variant?'-lite':'')+'.glb.gz?'));
   assert.ok(readFileSync('public/lingchong/icons/'+id+'.webp').length>3000);
   const B=pet.build(K,stage,{book:true}),other=pet.build(K,stage);
   const node=n=>B.g.getObjectByName(n);
   assert.ok(meshes(B)[1]<(variant?80000:260000));
   assert.ok(meshes(B)[0]<14);
   assert.ok(Number.isFinite(K.profile(B).radius));
   assert.ok(B.modelHeight>1&&B.modelHeight<2.6);
   assert.equal(other.bookMotion,undefined);
   assert.equal(B.bookMotion('feed'),false);
   assert.equal(B.bookMotion('constructor'),false);
   const head=kind==='jinwu'?'skull':'head0';
   assert.notEqual(node(head),other.g.getObjectByName(head));
   const point=o=>o.getWorldPosition(new T.Vector3());
   if(kind==='jinwu'){
    const toes=[0,1,2].map(j=>point(node('paw'+j)));
    assert.ok(toes[0].x<toes[1].x&&toes[1].x<toes[2].x);
    assert.ok(toes[1].z>toes[0].z&&toes[1].z>toes[2].z);
    assert.ok(node('sun')&&node('rays')&&node('shoulderL')&&node('shoulderR'));
   }else{
    const n=[3,6,9][index];
    assert.equal(B.heads.length,n);
    assert.equal(pet.headCount(stage),n);
    assert.equal(B.heads.filter(h=>h.main).length,1);
    assert.deepEqual([...B.headElements],Array.from({length:n},(_,i)=>i%2?'火':'水'));
    const mask=B.heads.map((_,i)=>i%3!==0);
    B.setHeads(mask,{instant:true});
    assert.ok(B.heads.every((h,i)=>h.alive===mask[i]&&(h.group.scale.x>.9)===mask[i]));
    assert.ok(other.heads.every(h=>h.alive));
    B.setHeads(0);
    for(let i=1;i<=16;i++)B.update(i/40,1/40);
    assert.ok(B.heads.every(h=>!h.alive&&h.group.scale.x<.001));
    B.setHeads(n,{instant:true});
    assert.ok(B.heads.every(h=>h.alive&&h.group.scale.x===1));
   }
   const ray=new T.Raycaster(new T.Vector3(0,other.centerY,5),new T.Vector3(0,0,-1));
   other.g.updateMatrixWorld(true);
   assert.ok(ray.intersectObject(other.g,true).some(hit=>['head','belly','tail'].includes(hit.part)));
   other.g.userData.dispose();other.g.userData.dispose();
   for(const action of kind==='jinwu'?['soar','preen','corona']:['patrol','duet','coil']){
    assert.ok(B.bookMotion(action));
    assert.equal(B.bookMotion(action),false);
    assert.equal(B.bookBusy,true);
    const anchor=kind==='jinwu'?(action==='soar'?node('flightL'):B.mouth):(action==='coil'?node('tip'):B.mouth);
    const start=point(anchor);let reach=0;
    for(let i=1;i<=120;i++){
     B.update(i/30,1/30);
     reach=Math.max(reach,start.distanceTo(point(anchor)));
    }
    assert.ok(reach>.011,kind+' '+stage+' '+action+' 应带动关节');
    assert.equal(B.bookBusy,false);
   }
   for(const state of [{walkSpeed:.6},{sleep:true},{act:'lunge',phase:.42},{act:'cast',phase:.54},{pet:true}]){
    B.update(6,1/26,state);
    B.g.updateMatrixWorld(true);
    B.g.traverse(o=>{if(o.isBone)assert.ok(o.matrixWorld.elements.every(Number.isFinite));});
   }
   for(const a of [.64,1,2.4])assert.ok(B.bookView(a,0).z>0);
   B.g.userData.dispose();
  }
 }
}
for(const kind of ['jinwu','jiuying']){
 const d=plain.pets[kind];
 await d.prepare(plain.K,'baby');
 assert.ok(plain.loaded.at(-1).includes('/'+kind+'-baby-regalia1.glb?'));
 const b=d.build(plain.K,'baby');
 assert.ok(meshes(b)[1]>10000);
 b.g.userData.dispose();
}
console.log('PASS 金乌、九婴的六形态和双精度资源、骨架、触摸、图鉴动作及逐首显示');

// 斗法按实例选择轻量包。复用同一页的模型工厂，不能把之后的高清造型也切到轻量档。
const arena=readFileSync('public/lingchong/arena.html','utf8');
const prepareActor=vm.runInNewContext('('+arena.match(/async function prepareActor\([\s\S]*?\n\}/)[0]+')');
for(const kind of ['jinwu','jiuying','emberhorse']){
 const {K,pets,fetched}=page(),pet=pets[kind],stage='ascend';
 const choices=await Promise.all([true,true,false].map(touch=>prepareActor(pet,K,kind,stage,touch)));
 assert.equal(fetched.length,2,'同档同形态只取一次');
 assert.equal(fetched.filter(f=>f.includes('-lite.glb.gz')).length,1);
 const low=pet.build(K,stage,choices[0]),high=pet.build(K,stage,choices[2]);
 assert.ok(meshes(low)[1]<meshes(high)[1]);
 assert.equal(choices[2],undefined);
 low.g.userData.dispose();high.g.userData.dispose();
 const attempts=[];
 const fallback=await prepareActor({prepare:async(k,s,lite)=>{
  attempts.push(lite);if(lite)throw Error('轻量包不可用');
  await pet.prepare(k,s,lite);
 }},K,kind,stage,true);
 assert.deepEqual(attempts,[true,false]);assert.equal(fallback.compact,false);
 const original=pet.build(K,stage,fallback);
 assert.ok(meshes(original)[1]>0);original.g.userData.dispose();
}
await assert.rejects(prepareActor({prepare:async()=>{throw Error('模型不可用')}},{},'jiuying','baby',true),/模型不可用/);
assert.equal((await prepareActor({},{},'pearlcat','adult',true)).battle,true);
assert.equal(await prepareActor({},{},'feiyue','adult',true),undefined);
console.log('PASS 触屏擂台九婴、金乌和流焰马选档、原版回退与同页精度隔离');
