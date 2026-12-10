/*
 * 重建赠礼灵宠模型（Node.js 22+、Python 3）。在仓库根目录执行：
 * npm install --prefix .test-output/glb-tools --no-save --package-lock=false @gltf-transform/core@4.2.1 @gltf-transform/extensions@4.2.1 draco3dgltf@1.5.7
 * node scripts/prepare-gift-pet-models.mjs
 * 默认下载清单锁定的上游文件，校验后输出到 .test-output/rebuilt-gift-models。
 * 第一个参数可指定输出目录，第二个参数可指定已缓存的上游 GLB 目录，供断网复建。
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const requireTool = createRequire(path.join(root, '.test-output/glb-tools/package.json'));
const { NodeIO } = requireTool('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTTextureWebP } = requireTool('@gltf-transform/extensions');
const draco = requireTool('draco3dgltf');
const converter = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco.createDecoderModule()
});
const writer = new NodeIO().registerExtensions([EXTTextureWebP]);
const manifest = JSON.parse(await readFile(path.join(root, 'public/lingchong/models/sources.json'), 'utf8'));
const output = path.resolve(process.argv[2] || path.join(root, '.test-output/rebuilt-gift-models'));
const cache = process.argv[3];

function verify(bytes, expected, label) {
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== expected) throw new Error(label + ' SHA-256 不匹配：' + digest);
}

// 各关节的世界位置以模型身高为单位。最后一项为父关节索引。
const pivots = [
  ['Spine', 0, 0, 0, -1],
  ['Head', 0, .46, .014, 0],
  ['LArm', .255, .43, .13, 0],
  ['RArm', -.255, .43, .13, 0],
  ['Tail1', 0, .28, -.26, 0],
  ['Curl', 0, .80, .13, 1],
  ['LThigh', .18, .20, 0, 0],
  ['RThigh', -.18, .20, 0, 0]
];

function smooth(from, to, value) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function weightsAt(x, y, z) {
  const ax = Math.abs(x);
  const tail = smooth(.28, .53, -z) * (1 - smooth(.53, .69, y));
  const arm = smooth(.24, .38, ax) * smooth(.21, .35, y) * (1 - smooth(.56, .68, y)) * smooth(-.02, .16, z);
  const leg = (1 - smooth(.12, .29, y)) * smooth(.07, .20, ax);
  const curl = smooth(.69, .85, y) * (1 - smooth(.12, .29, ax)) * smooth(.01, .20, z);
  // 脸中央完整跟随头骨，四周平滑过渡。脸皮、眼片和嘴片共用同一权重函数，转头时接缝保持闭合。
  const face = smooth(.27, .36, y) * (1 - smooth(.18, .26, ax)) * smooth(.17, .28, z);
  const head = Math.max(smooth(.32, .68, y), face);
  const masks = [[4, tail], [x > 0 ? 2 : 3, arm], [x > 0 ? 6 : 7, leg], [5, curl], [1, head]];
  let remaining = 1;
  const joints = masks.map(([joint, mask]) => {
    const weight = mask * remaining;
    remaining *= 1 - mask;
    return [joint, weight];
  });
  joints.push([0, remaining]);
  const top = joints.sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((total, [, weight]) => total + weight, 0);
  return top.map(([joint, weight]) => [joint, weight / sum]);
}

function addSkin(doc, height) {
  const root = doc.getRoot(), scene = root.listScenes()[0], buffer = root.listBuffers()[0];
  const nodes = pivots.map(([name]) => doc.createNode(name));
  const skin = doc.createSkin('互动骨架'), inverses = [];
  pivots.forEach(([, x, y, z, parent], i) => {
    const pos = [x * height, y * height, z * height];
    const parentPos = parent < 0 ? [0, 0, 0] : pivots[parent].slice(1, 4).map(n => n * height);
    nodes[i].setTranslation(pos.map((n, k) => n - parentPos[k]));
    (parent < 0 ? scene : nodes[parent]).addChild(nodes[i]);
    skin.addJoint(nodes[i]);
    inverses.push(1,0,0,0, 0,1,0,0, 0,0,1,0, -pos[0],-pos[1],-pos[2],1);
  });
  function accessor(type, array) {
    return doc.createAccessor().setBuffer(buffer).setType(type).setArray(array);
  }
  skin.setSkeleton(nodes[0]).setInverseBindMatrices(accessor('MAT4', new Float32Array(inverses)));
  for (const node of root.listNodes().filter(node => node.getMesh())) {
    node.setSkin(skin);
    for (const primitive of node.getMesh().listPrimitives()) {
      const positions = primitive.getAttribute('POSITION'), joints = [], weights = [];
      for (let i = 0; i < positions.getCount(); i++) {
        const xyz = positions.getElement(i, []).map(n => n / height);
        for (const [joint, weight] of weightsAt(...xyz)) {
          joints.push(joint);
          weights.push(weight);
        }
      }
      primitive.setAttribute('JOINTS_0', accessor('VEC4', new Uint16Array(joints)));
      primitive.setAttribute('WEIGHTS_0', accessor('VEC4', new Float32Array(weights)));
    }
  }
}

function fillImplicitAccessors(glb) {
  // glTF 允许省略全零缓冲区。Three r128 会读为 null，因此显式补齐眼部关节索引和皮卡丘动画里的全零轨道。
  const bytes = Buffer.from(glb), end = 20 + bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, end).toString('utf8')), binary = bytes.subarray(end + 8);
  let extra = 0;
  for (const accessor of json.accessors) {
    if (accessor.bufferView !== undefined || accessor.sparse) continue;
    const elements = {VEC3: 3, VEC4: 4}[accessor.type];
    const stride = {5123: 2, 5126: 4}[accessor.componentType];
    if (!elements || !stride) throw new Error('不支持的隐式全零缓冲区格式');
    const size = accessor.count * elements * stride;
    accessor.bufferView = json.bufferViews.length;
    const view = {buffer: 0, byteOffset: binary.length + extra, byteLength: size};
    if (accessor.componentType === 5123) view.target = 34962;
    json.bufferViews.push(view);
    extra += size;
  }
  if (!extra) return glb;
  const zeros = Buffer.alloc(extra);
  json.buffers[0].byteLength = binary.length + zeros.length;
  // 原始补丁使用 Python 标准库的浮点序列化，保留其指数格式才能逐字节复建。
  const serialize = 'import sys,json; sys.stdout.buffer.write(json.dumps(json.load(sys.stdin),separators=(",",":")).encode())';
  const jsonBytes = execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
    ['-c', serialize], {input: JSON.stringify(json)});
  const padding = Buffer.alloc((4 - jsonBytes.length % 4) % 4, 32);
  const header = Buffer.from(bytes.subarray(0, 20)), chunk = Buffer.from(bytes.subarray(end, end + 8));
  const length = jsonBytes.length + padding.length;
  header.writeUInt32LE(28 + length + binary.length + zeros.length, 8);
  header.writeUInt32LE(length, 12);
  chunk.writeUInt32LE(binary.length + zeros.length, 0);
  return Buffer.concat([header, jsonBytes, padding, chunk, binary, zeros]);
}

const results = [];
for (const model of manifest.models) {
  let input;
  if (cache) {
    input = await readFile(path.join(cache, model.file));
  } else {
    const response = await fetch(model.upstreamUrl);
    if (!response.ok) throw new Error(model.file + ' 下载失败：' + response.status);
    input = new Uint8Array(await response.arrayBuffer());
  }
  verify(input, model.upstreamSha256, model.file + ' 上游');
  const doc = await converter.readBinary(input);
  doc.getRoot().listExtensionsUsed().find(e => e.extensionName === 'KHR_draco_mesh_compression').dispose();
  let bytes = await converter.writeBinary(doc);
  if (model.id === 173 || model.id === 35) {
    const uncompressed = await writer.readBinary(bytes);
    addSkin(uncompressed, model.id === 173 ? .30064 : .61648);
    bytes = await writer.writeBinary(uncompressed);
  }
  bytes = fillImplicitAccessors(bytes);
  verify(bytes, model.sha256, model.file + ' 发布文件');
  results.push([model.file, bytes]);
}
await mkdir(output, {recursive: true});
for (const [file, bytes] of results) {
  await writeFile(path.join(output, file), bytes);
  console.log(file, bytes.length, '字节，SHA-256 已验证');
}
