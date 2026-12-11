# 谱尼模型转换

来源为流火夜（`lhy1999_2514982`）发布的[谱尼手办模型](https://forum.makeronline.com/en/model/%E3%80%90%E8%B5%9B%E5%B0%94%E5%8F%B7%E3%80%91%E8%B0%B1%E5%B0%BC%E6%89%8B%E5%8A%9E%E6%A8%A1%E5%9E%8B/342430.html)，模型页标注 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。作者说明该模型以周年手办为参照，经过 AI 辅助建模和手动分件。这里保留作者本体网格，不声称是官方游戏模型；角色权利仍归原权利人。

从作者页面正常下载 `普尼.3mf`，转换脚本先校验 SHA-256。原件含打印项目设置，不提交原件中的本地路径；公开产物、署名、来源及加工信息保存在 `public/lingchong/models/puni-source.json`。

```powershell
python -m pip install -r scripts/puni-model/requirements.txt
python scripts/puni-model/convert.py '原件路径/普尼.3mf'
npm install --no-save --prefix .test-output/render-tools playwright@1.58.2
node scripts/puni-model/render.mjs
node tests/puni-model.mjs
```

渲染脚本只启动本地素材服务器，以实际 Three.js 模型生成三张透明 WebP 图标及忽略目录中的预览。Windows 默认使用已安装的 Chrome；其他环境可通过 `CHROME_PATH` 指定可执行文件，或使用 Playwright 已安装的 Chromium。

转换保留作者本体、圆环和封印牌，移除摆件底座和支撑杆；本体减到 30000 三角面，将平切尾端收尖，六触角向上舒展并减薄。按用户参考调成鎏金圣光材质，加入九关节加权蒙皮，驱动点头、触角、尾部、闭眼、喂食和接球锚点。原封印牌分件适配成七道浮印，施放封印时对应浮印亮起。用户参考原图不进入仓库。

运行时在各实例上保留原本体的中央雕刻面与骨骼，裁去粗触角、针状尾端和短冠，增加带亮边、脉络和弧面的三维叶翼：幼崽六翼抱拢成芽；成年横向展翼，长出两片卷纹垂叶；化形形成上扬的修长叶翼、四片卷纹垂叶、高耸双螺旋冠与背后圣光弧。新网格附着原骨架，继续响应点头、展翼、尾部和战斗动作；实例几何和材质独立释放。GLB 原件与来源校验值不变。这是站内成长造型，不虚构官方进化。

预览可以不重写图标，三阶段对照图使用相同相机距离，单独大图按可见主体取景：

```powershell
node scripts/puni-model/render.mjs --preview-only --preview-dir=.test-output/puni-stage-shapes
```
