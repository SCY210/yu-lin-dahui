# 10 ｜开发环境和工具选择

建议先在独立的 Windows 开发环境中验证 Windows、Android 和轻 Web。锁定编辑器、包和构建模块版本，用一个编辑器串行集成，开发工具不连接生产服务。操作系统、GPU、手机设备和许可状态均由实施人员在本地核实。

## 版本和许可证核查

以 [Unity 2026-12-09 的 6.7 LTS 公告](https://unity.com/blog/unity-6.7-lts-is-now-available) 确认最新稳定 LTS 产品线，官方称提供两年常规修复。以 6000.7.1f1 为候选补丁，实施时核对官方版本。正式启动前对照[发行存档](https://unity.com/releases/editor/archive)和已知问题，另开验证副本再换补丁，不跨到预览版。Blender 5.3 对应 [11 月 10 日的稳定发布](https://www.blender.org/releases/5-3/)，先不换版本。

- [Unity 编辑器条款第 1、2 节](https://unity.com/legal/editor-terms-of-service/software) 按每个使用日往前 12 个月核算 Total Finances，Personal 上限 $200,000（约 €180,000，资格以美元原条款为准）。自营个人按与软件使用有关的金额，企业为总营收和融资，代客看客户资金/收入，非营利等看整体预算。达到临界点需复核，超过立即升级，原型也在范围内，不得混用不相容档位。符合条件可商业发布 Unity 6 游戏，依当前条款无按安装量收费或引擎分成。资格、素材再分发权、商店分成分别核对，未核实用户财务。
- [Unity 服务条款第 26 节 和自动化限制](https://unity.com/legal/terms-of-service) 指定 Authorized Agentic Access，Agent 操作 Unity 走官方 CLI 或明确获准接口，遵守认证、范围和限速。编辑器条款第 2.8 节 每席同一时间一台电脑、通常最多三个并发 Editor 实例；第 2.5 节 的 Unity Build Server 不能配 Personal。**多 Agent 不是多席，也没有无限云构建授权。** 本项目建议一台一实例，一个项目一把锁。
- [官方 AI 专页](https://unity.com/features/ai)和[CLI 迁移文档](https://docs.unity.com/en-us/unity-cli/replace-mcp-server-unity-cli)明确区分 CLI/MCP 与付费助手。CLI、CLI 自带 MCP 和官方插件目前免费，未设 MCP 连接数上限，旧编辑器内 MCP 已弃用。[总价目表](https://unity.com/products)仍有旧 AI 并发/订阅列，不把它套到新 CLI MCP，也不推断其他服务免费。Personal 内置助手试用后 $10 / €9 每月，非必需。Codex 额度独立。第三方桥接不因开源就有授权。

## 软件清单

可操作性指经授权后的工具接口。按项目兼容性选择稳定版，版本示例和磁盘空间需要在实施时复核。

|工具及来源|建议版本|操作边界|
|---|---|---|
|[Unity Hub](https://unity.com/download)|4.x|人工登录，确认模块许可与路径。|
|[Unity Editor](https://unity.com/releases/editor/archive)|6.7 LTS|锁定工程版本和包锁，用户处理授权。|
|[Personal](https://unity.com/products/unity-personal)|核验当期资格|按实际主体、财务和席位复核。|
|[Android Build Support](https://docs.unity3d.com/6000.7/Documentation/Manual/android-sdksetup.html)|随 Editor 补丁匹配|选 Android 目标后安装，人工接受许可并接入真机。|
|[SDK](https://developer.android.com/studio)|使用 Hub 对应工具链|USB 调试需设备授权，正式上架前复核目标 API。|
|[NDK](https://developer.android.com/ndk)|使用 Hub 对应版本|Android IL2CPP 构建需要。|
|[OpenJDK](https://openjdk.org/)|使用 Hub 对应版本|避免依赖全局 Java。|
|[Web Build Support](https://unity.com/download)|随 Editor 补丁匹配|用于 Web 对照试验，需真 Safari 核验。|
|[Windows IL2CPP](https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/windows/requirements-and-compatibility)|按需添加|准备 C++ 编译工具和 Windows SDK。|
|[Visual Studio](https://visualstudio.microsoft.com/vs/community/)|2022 或兼容版|按许可选择版本，需要时补 C++ 工具。|
|[VS Code](https://code.visualstudio.com/)|稳定版|可选用，单独复核扩展许可。|
|[Git](https://git-scm.com/downloads)、[Git LFS](https://git-lfs.com/)|稳定版|二进制资产需权属确认、LFS 配额和锁定机制。|
|[Blender](https://www.blender.org/download/)|5.3|后台脚本结合人工验收。|
|[Python](https://www.python.org/downloads/)、[uv](https://docs.astral.sh/uv/)|先用 Blender 内置版本|有独立管线需求再配置外部环境。|
|[Node](https://nodejs.org/en/download)|按 .node-version|保持集成测试与开发环境一致。|
|[Rigify](https://docs.blender.org/manual/en/latest/addons/rigging/rigify/index.html)|与 Blender 匹配|四足控制器试验，多尾和多头另做绑定。|
|[FFmpeg](https://ffmpeg.org/download.html)、[ImageMagick](https://imagemagick.org/script/download.php)|锁定兼容的稳定版|批量转台与颜色比对。|
|[Krita](https://krita.org/en/download/)、[Audacity](https://www.audacityteam.org/download/)|官方稳定版|人工作画与听审。|
|[glTF Transform](https://gltf-transform.dev/cli)|锁定兼容的稳定版|压缩前后对比形态键、骨权重与扩展支持。|
|[Unity CLI 与官方 MCP](https://docs.unity.com/en-us/unity-cli/replace-mcp-server-unity-cli)|官方稳定版|优先官方 CLI。MCP 按需使用，首次授权由用户完成。|
|[CoplayDev/unity-mcp](https://github.com/CoplayDev/unity-mcp)|可选，暂不启用|第三方工具需核对授权与源码版本。|
|[Blender Lab MCP](https://www.blender.org/lab/mcp-server/)|仅隔离试用|可执行生成的脚本，不授予凭据访问。|
|[Blender Python](https://docs.blender.org/api/current/)、[Unity Editor 脚本](https://docs.unity3d.com/ScriptReference/AssetPostprocessor.html)|随各自工具版本|批处理和导入预设需审查。|
|[Playwright CLI](https://playwright.dev/docs/intro)|稳定版|仅测 Web，不能代替 iPhone 真机。|
|[Unity Test Framework](https://docs.unity3d.com/Packages/com.unity.test-framework@latest)、[Profiler](https://docs.unity3d.com/Manual/Profiler.html)|随版本匹配|测试与性能采样，设备端验证。|

正式工程使用非同步短路径，按平台需要增加模块。
