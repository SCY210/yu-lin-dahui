// 构建时离线执行：node scripts/pack-world-jiuying.mjs [--check]
// 不覆盖原 GLB / gzip；仅更新山谷 iframe 使用的静态副本。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {followModel,rearrangeModel} from '../public/lingchong/pets/world-jiuying-unpack-v1.js';

const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 1 && args[0] === '--check'), '用法：node scripts/pack-world-jiuying.mjs [--check]');
const dir = resolve(process.env.JIUYING_MODEL_DIR || 'public/lingchong/models');
const src = resolve(dir,followModel.source), dst = resolve(dir,followModel.packed);
const raw = readFileSync(src), standard = readFileSync(src+'.gz');
assert.equal(createHash('sha256').update(raw).digest('hex'), followModel.sha256, '原模型已变更：请更新版本、文件名与校验值');
assert.deepEqual(gunzipSync(standard),raw,'原有 gzip 与 GLB 不一致');
let zipped;
if (args.length) zipped = readFileSync(dst);
else {
  const transport = Buffer.from(raw);
  rearrangeModel(transport,false);
  zipped = gzipSync(transport,{level:9,mtime:0});
}
const decoded = gunzipSync(zipped,{maxOutputLength:followModel.byteLength});
const scratch = rearrangeModel(decoded,true);
assert.deepEqual(decoded,raw,'随行静态包还原后必须与原 GLB 逐字节相同');
assert.ok(zipped.length <= 1048576 && zipped.length <= standard.length*.55,'随行静态包超过前端流量预算');
if (!args.length) writeFileSync(dst,zipped);
console.log('PASS 九婴随行静态包：'+standard.length+' → '+zipped.length+' B；原始 GLB '+raw.length+' B 完全一致；解包暂存最大 '+scratch+' B');
