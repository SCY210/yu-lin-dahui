# 沧海应龙 · 玄霄

本目录存放三阶建模、GLB 成品和离线技能草案。与[震苍](../zhencang/README.md)一起试招时才在内存中加入两只灵宠，不写入正式图鉴、奖池或存档。

## 三阶模型

| 形态 | 精细版 | 轻量版 |
|---|---|---|
| 幼崽 | [下载模型](glb/baby.glb) | [下载轻量模型](glb/baby-lite.glb) |
| 成年 | [下载模型](glb/adult.glb) | [下载轻量模型](glb/adult-lite.glb) |
| 化形 | [下载模型](glb/ascend.glb) | [下载轻量模型](glb/ascend-lite.glb) |

[建模入口](model/build.mjs)会生成带骨架和七段动作的自包含模型。化形的[八川潮轮](model/tidewheel.mjs)带有八组卦爻、双圈镂金边和八枚青玉。只关闭柔光层 `WheelGlow` 时，阵体与卦爻仍可见。

## 离线技能

[技能源码](skills/design.ts)包含玄霄和震苍共同对战时的结算逻辑。震苍的独立版仍保存在[原目录](../zhencang/skills/design.ts)。

| 招式 | 开放形态 | 作用 |
|---|---|---|
| 点水 | 幼崽 | 命中积一珠，已有三珠时耗三珠增伤 |
| 沧溟引 | 幼崽 | 水系进攻，积三珠 |
| 回澜翼 | 成年 | 风系进攻，有两珠时耗珠回血并护住下一击 |
| 天河倒悬 | 化形 | 收回全部潮珠，满八珠时无视部分防御 |

化形受直击时积珠，前两段有效直击减伤。双方均化形时，震苍累计收满六枚风雷印或先用进攻秘术，会触发一次断堤之誓。玄霄截下该招，得到四珠并回复最大气血的 20%。同一局不会再次触发。

## 本地复核

在此分支的仓库根目录安装好项目开发依赖后执行。建模脚本只使用 Node 内置模块，技能脚本由 esbuild 在内存中加载本分支的斗法规则。新文件都放在被忽略的 `.test-output/xuanxiao` 目录。

```sh
node examples/xuanxiao/skills/build.cjs proof
node .test-output/xuanxiao/proof.cjs
node examples/xuanxiao/skills/build.cjs play
node examples/xuanxiao/skills/build.cjs rivals
node examples/xuanxiao/skills/build.cjs rank
cd .test-output/xuanxiao
node rivals.cjs 4000 741013 duels
node rank.cjs 320 318000 regular
node ../../examples/xuanxiao/model/build.mjs all --animate --final
node ../../examples/xuanxiao/model/build.mjs all --lite --animate --final
```

用浏览器打开输出目录内的 `play.html`，可切换操控方和宿敌被动。模板不附带原画和视频。常规榜按其余常规对手的平均胜率计算，定向专属谱尼单列。
