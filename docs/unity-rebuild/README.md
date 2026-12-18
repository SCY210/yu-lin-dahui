# 灵兽园高性能重构规划

**[并行开发入口及接口样例](COLLABORATION.md)** · [当前认领状态](https://github.com/SCY210/yu-lin-dahui/pull/189) · 从最新主线独立开分支。

**提案阶段 · 2026 年 12 月 18 日**　基于 [177a6cf1](https://github.com/SCY210/yu-lin-dahui/commit/177a6cf19dcb552e649a36d4c959c79f84abb6e5) 的公开源码。这里记录技术选型和验证计划，未更改游戏、账号权限或云端服务。

## 先看三项决策

1. **先验证性能收益。** 比较当前 Web、优化后的 Three.js 和 Unity 原生端，在同机、同画质、同分辨率下测帧时间、首载、内存和发热。[第 16 章](16_高性能重构与工期修正.md)优先于旧的全量平移工期假设。
2. **回合制战斗继续使用同一份服务端规则。** Unity 负责交互、渲染、动画和战报播放。Windows、Android 先做原生对照，iPhone 和 Mac 保留免安装网页。[客户端分层和通信图](04_Unity_Architecture.md)
3. **灵兽世界规划实时多人同屏。** 首轮验证 20–30 人同一张公共地图，移动同步与回合战场分离。重要奖励和资产仍走统一写入与收据。现有个人采集点、灵田和进度保留。[实时多人世界后端专题](专题/回合制战斗与实时多人世界.md)

## 规划导航

|主题|文档|
|---|---|
|总览及范围|[00 执行摘要](00_Executive_Summary.md) · [01 工程审计](01_Current_Project_Audit.md) · [02 功能清单](02_Feature_Inventory.md)|
|技术选型|[03 四条路线](03_Technology_Comparison.md) · [04 Unity 客户端](04_Unity_Architecture.md)|
|资产和美术|[05 模型迁移](05_Model_Migration.md) · [06 Blender 与 AI 工序](06_Blender_AI_Pipeline.md)|
|后端及交付|[07 数据、认证与安全](07_Backend_Database.md) · [08 平台分发](08_Multiplatform_Strategy.md) · [09 性能基线](09_Performance_Plan.md)|
|工程流程|[10 工具选型](10_Development_Environment.md) · [11 多 Agent 协作](11_Multi_Agent_Workflow.md) · [12 路线与第一周](12_Implementation_Roadmap.md)|
|预算与决策|[13 工期情景](13_Time_Estimation.md) · [14 成本](14_Cost_Estimation.md) · [15 风险与回滚](15_Risks_and_Rollback.md) · [16 性能优先修订](16_高性能重构与工期修正.md)|

## 执行与验收

- [A1 网页四组性能对照](a1-web/RESULTS.md)：九婴原档/轻档 × 30/60 帧目标，含 12 轮原始数据与复跑脚本；手机和 Unity 对照未做。

- [项目任务清单](项目任务清单.csv)包含 48 个阶段作业。[功能迁移矩阵](功能迁移矩阵.csv)有 181 项，含 3 个扩展候选。[灵宠模型矩阵](灵宠模型迁移矩阵.csv)有 67 种灵宠和 4 种落羽潭形象。各表用途不同，工作量不可相加。
- [化形性能排查顺序](证据/化形性能排查顺序.csv) · [508 个造型测量样本](证据/模型逐态.csv) · [15 组调度与负载对照](证据/调度与负载.csv) · [接口用途](证据/接口与用途.csv) · [数据库结构](证据/数据表与关联.csv)
- [首周计时模板](首周Agent计时表.csv)用来校准实际执行速度。[离线工期与费用测算](规划测算与甘特图.html)可下载后在浏览器打开，默认展示性能对照试验。计算假设不等于已完成的开发时数或真实账单。
- [第 14 章](14_Cost_Estimation.md)的实时压力示例按四人一房估算。[多人世界专题](专题/回合制战斗与实时多人世界.md)按公共地图合房估算，两种场景不能直接相加。

公开版按共享仓库重新计算代码与接口规模，性能数据仅为隔离的桌面短测。Unity、Android 与 iPhone 的最终表现待真机核验。权限、备份与资产验收是新版本开放写入的前置条件。
