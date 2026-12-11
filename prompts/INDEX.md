# 提示词索引（按模型 / 产物筛选）

[`README.md`](README.md) 按**类别**浏览，这份按**适用模型**和**输出格式**重排，方便先定工具再挑提示词。

## 总表

| 文档 | 类别 | 适用模型 | 输出格式 |
| --- | --- | --- | --- |
| [蓝花楹车站](https://github.com/OrzYUI/botwork/blob/main/prompts/01-threejs-蓝花楹车站.md) | 场景 | 长上下文（Claude / GPT-4 级） | 单文件 HTML |
| [樱花水岸小屋](https://github.com/OrzYUI/botwork/blob/main/prompts/02-threejs-樱花水岸小屋.md) | 场景 | 长上下文（Claude / GPT-4 级） | 单文件 HTML |
| [京都雪庭](https://github.com/OrzYUI/botwork/blob/main/prompts/03-threejs-京都雪庭.md) | 场景 | 长上下文（Claude / GPT-4 级） | 单文件 HTML |
| [樱花河畔](https://github.com/OrzYUI/botwork/blob/main/prompts/04-threejs-樱花河畔.md) | 场景 | 长上下文（Claude / GPT-4 级） | 单文件 HTML |
| [悉尼蓝花楹](https://github.com/OrzYUI/botwork/blob/main/prompts/06-threejs-悉尼蓝花楹.md) | 场景 | 长上下文（完整版约 1.5 千字） | 单文件 HTML + 源码 |
| [风眠花庭 · 小游戏制作思路](https://github.com/OrzYUI/botwork/blob/main/prompts/05-流程-风眠花庭小游戏.md) | 流程 | 任意对话模型 | 分层素材 |
| [粉绒羽毛树](https://github.com/OrzYUI/botwork/blob/main/prompts/07-图像-粉绒羽毛树.md) | 图像 | 图像生成模型 | 单张图像 |
| [使用提示](https://github.com/OrzYUI/botwork/blob/main/prompts/08-使用提示.md) | 说明 | 通用 | 文档 |

## 按适用模型

### 长上下文文生文模型（Claude / GPT-4 级）

提示词单条在 1 千到 1.5 千字，要求一次性读完并整体规划场景，建议上下文窗口 ≥ 8K。

- [蓝花楹车站](https://github.com/OrzYUI/botwork/blob/main/prompts/01-threejs-蓝花楹车站.md)
- [樱花水岸小屋](https://github.com/OrzYUI/botwork/blob/main/prompts/02-threejs-樱花水岸小屋.md)
- [京都雪庭](https://github.com/OrzYUI/botwork/blob/main/prompts/03-threejs-京都雪庭.md)
- [樱花河畔](https://github.com/OrzYUI/botwork/blob/main/prompts/04-threejs-樱花河畔.md)
- [悉尼蓝花楹](https://github.com/OrzYUI/botwork/blob/main/prompts/06-threejs-悉尼蓝花楹.md)（含简版，短模型可先试简版）

### 任意对话模型

按步骤交互，不必一次喂完；每步都要看结果再决定下一步。

- [风眠花庭 · 小游戏制作思路](https://github.com/OrzYUI/botwork/blob/main/prompts/05-流程-风眠花庭小游戏.md)

### 图像生成模型

- [粉绒羽毛树](https://github.com/OrzYUI/botwork/blob/main/prompts/07-图像-粉绒羽毛树.md)（Midjourney / Flux / Stable Diffusion 皆可，中文提示词直接可用）

### 通用

- [使用提示](https://github.com/OrzYUI/botwork/blob/main/prompts/08-使用提示.md)

## 按输出格式

| 想要的东西 | 用哪份 |
| --- | --- |
| 能直接打开的 Three.js 网页 | [蓝花楹车站](https://github.com/OrzYUI/botwork/blob/main/prompts/01-threejs-蓝花楹车站.md) / [樱花水岸小屋](https://github.com/OrzYUI/botwork/blob/main/prompts/02-threejs-樱花水岸小屋.md) / [京都雪庭](https://github.com/OrzYUI/botwork/blob/main/prompts/03-threejs-京都雪庭.md) / [樱花河畔](https://github.com/OrzYUI/botwork/blob/main/prompts/04-threejs-樱花河畔.md) |
| 网页 + 可维护源码 | [悉尼蓝花楹](https://github.com/OrzYUI/botwork/blob/main/prompts/06-threejs-悉尼蓝花楹.md) |
| 游戏用的分层素材（背景 / 人物） | [风眠花庭](https://github.com/OrzYUI/botwork/blob/main/prompts/05-流程-风眠花庭小游戏.md) |
| 一张图 | [粉绒羽毛树](https://github.com/OrzYUI/botwork/blob/main/prompts/07-图像-粉绒羽毛树.md) |

## 选型建议

- **只有 4K 上下文的模型**：直接用 [悉尼蓝花楹](https://github.com/OrzYUI/botwork/blob/main/prompts/06-threejs-悉尼蓝花楹.md) 的**简版**，或把长提示词按「构图 / 植被 / 光照 / 交互」拆成几轮喂。
- **想一次看到成品**：选单文件 HTML 那四份，它们都明确要求交付可运行网页。
- **需要后续改细节**：优先悉尼蓝花楹完整版，它明确要求「交付 HTML 和完整源码」。
- **纯找灵感**：看 [README 的共同套路](README.md#共同套路)，那是把五份场景提示词横向对比后的结构。
