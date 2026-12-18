// A01 灵宠模型审计：静态 GLB + 运行时组装两层报告。
// 用法：node tools/spirit-assets/audit.mjs [--out 目录] [--check]
//   默认写到 tools/spirit-assets/reports/；--check 只比对已提交报告是否与当前模型一致，不写文件。
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditGlb, compareTiers} from './glb.mjs';
import {loadRuntime, auditRuntime} from './runtime.mjs';

const STAGES = ['baby', 'adult', 'ascend'];
export const BATCH = {
  glb: ['star-deer', ...STAGES.flatMap(s => [`jiuying-${s}-regalia1`, `jiuying-${s}-regalia1-lite`]), ...STAGES.map(s => `feiyue-${s}`)],
  tiers: STAGES.map(s => [`jiuying-${s}-regalia1`, `jiuying-${s}-regalia1-lite`]),
  runtime: [
    ...STAGES.map(stage => ({kind: 'starDeer', stage})),
    ...STAGES.map(stage => ({kind: 'feiyue', stage})),
    ...STAGES.flatMap(stage => [{kind: 'jiuying', stage}, {kind: 'jiuying', stage, compact: true}])
  ]
};

/** 跑完整批次。每个运行时样本用独立页面环境，互不串状态。 */
export async function runAudit(root = 'public/lingchong', batch = BATCH) {
  const glb = batch.glb.map(name => auditGlb(readFileSync(join(root, 'models', name + '.glb')), `models/${name}.glb`));
  const find = name => glb.find(r => r.file === `models/${name}.glb`);
  const tiers = batch.tiers.map(([h, l]) => compareTiers(find(h), find(l)));
  const runtime = [];
  for (const spec of batch.runtime) runtime.push(await auditRuntime(loadRuntime(root), spec));
  return {tool: 'spirit-assets/A01', schema: 1, glb, tiers, runtime};
}

const fmt = n => (typeof n === 'number' ? n.toLocaleString('en-US') : n ?? '—');
const mib = n => (n / 1048576).toFixed(2);

/** 中文摘要。只写结论和数字，完整明细在 JSON 里。 */
export function toMarkdown(report) {
  const L = [];
  L.push('# A01 灵宠模型审计报告', '');
  L.push('由 `node tools/spirit-assets/audit.mjs` 生成，勿手改。完整明细见同目录 `report.json`。', '');
  L.push('## 一、GLB 静态清单', '');
  L.push('|文件|MiB|三角面|顶点|绘制段|骨骼|内置动画|材质|顶点属性|扩展|缺项|', '|---|---:|---:|---:|---:|---:|---|---:|---|---|---:|');
  for (const r of report.glb) {
    L.push(`|${r.file.replace('models/', '')}|${mib(r.bytes)}|${fmt(r.totals.triangles)}|${fmt(r.totals.vertices)}|${r.totals.drawCalls}|${r.totals.bones}|` +
      `${r.animations.map(a => `${a.name} ${a.duration}s`).join('、') || '无'}|${r.totals.materials}|${Object.keys(r.attributeUse).join(' ')}|` +
      `${r.extensionsUsed.join(' ') || '—'}|${r.missing.length}|`);
  }
  L.push('', '## 二、九婴原档与轻档', '');
  L.push('|形态|体积减少|三角面减少|顶点减少|绘制段变化|骨骼差异|动画差异|材质差异|轻档新增缺项|', '|---|---:|---:|---:|---:|---|---|---|---|');
  for (const t of report.tiers) {
    const d = x => (x.onlyHeavy.length || x.onlyLite.length ? `原档独有 ${x.onlyHeavy.length} / 轻档独有 ${x.onlyLite.length}` : '一致');
    L.push(`|${t.heavy.replace(/^models\/jiuying-|-regalia1\.glb$/g, '')}|${t.reduction.bytesPct}%|${t.reduction.trianglesPct}%|${t.reduction.verticesPct}%|` +
      `${t.reduction.drawCallsDelta}|${d(t.bones)}|${d(t.animations)}|${d(t.materials)}|${t.newMissingInLite.length || '无'}|`);
  }
  L.push('', '## 三、运行时组装（网页脚本实际搭出来的模型）', '');
  L.push('|灵宠|形态|档|骨骼（无名）|蒙皮网格|普通网格|绘制段|三角面|自定义着色|待机动的节点|走路动的节点|动作读取的状态字段|',
    '|---|---|---|---:|---:|---:|---:|---:|---|---:|---:|---|');
  for (const r of report.runtime) {
    const custom = [...r.skinnedMeshes, ...r.meshes].some(m => m.materials.some(x => x.customShader));
    L.push(`|${r.pet}|${r.stage}|${r.compact ? '轻' : '原'}|${r.totals.bones}（${r.totals.unnamedBones}）|${r.totals.skinnedMeshes}|${r.totals.meshes}|` +
      `${r.totals.drawCalls}|${fmt(r.totals.triangles)}|${custom ? '是' : '否'}|${r.motion.idle.animatedCount}|${r.motion.walk.animatedCount}|` +
      `${r.motion.idle.stateKeys.join(' ')}|`);
  }
  L.push('', '## 四、缺项', '');
  for (const r of report.glb) if (r.missing.length) L.push(`- **${r.file}**：${r.missing.join('；')}`);
  for (const r of report.runtime) if (r.missing.length) L.push(`- **运行时 ${r.pet} ${r.stage}${r.compact ? ' 轻档' : ''}**：${r.missing.join('；')}`);
  L.push('', '## 五、对 Unity 迁移的含义', '');
  const unlit = report.glb.filter(r => r.extensionsUsed.includes('KHR_materials_unlit')).map(r => r.file.replace('models/', ''));
  const noAnim = report.glb.filter(r => !r.animations.length).map(r => r.file.replace('models/', ''));
  const noSkin = report.glb.filter(r => !r.skins.length).map(r => r.file.replace('models/', ''));
  const unnamed = report.runtime.filter(r => r.totals.unnamedBones).map(r => `${r.pet} ${r.stage}（${r.totals.unnamedBones} 根）`);
  L.push(`- 内置动画为空、动作全靠网页脚本：${noAnim.join('、') || '无'}。这些需要把脚本里的程序动作烘焙成动画片段，或在 Unity 里用同样的状态字段重写驱动。`);
  L.push(`- GLB 没有骨骼、运行时现场补骨：${noSkin.join('、') || '无'}。运行时骨骼中无名的：${unnamed.join('、') || '无'}。导出前要先命名并固定权重。`);
  L.push(`- 使用 KHR_materials_unlit：${unlit.join('、') || '无'}。导入器需支持该扩展，且网页端实际又换成了自定义着色器。`);
  L.push('- 三只灵宠在网页端都改写了着色（onBeforeCompile 或 ShaderMaterial），直接导入只能拿到基础材质，外观要在 URP 里另做。');
  L.push('', '运行时动作只在 Node 里按 30 fps 跑 3 秒，判断哪些节点在动；不核对画面，贴图只做占位解码。');
  return L.join('\n') + '\n';
}

async function main() {
  const args = process.argv.slice(2);
  const here = dirname(fileURLToPath(import.meta.url));
  const outIndex = args.indexOf('--out');
  const out = outIndex >= 0 ? args[outIndex + 1] : join(here, 'reports');
  const report = await runAudit();
  const json = JSON.stringify(report, null, 1) + '\n', md = toMarkdown(report);
  if (args.includes('--check')) {
    const same = existsSync(join(out, 'report.json')) && readFileSync(join(out, 'report.json'), 'utf8').replace(/\r\n/g, '\n') === json &&
      readFileSync(join(out, 'report.md'), 'utf8').replace(/\r\n/g, '\n') === md;
    if (!same) { console.error('模型审计报告与当前模型不一致，请重新运行 node tools/spirit-assets/audit.mjs'); process.exit(1); }
    console.log('模型审计报告与当前模型一致');
    return;
  }
  mkdirSync(out, {recursive: true});
  writeFileSync(join(out, 'report.json'), json);
  writeFileSync(join(out, 'report.md'), md);
  console.log(`已写入 ${join(out, 'report.json')} 和 report.md：${report.glb.length} 份 GLB，${report.runtime.length} 个运行时样本`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
