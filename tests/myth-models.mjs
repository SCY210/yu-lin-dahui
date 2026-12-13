import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=f=>readFileSync('public/lingchong/'+f,'utf8');
const ids=["qinglong","zhuque","zhulong","qiongqi","taowu","taotie","xiezhi","pixiu"];
const arena=read('arena.html');
assert.ok(arena.includes("q.get('trial') === 'shanhai'"));
assert.match(arena,/script\.src = 'mythic\.js\?v=\w+'/);
assert.ok(read('stage.html').includes("get('trial')"));
assert.ok(!read('stage.html').includes('<script src="mythic.js'));
for(const page of ['desk','garden','raid'])assert.equal(read(page+'.html').includes('mythic.js'),false);
for(const kind of ids){
 const window={},ctx=vm.createContext({window});
 vm.runInContext(read('three.min.js'),ctx);
 for(const script of ['kit.js','shanhai.js','mythic.js','pets/'+kind+'.js'])new Function('window',read(script))(window);
 const K=window.LingPetKit(ctx.THREE??window.THREE),pet=window.LingPets[kind];
 assert.ok(!read('stage.html').includes('pets/'+kind+'.js'));
 assert.ok(read('stage.html').includes("'"+kind+"'"),kind+' 访客预览');
 assert.ok(pet.label&&pet.voice.pitch&&pet.egg.shell&&pet.hatchLine);
 const forms=new Set();
 for(const stage of ['baby','adult','ascend']){
  const icon=readFileSync('public/lingchong/icons/'+kind+'-'+stage+'.webp');
  assert.equal(icon.toString('ascii',8,12),'WEBP');assert.ok(icon.length>1000);
  assert.ok(pet.stageNotes[stage]);
  const sizes=[];
  for(const compact of [false,true]){
   const b=pet.build(K,stage,compact),regions=new Set(),mats=new Set();
   assert.equal(b.eyes.length,2,kind);
   assert.equal(b.wings.length,2,kind);
   assert.equal(b.mouth.parent,b.head);
   assert.ok(b.top.parent&&b.hand.parent&&b.jaw.parent);
   let count=0,tris=0;
   b.g.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,attributes=g.attributes;
    for(const a of Object.values(attributes))assert.ok(a.array.every(Number.isFinite),kind+' 非有限顶点');
    if(g.index)assert.ok(g.index.array.every(i=>i<attributes.position.count));
    if(attributes.grain)mats.add(o.material);
    tris+=(g.index?.count??attributes.position.count)/3;
    count++;regions.add(o.userData.part);
   });
   sizes.push(tris);
   assert.deepEqual(regions,new Set(['head','belly','wing','tail']),kind+' 互动区域');
   assert.equal(mats.size,1);
   assert.ok(count<65,kind+' 绘制调用数');
   assert.ok(compact?tris<14000:tris>20000&&tris<135000,kind+' '+stage+' 模型面数 '+tris);
   if(!compact)forms.add(tris+'-'+b.modelHeight.toFixed(3));
   const initial=K.bounds(b.g),initialCenter=initial.getCenter(new K.THREE.Vector3());
   const tail=b.tail.rotation.z;
   for(let i=0;i<80;i++){
    b.wings.forEach(w=>w.rotation.z=w.userData.s*(b.hover?.42:.06));
    b.update(i/25,.04,{walkSpeed:i<35?.7:0,sleep:i>=60,act:i>=35&&i<59?'cast':undefined});
    if(i%10)continue;
    const box=K.bounds(b.g),center=box.getCenter(new K.THREE.Vector3());
    assert.ok(!box.isEmpty()&&[...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
    assert.ok(center.distanceTo(initialCenter)<.54,kind+' 动画应留在取景范围内');
   }
   assert.notEqual(b.tail.rotation.z,tail);
   b.g.userData.dispose();b.g.userData.dispose();
  }
  assert.ok(sizes[1]<sizes[0]);
 }
 assert.equal(forms.size,3,kind+' 三个成长阶段的造型应不同');
}
console.log('山海八兽：24 个形态、48 个标准与轻量模型、互动部位、动作和图标通过');
