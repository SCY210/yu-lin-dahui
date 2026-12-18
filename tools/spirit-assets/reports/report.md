# A01 灵宠模型审计报告

由 `node tools/spirit-assets/audit.mjs` 生成，勿手改。完整明细见同目录 `report.json`。

## 一、GLB 静态清单

|文件|MiB|三角面|顶点|绘制段|骨骼|内置动画|材质|顶点属性|扩展|缺项|
|---|---:|---:|---:|---:|---:|---|---:|---|---|---:|
|star-deer.glb|0.88|28,504|19,130|4|36|Idle 5.2s、Walk 1.94s|4|COLOR_0 JOINTS_0 NORMAL POSITION WEIGHTS_0|—|0|
|jiuying-baby-regalia1.glb|4.09|144,840|75,124|8|37|无|8|COLOR_0 JOINTS_0 NORMAL POSITION TEXCOORD_0 TEXCOORD_1 WEIGHTS_0|KHR_materials_unlit|1|
|jiuying-baby-regalia1-lite.glb|1.20|41,306|22,273|8|37|无|8|COLOR_0 JOINTS_0 NORMAL POSITION TEXCOORD_0 TEXCOORD_1 WEIGHTS_0|KHR_materials_unlit|1|
|jiuying-adult-regalia1.glb|9.90|318,230|166,508|9|65|无|9|COLOR_0 JOINTS_0 NORMAL POSITION TEXCOORD_0 TEXCOORD_1 WEIGHTS_0|KHR_materials_unlit|1|
|jiuying-adult-regalia1-lite.glb|2.68|91,876|50,109|9|65|无|9|COLOR_0 JOINTS_0 NORMAL POSITION TEXCOORD_0 TEXCOORD_1 WEIGHTS_0|KHR_materials_unlit|1|
|jiuying-ascend-regalia1.glb|15.02|472,050|247,630|9|94|无|9|COLOR_0 JOINTS_0 NORMAL POSITION TEXCOORD_0 TEXCOORD_1 WEIGHTS_0|KHR_materials_unlit|1|
|jiuying-ascend-regalia1-lite.glb|3.83|132,662|72,695|9|94|无|9|COLOR_0 JOINTS_0 NORMAL POSITION TEXCOORD_0 TEXCOORD_1 WEIGHTS_0|KHR_materials_unlit|1|
|feiyue-baby.glb|9.40|297,376|170,768|24|0|Bloom 2.8s、Gaze 2.4s、Idle 5s|10|COLOR_0 NORMAL POSITION TEXCOORD_0|—|1|
|feiyue-adult.glb|6.10|232,078|122,940|14|0|Bloom 2.8s、Gaze 2.4s、Idle 5s|6|COLOR_0 NORMAL POSITION TEXCOORD_0|—|1|
|feiyue-ascend.glb|9.94|384,876|202,716|27|0|Bloom 2.8s、Gaze 2.4s、Idle 5s|6|COLOR_0 NORMAL POSITION TEXCOORD_0|—|1|

## 二、九婴原档与轻档

|形态|体积减少|三角面减少|顶点减少|绘制段变化|骨骼差异|动画差异|材质差异|轻档新增缺项|
|---|---:|---:|---:|---:|---|---|---|---|
|baby|70.7%|71.5%|70.4%|0|一致|一致|一致|无|
|adult|72.9%|71.1%|69.9%|0|一致|一致|一致|无|
|ascend|74.5%|71.9%|70.6%|0|一致|一致|一致|无|

## 三、运行时组装（网页脚本实际搭出来的模型）

|灵宠|形态|档|骨骼（无名）|蒙皮网格|普通网格|绘制段|三角面|自定义着色|待机动的节点|走路动的节点|动作读取的状态字段|
|---|---|---|---:|---:|---:|---:|---:|---|---:|---:|---|
|starDeer|baby|原|36（0）|4|0|4|28,504|是|21|35|act sleep walkSpeed|
|starDeer|adult|原|36（0）|4|0|4|28,504|是|21|35|act sleep walkSpeed|
|starDeer|ascend|原|36（0）|4|0|4|28,504|是|21|35|act sleep walkSpeed|
|feiyue|baby|原|19（7）|4|20|24|315,856|是|22|35|act held hop looking pet sleep walkSpeed|
|feiyue|adult|原|27（15）|6|8|14|232,078|是|20|36|act held hop looking pet sleep walkSpeed|
|feiyue|ascend|原|51（39）|16|11|27|401,884|是|44|60|act held hop looking pet sleep walkSpeed|
|jiuying|baby|原|37（0）|8|0|8|144,840|是|28|29|act held pet phase sleep walkSpeed|
|jiuying|baby|轻|37（0）|8|0|8|41,306|是|28|29|act held pet phase sleep walkSpeed|
|jiuying|adult|原|65（0）|9|0|9|318,230|是|50|51|act held pet phase sleep walkSpeed|
|jiuying|adult|轻|65（0）|9|0|9|91,876|是|50|51|act held pet phase sleep walkSpeed|
|jiuying|ascend|原|94（0）|9|0|9|472,050|是|73|74|act held pet phase sleep walkSpeed|
|jiuying|ascend|轻|94（0）|9|0|9|132,662|是|73|74|act held pet phase sleep walkSpeed|

## 四、缺项

- **models/jiuying-baby-regalia1.glb**：没有内置动画（动作需由运行时脚本驱动）
- **models/jiuying-baby-regalia1-lite.glb**：没有内置动画（动作需由运行时脚本驱动）
- **models/jiuying-adult-regalia1.glb**：没有内置动画（动作需由运行时脚本驱动）
- **models/jiuying-adult-regalia1-lite.glb**：没有内置动画（动作需由运行时脚本驱动）
- **models/jiuying-ascend-regalia1.glb**：没有内置动画（动作需由运行时脚本驱动）
- **models/jiuying-ascend-regalia1-lite.glb**：没有内置动画（动作需由运行时脚本驱动）
- **models/feiyue-baby.glb**：没有 skin（骨骼需由运行时脚本补建）
- **models/feiyue-adult.glb**：没有 skin（骨骼需由运行时脚本补建）
- **models/feiyue-ascend.glb**：没有 skin（骨骼需由运行时脚本补建）
- **运行时 starDeer baby**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 jaw 不在模型树里
- **运行时 starDeer adult**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 jaw 不在模型树里
- **运行时 starDeer ascend**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 jaw 不在模型树里
- **运行时 feiyue baby**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；有 7 根运行时生成的无名骨骼，导出前需命名
- **运行时 feiyue adult**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；有 15 根运行时生成的无名骨骼，导出前需命名
- **运行时 feiyue ascend**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；有 39 根运行时生成的无名骨骼，导出前需命名
- **运行时 jiuying baby**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 eyes 不在模型树里
- **运行时 jiuying baby 轻档**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 eyes 不在模型树里
- **运行时 jiuying adult**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 eyes 不在模型树里
- **运行时 jiuying adult 轻档**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 eyes 不在模型树里
- **运行时 jiuying ascend**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 eyes 不在模型树里
- **运行时 jiuying ascend 轻档**：使用自定义着色（onBeforeCompile 或 ShaderMaterial），Unity 需重写着色器；挂点 eyes 不在模型树里

## 五、对 Unity 迁移的含义

- 内置动画为空、动作全靠网页脚本：jiuying-baby-regalia1.glb、jiuying-baby-regalia1-lite.glb、jiuying-adult-regalia1.glb、jiuying-adult-regalia1-lite.glb、jiuying-ascend-regalia1.glb、jiuying-ascend-regalia1-lite.glb。这些需要把脚本里的程序动作烘焙成动画片段，或在 Unity 里用同样的状态字段重写驱动。
- GLB 没有骨骼、运行时现场补骨：feiyue-baby.glb、feiyue-adult.glb、feiyue-ascend.glb。运行时骨骼中无名的：feiyue baby（7 根）、feiyue adult（15 根）、feiyue ascend（39 根）。导出前要先命名并固定权重。
- 使用 KHR_materials_unlit：jiuying-baby-regalia1.glb、jiuying-baby-regalia1-lite.glb、jiuying-adult-regalia1.glb、jiuying-adult-regalia1-lite.glb、jiuying-ascend-regalia1.glb、jiuying-ascend-regalia1-lite.glb。导入器需支持该扩展，且网页端实际又换成了自定义着色器。
- 三只灵宠在网页端都改写了着色（onBeforeCompile 或 ShaderMaterial），直接导入只能拿到基础材质，外观要在 URP 里另做。

运行时动作只在 Node 里按 30 fps 跑 3 秒，判断哪些节点在动；不核对画面，贴图只做占位解码。
