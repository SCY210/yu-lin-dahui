// 运行：node --test tools/spirit-assets/test/audit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb, auditGlb, compareTiers} from '../glb.mjs';
import {runAudit, toMarkdown, BATCH} from '../audit.mjs';

/** 拼一份最小 GLB：一个三角形，可选地带 JOINTS_0、skin 和动画。 */
function makeGlb({joints = false, skin = false, badAnimation = false, version = 2} = {}) {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const bin = Buffer.alloc(48);
  Buffer.from(positions.buffer).copy(bin, 0);
  const json = {
    asset: {version: '2.0', generator: 'test'}, scene: 0, scenes: [{nodes: [0]}],
    nodes: [{name: 'Body', mesh: 0, ...(skin ? {skin: 0} : {}), children: [1]}, {name: 'Bone'}],
    meshes: [{name: 'Tri', primitives: [{attributes: {POSITION: 0, ...(joints ? {JOINTS_0: 1} : {})}}]}],
    accessors: [{bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', max: [1, 1, 0], min: [0, 0, 0]},
      {bufferView: 1, componentType: 5121, count: 3, type: 'VEC4'}],
    bufferViews: [{buffer: 0, byteOffset: 0, byteLength: 36}, {buffer: 0, byteOffset: 36, byteLength: 12}],
    buffers: [{byteLength: 48}],
    ...(skin ? {skins: [{joints: [1]}]} : {}),
    ...(badAnimation ? {animations: [{name: 'Wave', samplers: [{input: 0, output: 0}], channels: [{sampler: 0, target: {node: 9, path: 'rotation'}}]}]} : {})
  };
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]);
  const total = 12 + 8 + text.length + 8 + bin.length, out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(version, 4); out.writeUInt32LE(total, 8);
  out.writeUInt32LE(text.length, 12); out.writeUInt32LE(0x4e4f534a, 16); text.copy(out, 20);
  const b = 20 + text.length;
  out.writeUInt32LE(bin.length, b); out.writeUInt32LE(0x004e4942, b + 4); bin.copy(out, b + 8);
  return out;
}

test('拒绝不是 GLB 或版本不对的文件', () => {
  assert.throws(() => parseGlb(Buffer.from('not a glb at all, just text')), /文件头/);
  assert.throws(() => parseGlb(makeGlb({version: 1})), /2\.0/);
  const cut = makeGlb().subarray(0, 60);
  assert.throws(() => parseGlb(cut), /长度/);
});

test('最小 GLB 的面数和缺项都如实列出', () => {
  const plain = auditGlb(makeGlb(), 'tri.glb');
  assert.equal(plain.totals.triangles, 1);
  assert.equal(plain.totals.vertices, 3);
  assert.ok(plain.missing.includes('Tri 第 0 段 没有 NORMAL'));
  assert.ok(plain.missing.includes('Tri 第 0 段 没有材质'));
  assert.ok(plain.missing.some(m => m.includes('没有 skin')));

  const unbound = auditGlb(makeGlb({joints: true}), 'unbound.glb');
  assert.ok(unbound.missing.includes('节点 Body 的网格带 JOINTS_0 但没有绑定 skin'));

  const bound = auditGlb(makeGlb({joints: true, skin: true}), 'bound.glb');
  assert.deepEqual(bound.bones, ['Bone']);
  assert.ok(bound.missing.includes('skin#0 没有 inverseBindMatrices'));
  assert.ok(!bound.missing.some(m => m.includes('JOINTS_0 但没有绑定')));

  const anim = auditGlb(makeGlb({badAnimation: true}), 'anim.glb');
  assert.ok(anim.missing.includes('动画 Wave 有通道指向不存在的节点'));
});

test('真实批次：固定输入两次结果逐字节一致，且不改动原模型', async () => {
  const files = BATCH.glb.map(n => `public/lingchong/models/${n}.glb`);
  const hash = () => files.map(f => createHash('sha256').update(readFileSync(f)).digest('hex'));
  const before = hash();
  const a = await runAudit(), b = await runAudit();
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(toMarkdown(a), toMarkdown(b));
  assert.deepEqual(hash(), before, '审计不能改写原模型');
  assert.deepEqual(a.glb.map(r => r.sha256), before);
});

test('真实批次：关键结论', async () => {
  const r = await runAudit();
  const glb = name => r.glb.find(x => x.file === `models/${name}.glb`);
  // 星穗灵鹿是规整对照：自带骨骼和两段动画，没有缺项。
  assert.deepEqual(glb('star-deer').animations.map(a => a.name), ['Idle', 'Walk']);
  assert.equal(glb('star-deer').missing.length, 0);
  // 九婴轻档减面明显，骨骼、动画、材质与原档一致，可原样替换。
  for (const t of r.tiers) {
    assert.ok(t.reduction.trianglesPct > 60, t.heavy);
    for (const k of ['bones', 'animations', 'materials', 'meshes', 'attributes']) assert.deepEqual(t[k], {onlyHeavy: [], onlyLite: []}, `${t.heavy} ${k}`);
  }
  // 绯月九尾 GLB 无骨骼，运行时补建尾链骨骼，其中有无名骨。
  for (const s of ['baby', 'adult', 'ascend']) {
    assert.equal(glb(`feiyue-${s}`).skins.length, 0);
    const rt = r.runtime.find(x => x.pet === 'feiyue' && x.stage === s);
    assert.ok(rt.totals.unnamedBones > 0 && rt.totals.skinnedMeshes > 0, s);
    assert.ok(rt.motion.idle.animatedCount > 0, s);
  }
  assert.ok(r.runtime.filter(x => x.pet === 'starDeer').every(x => x.totals.unnamedBones === 0));
  // 同一形态原档轻档的运行时骨骼一致。
  for (const s of ['baby', 'adult', 'ascend']) {
    const [h, l] = [false, true].map(c => r.runtime.find(x => x.pet === 'jiuying' && x.stage === s && x.compact === c));
    assert.deepEqual(h.bones, l.bones, s);
    assert.ok(l.totals.triangles < h.totals.triangles, s);
  }
  assert.equal(compareTiers(glb('star-deer'), glb('star-deer')).reduction.trianglesPct, 0);
});
