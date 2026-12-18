# A01 灵宠模型审计工具

**状态：已认领，开发中**（Claude Code，分支 `feature/spirit-asset-audit`，见 #189）

只读 `public/lingchong/` 的公开模型，输出 Unity 迁移前需要的模型清单。不修改游戏原模型，不写入 Unity 工程，不提交新素材。

## 首批范围

| 对象 | 来源 | 要核对的内容 |
|---|---|---|
| 星穗灵鹿 | `public/lingchong/models/star-deer.glb` | 对照样本：骨名、绑定、动画名、材质、顶点属性、三角面 |
| 九婴（三阶 × 原档/轻档） | `public/lingchong/models/jiuying-*-regalia1[-lite].glb` | 同上，外加原档与轻档的差异和缺失项 |
| 绯月九尾 | 运行时程序几何与绑定（`public/lingchong/` 中的生成脚本） | 运行时骨链、挂点、顶点色和动作 |

## 验收

- 固定输入运行两次，报告逐字节一致。
- 缺骨、缺动画、缺材质、缺顶点属性要明确列出，不静默跳过。
- 附运行命令、输入输出说明和已知限制。
