// 只读解析 GLB（glTF 2.0 二进制）。不依赖 Three.js，不改写输入。
// 输出的数组都按名称或下标排序，固定输入两次结果逐字节一致。
import {createHash} from 'node:crypto';

const MAGIC = 0x46546c67, JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942;
const COMPONENTS = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16};
const COMPONENT_TYPES = {5120: 'i8', 5121: 'u8', 5122: 'i16', 5123: 'u16', 5125: 'u32', 5126: 'f32'};
const MODES = {0: 'POINTS', 1: 'LINES', 2: 'LINE_LOOP', 3: 'LINE_STRIP', 4: 'TRIANGLES', 5: 'TRIANGLE_STRIP', 6: 'TRIANGLE_FAN'};

/** 拆出 JSON 与 BIN 两块。格式不对直接抛错，不尝试猜测修复。 */
export function parseGlb(bytes) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (buf.length < 20) throw new Error('GLB 太短');
  if (buf.readUInt32LE(0) !== MAGIC) throw new Error('不是 GLB 文件（文件头不是 glTF）');
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`只支持 glTF 2.0，当前为 ${version}`);
  const length = buf.readUInt32LE(8);
  if (length !== buf.length) throw new Error(`GLB 声明长度 ${length} 与实际 ${buf.length} 不一致`);
  let offset = 12, json = null, bin = null;
  while (offset + 8 <= length) {
    const size = buf.readUInt32LE(offset), type = buf.readUInt32LE(offset + 4), start = offset + 8;
    if (start + size > length) throw new Error('GLB 数据块越界');
    if (type === JSON_CHUNK && !json) json = JSON.parse(buf.subarray(start, start + size).toString('utf8').replace(/[\s\0]+$/, ''));
    else if (type === BIN_CHUNK && !bin) bin = buf.subarray(start, start + size);
    offset = start + size;
  }
  if (!json) throw new Error('GLB 缺少 JSON 数据块');
  return {json, bin, bytes: buf};
}

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const round = (n, d = 4) => (Number.isFinite(n) ? Number(n.toFixed(d)) : n);
const label = (list, i, kind) => (list?.[i]?.name ? list[i].name : `${kind}#${i}`);

function triangleCount(mode, count) {
  if (mode === 4) return Math.floor(count / 3);
  if (mode === 5 || mode === 6) return Math.max(0, count - 2);
  return 0;
}

/** 审计一份 GLB，返回可直接写成 JSON 的报告。 */
export function auditGlb(bytes, file) {
  const {json, bin, bytes: buf} = parseGlb(bytes);
  const missing = [];
  const accessors = json.accessors ?? [], nodes = json.nodes ?? [], meshes = json.meshes ?? [];
  const materials = json.materials ?? [], skins = json.skins ?? [], textures = json.textures ?? [], images = json.images ?? [];
  const bufferViews = json.bufferViews ?? [];

  accessors.forEach((a, i) => {
    if (a.bufferView === undefined) return;
    const view = bufferViews[a.bufferView];
    if (!view) { missing.push(`accessor#${i} 指向不存在的 bufferView`); return; }
    const width = {i8: 1, u8: 1, i16: 2, u16: 2, u32: 4, f32: 4}[COMPONENT_TYPES[a.componentType]] ?? 0;
    const stride = view.byteStride ?? width * (COMPONENTS[a.type] ?? 1);
    const end = (view.byteOffset ?? 0) + (a.byteOffset ?? 0) + stride * Math.max(0, a.count - 1) + width * (COMPONENTS[a.type] ?? 1);
    if (view.buffer === 0 && bin && end > bin.length) missing.push(`accessor#${i} 超出 BIN 数据范围`);
  });

  // 节点父子关系与所在场景，用于统计实际绘制和骨骼路径。
  const parent = new Map();
  nodes.forEach((n, i) => (n.children ?? []).forEach(c => parent.set(c, i)));
  const pathOf = i => { const parts = []; for (let n = i; n !== undefined; n = parent.get(n)) parts.unshift(label(nodes, n, 'node')); return parts.join('/'); };
  const scene = json.scenes?.[json.scene ?? 0];
  const drawn = [];
  if (scene) {
    const stack = [...(scene.nodes ?? [])];
    while (stack.length) { const i = stack.pop(); if (nodes[i]?.mesh !== undefined) drawn.push(i); stack.push(...(nodes[i]?.children ?? [])); }
  } else missing.push('没有默认场景');

  const meshReports = meshes.map((m, mi) => {
    const primitives = (m.primitives ?? []).map((p, pi) => {
      const attributes = Object.keys(p.attributes ?? {}).sort();
      const pos = accessors[p.attributes?.POSITION];
      const mode = p.mode ?? 4, count = p.indices !== undefined ? accessors[p.indices]?.count ?? 0 : pos?.count ?? 0;
      const where = `${label(meshes, mi, 'mesh')} 第 ${pi} 段`;
      if (!pos) missing.push(`${where} 没有 POSITION`);
      if (!attributes.includes('NORMAL')) missing.push(`${where} 没有 NORMAL`);
      if (p.material === undefined) missing.push(`${where} 没有材质`);
      else if (!materials[p.material]) missing.push(`${where} 材质下标 ${p.material} 不存在`);
      const color = p.attributes?.COLOR_0 !== undefined ? accessors[p.attributes.COLOR_0] : null;
      return {
        mode: MODES[mode] ?? String(mode), attributes, vertices: pos?.count ?? 0, triangles: triangleCount(mode, count),
        material: p.material === undefined ? null : label(materials, p.material, 'material'),
        morphTargets: (p.targets ?? []).length,
        vertexColor: color ? {type: color.type, component: COMPONENT_TYPES[color.componentType], normalized: !!color.normalized} : null
      };
    });
    return {name: label(meshes, mi, 'mesh'), primitives,
      triangles: primitives.reduce((s, p) => s + p.triangles, 0), vertices: primitives.reduce((s, p) => s + p.vertices, 0)};
  });

  // 蒙皮：带 JOINTS_0 的网格必须挂在有 skin 的节点上。
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const skinned = (meshes[n.mesh]?.primitives ?? []).some(p => p.attributes?.JOINTS_0 !== undefined);
    if (skinned && n.skin === undefined) missing.push(`节点 ${pathOf(i)} 的网格带 JOINTS_0 但没有绑定 skin`);
    if (!skinned && n.skin !== undefined) missing.push(`节点 ${pathOf(i)} 绑定了 skin 但网格没有 JOINTS_0`);
  });
  const skinReports = skins.map((s, si) => {
    if (s.inverseBindMatrices === undefined) missing.push(`${label(skins, si, 'skin')} 没有 inverseBindMatrices`);
    const joints = (s.joints ?? []).map(j => pathOf(j));
    return {name: label(skins, si, 'skin'), joints: joints.length, root: s.skeleton === undefined ? null : pathOf(s.skeleton),
      usedBy: nodes.map((n, i) => (n.skin === si ? pathOf(i) : null)).filter(Boolean).sort(), jointPaths: joints};
  }).sort(byName);
  const boneSet = new Set();
  skins.forEach(s => (s.joints ?? []).forEach(j => boneSet.add(label(nodes, j, 'node'))));

  const animations = (json.animations ?? []).map((a, ai) => {
    const paths = {};
    let duration = 0;
    const targets = new Set();
    for (const c of a.channels ?? []) {
      const sampler = a.samplers?.[c.sampler];
      const input = sampler ? accessors[sampler.input] : null;
      if (!sampler || !input) { missing.push(`动画 ${label(json.animations, ai, 'animation')} 有通道缺少采样器`); continue; }
      if (c.target?.node === undefined || !nodes[c.target.node]) { missing.push(`动画 ${label(json.animations, ai, 'animation')} 有通道指向不存在的节点`); continue; }
      paths[c.target.path] = (paths[c.target.path] ?? 0) + 1;
      targets.add(label(nodes, c.target.node, 'node'));
      duration = Math.max(duration, input.max?.[0] ?? 0);
    }
    return {name: label(json.animations, ai, 'animation'), channels: (a.channels ?? []).length, paths, duration: round(duration),
      targets: [...targets].sort()};
  }).sort(byName);

  const textureSlot = t => (t ? {texture: t.index, texCoord: t.texCoord ?? 0} : null);
  const materialReports = materials.map((m, i) => {
    const pbr = m.pbrMetallicRoughness ?? {};
    const slots = {
      baseColor: textureSlot(pbr.baseColorTexture), metallicRoughness: textureSlot(pbr.metallicRoughnessTexture),
      normal: textureSlot(m.normalTexture), occlusion: textureSlot(m.occlusionTexture), emissive: textureSlot(m.emissiveTexture)
    };
    for (const [slot, ref] of Object.entries(slots)) if (ref && !textures[ref.texture]) missing.push(`材质 ${label(materials, i, 'material')} 的 ${slot} 贴图不存在`);
    return {
      name: label(materials, i, 'material'), alphaMode: m.alphaMode ?? 'OPAQUE', doubleSided: !!m.doubleSided,
      baseColor: (pbr.baseColorFactor ?? [1, 1, 1, 1]).map(v => round(v)), metallic: round(pbr.metallicFactor ?? 1), roughness: round(pbr.roughnessFactor ?? 1),
      emissive: (m.emissiveFactor ?? [0, 0, 0]).map(v => round(v)),
      textures: Object.entries(slots).filter(([, v]) => v).map(([k]) => k).sort(),
      extensions: Object.keys(m.extensions ?? {}).sort()
    };
  }).sort(byName);

  const imageReports = images.map((img, i) => {
    let size = null;
    if (img.bufferView !== undefined) size = bufferViews[img.bufferView]?.byteLength ?? null;
    if (img.bufferView === undefined && !img.uri) missing.push(`图片#${i} 既没有 bufferView 也没有 uri`);
    if (img.uri && !img.uri.startsWith('data:')) missing.push(`图片#${i} 引用外部文件 ${img.uri}`);
    return {name: label(images, i, 'image'), mimeType: img.mimeType ?? null, bytes: size, external: !!(img.uri && !img.uri.startsWith('data:'))};
  });

  const attributeUse = {};
  for (const m of meshReports) for (const p of m.primitives) for (const a of p.attributes) attributeUse[a] = (attributeUse[a] ?? 0) + 1;
  const drawnTriangles = drawn.reduce((s, i) => s + (meshReports[nodes[i].mesh]?.triangles ?? 0), 0);
  const drawCalls = drawn.reduce((s, i) => s + (meshReports[nodes[i].mesh]?.primitives.length ?? 0), 0);
  if (!(json.animations ?? []).length) missing.push('没有内置动画（动作需由运行时脚本驱动）');
  if (!skins.length) missing.push('没有 skin（骨骼需由运行时脚本补建）');

  return {
    file, bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex'),
    generator: json.asset?.generator ?? null,
    extensionsUsed: [...(json.extensionsUsed ?? [])].sort(), extensionsRequired: [...(json.extensionsRequired ?? [])].sort(),
    totals: {
      nodes: nodes.length, meshes: meshes.length, primitives: meshReports.reduce((s, m) => s + m.primitives.length, 0),
      drawnMeshNodes: drawn.length, drawCalls, triangles: drawnTriangles, uniqueTriangles: meshReports.reduce((s, m) => s + m.triangles, 0),
      vertices: meshReports.reduce((s, m) => s + m.vertices, 0), bones: boneSet.size, skins: skins.length,
      animations: animations.length, materials: materials.length, textures: textures.length, images: images.length,
      imageBytes: imageReports.reduce((s, x) => s + (x.bytes ?? 0), 0),
      morphTargets: meshReports.reduce((s, m) => s + m.primitives.reduce((t, p) => t + p.morphTargets, 0), 0)
    },
    attributeUse: Object.fromEntries(Object.entries(attributeUse).sort(([a], [b]) => (a < b ? -1 : 1))),
    bones: [...boneSet].sort(), skins: skinReports, animations, materials: materialReports,
    meshes: [...meshReports].sort(byName), images: imageReports,
    missing: [...new Set(missing)].sort()
  };
}

/** 比较同一形态的原档和轻档。 */
export function compareTiers(heavy, lite) {
  const diff = (a, b) => ({onlyHeavy: a.filter(x => !b.includes(x)), onlyLite: b.filter(x => !a.includes(x))});
  const names = list => list.map(x => x.name);
  const pct = (a, b) => (a ? round((1 - b / a) * 100, 1) : null);
  return {
    heavy: heavy.file, lite: lite.file,
    reduction: {
      bytesPct: pct(heavy.bytes, lite.bytes), trianglesPct: pct(heavy.totals.triangles, lite.totals.triangles),
      verticesPct: pct(heavy.totals.vertices, lite.totals.vertices), drawCallsDelta: lite.totals.drawCalls - heavy.totals.drawCalls,
      imageBytesPct: pct(heavy.totals.imageBytes, lite.totals.imageBytes)
    },
    bones: diff(heavy.bones, lite.bones), animations: diff(names(heavy.animations), names(lite.animations)),
    materials: diff(names(heavy.materials), names(lite.materials)), meshes: diff(names(heavy.meshes), names(lite.meshes)),
    attributes: diff(Object.keys(heavy.attributeUse), Object.keys(lite.attributeUse)),
    newMissingInLite: lite.missing.filter(m => !heavy.missing.includes(m))
  };
}
