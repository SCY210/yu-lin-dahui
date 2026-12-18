# A01 灵宠模型审计工具

**状态：首版可用**（Claude Code，分支 `feature/spirit-asset-audit`，见 #189）

只读 `public/lingchong/` 的公开模型，输出 Unity 迁移前需要的模型清单。不修改游戏原模型，不写入 Unity 工程，不提交新素材，不联网。

## 用法

```sh
node tools/spirit-assets/audit.mjs            # 重新生成 reports/report.json 和 reports/report.md
node tools/spirit-assets/audit.mjs --check    # 只核对已提交报告是否和当前模型一致，不写文件
node tools/spirit-assets/audit.mjs --out 目录  # 写到别处
node --test tools/spirit-assets/test/audit.test.mjs
```

需要 Node 22 以上，没有额外依赖。完整批次在普通桌面机上几秒内跑完。

## 两层报告

1. **GLB 静态清单**（`glb.mjs`）：直接解析 GLB 二进制，不经过 Three.js。列出骨骼名、skin 和使用它的节点、内置动画（名称、时长、通道类型、目标节点）、材质（透明模式、双面、颜色、贴图槽、扩展）、每段网格的顶点属性与三角面、顶点色格式、形态键、图片大小、扩展。同时列出缺项：没有法线、没有材质、带 JOINTS_0 却没绑 skin、skin 缺逆绑定矩阵、动画指向不存在的节点、数据越界、外部图片等。
2. **运行时组装**（`runtime.mjs`）：在 Node 的隔离 vm 里运行网页端的 `three.min.js`、`kit.js`、`glb-pets.js`、`regalia.js` 和灵宠脚本，拿到网页实际搭出的模型。列出运行时骨骼（含现场补建的无名骨）、蒙皮网格及其骨骼数、普通网格、材质类型与是否改写着色、对外挂点（head、mouth、hand 等）和标定数值（模型高度、落脚范围等）。再按 30 fps 跑 3 秒待机和 3 秒走路，记录哪些节点在动，以及动作读取了状态里的哪些字段。`Math.random` 固定种子，结果可重复。

九婴另做原档和轻档对照：体积、三角面、顶点减少比例，以及骨骼、动画、材质、网格、顶点属性是否一致。

## 首批范围

| 对象 | 来源 |
|---|---|
| 星穗灵鹿（对照样本） | `models/star-deer.glb` + `pets/starDeer.js` |
| 九婴三阶 × 原档/轻档 | `models/jiuying-*-regalia1[-lite].glb` + `regalia.js` |
| 绯月九尾三阶 | `models/feiyue-*.glb` + `pets/feiyue.js`（运行时补建尾链骨骼） |

加新灵宠：在 `audit.mjs` 的 `BATCH` 里补文件名和运行时样本；若脚本不在 `runtime.mjs` 的 `PETS` 列表中，一并补上。

## 已知限制

- 运行时动作只判断节点有没有动，不核对画面；贴图只做占位解码，真实外观要在浏览器或 Unity 里看。
- 走路样本只给了 `walkSpeed: 1`，其他状态（抚摸、睡觉、出招）的动作未逐一触发。
- 「挂点不在模型树里」可能是脚本故意留的占位（如星穗灵鹿的 jaw），报告只陈述事实，需人工判断。
- 测试未接入 `npm test`，由整合人决定是否接入。
