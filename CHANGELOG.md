# Changelog

All notable changes to **T3 LiranCode** will be documented in this file.

## [1.1.0] - 2026-12-13

Compatibility release for **T3 Code 0.1.16** — restores the redesigned model picker without changing the existing warm terracotta / charcoal / linen palette.

### Fixed

- **New model picker provider rail**
  - T3 Code 0.1.16 uses a 44px vertical provider rail and a separate **Add provider** button.
  - The previous 46px horizontal override squeezed that vertical content to a few pixels, hiding platform icons and making other platforms' models unreachable.
  - The picker now keeps the provider rail and model list side by side, with a 36px icon hit area, a left terracotta active marker, a dedicated bottom add-provider row, and the existing full-width Reasoning panel underneath.
- **Search field alignment**
  - The model search wrapper now explicitly fills the list column, so the input stays aligned with model rows in the new layout.

### Compatibility Audit

- Rechecked the theme's structural selectors against the T3 Code 0.1.16 bundle; sidebar, composer, messages, right panel, terminal, usage dashboard, popovers, and theme hooks remain present. Queued bubbles still match through `[data-thread-queue] div.border-dashed`; the older `data-queued-message-id` fallback is simply no longer emitted by the app.
- Added a regression gate that fails the build if the provider sidebar is forced back to a 46px horizontal bar or the content layout stacks the rail above the list.

### Verification

- `node scripts/build.mjs --install && node scripts/test.mjs` — all gates pass.
  - CSS `69,284 / 70,000` accepted budget (T3 Code limit `100,000`).
  - `:has() = 19/20`, `backdrop-filter = 4/4`, `contain = 14`, 6 valid inline SVGs.
  - `61 + 61` dark/light color slots pass WCAG AA contrast checks.
- Headless Chrome benchmark (3 warmed trials, median):
  - Sidebar: `1150.25ms` total, `-80.9%` style recalculation vs baseline.
  - Composer + 120 skill results: `99.20ms`, `p95 = 2.90ms`, `-85.8%` style recalculation.
  - 120-message conversation + usage dashboard: `23.60ms`, `-98.8%` style recalculation.
- Regenerated all five 2x Retina documentation screenshots with the new provider rail.

### Notes

- Palette, pixel companion, day/night welcome, sidebar, Markdown, right panel, terminal, and usage dashboard behavior are unchanged.
- Recommended with T3 Code `0.1.16` or newer.

## [1.0.0] - 2026-12-09

First public flagship release of **T3 LiranCode** — a pure, zero-JavaScript, dual-mode JSON theme for **T3 Code** combining warm charcoal / warm linen aesthetics with terracotta accents, editorial polish, emotional micro-interactions, and Chrome-verified performance.

### Highlights

- **Modular CSS Architecture & Pure JSON Build**
  - Refactored monolithic theme styling into 7 focused modules (`src/styles/00..06*.css`) compiled with `scripts/build.mjs` into `t3-lirancode.json` (`68,098` chars vs `74,244` pre-refactor baseline, zero external network assets or JS injection).
- **Zero-Lag Performance & True DOM Alignment**
  - Replaced global/bare `:has()` rules (`19` strictly scoped selectors total), minimized `backdrop-filter` to `4` lightweight surfaces, added `contain: layout style` / `contain: strict` isolation boundaries, and aligned sidebar & composer rules against verified T3 Code `app.asar` DOM structure (`[data-slot=sidebar-inner]` `mI` + `D7`, `[data-composer-drawer-layer]`, `[data-chat-composer-form]`).
  - Headless Chrome 3-trial median improvements: Sidebar `recalcStyle` **-82.6%**, Composer + 120 Skills `wall` **-81.5%** (`p95 = 2.40ms`), 120-msg Conversation + Usage `wall` **-97.6%**.
- **Brand, Sidebar & Localization Polish**
  - Pixel Shiba badge paired with terracotta `Didot` italic art **`T3`** + clean original **`LiranCode`** wordmark.
  - 2-row `32px` recessed Search bar + crisp **`项目`** / **`新建对话 ⌘N`** CTA row (`@container lc-sb-act` responsive keycap badge).
  - Native Chinese **`置顶`** / **`最近`** section headers, single-line **`• 运行中`** sonar pulse, dashed terracotta Draft rows (`[data-testid=sidebar-draft-row]`), curved L-elbow folder connectors, and 4 custom SVG-mask sidebar footer icons (Settings / PR / Issues / Usage).
- **6-State Emotional Pixel Companion & Day/Night Mood**
  - Original pixel Shiba Inu paired with **Night Warm Lantern** (dark) / **Day Steaming Coffee Mug** (light), warm bezel spill glow, and rising pixel steam/fireflies/sparkles across **Idle**, **Hover Greeting**, **Focus Listening**, **Typing Happy Hop**, **Pre-Launch Leap**, and **AI-Working Zoomies Patrol** states — driven purely by GPU `transform` + `opacity` with automatic `prefers-reduced-motion` support.
  - Day (sunburst + `"咖啡正好，慢慢把想法写成现实。"`) and Night (crescent & stars + `"夜色温柔，小柴和灯笼陪你慢慢把想法变成现实。"`) empty-thread welcome crest.
- **Full-App Editorial Consistency & Automated Gates**
  - Harmonized 396px Model Picker (horizontal `Reasoning` pills, bordered search, `Orchestrator` prism accent), warm stationery Thinking cards, Subagent row micro-feedback, `.chat-markdown-file-link` pills, `calt` code ligatures, right workspace preview panel + terminal drawer styling, Usage Dashboard precision quota gauges, and `61 + 61` WCAG AA contrast verification via `scripts/test.mjs`.
