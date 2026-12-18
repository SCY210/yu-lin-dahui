// 在 Node 的隔离 vm 里运行网页端的灵宠脚本，记录运行时真正组装出来的骨骼、蒙皮、材质和动作。
// 只读 public/lingchong/：模型字节从本地读入，不联网、不写文件。贴图只做占位解码，不核对画面。
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';

class ImageStub {
  width = 1; height = 1; listeners = new Map();
  addEventListener(type, fn) { this.listeners.set(type, fn); }
  removeEventListener(type) { this.listeners.delete(type); }
  set src(value) { this.value = value; queueMicrotask(() => { this.onload?.(); this.listeners.get('load')?.({target: this}); }); }
}

const SCRIPTS = ['three.min.js', 'kit.js', 'vendor/GLTFLoader.js', 'vendor/SkeletonUtils.js'];
const PETS = ['glb-pets.js', 'regalia.js', 'pets/starDeer.js', 'pets/feiyue.js', 'pets/jiuying.js'];

/** 建一个独立页面环境。Math.random 固定种子，保证两次运行结果一致。 */
export function loadRuntime(root = 'public/lingchong') {
  const window = {URL}, loaded = [];
  const context = vm.createContext({window, self: window, console, URL, Blob, TextDecoder, TextEncoder, Image: ImageStub,
    queueMicrotask, setTimeout, clearTimeout, document: {createElementNS() { return new ImageStub(); }, querySelector() { return null; }}});
  vm.runInContext('(()=>{let s=0x2f6e2b1;Math.random=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}})()', context);
  for (const file of SCRIPTS) vm.runInContext(readFileSync(join(root, file), 'utf8'), context, {filename: file});
  const T = context.THREE ?? window.THREE, Real = T.GLTFLoader;
  T.GLTFLoader = class extends Real {
    load(url, onLoad, onProgress, onError) {
      const file = url.replace(/^.*?\/lingchong\//, '').replace(/\?.*$/, '');
      loaded.push(file);
      const bytes = readFileSync(join(root, file));
      this.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', onLoad, onError);
    }
  };
  for (const file of PETS) vm.runInContext(readFileSync(join(root, file), 'utf8'), context, {filename: file});
  return {T, K: window.LingPetKit(T), window, loaded};
}

const round = (n, d = 4) => (Number.isFinite(n) ? Number(n.toFixed(d)) : n);

/** 节点路径：有名字用名字，没名字用「类型#在父节点中的序号」。 */
function pathOf(node, root) {
  const parts = [];
  for (let n = node; n && n !== root; n = n.parent) {
    const i = n.parent ? n.parent.children.indexOf(n) : 0;
    parts.unshift(n.name || `${n.type}#${i}`);
  }
  return parts.join('/');
}

function triangles(geo) {
  const count = geo.index ? geo.index.count : geo.attributes.position?.count ?? 0;
  return Math.floor(count / 3);
}

function materialInfo(T, m) {
  const list = Array.isArray(m) ? m : [m];
  return list.map(x => ({
    name: x.name || null, type: x.type, vertexColors: !!x.vertexColors, transparent: !!x.transparent,
    side: x.side === 2 ? 'double' : x.side === 1 ? 'back' : 'front',
    customShader: x.type === 'ShaderMaterial' || x.onBeforeCompile !== T.Material.prototype.onBeforeCompile,
    map: !!x.map, skinning: !!x.skinning
  }));
}

function snapshot(root) {
  const out = new Map();
  root.traverse(o => {
    const v = [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), o.visible ? 1 : 0, ...(o.morphTargetInfluences ?? [])];
    out.set(pathOf(o, root), v);
  });
  return out;
}

/** 跑一段动作，返回发生变化的节点，以及 update 读取了 state 的哪些字段。 */
function exercise(model, state, seconds = 3, fps = 30) {
  const keys = new Set();
  const probe = new Proxy(state, {get(target, key) { if (typeof key === 'string') keys.add(key); return target[key]; }});
  const before = snapshot(model.g), moved = new Map();
  const dt = 1 / fps;
  for (let i = 1; i <= seconds * fps; i++) {
    model.update(i * dt * 1000, dt, probe);
    for (const [path, v] of snapshot(model.g)) {
      const a = before.get(path);
      if (!a) continue;
      const delta = Math.max(...v.map((x, k) => Math.abs(x - (a[k] ?? 0))));
      if (delta > 1e-5) moved.set(path, Math.max(moved.get(path) ?? 0, delta));
    }
  }
  return {stateKeys: [...keys].sort(), animatedNodes: [...moved.keys()].sort(), animatedCount: moved.size};
}

/** 组装一只灵宠的某一形态并写出报告。 */
export async function auditRuntime(rt, spec) {
  const {T, K, window} = rt;
  let model, source;
  if (spec.kind === 'jiuying') {
    await window.LingRegalia.prepare(K, 'jiuying', spec.stage, !!spec.compact);
    model = window.LingRegalia.build(K, 'jiuying', spec.stage, {compact: !!spec.compact});
    source = `models/jiuying-${spec.stage}-regalia1${spec.compact ? '-lite' : ''}.glb`;
  } else {
    const def = window.LingPets[spec.kind];
    if (!def) throw new Error(`未知灵宠 ${spec.kind}`);
    await def.prepare(K, spec.stage);
    model = def.build(K, spec.stage);
    source = spec.kind === 'starDeer' ? 'models/star-deer.glb' : `models/${spec.kind}-${spec.stage}.glb`;
  }
  model.g.updateMatrixWorld(true);

  const bones = [], skinned = [], meshes = [];
  let objects = 0, groups = 0;
  model.g.traverse(o => {
    objects++;
    if (o.type === 'Group') groups++;
    if (o.isBone) bones.push({path: pathOf(o, model.g), named: !!o.name});
    if (!o.isMesh) return;
    const geo = o.geometry, attrs = Object.keys(geo.attributes).sort();
    const row = {path: pathOf(o, model.g), vertices: geo.attributes.position?.count ?? 0, triangles: triangles(geo), attributes: attrs,
      morphTargets: o.morphTargetInfluences?.length ?? 0, materials: materialInfo(T, o.material), frustumCulled: o.frustumCulled !== false};
    if (o.isSkinnedMesh) skinned.push({...row, skeletonBones: o.skeleton?.bones.length ?? 0,
      unnamedSkeletonBones: o.skeleton?.bones.filter(b => !b.name).length ?? 0});
    else meshes.push(row);
  });
  bones.sort((a, b) => (a.path < b.path ? -1 : 1));
  skinned.sort((a, b) => (a.path < b.path ? -1 : 1));
  meshes.sort((a, b) => (a.path < b.path ? -1 : 1));

  // 返回对象里的挂点和标定数值，Unity 侧要按同名接口复现。
  const handles = {}, metrics = {};
  for (const [key, value] of Object.entries(model).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (typeof value === 'number') metrics[key] = round(value);
    else if (value?.isObject3D) handles[key] = {path: pathOf(value, model.g) || '(root)', inTree: value === model.g || !!model.g.getObjectById(value.id)};
    else if (Array.isArray(value) && value.length && value.every(v => v?.isObject3D))
      handles[key] = {count: value.length, inTree: value.every(v => !!model.g.getObjectById(v.id))};
    else if (typeof value === 'boolean') metrics[key] = value;
  }

  const idle = exercise(model, {});
  const walk = exercise(model, {walkSpeed: 1});
  model.dispose?.();

  const all = [...skinned, ...meshes];
  const missing = [];
  if (!skinned.length) missing.push('运行时没有蒙皮网格');
  if (!idle.animatedCount) missing.push('待机 3 秒内没有任何节点在动');
  if (bones.some(b => !b.named)) missing.push(`有 ${bones.filter(b => !b.named).length} 根运行时生成的无名骨骼，导出前需命名`);
  if (all.some(m => m.materials.some(x => x.customShader))) missing.push('使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器');
  for (const [key, h] of Object.entries(handles)) if (!h.inTree) missing.push(`挂点 ${key} 不在模型树里`);

  return {
    pet: spec.kind, stage: spec.stage, compact: !!spec.compact, source,
    totals: {objects, groups, bones: bones.length, unnamedBones: bones.filter(b => !b.named).length,
      skinnedMeshes: skinned.length, meshes: meshes.length, drawCalls: all.reduce((s, m) => s + m.materials.length, 0),
      triangles: all.reduce((s, m) => s + m.triangles, 0), vertices: all.reduce((s, m) => s + m.vertices, 0)},
    metrics, handles, bones: bones.map(b => b.path), skinnedMeshes: skinned, meshes,
    motion: {idle, walk}, missing: missing.sort()
  };
}
