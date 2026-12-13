<div align="center">

<img src="./assets/logo.svg" width="96" height="96" alt="T3 LiranCode Logo" />

# T3 LiranCode

**专为 T3 Code 打造的暖系红陶与原生光学界面主题（纯单文件 JSON · 深浅双模式 · 已适配 0.1.16 新版模型选择器）**

[核心亮点](#亮点) · [界面预览](#界面预览) · [6 态像素伴侣](#3-6-态情绪像素柴犬--396px-模型驾驶舱) · [性能实测](#技术细节与性能实测可点击展开) · [快速安装](#快速安装指南-quick-start) · [常见问题](#常见问题-faq) · [开源协议与致谢](#开源协议与致谢)

<p>
  <a href="https://github.com/zmjza/t3-liran-code/releases/tag/v1.1.0"><img src="https://img.shields.io/badge/Release-v1.1.0-DF7A58?style=flat-square" alt="Release v1.1.0" /></a>
  <img src="https://img.shields.io/badge/Pure%20JSON-0%20JS%20Injection-22211E?style=flat-square" alt="Pure JSON 0 JS" />
  <img src="https://img.shields.io/badge/Theme-Dark%20%26%20Light-C96342?style=flat-square" alt="Dark & Light" />
  <img src="https://img.shields.io/badge/Contrast-WCAG%20AA%20Verified-3D8B68?style=flat-square" alt="WCAG AA Verified" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-68665F?style=flat-square" alt="License MIT" /></a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/screenshots/hero-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/screenshots/hero-light.png" />
  <img src="./assets/screenshots/hero-dark.png" width="100%" alt="T3 LiranCode v1.1.0 深浅双模式界面总览" />
</picture>

<sub>以上预览图均由仓库内置脚本加载真实构建的 <code>t3-lirancode.json</code>，对照 T3 Code 桌面端 DOM 结构在无头 Chrome Retina 环境下离线实拍。</sub>

</div>

> **独立社区主题声明 (Non-Affiliation Disclaimer)**
>
> **T3 LiranCode is an independent open-source theme for [T3 Code](https://github.com/pingdotgg/t3code) and is not affiliated with or endorsed by Ping Labs / T3 Code.**
> 本项目为零侵入纯主题 JSON 工程，不修改软件二进制文件、不注入任何脚本、无网络请求。

---

## 亮点

- **🎨 深浅双模式高对比暖色板（61 + 61 槽位全量 WCAG AA 校验）**：夜间采用温炭黑（`#171615` 画布 / `#1D1C1A` 侧栏 / `#DF7A58` 红陶橙），白昼采用暖亚麻纸感（`#FAF8F4` 画布 / `#F3F0E8` 侧栏 / `#C96342` 暖红陶），长时阅读柔和不刺眼，同时确保全部文本与交互控件对比度达标。
- **🐕 6 态交互情绪像素柴犬 + 日夜场景道具（纯 GPU 零重排）**：输入框右上角常驻原创像素小柴犬——白天守着**冒热气的热咖啡杯**、夜晚伴着**暖琥珀露营灯笼**；具备**待机小憩、悬停迎宾、聚焦倾听、打字 Q 弹雀跃、悬停发送蓄力起跳、AI 工作中撒欢巡逻** 6 种连贯情绪动作，配像素萤火虫 / 热气微粒与顶边暖光晕；全程仅驱动显卡 `transform` 与 `opacity` 并锁死 `contain: strict` 隔离，**零布局回流代价**。
- **🗂️ 高质感侧栏重组与中文化自适应**：`Didot` 斜体艺术字 **`T3`** + 原味极简 **`LiranCode`**；两行对齐 **`搜索`** 框 + **`项目` / `新建对话 ⌘N`** 操作区；英文 `Pinned` / `Recents` 在中文客户端自动映射为 **`置顶` / `最近`**；未发送草稿呈现红陶虚线卡；弧形 L 拐角父子树线与全新 `SVG Mask` 极细底栏图标。
- **🌅 日夜双景空白页开场 & 手作微颗粒纸感暖光**：新建空白对话时，白天展现极简红陶日出与“**咖啡正好，慢慢把想法写成现实。**”，黑夜展现弯月双星与“**夜色温柔，小柴和灯笼陪你慢慢把想法变成现实。**”，搭配夜间 `8×8 Bayer` 点阵柔光与白天静谧微点阵纸纹，告别平滑渐变 AI 塑料感。
- **🎛️ 396px 光学模型驾驶舱 & 全站统一打磨**：适配 T3 Code `0.1.16` 新版左侧平台竖排导航，收藏、平台图标、独立“添加平台”与模型列表全部可见可点；`CSS Anchor Positioning` 物理滑动胶囊、横向 `Low ~ Ultra` 思考强度光轨、`Orchestrator` 棱镜高光、出版物级文件引用胶囊（`.chat-markdown-file-link`）、代码连字（`calt`）、思考卡片与子代理微交互、右侧预览面板、终端抽屉与用量看板三页全覆盖。
- **⚡ 零卡顿极致性能架构**：仅保留 4 处轻量化 `backdrop-filter`、严格压控 19 处限定范围 `:has()`、全部动态锁死显卡合成层并完整支持 `prefers-reduced-motion` / `prefers-reduced-transparency` / `prefers-contrast: more` / `forced-colors: active`；无头 Chrome 实测输入框 `$` 技能弹窗延迟从 `9.20ms` 降至 **`2.90ms`**，长对话流式排版耗时降低 **`97.7%`**。

---

## 界面预览

### 1. 深浅双色板（暖炭黑夜 × 暖亚麻白昼）

| 模式 | 主画布 `canvas` | 侧栏 `chrome` / `sidebar` | 卡片 `surface` | 主视觉点缀 `accent` | 调性说明 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **深色 · 暖炭玄岩** | `#171615` | `#1D1C1A` | `#22211E` | `#DF7A58` | 温润低蓝光暖炭底色，护眼且代码层次分明 |
| **浅色 · 暖亚麻纸感** | `#FAF8F4` | `#F3F0E8` | `#FFFFFF` | `#C96342` | 柔和米白纸感画布搭配纯白浮卡与深红陶锚点 |

| 深色模式（Dark Mode） | 浅色模式（Light Mode） |
| :---: | :---: |
| <img src="./assets/screenshots/hero-dark.png" width="100%" alt="T3 LiranCode 深色模式全览" /> | <img src="./assets/screenshots/hero-light.png" width="100%" alt="T3 LiranCode 浅色模式全览" /> |

---

### 2. 日夜新对话开场与手作微颗粒暖光

> 新建空白对话时根据明暗主题自动切换日出 / 弯月微徽章与日夜治愈短句，发消息后自然退场，零 `:has()` 额外开销。

<img src="./assets/screenshots/welcome-day-night.png" width="100%" alt="白天与黑夜新对话开场对比" />

---

### 3. 6 态情绪像素柴犬 & 396px 模型驾驶舱

<img src="./assets/screenshots/companion-and-picker.png" width="100%" alt="六态像素伴侣、技能弹窗与适配 0.1.16 左侧平台竖排的 396px 模型选择器" />

> T3 Code `0.1.16` 的模型选择器采用左侧竖排平台栏，并新增独立“添加平台”按钮。旧主题仍按 46px 横条覆盖，导致竖排内容被裁掉；本版本已按新结构重做分区，平台图标不再消失，搜索时平台栏也会按官方逻辑自动收起。

| 交互状态 | 触发条件 | 小柴犬与场景道具实时反馈 | 渲染方式 |
| :--- | :--- | :--- | :--- |
| **1. 发呆待机** | 鼠标离开且无待发文本 | 柔和呼吸起伏 + 偶尔好奇歪头；咖啡微热气 / 灯笼萤火虫 | GPU `transform` + `opacity` |
| **2. 悬停迎宾** | 鼠标移入输入区 | 迎宾轻跳晃脑，爱心半露 85%，星光微粒点亮 | `:hover` 零 `:has()` |
| **3. 聚焦倾听** | 光标点入输入框 | 好奇侧耳微微点头等待输入，焦点高光线渐亮 | `:focus-within` 零 `:has()` |
| **4. 输入雀跃** | 输入出文字、可点击发送 | 挤压拉伸 Q 弹欢跳，爱心满格漂浮，咖啡/灯笼摇摆欢呼 | CSS Custom Property 切换 |
| **5. 蓄力起跳** | 鼠标停在发送按钮上方 | 高频跃跃欲试小跳，星光与气泡加速上浮 | GPU `transform` |
| **6. 撒欢巡逻** | AI 工作中（显示停止按钮） | 波浪小跑至咖啡杯/灯笼旁转身折返巡逻，道具同步摇曳 | GPU `scaleX(-1)` + `translate` |

---

### 4. 用量看板与精密配额刻度

> 严格限定于 Usage 页面作用域：玻璃质感 `24h / 7d / 30d / 90d` 与 `Cost / Tokens / Limits` 物理滑动分段切换、趋势折线与精密 `5h pool / Weekly / Burst` 步速刻度条。

<img src="./assets/screenshots/usage-dashboard.png" width="100%" alt="深浅双色用量看板" />

---

### 5. 全站细节打磨一览

- **极简品牌头与两行动作区**：斜体 `Didot` 红陶 **`T3`** + 中性原味 **`LiranCode`**；全宽 `32px` 内嵌凹陷搜索栏下方对齐 **`项目`** 按钮与暖红陶 **`新建对话 ⌘N`** 主按钮（超窄侧栏自动通过 `@container lc-sb-act` 隐藏键帽防截断）。
- **侧栏层次与中文适配**：空置顶区自动隐藏不占空；有内容时按语言自适应 **`置顶`** / **`最近`**；运行态 `• 运行中` 双环声呐脉冲单行不折行；草稿以红陶虚线卡区分；底栏 设置 / PR / Issues / 用量 统一更换为单色矢量遮罩图标。
- **思考卡片与出版物排版**：思考中呈呼吸暖橙徽章；展开后变成带 `1.5px` 左侧红陶内边线的暖纸质卡片与一次性入场动画；聊天中的代码文件引用（`.chat-markdown-file-link`）胶囊化、`calt` 连字、`unicode-bidi: isolate` 中英混排护栏。
- **右侧面板与终端统一**：右侧文件/Diff 预览面板统一成一致背景与细分割线，悬停拖拽条亮起 `2px` 红陶引导线，顶栏标签胶囊分明，底部终端抽屉自然融为一体。

---

<details>
<summary><strong>技术细节与无头 Chrome 性能实测报告（点击展开）</strong></summary>

### v1.1.0 重构前后真实 Chrome 无头基准对比（3 轮预热中位数）

由仓库自带的零依赖 CDP 脚本 [`scripts/benchmark.mjs`](./scripts/benchmark.mjs) 在本机 **Google Chrome（headless, 2x Retina）** 对照真实 `app.asar` DOM 结构实测：

| 评测套件 | 重构前（Baseline） | 兼容重构版（v1.1.0） | 对比原生（Bare） | 核心提速 |
| :--- | :--- | :--- | :--- | :--- |
| **主题 CSS 体积** | `74,244` 字符 | **`69,284` 字符** | 限额 `100,000` 字符 | **-6.7%**（已含新版模型选择器兼容） |
| **Suite 1 · 侧栏 240 行切换（60 轮）** | `1705.27ms`（算样式 `991.49ms`） | **`1150.25ms`（算样式 `189.38ms`）** | `1016.09ms` | 总耗时 **`-32.5%`** · 算样式 **`-80.9%`** |
| **Suite 2 · 输入 + 120 技能弹窗（80 轮）** | `532.90ms`（`p95 = 9.20ms`） | **`99.20ms`（`p95 = 2.90ms`）** | `35.40ms`（`p95 = 1.60ms`） | 总耗时 **`-81.4%`** · 算样式 **`-85.8%`** |
| **Suite 3 · 120 条长对话流式 + 用量双色** | `1020.20ms`（算样式 `973.61ms`） | **`23.60ms`（算样式 `11.28ms`）** | `5.60ms` | 总耗时 **`-97.7%`** · 算样式 **`-98.8%`** |

### 工程静态安全门禁（`node scripts/test.mjs`）

- 严格禁止 `01..06*.css` 出现 `url(...)` 之外的任何硬编码 `#hex` 颜色与死变量；
- 严格校验 `61 + 61` 套深浅色板全部满足 **WCAG 2.1 AA** 对比度（正文 ≥ `4.5:1`，UI/按钮/占位符 ≥ `3.0:1`）；
- 禁用 `:has()` 嵌套、全局 `body:has()` / `html:has()` 与宽泛 `div:has()` 匹配，上限锁死 `<= 20`（当前 `19/20`）；
- 禁用一切会触发 `layout` / `repaint` 的 `transition` 属性（如 `box-shadow`、`filter`、`width`），所有 `@keyframes` 仅允许 `transform` / `scale` / `translate` / `rotate` / `opacity`；
- 禁止外链请求、`@import`、`image-set()` 与不合法 SVG base64。

</details>

---

## 快速安装指南 (Quick Start)

> 兼容性：`v1.1.0` 已针对 **T3 Code 0.1.16** 的新版模型选择器重做平台栏布局；若仍在使用更早版本，建议先升级 T3 Code 再导入。

### 方式一：直接导入主题 JSON（推荐，零依赖）

1. 前往 **[Releases v1.1.0](https://github.com/zmjza/t3-liran-code/releases/tag/v1.1.0)** 下载 [`t3-lirancode.json`](./t3-lirancode.json)。
2. 打开 **T3 Code** → 进入 **设置（Settings）→ 外观（Appearance）→ 添加主题（Add a theme）**。
3. 拖入或选择 `t3-lirancode.json` 导入并启用 **T3 LiranCode**（支持跟随系统深/浅自动切换）。
4. 若刚替换新版主题文件，在 T3 Code 窗口按下 **`⌘R`** 即可热刷新查看效果。

### 方式二：从源码构建、同步与测试（面向开发者）

> 前置依赖：**Node.js >= 22**，无任何第三方 npm 包。

```bash
# 1. 克隆仓库
git clone https://github.com/zmjza/t3-liran-code.git
cd t3-liran-code

# 2. 模块化编译 t3-lirancode.json，并自动同步到本机 T3 Code 主题目录
node scripts/build.mjs --install

# 3. 运行静态门禁、CSS 压缩器测试与全量 WCAG 对比度检验
node scripts/test.mjs
```

---

## 常见问题 (FAQ)

- **问：会影响打字速度、弹 `/` 或 `$` 菜单、长对话滚动性能吗？**
  不会。所有高频率动态节点都加了 `contain: layout style` / `contain: strict` 隔离，消除了全树 `:has()` 扫描，实测单键极速响应保持在 `2.9ms` 级；你也可以随时运行 `node scripts/benchmark.mjs` 验证。
- **问：为什么没有侧栏实时查余额 HUD 或 Canvas 星空背景？**
  为了做到**零侵入、绝对稳定、不改软件安装包且不加后台驻留进程**，`T3 LiranCode` 坚持纯官方 JSON 主题路线（0 JS）。未来 T3 Code 若官方开放插件 API，纯主题也不会与你的任何扩展冲突。
- **问：支持英文和简体中文版 T3 Code 吗？**
  全部支持。品牌区、搜索/项目/新建对话、置顶/最近、以及底部设置/PR/Issues/用量图标均同时匹配中英文界面标签，且对中文长徽章（如 `活3`）和 `• 运行中` 做了防折行专门适配。
- **问：如何切换夜间/白天或开启系统「减少动态效果」？**
  直接在 T3 Code 外观里切换 Dark / Light 即可同时体验「夜灯笼 + 萤火虫 + 弯月」与「热咖啡 + 微点阵纸感 + 日出」；若系统开启了减弱动态效果（`prefers-reduced-motion: reduce`），所有呼吸、浮动与跳跃动画会自动切换为静默状态。
- **问：如何还原回原生外观？**
  在 T3 Code **Settings → Appearance → Theme** 切换回内置主题并删除 **T3 LiranCode** 即可彻底恢复，零残留。

---

<details>
<summary><strong>维护命令与仓库目录结构（点击展开）</strong></summary>

```bash
# 编译并仅输出到仓库根目录 t3-lirancode.json
node scripts/build.mjs

# 编译 + 自动安装同步到 ~/.t3/userdata/themes/
node scripts/build.mjs --install

# 运行无头 Chrome 真实 DOM 性能基准（需本机安装 Google Chrome）
node scripts/benchmark.mjs --baseline path/to/baseline.json --screenshot-dir path/to/out

# 重新生成本 README 使用的 5 张 2x Retina 展示截图
node scripts/capture-docs.mjs
```

```text
t3-liran-code/
├── assets/
│   ├── logo.svg                           # 原创像素小柴主题徽标
│   └── screenshots/                       # 无头 Chrome Retina 实拍五张宣传图
│       ├── hero-dark.png                  # 深色暖炭玄岩全貌
│       ├── hero-light.png                 # 浅色暖亚麻纸感全貌
│       ├── welcome-day-night.png          # 白天日出 vs 黑夜弯月新对话对比
│       ├── companion-and-picker.png       # 6 态像素伴侣、技能弹窗与模型驾驶舱
│       └── usage-dashboard.png            # 深浅双色用量看板与配额进度条
├── scripts/
│   ├── build.mjs                          # 零依赖压缩编译器与主题安装器
│   ├── test.mjs                           # CSS 语法、GPU 动画、WCAG AA 自动化门禁
│   ├── benchmark.mjs                      # CDP 无头 Chrome 三套性能压测套件
│   └── capture-docs.mjs                   # 2x Retina 文档宣传图生成器
├── src/
│   ├── palette.json                       # 深浅双色 61+61 颜色槽位与基础元信息
│   └── styles/
│       ├── 00-tokens-base.css             # 语义变量、切面高光、字体连字、无障碍降级
│       ├── 01-brand-sidebar.css           # Didot 艺术 T3、两行搜索与操作区、草稿卡、底栏图标
│       ├── 02-conversation-glow.css       # 日夜开场徽章、8x8 Bayer 点阵与浅色微点阵暖光
│       ├── 03-composer-pet.css            # 6 态情绪像素小柴、咖啡/灯笼、暖光溢出与微粒
│       ├── 04-messages-markdown.css       # 思考暖纸卡、文件引用胶囊、混排护栏、右面板与终端
│       ├── 05-popovers-model-picker.css   # 光学弹层、396px 模型驾驶舱、0.1.16 左侧平台栏、横排推理强度光轨
│       └── 06-usage-dashboard.css         # 用量看板三页卡片与精密步速刻度条
├── CHANGELOG.md                           # 版本更新日志
├── LICENSE                                # MIT License
├── README.md                              # 项目说明文档
└── t3-lirancode.json                      # 开箱即用的纯主题成品单文件
```

</details>

---

## 开源协议与致谢

- 本仓库全部源码（`src/`、`scripts/`）、文档、原创图标（`assets/`）与打包成品 [`t3-lirancode.json`](./t3-lirancode.json) 基于 **[MIT License](./LICENSE)** 开源，可自由使用、二次修改与署名分发。
- 感谢以下优秀开源项目的视觉语言、色彩理念或工程规范带来的灵感（所有样式与图素均在本项目中**纯 CSS 原创重写**，未直接拷贝任何上游 GPL / 非商源代码或图片资源）：
  - [t3-clawd](https://github.com/zmjza/t3-clawd) — 暖铜橙主题结构基础
  - [obsidian-prism](https://github.com/RMvdesi/obsidian-prism) — 光学切面高光、焦散亮线与性能重构方法论启发
  - [t3plus](https://github.com/arjundgupta/t3plus) — Bayer 点阵光晕、手作微颗粒与桌面拟人陪伴思路
  - [t3-claude-style](https://github.com/jintianle-lung/t3-claude-style) — 暖亚麻侧栏树形、草稿虚线卡与右侧面板统一灵感
  - [t3-snowfall-theme](https://github.com/JIE-AO/t3-snowfall-theme) — 新对话空白页插画与情绪短句构图灵感
  - [t3code-quota-hud](https://github.com/WangHunter/t3code-quota-hud) — 用量进度条健康色与步速参考线视觉参考
  - [t3code-plugin-launcher](https://github.com/wdffdw07/t3code-plugin-launcher) — Markdown 出版物阅读细节与焦点微环灵感
  - [t3code-rtl-fix](https://github.com/ShlomiPorush/t3code-rtl-fix) — 阅读列宽变量与混排双向文本隔离护栏参考
