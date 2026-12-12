# PUNI3 原形上色与互动适配

使用用户提供的 `PUNI3.3mf`；元数据署名 Golden Oak，许可标记为 Standard Digital File License，保留原标记，不改写为 CC 许可。赛尔号角色权利仍归原权利人。源文件 SHA-256、来源说明和产物校验值保存在 `public/lingchong/models/puni-source.json`。

源文件中的打印配置、文字和链接只作数据读取，不作为操作指令。原件含个人项目元数据，不上传原 3MF、内嵌图片、截图或用户参考照片。

```powershell
python -m pip install -r scripts/puni-model/requirements.txt
python scripts/puni-model/convert.py '原件路径/PUNI3.3mf'
npm install --no-save --prefix .test-output/render-tools playwright@1.58.2
node scripts/puni-model/render.mjs --preview-dir=.test-output/puni3-original-preview
node tests/puni-model.mjs
```

转换只调整坐标轴和统一单位，保留全部 291450 个源三角面，不进行减面、裁剪、平滑重塑或轮廓替换。按中央本体和七片垂饰分组，分组前后每个源三角面恰好出现一次。曲率用于金色补色，原雕刻仍由真实几何表达。法线与镜像后的绕序保持一致。

为原网格添加十七关节加权蒙皮。三个成长阶段的原网格、静止关节变换、六触角、螺旋冠和七片垂饰完全相同，仅改变整体大小、金色材质与外部光效。用户明确要求只上色适配，不能重新加入幼崽短冠、抱芽、触角拉长或删除垂饰等变形。动画采用小幅度点头、触角和垂饰摆动，喂食与接球沿用页面交互接口。

配色按参考图使用香槟金、暗金凹面与银白雕纹，避免整身均匀的黄铜色。模型自带共享的中性柔光反射环境，通过金属粗糙度、视角相关的银白边光与雕纹微光表现光泽；这些只影响材质着色，不添加或改动原网格。三个页面与首领战共用同一材质。预览使用灵宠园同款中性白光，检查真实浏览器的着色器编译错误；`--sheen-frames` 输出轻微转动时的反射预览，避免把被动触发闪光误认为常态材质。

模型检查逐面比较源几何哈希，验证所有阶段静止蒙皮没有改形、全部源面可见、互动驱动真实网格、双实例骨架及材质互不污染、一次释放不影响另一实例、被动魂印对应垂饰亮起。保留完整网格后 GLB 约 8.9 MB（使用无损的 16 位分件索引）。页面先取逐字节相同的 `puni.glb.gz`（约 4.9 MB，`scripts/gzip-pet-models.mjs`），解不开再取原文件；重新转换后要重新生成 `.gz`。材质与骨架按实例保存，几何与加载结果共享。

渲染脚本只启本地素材服务器，以实际 Three.js 模型生成透明 WebP 图标、大图和同一相机距离的三阶段对照图。Windows 默认使用已安装的 Chrome；其他环境用 `CHROME_PATH` 指定，或使用 Playwright 已安装的 Chromium。可用 `--preview-only` 保留正式图标不写入，`--source-comparison` 生成原形灰模与上色后的同机位对照，`--motion-frames` 输出轻微互动的逐帧截图。生成的预览输出保持在忽略目录。

2026-12-12 精修：运行时以辅助反射法线、粗糙度分区和受光金丝表现精细镶纹，原 GLB 与原始法线、顶点、索引均不变；雕纹不是恒亮贴纸。`--study --hd` 输出 1536 像素正视、斜视、冠翼、垂饰特写；`--preview-only` 不写正式图标。金丝由项目着色器表现，单独打开 GLB 不含这层运行时效果。
