# 04 ｜客户端架构与模块依赖图

这是设计草案。目录与协议均未创建。**新客户端的核心是已验证状态、交互和回放。唯一生产结算引擎继续使用原 TS。** 离线演示只播放固定记录，无收益、无第二套伤害公式。

## 目录和所有权

```text
GameClient/
  Assets/Game/
    Bootstrap/             唯一入口、配置注入、长驻对象
    Platform/              系统浏览器、深链、存储、平台差异
    Contracts/Generated/   由白名单模式生成的 DTO，禁止手改
    Core/                  纯 C# 值对象、状态归并、事件钟、校验
    Application/           登录、背包、战斗、剧情用例与端口
    Infrastructure/        HTTP、房间、重连、缓存、遥测
    Presentation/
      Views/               uGUI、TMP、视图模型和安全区
      Actors/              骨架、Animator、挂点、脚步与表情
      Effects/             特效池、镜头、音频快照
      Scenes/              Boot、Hub、Viewer、Arena、World
    Content/               本地目录、预制件、错误占位、按平台变体
    Editor/                导入检查、批处理和截图
    Tests/                 EditMode、PlayMode、设备冒烟
  Packages/                版本清单与锁
  ProjectSettings/         构建档位和序列化设置
Contracts/                 版本化白名单 schema 与合成战报
ArtSource/                 权属清单、.blend、导出预设，不让 Editor 扫描
```

每层一组 asmdef，Core 不引用 UnityEngine，Contracts 不引用玩法，Application 依赖 Core 与端口，适配器实现端口。Bootstrap 是唯一组装点。功能薄时按命名空间隔离，避免每个文件一个程序集。

```mermaid
flowchart LR
  Boot[启动与依赖组装] --> UI[界面 / 场景]
  Boot --> Infra[网络与设备适配]
  UI --> Use[用例与端口]
  Infra --> Use
  Use --> Core[纯状态 / 事件时钟]
  Use --> DTO[版本契约]
  UI --> AV[模型 / 动画 / 音效]
  AV --> Assets[资源租约与池]
  Infra --> DTO
  Schema[白名单 schema] --> DTO
  Schema --> TS[Worker 契约校验]
```

## 拟定接口，供契约冻结评审

|接口草图|必须保证|
|---|---|
|IAuthSession.AuthorizeAsync(state, challenge, ct) → Session|系统浏览器确认，凭据只交设备安全层，日志无票据|
|IPlayerRead.GetAsync(revision, ct) → Snapshot 或 Unchanged|带账号与作用域，空列表和未加载有区别|
|ICommandBus.SendAsync(requestId, expectedRevision, intent, ct) → Receipt|重试保留键，服务端确定 actor、时间、奖励、结果|
|IRoom.JoinAsync(ticket, lastSeq, ct) → FrameStream|按序去重，断档先拉快照，后台恢复时检查超时|
|IReplaySource.GetAsync(battleId, cursor, ct) → EventPage|v、摘要、事件模式、序号齐全，未兼容显示摘要|
|IEventPlayer.AdvanceTo(tick) / Seek(seq)|快速播放等价逐帧，副作用只对经过的事件执行一次|
|IAssetProvider.AcquireAsync(visualKey, tier, ct) → Lease|异步取消和迟到释放，无引用再卸包|
|IPetPresenter.Bind(snapshot, lease) / Apply(cue)|从挂点表找粒子与音轨，未知外观不替代游戏 ID|
|IDiagnostics.Record(code, build, traceId, duration)|不含密码、玩家名、Cookie 或完整战报，聚合采样|

`ct` 表示取消令牌。协议用字符串 ID 和明确定义的 UTC 毫秒，空值、时间和安全整数范围形成双端金样。生成代码走 IL2CPP 构建验证，避开运行时反射扫描。生产契约只公开必要字段，不直接序列化 `State`、管理员设置或整份 Player。未来第二款游戏复用身份交换、重试、日志与资源校验，存档按 gameId 分域；本项目玩家仍以服务端已有映射为准。

## 通信与决策边界

```mermaid
sequenceDiagram
  participant C as Unity
  participant B as 系统浏览器或原 Web
  participant W as 原 Worker /api/v1
  participant T as 原 TS 命令与规则
  participant D as D1 与房间 DO
  participant R as R2 或静态资源
  C->>B: 授权请求，state 与 PKCE
  B->>W: 原账号登录并授权
  W-->>C: 系统回跳，一次性 code
  C->>W: code + verifier 换短会话
  C->>W: 读本人摘要和版本
  W->>T: 按身份裁剪
  T->>D: 读现有存档
  W-->>C: 版本、资产摘要与可执行动作
  C->>R: 按签名清单取匹配平台的资源
  C->>W: requestId + revision + 选择
  W->>T: 重验身份、玩法、时间与库存
  T->>D: 条件提交与幂等收据
  W-->>C: 收据、新版本和战报引用
  C->>W: 分页获取可见事件
  W-->>C: 固定序列与最终状态摘要
  B->>W: 原网页复用相同命令写路径
```

系统授权按 [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252) 与 [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700) 设计。客户端无 D1、R2、Worker 密钥。Web 保持原 Cookie 与同源保护，原生不伪造浏览器头。新域名通过精确注册回调，不能简单共享跨域 Cookie。首次联网只读。后台每次写入的并发、幂等和回放限制见 [07](07_Backend_Database.md)。

## 战斗表现和数据驱动

- 三类目录分开。玩法定义由服务端下发可见部分，键为 kind + skillId + 规则/配置版本。视觉清单用 kind + stage + style + tier + 平台 + 内容版本。事件映射用事件模式 + 效果 ID + 标签。ScriptableObject 只存摄像机、挂点、颜色、曲线、池上限等表现引用，不能改伤害。
- 例如白泽满图后释放多段招式，服务端输出开局、状态层数、施招、逐击伤害/免疫/回复、插入反击、倒地、最终 HP。每条含 seq、round、actorSlot、targetSlot、sourceId、结果及必要状态差分。区分反击与原招，不能用动作时长预算是否命中。事件顺序来自原引擎，展示 tick 由节奏表映射。旧记录按原版本、种子、快照和场地在 TS 侧展开，缺信息降级原战报；不以最新设置补算。胜负与奖励只读收据。
- 演示速度 0.5/1/2/4 倍，帧率改变只改一次推进跨过多少事件，跳过直接恢复权威终态。关键帧检查点每轮或每 32 条，拖动时禁重复音效。动画回调只触发视觉，丢帧仍能结算 UI。未知技能走通用动作和文本，未知修改资产语义暂停该动作并要求兼容版本。
- 手动约战在服务端确认选择后才播确定结果，房间只下发当前玩家可见字段。倒计时参考服务器时间，离线不代答。无异步每帧网络请求。模拟暂停、乱序、重复、断线恢复后相同序列归并到同一摘要。

## 生命周期与故障处理

1. Boot 检查最低版本、清单签名、缓存预算和网络。离线只看已允许缓存的资料，灰掉写入。账号切换取消旧请求，按 accountScope/gameId/build 分区，退出清除敏感缓存。
2. 认证成功加载摘要、背包页和 Hub，优先静态图，再异步升清晰度。场景仅 Boot 常驻，内容按需 additive 载入。离场顺序为停止输入与时间轴、取消旧任务、退池解绑、释放句柄、卸场景；含 generation 防迟到资源覆盖当前选择。
3. 每次仅一个高精度图鉴主角。缓存预算按平台设置，LRU 只逐出零引用包，低内存回调先降贴图和特效，再清前场缓存。按族共享材质，粒子、飘字和音源限量池化，不池化整座世界。AudioMixer 分 BGM、环境、技能、提示，失焦淡出，超限抢占低优先级。
4. 401 最多单飞刷新一次，403 禁用入口，冲突重拉，429 按 Retry-After 退避，超时先查原请求收据；后台挂起保存 lastSeq，唤醒重验会话、修正时钟和版本，拒绝无键自动补写。
5. EditMode 检查 DTO、版本、事件归并和资源键；PlayMode 检查切场、池归还、骨骼缺失和 UI 安全区；包体冒烟检查 AOT、裁剪、签名、旧包降级。兼容窗口采用当前和上一稳定 API 客户端，历史战报规则单独长期保存。

**暂不引入 ECS、DOTS、第三方 DI 容器或独立游戏微服务。** 百人在线不等于一个视野要更新百只高精度宠。先用普通 C#、构造器注入和 MonoBehaviour 适配器。仅当真实设备显示同构实体更新持续大于 4 ms 且裁剪、批处理后仍超预算，才试 Jobs/Burst 或 ECS；必须比较同机帧时间与长期调试成本。
