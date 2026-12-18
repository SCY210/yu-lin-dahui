# 08 ｜平台顺序与分发

优先沿用独立 Web 入口，保留羽林大会跳转与原账号。Windows 测试环境测试与 Android 实测先行，Apple 先免装，确认玩家安装意愿后再安排商店。独立游戏站域名待定，不改变原站和备用 Sites 访问策略。价格按规划折算 1 USD = 0.90 EUR，未含税，详见 [14](14_Cost_Estimation.md)。

|交付|玩家操作与门槛|构建、验证与费用|优先级|
|---|---|---|---|
|Windows x64|下载、验签、解压运行，陌生发布者可能需处理系统提示|可用 Mono 先打样，平台分发费 $0 / €0；正式签名证书另询，后试 IL2CPP|首批|
|Android 内测 APK|下载签名包、允许该来源安装，后续同签名升级|Hub 补 Android 模块，ARM64 IL2CPP，测触控、后台、低内存、热降频；有限测试可 $0 / €0|首批|
|Google Play|商店安装和升级，门槛低|AAB + 上传密钥，开发者注册 $25 / €22.50 一次；验证身份及设备|确认采用后|
|Web 轻端|打开链接或加到主屏，iPhone 和 Mac 均可|保留当前同源模式过渡，按需载入、图鉴静态回退，无商店费|持续支持|
|Unity Web|打开链接，首次加载与峰值内存风险更高|需 Web 模块，包、压缩、缓存隔离及平台适配；无额外引擎费|只作对照|
|iOS TestFlight / App Store|测试需 TestFlight，正式走商店|Windows 生成 Xcode 工程，Mac 构建签名或 Unity 云构建。Apple $99 / €89.10 每年，构建另计|后置|
|macOS 客户端|Mac 用户先 Web；原生需下载或商店|Windows 可准备内容与选装 Mac 支持，最终在 Mac 做签名、公证、真机验证。可复用 Apple 开发者会员|确认需求再开|

## Windows 和 Android

- Windows 用 Development Build 查异常，发行版独立测 FPS 与冷启动，封装整个 Player 目录（含 Data、UnityPlayer 和依赖），在干净标准账号上测试路径、无管理员权限、升级后缓存。先 Mono，若 AOT 验证或平台一致性有价值再补 IL2CPP、MSVC、Windows SDK。[Unity 6.7 系统要求](https://docs.unity.com/en-us/engine/6000.7/manual/get-started/install-and-upgrade/getting-started-installing-unity/system-requirements)。
- Android 固定包名、签名归属、递增 versionCode 和测试/正式渠道。开发调试签名与正式签名不混用，离线保存恢复密钥，上传密钥与应用签名分别管理。若准备让 APK 原地升 Play 版，预先规划同签名或明确使用不同包名和重登录。测试包→内测轨→封闭轨→分批发布。当前普通手机新应用及更新看 [Play 目标 API](https://developer.android.com/google/play/requirements/target-sdk) 至少 36，送审前重查。参阅 [AAB](https://developer.android.com/guide/app-bundle)、[签名](https://developer.android.com/studio/publish/app-signing)。
- [站外 Android 身份验证](https://developer.android.com/developer-verification) 正分区实施，2026-09-30 首批为巴西、印尼、新加坡、泰国，此后扩展，按玩家所在地复查。免费[有限分发](https://developer.android.com/developer-verification/guides/limited-distribution)的 20 台要用户明确授权，20–30 人不能假定都够。公开站外分发需另核开发者注册和包名验证。避免劝玩家关闭系统安全保护。
- [Play 注册及费用](https://support.google.com/googleplay/android-developer/answer/6112435) 与 [新个人账号测试要求](https://support.google.com/googleplay/android-developer/answer/14151465) 分开。2023-11-13 后新建个人账号进正式发布前，至少 12 人连续加入封测 14 天并申请生产访问。内测 APK、首个 AAB 和正式上架是三个日期。准备隐私链接、数据安全表、年龄分级、受限登录的审核测试账号、素材与支持渠道，严禁提交真实生产凭据。

## iPhone、Mac 与 Web 兼容

Unity 6.7 [浏览器表](https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/webgl/intro/browsercompatibility)列出 iOS Safari 15+，要求 WebGL 2、WebAssembly 等能力，且指出 Safari iframe 中 IndexedDB 的限制。**支持列表不能证明本游戏能在该手机稳定运行。** 探针首先顶层打开，避开 iframe 和第三方会话依赖，显式测首包解压、后台切换、音频手势、安全区、虚拟键盘、横屏失败时的手动布局、弱网重试和缓存驱逐。Safari 桌面与 iOS 分开验收。Unity 的[连续堆、资源解包和 GC 约束](https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/webgl/develop/memory)意味着不能用理论堆上限代替实机预算。按包设置正确 MIME 和 Content-Encoding，缓存带哈希的 .wasm、.data 等，HTML 及时更新。用 [Web 网络接口](https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/webgl/develop/networking)，跨源必须核对 CORS、凭据和 WS 桥接，不能假设桌面 Socket 直接可用。

[Unity iOS 环境](https://docs.unity3d.com/6000.7/Documentation/Manual/ios-environment-setup.html)需要 iOS 支持及 Xcode 或 Unity Build Automation。路线一为本地 Editor 导出工程，私有 macOS runner 固定 Xcode 和依赖，仅处理归档、签名、上传，不在任意 runner 共享 Personal 凭据。路线二为官方云构建，先核 6000.7.1f1、Xcode 镜像、授权源代码可见范围及额度。Xcode 云机不能替代 iPhone 实机，深查 WebKit 和 Metal 仍应安排可接入的 Mac。按 [Apple 最低 SDK](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/) 自 2026-04-28 至少 Xcode 26 + 相应 26 SDK，未来送审以届时要求为准。

注册 [Apple Developer Program](https://developer.apple.com/programs)，建 Bundle ID、签名证书、配置文件、App Store Connect 记录。签名材料进私有安全变量，临时钥匙串随作业隔离。归档、验证并上传，先内部测试，再 [TestFlight 外部测试](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)（首个外测构建按 Beta 审核，最多 10,000 名外部测试者、每个构建可用 90 天）。通过后补齐隐私、截图、出口声明和审核说明，再提交正式审核与分阶段放量。若引入付费虚拟币、抽取或外部购买，按市场复审 [Apple 审核指南](https://developer.apple.com/app-store/review/guidelines/) 和 [Play 支付规则](https://support.google.com/googleplay/android-developer/answer/9858738)，当前未假设有真金交易。Mac 独立分发另做 [Developer ID 与公证](https://developer.apple.com/developer-id/)。

## 更新、失败和回退

1. 平台可执行包走签名发布。Windows 初期提示下载新版并保留上版目录，量大再做签名启动器与原子切换。Android APK 需用户确认，商店版走平台更新，iOS 同理。禁止把新代码伪装成远端资源。
2. 内容目录包含 platform、buildRange、contentVersion、依赖、散列、字节与签名。按玩法/角色族分包，首包至少带可用占位和登录界面。先估算剩余空间、断点重试到临时目录、验证签名及散列，成功再替换指针。保留上次有效清单和包，改一只角色不要求重下全库。
3. 后端维护最低读取/写入版本、兼容窗口；热点修复可停掉新写入、切回旧资源或原 Web。已安装的商店包无法立即召回，要提供服务侧兼容与向前修复。新域名保留独立入口，禁改 Sites 或公开私有主题。
