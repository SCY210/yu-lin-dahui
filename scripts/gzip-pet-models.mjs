// 灵宠模型的 gzip 副本：Cloudflare 不压缩 .glb，页面（public/lingchong/glb-pets.js 的 load）先取同名 .glb.gz 自己解开。
// 改了或新加 .glb 以后运行 `node scripts/gzip-pet-models.mjs` 重新生成；`--check` 只核对每个 .glb 都有一份解开后逐字节相同的 .gz，
// 没有多出来的 .gz（tests/pet-model-gzip.mjs 会跑）。按解开的内容比较，不比较压缩字节，不同系统的 gzip 头可以不一样。
import {readdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gzipSync,gunzipSync,constants} from 'node:zlib';
import path from 'node:path';

const dir=path.join(process.cwd(),'public/lingchong/models'),check=process.argv.includes('--check');
const files=readdirSync(dir),models=files.filter(f=>f.endsWith('.glb')),problems=[];
for(const f of files.filter(f=>f.endsWith('.glb.gz')))if(!models.includes(f.slice(0,-3)))problems.push(`${f} 没有对应的 .glb`);
let raw=0,packed=0;
for(const f of models){
  const glb=readFileSync(path.join(dir,f)),gz=path.join(dir,f+'.gz');raw+=glb.length;
  if(check){
    if(!existsSync(gz)){problems.push(`${f} 缺少 .gz`);continue}
    const zipped=readFileSync(gz);packed+=zipped.length;
    if(!gunzipSync(zipped).equals(glb))problems.push(`${f}.gz 和 ${f} 内容不一致，请重新运行 node scripts/gzip-pet-models.mjs`);
  }else{const zipped=gzipSync(glb,{level:constants.Z_BEST_COMPRESSION});writeFileSync(gz,zipped);packed+=zipped.length}
}
if(problems.length){console.error(problems.join('\n'));process.exit(1)}
console.log(`${check?'PASS':'WROTE'} 灵宠模型 gzip：${models.length} 个，${(raw/1e6).toFixed(1)} MB → ${(packed/1e6).toFixed(1)} MB`);
