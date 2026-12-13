import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=f=>readFileSync('public/lingchong/'+f,'utf8');
const ids=["qinglong","zhuque","zhulong","qiongqi","taowu","taotie","xiezhi","pixiu"];
const loader=read('shanhai-model-loader.js');
assert.match(loader,/mythic\.js\?v=\w+/);
const modelVersion=loader.match(/mythic\.js\?v=(\w+)/)[1];
assert.ok(readFileSync('app/pet-mark.tsx','utf8').includes('?v='+modelVersion));
for(const page of ['stage','desk','garden','arena','raid']){
 const html=read(page+'.html');assert.ok(html.includes('shanhai-model-loader.js'));
 assert.ok(html.includes('LingShanhaiModel.ensure'));assert.doesNotMatch(html,/<script src="mythic.js/);
}
// Two beasts use one library script; trying an ordinary pet does not load it.
const requested=[],fake={LingPets:{}};
vm.runInNewContext(loader,{window:fake,document:{createElement:()=>({}),head:{appendChild(node){
 requested.push(node.src);
 if(node.src.startsWith('pets/'))fake.LingPets[node.src.split('/')[1].split('.')[0]]={};
 queueMicrotask(()=>node.onload());
}}}});
await fake.LingShanhaiModel.ensure('tiger');assert.deepEqual(requested,[]);
await Promise.all([fake.LingShanhaiModel.ensure('qinglong'),fake.LingShanhaiModel.ensure('zhuque'),fake.LingShanhaiModel.ensure('qinglong')]);
assert.equal(requested.filter(x=>x.startsWith('mythic.js')).length,1);assert.equal(requested.length,3);
const totals={normal:0,compact:0,draws:0,icons:0};
// 除骨架四个交互区外，化形还有各自的活动关节。检查节点自身在动，不把父节点移动算进去。
const joints={qinglong:'潮珠',zhulong:'烛心',zhuque:'朱雀腕',qiongqi:'骨翼',taowu:'铁尾',taotie:'涡心',xiezhi:'衡盘',pixiu:'金珠'};
function checkHop(K,b,kind){
 const {Matrix4,PerspectiveCamera,Vector3}=K.THREE;
 const aspect=322/320,{y,distance}=K.stageView(K.profile(b),aspect,b.frameY);
 const camera=new PerspectiveCamera(35,aspect,.1,60);
 camera.position.set(0,1.9,distance);camera.lookAt(0,y,0);camera.updateMatrixWorld(true);
 // 同舞台初见的腾跃最高点，饕餮的大角不能触顶。
 b.g.position.y=b.lift?b.lift+.07:0;b.body.position.y=.5*b.bouncy;b.body.scale.set(.96,1.08,.96);
 b.g.updateMatrixWorld(true);
 const vp=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),m=new Matrix4(),p=new Vector3();
 let peak=0;
 b.g.traverse(o=>{
  if(!o.isMesh)return;
  m.multiplyMatrices(vp,o.matrixWorld);
  const a=o.geometry.attributes.position;
  for(let i=0;i<a.count;i++)peak=Math.max(peak,p.fromBufferAttribute(a,i).applyMatrix4(m).y);
 });
 assert.ok(peak<1,kind+' 跳起时触顶 '+peak);
 b.g.position.y=0;b.body.position.y=0;b.body.scale.setScalar(1);
}
for(const kind of ids){
 const window={},ctx=vm.createContext({window});
 vm.runInContext(read('three.min.js'),ctx);
 for(const script of ['kit.js','shanhai.js','mythic.js','pets/'+kind+'.js'])new Function('window',read(script))(window);
 const K=window.LingPetKit(ctx.THREE??window.THREE),pet=window.LingPets[kind];
 assert.ok(!read('stage.html').includes('pets/'+kind+'.js'));
 assert.ok(fake.LingShanhaiModel.has(kind),kind+' 可按需预览或互动');
 assert.ok(pet.label&&pet.voice.pitch&&pet.egg.shell&&pet.hatchLine);
 const forms=new Set();
 for(const stage of ['baby','adult','ascend']){
  const icon=Buffer.from(readFileSync('public/lingchong/icons/'+(kind+'-'+stage)+'.svg','utf8').match(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/)?.[1]??'','base64');
  assert.equal(icon.toString('ascii',8,12),'WEBP');assert.ok(icon.length>1000);
  assert.equal(icon.toString('ascii',12,16),'VP8X');
  assert.ok(icon[20]&0x10,kind+' 透明头像');
  assert.equal(icon.readUIntLE(24,3)+1,144);assert.equal(icon.readUIntLE(27,3)+1,144);
  totals.icons+=icon.length;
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
   if(compact)totals.compact+=tris;else{totals.normal+=tris;totals.draws+=count}
   assert.equal(b.trialFraming,true);
   checkHop(K,b,kind);
   const joint=stage==='ascend'&&b.g.getObjectByName(joints[kind]);
   if(stage==='ascend')assert.ok(joint,joints[kind]);
   const start=joint&&joint.matrix.clone();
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
   if(joint){
    joint.updateMatrix();
    assert.ok(!joint.matrix.equals(start),kind+' 化形关节没有活动');
   }
   b.g.userData.dispose();b.g.userData.dispose();
  }
  assert.ok(sizes[1]<sizes[0]);
 }
 assert.equal(forms.size,3,kind+' 三个成长阶段的造型应不同');
}
// 以精修前的全套开销为上限，允许各兽按体型调整预算。
assert.ok(totals.normal<=1425364&&totals.compact<=106418&&totals.draws<=665&&totals.icons<=261164,JSON.stringify(totals));
console.log('山海八兽：24 个形态、48 个标准与轻量模型、互动部位、动作和图标通过');
