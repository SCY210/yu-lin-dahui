import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const asset = (path: string) => readFileSync('public/lingchong/' + path, 'utf8');
type ScriptTag = { src: string, onload(): void, onerror(): void, remove(): void };

test('行雨龙按需加载，失败后可重试，与春组并行也不重复注册', async () => {
  const traces: string[] = [];
  const pets: Record<string, object> = {};
  const stashed = { name:'行雨龙' };
  let fail = true;
  const w = { LingPets:pets, LingZodiacVisual:{register(kind: string) { pets[kind] = {}; }} };
  const ctx = createContext({
    window:w,
    document:{
      createElement:() => ({ remove() {} }),
      head:{ appendChild(tag: ScriptTag) {
        traces.push(tag.src);
        queueMicrotask(() => {
          if (tag.src.startsWith('pets/raindragon.js')) {
            if (fail) { fail=false; tag.onerror(); return; }
            pets.raindragon = stashed;
          }
          tag.onload();
        });
      } },
    },
  });
  runInContext(asset('shanhai-model-loader.js'),ctx);
  const api = runInContext('window.LingShanhaiModel',ctx);
  assert.equal(api.has('raindragon'), true);
  assert.equal(api.isZodiac('raindragon'), true);
  await assert.rejects(api.ensure('raindragon'));
  assert.deepEqual(traces,['pets/raindragon.js?v=20261217fidelity1']);
  await Promise.all([api.ensure('raindragon'),api.ensure('raindragon'),api.ensure('dewrabbit')]);
  assert.equal(traces.filter(s=>s.startsWith('pets/raindragon.js')).length,2);
  assert.equal(pets.raindragon,stashed);
  assert.ok(pets.dewrabbit);
  for (const page of ['stage','desk','arena','realm','raid','garden','world']) {
    assert.match(asset(page+'.html'), /shanhai-model-loader\.js\?[^"]*v=20261217fidelity1[^"]*/);
  }
});

test('三阶有独立的蒙皮骨节、四爪和檐鳞；轻量档不移除所有水帘', () => {
  const ctx = createContext({});
  runInContext('window = globalThis;',ctx);
  for (const src of ['three.min.js','kit.js','shanhai.js','pets/raindragon.js']) runInContext(asset(src),ctx);
  const pet = runInContext('LingPets.raindragon',ctx);
  const kt = runInContext('LingPetKit(THREE)',ctx);
  type Bounds = {intersectsBox(other: Bounds): boolean};
  const meshBounds = (joint: {children: Array<{isMesh?: boolean; geometry: {boundingBox: {clone(): {applyMatrix4(m: unknown): Bounds}}}; matrixWorld: unknown}>}) => {
    const part=joint.children.find(n=>n.isMesh);
    assert.ok(part);
    return part.geometry.boundingBox.clone().applyMatrix4(part.matrixWorld);
  };
  for (const [i,form] of ['baby','adult','ascend'].entries()) for(const compact of [false,true]) {
    const m=pet.build(kt,form,{compact,touch:true});
    const {feet,joints,plateCount,outlets}=m.g.userData.raindragonRig;
    assert.equal(m.g.userData.zodiacForm,form);
    assert.equal(feet,4);
    assert.equal(joints,compact?5:8);
    assert.equal(plateCount,[2,3,3][i]);
    assert.equal(outlets,compact?(i===2?2:1):i+1);
    const spine=m.g.getObjectByName('分节蒙皮长脊');
    assert.ok(spine.isSkinnedMesh);
    const attrs=spine.geometry.attributes;
    assert.equal(attrs.skinWeight.count,attrs.position.count);
    let tris=0;
    m.g.traverse((node:{ isMesh?:boolean, geometry:{index?:{count:number}} })=>{
      if(node.isMesh)tris+=(node.geometry.index?.count??0)/3;
    });
    assert.ok(tris<(compact?4500:26500),form+' '+tris);
    const b=spine.skeleton.bones[0];
    const rest=b.position.clone();
    assert.equal(m.bookMotion('signature'),true);
    for(let n=0;n<21;n++){
      m.update(n*.06,.06,{prototype:true});
      if(n%7===0){
        m.g.updateMatrixWorld(true);
        for(const {limb,bend,paw} of m.prototypeFx.legs){
          const elbow=meshBounds(bend);
          assert.ok(meshBounds(limb).intersectsBox(elbow),form+' 肘部接缝脱离');
          assert.ok(elbow.intersectsBox(meshBounds(paw)),form+' 掌爪接缝脱离');
        }
      }
    }
    assert.ok(b.position.distanceTo(rest)>.01, form+' 的招牌动作未移动脊骨');
    m.g.userData.dispose();
    m.g.userData.dispose();
  }
});
