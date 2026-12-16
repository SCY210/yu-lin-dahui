/* 灵兽世界随行九婴：只改变静态文件的传输排列，不改变交给原 GLTFLoader 的任一字节。 */
export const followModel = Object.freeze({
  source: 'jiuying-ascend-regalia1-lite.glb',
  packed: 'jiuying-ascend-regalia1-lite-world-v1.bin.gz',
  byteLength: 4020516,
  sha256: '0b00d5dc923467b79ca57168943dbac51ab7e97a0562a1c1ef34416c91a22789',
});
const GLB = 0x46546c67; // glTF
const PACK = 0x31574c59; // YLW1，不会被原 GLTFLoader 当成 GLB
const sizes = {5120:1, 5121:1, 5122:2, 5123:2, 5125:4, 5126:4};
const dims = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4, MAT4:16};

export function rearrangeModel(bytes, unpack) {
  if (bytes.byteLength !== followModel.byteLength) throw Error('文件大小不符');
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLen = data.getUint32(12, true), bin = 28 + jsonLen;
  if (data.getUint32(0, true) !== (unpack ? PACK : GLB) || data.getUint32(4, true) !== 2 ||
      data.getUint32(8, true) !== bytes.length || data.getUint32(16, true) !== 0x4e4f534a ||
      jsonLen > 65536 || bin > bytes.length || data.getUint32(bin - 4, true) !== 0x004e4942 ||
      bin + data.getUint32(bin - 8, true) !== bytes.length) throw Error('模型文件头无效');
  const {accessors, bufferViews, buffers} = JSON.parse(new TextDecoder().decode(bytes.subarray(20, bin - 8)));
  if (buffers?.length !== 1 || buffers[0].byteLength !== bytes.length - bin ||
      !Array.isArray(accessors) || accessors.length > 128 || !Array.isArray(bufferViews)) throw Error('模型缓冲表无效');
  const parts = accessors.map(a => {
    const v = bufferViews[a.bufferView], stride = sizes[a.componentType] * dims[a.type];
    const start = bin + (v?.byteOffset ?? 0), len = stride * a.count;
    // 只允许本版导出器的独立、紧密排列缓冲；未知结构留给旧文件。
    if (!v || v.buffer !== 0 || v.byteStride || a.byteOffset || a.sparse || !Number.isSafeInteger(start) ||
        start < bin || !Number.isSafeInteger(len) || len <= 0 || len !== v.byteLength || start + len > bytes.length)
      throw Error('模型缓冲不兼容');
    return {start, len, stride};
  }).sort((a,b) => a.start - b.start);
  let stop = bin, max = 0;
  for (const {start, len, stride} of parts) {
    if (start < stop) throw Error('模型缓冲重叠');
    stop = start + len;
    if (stride > 1) max = Math.max(max, len);
  }
  const scratch = new Uint8Array(max);
  for (const {start, len, stride} of parts) {
    if (stride === 1) continue;
    scratch.set(bytes.subarray(start, start + len));
    let p = 0;
    for (let lane = 0; lane < stride; lane++) {
      if (unpack) for (let i = lane; i < len; i += stride) bytes[start + i] = scratch[p++];
      else for (let i = lane; i < len; i += stride) bytes[start + p++] = scratch[i];
    }
  }
  data.setUint32(0, unpack ? GLB : PACK, true);
  return max;
}

async function readCapped(stream, cap) {
  const reader = stream.getReader(), chunks = [];
  let done = false, size = 0;
  try {
    while (!done) {
      const row = await reader.read();
      done = row.done;
      if (done) break;
      size += row.value.length;
      if (size > cap) throw Error('模型超过大小限制');
      chunks.push(row.value);
    }
  } finally {
    if (!done) void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

async function loadFollowingModel() {
  const url = new URL('../models/' + followModel.packed, import.meta.url);
  const response = await fetch(url, {credentials: 'omit', redirect: 'error'});
  if (!response.ok || !response.body) throw Error('静态模型未获取');
  const packed = await readCapped(response.body, followModel.byteLength);
  // 允许代理已按 Content-Encoding 解开 gzip，不会把资源解两次。
  const gzip = packed[0] === 31 && packed[1] === 139;
  if (gzip && packed.length > 1048576) throw Error('压缩文件超过一兆');
  const glb = gzip ? await readCapped(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')), followModel.byteLength) : packed;
  rearrangeModel(glb, true);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', glb));
  if (Array.from(digest, x => x.toString(16).padStart(2, '0')).join('') !== followModel.sha256)
    throw Error('模型校验失败');
  return glb.buffer;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  loadFollowingModel().then(buffer => self.postMessage(buffer, [buffer]), () => self.postMessage(null));
}
