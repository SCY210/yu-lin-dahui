# A1 网页斗法性能对照（隔离环境）

**基线**：公开发布提交 `ffc8e8294a03315f80060b976a15b629f99a7b0c`；arena Git blob `80c3dfae8ea589a656b1521014b3a306ff48a5cd`，motion Git blob `ddd1ea5db3743b6f118914af55bb32370d8e8a77`。测试期间未修改游戏代码或部署。两个化形以原舞台加载，同场同序列：九尾焚月、九首齐吐、踏花无痕、寒渊吐息。消息是固定的演出输入，不是线上战斗或胜率测试。

**四格**：九婴原档 / 已有轻档 × 活跃目标 30 / 60 FPS。九尾资产、舞台、渲染像素和本地 HTTP 条件在同一设备档下固定。仅隔离测试的 HTML 开关和计时探针不同；四组都把静止转低帧的条件从帧数换成 1 秒，保留原桌面 12 / 触屏 10 的低档率。监测首帧（WebGL 完成提交，不等于屏幕显示）、舞台 ready、动效段绘制提交间隔、画前 rAF、提交函数耗时、三角面/调用和同页重新打开。冷启动每格用新的浏览器上下文；暖启动移除再重建 iframe、沿用该上下文。资源字节基于 iframe 的 Resource Timing 子资源；不含顶层及 iframe HTML，HTTP 头只计入 transferSize；普通 JS 由本地端未压缩提供，模型走生产同类的 `.glb.gz` 加载。不是线上 CDN 带宽、真实 GPU 帧时、服务器 CPU、应用整体导航、耗电或真机成绩。

**复跑**：使用 Node.js 22+、Python 3、本地 Chromium 和 Playwright；在另一个目录检出上述发布提交，勿使用本规划分支的 `public` 目录。进入本目录后运行：`A1_PUBLIC=/path/to/public A1_PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs A1_CHROMIUM=/path/to/chromium A1_OUT=./results A1_ROUNDS=3 A1_PROFILES=desktop node a1-bench.mjs`。在相同性能环境串行跑，别和其他渲染进程并跑。脚本默认用 SwiftShader；要测硬件请在隔离设备使用正确图形参数并另标。 `python3 summarize.py ./results` 生成每格各轮中位数。单轮值和事件时间戳在 raw JSON 中。

**真机门槛**：同素材同像素同质量，记真实 rAF 节奏；固定 60/120 Hz 才对照 18.5 ms P95 门槛，90 Hz 单报。先安卓和 iPhone 各做冷热启动、后台恢复及连续切换，另做热机复测，再决定是否默认启用 60；Unity 另跑同事件、同质量。

调度模拟：`A1_PUBLIC=/path/to/public node scheduler-check.mjs`。结果见 [RESULTS.md](RESULTS.md)。硬件短测见上级[第 16 章](../16_高性能重构与工期修正.md)，两者设备与分辨率不同，不直接比较帧率。
