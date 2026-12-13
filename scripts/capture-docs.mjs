#!/usr/bin/env node
/**
 * Zero-dependency headless Chrome documentation screenshot generator for T3 LiranCode v1.1.0.
 * Captures 5 high-DPI (2x) publication screenshots into assets/screenshots/ using the real
 * compiled t3-lirancode.json theme and real app.asar DOM hierarchy.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const THEME_PATH = path.join(ROOT, "t3-lirancode.json");
const OUT_DIR = path.join(ROOT, "assets", "screenshots");
const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function buildPaletteVarCss(theme) {
  const mapEntries = (obj) =>
    Object.entries(obj || {})
      .map(([k, v]) => {
        const kebab = k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
        return `--${kebab}:${v};--t3-${kebab}:${v};`;
      })
      .join("");
  const d = theme.colors || {};
  const l = theme.variants?.light || {};
  return `
    :root.dark {
      color-scheme: dark;
      --background:${d.canvas};--foreground:${d.text};--card:${d.surface};--surface:${d.surface};
      --chrome:${d.chrome};--border:${d.border};--muted-foreground:${d.mutedForeground};
      --sidebar:${d.sidebar};--sidebar-foreground:${d.sidebarForeground};--sidebar-muted-foreground:${d.sidebarMutedForeground};
      --sidebar-border:${d.sidebarBorder};--sidebar-row-hover:${d.sidebarRowHover};--sidebar-row-selected:${d.sidebarRowSelected};
      ${mapEntries(d)}
    }
    :root:not(.dark) {
      color-scheme: light;
      --background:${l.canvas};--foreground:${l.text};--card:${l.surface};--surface:${l.surface};
      --chrome:${l.chrome};--border:${l.border};--muted-foreground:${l.mutedForeground};
      --sidebar:${l.sidebar};--sidebar-foreground:${l.sidebarForeground};--sidebar-muted-foreground:${l.sidebarMutedForeground};
      --sidebar-border:${l.sidebarBorder};--sidebar-row-hover:${l.sidebarRowHover};--sidebar-row-selected:${l.sidebarRowSelected};
      ${mapEntries(l)}
    }
  `;
}

const HOST_BASE_CSS = `
  :where(*, *::before, *::after) { box-sizing: border-box; }
  :where(html, body) {
    margin: 0; padding: 0; background: var(--background); color: var(--foreground);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", ui-sans-serif, system-ui, sans-serif;
    font-size: 14px; line-height: 1.45;
  }
  :where(.flex) { display: flex; }
  :where(.inline-flex) { display: inline-flex; }
  :where(.grid) { display: grid; }
  :where(.relative) { position: relative; }
  :where(.absolute) { position: absolute; }
  :where(.isolate) { isolation: isolate; }
  :where(.shrink-0) { flex-shrink: 0; }
  :where(.flex-1) { flex: 1 1 0%; }
  :where(.flex-col) { flex-direction: column; }
  :where(.items-center) { align-items: center; }
  :where(.justify-between) { justify-content: space-between; }
  :where(.min-w-0) { min-width: 0; }
  :where(.w-full) { width: 100%; }
  :where(.gap-1) { gap: 4px; }
  :where(.gap-2) { gap: 8px; }
  :where(.truncate) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :where(.pointer-events-none) { pointer-events: none; }
  :where(.rounded-full) { border-radius: 9999px; }
  :where(.size-4) { width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center; }
  :where(svg.lucide) { width: 16px; height: 16px; flex-shrink: 0; display: inline-block; }
  :where(.text-sm) { font-size: 14px; }
  :where(.text-xs) { font-size: 12px; }
  :where(.text-3xl) { font-size: 26px; line-height: 1.18; }
  :where(.font-medium) { font-weight: 500; }
  :where(.tabular-nums) { font-variant-numeric: tabular-nums; }
  :where(.overflow-x-auto) { overflow-x: auto; }
  :where(.mx-auto) { margin-left: auto; margin-right: auto; }
  :where(.ms-auto) { margin-left: auto; }
  .flex-col { flex-direction: column; }
  .w-full { width: 100%; }
  .size-7 { width: 28px; height: 28px; }
  .bg-transparent { background-color: transparent; }
  .p-0 { padding: 0; }
  .border-0 { border-width: 0; }
  :where(a) { text-decoration: none; color: inherit; }
  :where(ul) { list-style: none; margin: 0; padding: 0; }
  :where(button, input) { font: inherit; color: inherit; background: transparent; border: 0; cursor: pointer; }
  :where(input) { cursor: text; outline: none; width: 100%; }
  :where([data-slot="sidebar"]) {
    width: 244px; min-width: 244px; max-width: 244px; height: 100vh;
    background: var(--sidebar); color: var(--sidebar-foreground);
  }
  :where([data-slot="sidebar-inner"]) {
    display: flex; flex-direction: column; height: 100%; overflow: hidden; padding: 8px; gap: 6px;
  }
  :where([data-testid="sidebar-row-card"], [data-testid="sidebar-row-folder"], [data-testid="sidebar-row-slim"]) {
    display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px;
  }
  :where([data-testid="sidebar-row-card"]) { padding: 0; }
  :where([data-testid="sidebar-row-card"] > div:last-child) { width: 100%; min-width: 0; flex: 1; }
  :where([data-testid="sidebar-row-folder"][data-sidebar-parent]) { position: relative; padding-left: 24px; height: 32px; }
  :where([data-testid="sidebar-row-folder"] > div:first-child) { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
  :where(.lc-cjk-badge) {
    width: 14px; min-height: 11px; right: -3px; bottom: -3px;
    background: var(--accent, #DF7A58); color: #fff; font-size: 8px; line-height: 1.1; text-align: center;
  }
  :where([data-workspace-area="conversation"]) {
    flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; background: var(--background);
  }
  :where([data-chat-column]) { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; height: 100%; }
  :where([data-chat-header]) {
    height: 44px; flex: none; display: flex; align-items: center; justify-content: space-between; padding: 0 18px;
  }
  :where(.lc-reading-width) { width: 100%; max-width: var(--chat-content-max-width, 56rem); margin: 0 auto; padding: 14px 20px; }
  :where([data-slot="composer-shell"]) { width: 100%; max-width: var(--chat-content-max-width, 56rem); margin: 0 auto; padding: 8px 20px 18px; }
  :where([data-slot="composer-host"]) { position: relative; border-radius: 14px; padding: 10px 12px; background: var(--surface); }
  :where([data-chat-composer-main-surface]) { position: relative; }
  :where(.composer-tiptap) { min-height: 44px; outline: none; }
  [data-composer-drawer-layer] { position: fixed; z-index: 50; display: flex; flex-direction: column; }
  :where([data-slot="popover-popup"]) { padding: 6px; background: var(--surface-overlay, var(--surface)); border: 1px solid var(--border); }
  :where([data-slot="combobox-item"]) { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; font-size: 13px; }
  :where([data-slot="combobox-item"] > [data-slot="combobox-item-content"]) { font-weight: 550; min-width: 112px; }
  :where([data-slot="combobox-item"] > [data-slot="kbd"]) { margin-left: auto; font-size: 11px; opacity: 0.72; }
  :where([data-slot="combobox-item"][aria-selected="true"]) { background: color-mix(in srgb, var(--o, #DF7A58) 14%, transparent); }
  :where([data-slot="tooltip-popup"]) { position: absolute; right: 12px; top: -32px; padding: 4px 8px; }
  :where([data-slot="sidebar-footer"] ul) {
    display: flex; flex-direction: row; align-items: center; justify-content: space-around; gap: 6px; padding: 4px; margin: 0;
  }
  :where(.min-h-0) { min-height: 0; }
  :where([data-model-picker-content]) { display: flex; }
  :where([data-model-picker-sidebar]) { display: flex; flex-direction: column; }
  :where([data-model-picker-sidebar] .min-h-full) { display: flex; }
  :where([data-model-picker-effort] [data-effort-level]) { display: flex; align-items: center; justify-content: space-between; }
  :where(header[class*="@container/usage-header"]) { display: flex; align-items: center; justify-content: space-between; padding: 10px 18px; border-bottom: 1px solid var(--border); }
  :where([data-slot="toggle-group"]) { display: inline-flex; align-items: center; gap: 2px; }
  :where([data-slot="toggle"]) { padding: 4px 10px; font-size: 12.5px; }
  :where(.lc-usage-grid) { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  :where(.lc-totals-grid) { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
  :where(.lc-pool-grid) { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; padding: 12px; border: 1px solid var(--border); }
`;

function wrapHtml({ dark = true, theme, bodyHtml, extraCss = "" }) {
  return `<!DOCTYPE html>
<html class="${dark ? "dark" : ""}">
<head>
<meta charset="utf-8" />
<style>${HOST_BASE_CSS}</style>
<style>${buildPaletteVarCss(theme)}</style>
<style>${extraCss}</style>
<style>${theme.css}</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}

function heroBodyHtml({ isDark }) {
  const sidebar = `
  <div data-slot="sidebar">
    <div data-slot="sidebar-inner">
      <div class="relative flex min-h-0 flex-1 flex-col">
        <div class="flex items-center justify-between" style="padding:2px 2px 4px;">
          <a aria-label="T3 Code 首页" href="#"><span><svg width="16" height="16" viewBox="0 0 16 16"><text x="0" y="13">T3</text></svg><span>Code</span></span></a>
        </div>
        <div class="w-full shrink-0" style="padding:2px 0 4px;">
          <div data-slot="sidebar-group" data-sidebar="group" class="z-[1]">
            <div class="flex items-center gap-1">
              <div class="flex h-8 min-w-0 flex-1 items-center gap-2 p-0 border-0 bg-transparent"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input type="search" placeholder="搜索" /></div>
              <div class="flex shrink-0 items-center">
                <button type="button" class="relative size-7 shrink-0 bg-transparent p-0 border-0" aria-label="项目"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg></button>
                <button type="button" class="relative size-7 shrink-0 bg-transparent p-0 border-0" aria-label="新建会话"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg></button>
              </div>
            </div>
          </div>
        </div>
        <div data-slot="scroll-area" class="h-auto min-h-0 flex-1" style="flex:1;min-height:0;overflow:hidden;">
          <div data-slot="scroll-area-viewport">
            <div data-slot="sidebar-content" data-sidebar="content" style="display:flex;flex-direction:column;">
              <ul>
                <li data-testid="sidebar-pinned-header"></li>
                <li data-thread-item="true"><a data-testid="sidebar-row-slim" href="#"><div><span class="relative isolate flex shrink-0"><span class="size-4" data-slot="project-monogram" style="background:rgba(223,122,88,.18);color:var(--o);font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">T</span><span class="pointer-events-none absolute rounded-full" aria-hidden="true" style="background:var(--o);color:#fff;">3</span></span><span class="text-sm truncate">t3-liran-code · v1.1</span></div><span class="group/sidebar-status-slot"><time class="tabular-nums">2m</time></span></a></li>
                <li data-thread-item="true"><a data-testid="sidebar-row-folder" data-sidebar-parent="true" href="#"><div><span class="size-4"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18l6-6-6-6"/></svg></span><span class="text-sm truncate">UI 视觉精修与测试</span></div><span class="group/sidebar-status-slot"><time class="tabular-nums">6m</time></span></a></li>
                <li data-testid="sidebar-pinned-divider"></li>
                <li data-testid="sidebar-working-h"><button data-testid="sidebar-working-shelf-toggle" aria-expanded="true"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 9 6 6 6-6"/></svg><span aria-hidden="true">Running</span><span>1</span></button></li>
                <li data-thread-item="true"><a data-testid="sidebar-row-card" href="#"><div><div><span class="relative isolate flex shrink-0"><span class="size-4" data-slot="project-monogram" style="background:rgba(223,122,88,.18);color:var(--o);font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">O</span></span><span class="text-secondary-label">orchestrator</span><span class="group/sidebar-status-slot"><span class="font-medium"><span>Working</span><span aria-hidden="true">运行中</span></span></span></div><div><span class="text-sm truncate">构建发布 v1.1.0 截图</span></div><div class="flex items-center"><span class="text-xs truncate">main</span><span class="text-xs tabular-nums">+128/-14</span></div></div></a></li>
                <li style="list-style:none;padding:4px 0 2px;"><div role="button" data-testid="sidebar-draft-row" style="padding:7px 10px;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;"><span style="font-weight:500;">草稿 · 新主题配色灵感</span><span style="font-size:11px;opacity:.68;">draft</span></div></li>
                <li data-thread-item="true"><a data-testid="sidebar-row-card" aria-current="page" href="#"><div><div><span class="relative isolate flex shrink-0"><span class="size-4" data-slot="project-monogram" style="background:rgba(223,122,88,.18);color:var(--o);font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">L</span><span class="pointer-events-none absolute rounded-full" aria-hidden="true" style="background:var(--o);color:#fff;">2</span></span><span class="text-secondary-label">t3-liran-code</span><span class="group/sidebar-status-slot"><time class="tabular-nums">12m</time></span></div><div><span class="text-sm truncate">六态像素小柴交互动效</span></div><div class="flex items-center"><span class="text-xs truncate">feat/pet</span><span class="text-xs tabular-nums">+64/-8</span></div></div></a></li>
                <li data-thread-item="true"><a data-testid="sidebar-row-folder" data-sidebar-parent="true" href="#"><div><span class="size-4"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/></svg></span><span class="text-sm truncate">显卡合成动效与对比度</span></div><span class="group/sidebar-status-slot"><time class="tabular-nums">18m</time></span></a></li>
                <li data-thread-item="true"><a data-testid="sidebar-row-slim" href="#"><div><span class="size-4" data-slot="project-monogram" style="background:rgba(127,127,127,.14);font-size:10px;display:inline-flex;align-items:center;justify-content:center;">C</span><span class="text-sm truncate">Chrome 无头跑分验证</span></div><span class="group/sidebar-status-slot"><time class="tabular-nums">1h</time></span></a></li>
                <li data-testid="sidebar-settled-h"><button data-testid="sidebar-settled-shelf-toggle" aria-expanded="true"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 9 6 6 6-6"/></svg><span aria-hidden="true">Settled</span><span>2</span></button></li>
                <li data-thread-item="true"><a data-testid="sidebar-row-slim" href="#"><div><span class="size-4"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 13 4 4L19 7"/></svg></span><span class="text-sm truncate">右侧面板与终端统一</span></div><span class="group/sidebar-status-slot"><time class="tabular-nums">2h</time></span></a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div data-slot="sidebar-footer" style="margin-top:auto;">
        <ul data-slot="sidebar-menu">
          <li><button type="button" data-slot="sidebar-menu-button" aria-label="设置"><svg class="lucide" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/></svg></button></li>
          <li><button type="button" data-slot="sidebar-menu-button" aria-label="PR"><svg class="lucide" viewBox="0 0 24 24"><path d="M6 3v12"/></svg></button></li>
          <li><button type="button" data-slot="sidebar-menu-button" aria-label="Issues"><svg class="lucide" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg></button></li>
          <li><button type="button" data-slot="sidebar-menu-button" aria-label="用量"><svg class="lucide" viewBox="0 0 24 24"><path d="M4 20V10"/></svg></button></li>
          <li style="margin-left:auto;"><button type="button" data-slot="sidebar-menu-button" aria-label="刷新" style="padding:4px 6px;"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg></button></li>
        </ul>
      </div>
    </div>
  </div>`;

  const main = `
  <div data-workspace-area="conversation" style="height:100vh;overflow:hidden;">
    <div data-chat-column="true" style="height:100%;">
      <div data-chat-header="true">
        <span style="font-weight:550;">六态像素小柴交互动效 &amp; 全站性能重构</span>
        <span class="text-xs" style="opacity:.66;">t3-liran-code · 56rem</span>
      </div>
      <div class="messages-timeline-scroll" style="flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;">
        <div class="lc-reading-width mx-auto" style="display:flex;flex-direction:column;gap:10px;">
          <div data-timeline-row-kind="message" data-message-role="user" style="display:flex;justify-content:flex-end;">
            <div data-user-message-bubble="true">帮我把小柴做出 6 种情绪状态，再把右侧面板、文件胶囊和空白页开场都统一起来，同时保持极速零卡顿！</div>
          </div>
          <div data-timeline-row-kind="thinking"><button type="button" class="group/live-work" style="display:inline-flex;align-items:center;gap:6px;padding:3px 8px;font-size:13px;"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4.5a2.5 2.5 0 0 0-4.96-.46 2.5 2.5 0 0 0-1.98 3 2.5 2.5 0 0 0-1.32 4.24 3 3 0 0 0 .34 5.58 2.5 2.5 0 0 0 2.96 3.08A2.5 2.5 0 0 0 12 20.5"/><path d="M12 4.5a2.5 2.5 0 0 1 4.96-.46 2.5 2.5 0 0 1 1.98 3 2.5 2.5 0 0 1 1.32 4.24 3 3 0 0 1-.34 5.58 2.5 2.5 0 0 1-2.96 3.08A2.5 2.5 0 0 1 12 20.5"/></svg><span>Thinking...</span></button></div>
          <div data-timeline-row-kind="work">
            <div role="button" data-v2-item-type="reasoning" aria-expanded="true" style="display:flex;flex-direction:column;gap:4px;">
              <div style="display:flex;align-items:center;gap:6px;font-size:13px;"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/></svg><span>已思考 · 核对真实 app.asar 结构与 GPU 动效帧率</span></div>
              <div class="ms-7">全部动效锁死在 transform + opacity 与 contain: strict 隔离框内；Chrome 三轮实测输入延迟 p95 = 2.90ms（总耗时较重构前 -81.4%）。</div>
            </div>
          </div>
          <div data-v2-item-type="subagent" style="display:flex;align-items:center;gap:6px;padding:5px 8px;font-size:13px;"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="4"/></svg><span>Subagent · WCAG AA 双模式对比度核验通过</span><svg class="lucide" style="margin-left:auto;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 18 6-6-6-6"/></svg></div>
          <div data-timeline-row-kind="message">
            <div class="chat-markdown">
              <p>已完成全部 6 态像素伴侣联动与视觉统一：核心规则放在 <a class="chat-markdown-file-link" href="#file">03-composer-pet.css:51</a> 与 <a class="chat-markdown-file-link" href="#file2">02-conversation-glow.css:1</a>，详情可查看 <a href="#spec">WCAG 对比度说明</a>。</p>
              <div class="chat-markdown-codeblock"><div style="display:flex;justify-content:space-between;padding:6px 12px;font-size:12px;"><span>css</span><span>contain: strict</span></div><pre style="margin:0;padding:10px 14px;"><code>[data-chat-composer-form]:has(button[type=submit]:not(:disabled)) {
  --pa: lcPetHappy .92s ease-in-out infinite; /* GPU transform + opacity */
}</code></pre></div>
            </div>
          </div>
        </div>
        <div data-slot="composer-shell" style="padding-top:46px;">
          <form data-chat-composer-form="true">
            <div class="relative">
              <div data-chat-composer-main-surface="true">
                <div data-slot="composer-host">
                  <div data-chat-composer-surface="true">
                    <div class="composer-tiptap"><p style="margin:0;">${isDark ? "夜晚灯笼与小柴正在待命中 — 试试输入触发跳跃…" : "午后热咖啡与小柴正在陪伴中 — 试试鼠标悬停或打字…"}</p></div>
                    <div class="flex items-center justify-between" style="padding-top:6px;">
                      <button type="button" data-chat-provider-model-picker="true" aria-label="Orchestrator" style="padding:4px 10px;font-size:12.5px;display:inline-flex;align-items:center;gap:6px;"><span>Orchestrator</span><span style="opacity:.62;">High</span></button>
                      <button type="submit" style="width:28px;height:28px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;"><span class="absolute"></span><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>`;

  const rightPanel = `
  <div data-workspace-area="panel" data-preview-panel-mode="inline" style="width:276px;min-width:276px;height:100vh;display:flex;flex-direction:column;position:relative;">
    <div role="separator" style="position:absolute;left:-2px;top:0;bottom:0;width:4px;display:flex;justify-content:center;"><span style="width:1px;height:100%;"></span></div>
    <div data-right-panel-tabbar="true" style="display:flex;align-items:center;gap:4px;padding:7px 10px;">
      <div data-active-tab="true" data-selected-tab="true" style="padding:4px 10px;font-size:12px;font-weight:500;">03-composer-pet.css</div>
      <div data-active-tab="false" style="padding:4px 10px;font-size:12px;opacity:.75;">Diff</div>
    </div>
    <div data-right-panel-surface-content="true" style="padding:10px;flex:1;display:flex;flex-direction:column;gap:4px;font-size:12.5px;">
      <div style="font-size:11px;opacity:.56;padding:2px 8px 4px;">WORKSPACE FILES</div>
      <div role="treeitem" style="padding:6px 8px;">src/palette.json</div>
      <div role="treeitem" style="padding:6px 8px;">src/styles/01-brand-sidebar.css</div>
      <div role="treeitem" style="padding:6px 8px;">src/styles/02-conversation-glow.css</div>
      <div role="treeitem" style="padding:6px 8px;background:var(--o-tint);color:var(--o);font-weight:500;">src/styles/03-composer-pet.css</div>
      <div role="treeitem" style="padding:6px 8px;">src/styles/04-messages-markdown.css</div>
      <div role="treeitem" style="padding:6px 8px;">src/styles/06-usage-dashboard.css</div>
    </div>
    <aside data-thread-terminal-drawer="true" style="padding:12px 14px;font-family:'SF Mono',ui-monospace,monospace;font-size:11.5px;line-height:1.55;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;opacity:.76;">
        <span>zsh · t3-liran-code</span>
        <span class="pointer-events-auto inline-flex" style="padding:2px 8px;border-radius:6px;font-size:11px;">Clear</span>
      </div>
      <div style="opacity:.86;">$ node scripts/test.mjs</div>
      <div style="color:var(--o);margin-top:2px;">✓ ALL TESTS PASSED · SYNC_OK</div>
    </aside>
  </div>`;

  return `<div style="display:flex;width:1440px;height:860px;overflow:hidden;">${sidebar}${main}${rightPanel}</div>`;
}

function welcomePaneHtml(isDark) {
  return `
  <div data-workspace-area="conversation" style="height:100vh;width:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding:36px 32px 42px;position:relative;overflow:hidden;">
    <div data-chat-composer-overlay="true" style="text-align:center;margin-bottom:58px;">
      <h1 style="font-size:24px;font-weight:500;margin:0;">New thread in <span data-draft-project-trigger="true">t3-liran-code</span></h1>
    </div>
    <div data-slot="composer-shell" style="padding:0;max-width:520px;width:100%;">
      <form data-chat-composer-form="true">
        <div class="relative">
          <div data-chat-composer-main-surface="true">
            <div data-slot="composer-host">
              <div data-chat-composer-surface="true">
                <div class="composer-tiptap"><p style="margin:0;">${isDark ? "夜灯笼与萤火虫微光伴随…" : "热咖啡微热气与手绘微颗粒纸感…"}</p></div>
                <div class="flex items-center justify-between" style="padding-top:6px;">
                  <button type="button" data-chat-provider-model-picker="true" aria-label="Orchestrator" style="padding:4px 10px;font-size:12.5px;">Orchestrator</button>
                  <button type="submit" style="width:28px;height:28px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;"><span class="absolute"></span><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  </div>`;
}

function companionAndPickerHtml() {
  const skills = [
    ["$build", "编译打包 t3-lirancode.json", "⌘B"],
    ["$test", "运行全站静态与 WCAG 检测", "⌘T"],
    ["$benchmark", "启动无头 Chrome 性能跑分", "⌘P"],
    ["$release", "构建并推送发行版", "↵"],
  ]
    .map(
      ([k, desc, kbd], idx) => `<div data-slot="combobox-item" role="menuitem" ${idx === 0 ? 'aria-selected="true" data-selected="true"' : ""}>
        <div data-slot="combobox-item-content"><div>${k}</div></div>
        <span class="text-xs" style="opacity:.78;">${desc}</span>
        <span data-slot="kbd">${kbd}</span>
      </div>`
    )
    .join("");

  return `
  <div style="height:620px;width:1280px;display:flex;flex-direction:row;align-items:flex-end;gap:46px;padding:34px 52px 42px;overflow:hidden;background:var(--background);position:relative;">
    <div style="flex:1;min-width:0;position:relative;padding-top:260px;" data-workspace-area="conversation">
      <div data-slot="composer-shell" style="padding:0;">
        <form data-chat-composer-form="true">
          <div class="relative">
            <div data-chat-composer-main-surface="true">
              <div data-slot="composer-host">
                <div data-chat-composer-surface="true">
                  <div class="composer-tiptap"><p style="margin:0;">$build 验证六态像素伴侣与光学毛玻璃驾驶舱</p></div>
                  <div class="flex items-center justify-between" style="padding-top:8px;">
                    <button type="button" data-chat-provider-model-picker="true" aria-label="Orchestrator" data-popup-open="true" style="padding:4px 10px;font-size:12.5px;">Orchestrator</button>
                    <button type="submit" style="width:28px;height:28px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;"><span class="absolute"></span><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
        <div data-composer-drawer-layer="true" style="position:absolute;left:0;bottom:148px;width:460px;">
          <div data-slot="tooltip-popup" style="font-size:11.5px;">Skill: $build</div>
          <div data-slot="popover-popup">${skills}</div>
        </div>
      </div>
    </div>
    <div data-slot="popover-popup" style="position:relative;max-height:none !important;flex:none;">
      <div data-slot="popover-viewport">
        <div data-current="true">
          <div class="flex flex-col min-h-0">
            <div data-model-picker-content="true">
              <div data-model-picker-sidebar="true">
                <div class="min-h-0 flex-1 overflow-y-auto">
                  <div class="relative flex min-h-full flex-col gap-1 p-1">
                    <div data-model-picker-provider="favorites"><button type="button" aria-pressed="true"><svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z"/></svg></button></div>
                    <div aria-hidden="true" class="border-b"></div>
                    <div data-model-picker-provider="openai"><button type="button" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/></svg></button></div>
                    <div data-model-picker-provider="anthropic"><button type="button" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="4"/></svg></button></div>
                    <div data-model-picker-provider="antigravity"><button type="button" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18l8-13 8 13H4z"/></svg></button></div>
                  </div>
                </div>
                <div class="shrink-0 p-1 pt-0"><button type="button" aria-label="Add provider"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg></button></div>
              </div>
              <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
                <label style="display:block;"><div><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/></svg><input data-slot="combobox-input" placeholder="搜索模型..." /></div></label>
                <div class="virtualized-scroll-fade">
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>SWE-2.1 · Devin</div></div><span data-slot="kbd">⌘2</span></div>
                  <div data-slot="combobox-item" aria-selected="true" data-selected="true"><div data-slot="combobox-item-content"><div>DeepSeek V4.1 Flash · WorkBuddy</div></div><span data-slot="kbd">⌘3</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Orchestrator (Neon) A1</div></div><span data-slot="kbd">⌘4</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Orchestrator (Neon) A2</div></div><span data-slot="kbd">⌘5</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Orchestrator (Neon) A3</div></div><span data-slot="kbd">⌘6</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Orchestrator (Neon) A4</div></div><span data-slot="kbd">⌘7</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Orchestrator (Neon) A5</div></div><span data-slot="kbd">⌘8</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Claude Sonnet 4.6</div></div><span data-slot="kbd">⌘9</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>GPT-5.4 Codex</div></div><span data-slot="kbd">⌘0</span></div>
                  <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Gemini 3.1 Pro</div></div><span data-slot="kbd">⌘-</span></div>
                </div>
              </div>
            </div>
            <div data-model-picker-effort="true">
              <div><div><span>Reasoning</span><span>Orchestrator</span></div></div>
              <div role="radiogroup" class="flex-col">
                <button type="button" data-effort-level="low" class="w-full" aria-checked="false"><span>Low</span><svg viewBox="0 0 24 24" width="12" height="12"><path d="M5 13l4 4L19 7"/></svg></button>
                <button type="button" data-effort-level="medium" class="w-full" aria-checked="false"><span>Medium</span><svg viewBox="0 0 24 24" width="12" height="12"><path d="M5 13l4 4L19 7"/></svg></button>
                <button type="button" data-effort-level="high" class="w-full" aria-checked="true"><span>High</span><svg viewBox="0 0 24 24" width="12" height="12"><path d="M5 13l4 4L19 7"/></svg></button>
                <button type="button" data-effort-level="xhigh" class="w-full" aria-checked="false"><span>Extra High</span><svg viewBox="0 0 24 24" width="12" height="12"><path d="M5 13l4 4L19 7"/></svg></button>
                <button type="button" data-effort-level="max" class="w-full" aria-checked="false"><span>Max</span><svg viewBox="0 0 24 24" width="12" height="12"><path d="M5 13l4 4L19 7"/></svg></button>
                <button type="button" data-effort-level="ultra" class="w-full" aria-checked="false"><span>Ultra</span><svg viewBox="0 0 24 24" width="12" height="12"><path d="M5 13l4 4L19 7"/></svg></button>
              </div>
            </div>
          </div>
          <div>
            <div role="radiogroup"><button type="button" role="radio" data-checked="true">Fast</button><button type="button" role="radio">Standard</button></div>
            <button type="button" data-composer-permissions-trigger="true">完全访问 ⌄</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function usagePaneHtml() {
  return `
  <section style="height:100vh;width:100%;display:flex;flex-direction:column;background:var(--background);overflow:hidden;">
    <header class="@container/usage-header">
      <strong>Usage Dashboard</strong>
      <div data-slot="toggle-group" data-variant="segmented">
        <button data-slot="toggle" type="button" aria-pressed="false">24h</button>
        <button data-slot="toggle" type="button" aria-pressed="true" data-pressed="true">7d</button>
        <button data-slot="toggle" type="button" aria-pressed="false">30d</button>
        <button data-slot="toggle" type="button" aria-pressed="false">90d</button>
      </div>
    </header>
    <div style="flex:1;overflow:hidden;">
      <div data-slot="scroll-area-viewport" style="padding:16px 20px;height:100%;">
        <div data-slot="toggle-group" data-variant="segmented" style="margin-bottom:14px;">
          <button data-slot="toggle" type="button" aria-pressed="true" data-pressed="true">Cost</button>
          <button data-slot="toggle" type="button" aria-pressed="false">Tokens</button>
          <button data-slot="toggle" type="button" aria-pressed="false">Limits</button>
        </div>
        <section class="grid lc-usage-grid">
          <div>
            <dl style="display:flex;justify-content:space-between;"><dt>Anthropic</dt><dd class="tabular-nums" style="margin:0;font-weight:600;">$18.40</dd></dl>
            <dl style="display:flex;justify-content:space-between;"><dt>OpenAI</dt><dd class="tabular-nums" style="margin:0;font-weight:600;">$12.15</dd></dl>
            <dl style="display:flex;justify-content:space-between;"><dt>Google</dt><dd class="tabular-nums" style="margin:0;font-weight:600;">$4.80</dd></dl>
          </div>
          <div>
            <div style="position:relative;">
              <svg viewBox="0 0 260 76" width="260" height="76"><line class="text-border" x1="0" y1="62" x2="260" y2="62" stroke="currentColor"/><path fill="none" stroke="var(--o, #DF7A58)" stroke-width="2" d="M0 64 L52 46 L104 52 L156 26 L208 32 L260 12"/></svg>
              <div class="surface-glass" style="padding:3px 8px;display:inline-block;font-size:11.5px;">Peak: $4.20</div>
            </div>
          </div>
        </section>
        <section style="margin-top:12px;">
          <dl class="grid lc-totals-grid" style="margin:0;">
            <div><dt class="text-xs" style="opacity:.68;">Requests</dt><dd class="tabular-nums" style="margin:2px 0 0;font-weight:600;">1,420</dd></div>
            <div><dt class="text-xs" style="opacity:.68;">Input</dt><dd class="tabular-nums" style="margin:2px 0 0;font-weight:600;">2.4M</dd></div>
            <div><dt class="text-xs" style="opacity:.68;">Output</dt><dd class="tabular-nums" style="margin:2px 0 0;font-weight:600;">680K</dd></div>
            <div><dt class="text-xs" style="opacity:.68;">Cache</dt><dd class="tabular-nums" style="margin:2px 0 0;font-weight:600;">84%</dd></div>
            <div><dt class="text-xs" style="opacity:.68;">Total</dt><dd class="tabular-nums" style="margin:2px 0 0;font-weight:600;">$35.35</dd></div>
          </dl>
        </section>
        <section style="margin-top:12px;">
          <div class="overflow-x-auto">
            <table class="w-full"><thead><tr><th style="padding:7px 10px;">Model</th><th>Tokens</th><th>Cost</th></tr></thead><tbody><tr><td style="padding:7px 10px;">Claude Sonnet 4.6</td><td class="tabular-nums">1.8M</td><td class="tabular-nums">$18.40</td></tr></tbody></table>
          </div>
        </section>
        <div class="grid lc-pool-grid" style="margin-top:12px;">
          <div class="@container/pool"><span class="text-3xl tabular-nums">64%</span><button type="button" class="w-full flex items-center" style="height:24px;position:relative;margin-top:4px;"><div aria-hidden="true" style="width:64%;height:100%;"><div style="height:100%;"><div style="background:var(--o, #DF7A58);height:100%;"></div></div></div><span aria-hidden="true" style="left:50%;position:absolute;top:0;bottom:0;"></span><span class="ms-auto">5h pool</span></button></div>
          <div class="@container/pool"><span class="text-3xl tabular-nums">41%</span><button type="button" class="w-full flex items-center" style="height:24px;position:relative;margin-top:4px;"><div aria-hidden="true" style="width:41%;height:100%;"><div style="height:100%;"><div style="background:var(--o, #DF7A58);height:100%;"></div></div></div><span aria-hidden="true" style="left:50%;position:absolute;top:0;bottom:0;"></span><span class="ms-auto">Weekly</span></button></div>
          <div class="@container/pool"><span class="text-3xl tabular-nums">19%</span><button type="button" class="w-full flex items-center" style="height:24px;position:relative;margin-top:4px;"><div aria-hidden="true" style="width:19%;height:100%;"><div style="height:100%;"><div style="background:var(--o, #DF7A58);height:100%;"></div></div></div><span aria-hidden="true" style="left:50%;position:absolute;top:0;bottom:0;"></span><span class="ms-auto">Burst</span></button></div>
        </div>
      </div>
    </div>
  </section>`;
}

function splitIframePage(leftHtml, rightHtml) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;display:flex;width:100vw;height:100vh;overflow:hidden;">
    <iframe style="border:0;width:50%;height:100%;display:block;" srcdoc="${esc(leftHtml)}"></iframe>
    <div style="width:1px;background:rgba(127,127,127,.22);flex:none;"></div>
    <iframe style="border:0;flex:1;height:100%;display:block;" srcdoc="${esc(rightHtml)}"></iframe>
  </body></html>`;
}

async function launchChrome() {
  assert.ok(fs.existsSync(CHROME_BIN), `Chrome binary not found at ${CHROME_BIN}`);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "t3lc-docs-"));
  const chrome = spawn(
    CHROME_BIN,
    ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${userDataDir}`, "--no-first-run", "--no-default-browser-check", "--disable-gpu-sandbox", "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] }
  );
  const exitPromise = new Promise((r) => chrome.once("exit", r));
  const devtoolsUrl = await new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => reject(new Error(`Chrome launch timeout: ${stderr}`)), 10_000);
    chrome.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
  });
  const baseHttp = devtoolsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*/, "");
  let pageTarget = (await (await fetch(`${baseHttp}/json/list`)).json()).find((t) => t.type === "page");
  if (!pageTarget) pageTarget = await (await fetch(`${baseHttp}/json/new?about:blank`, { method: "PUT" })).json();

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", (e) => reject(new Error(e.message || "WS error")), { once: true });
  });
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  await send("Page.enable");
  await send("Runtime.enable");

  const close = async () => {
    try { await Promise.race([send("Browser.close"), new Promise((r) => setTimeout(r, 400))]); } catch {}
    try { ws.close(); } catch {}
    if (chrome.exitCode === null) chrome.kill("SIGTERM");
    await exitPromise;
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  };
  return { send, close };
}

async function capture(send, { filename, width, height, html, waitMs = 450 }) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });
  const { frameTree } = await send("Page.getFrameTree");
  await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
  await send("Runtime.evaluate", {
    awaitPromise: true,
    expression: `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, ${waitMs}))))`,
  });
  const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  const out = path.join(OUT_DIR, filename);
  fs.writeFileSync(out, Buffer.from(data, "base64"));
  return { filename, bytes: fs.statSync(out).size, width, height };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const theme = JSON.parse(fs.readFileSync(THEME_PATH, "utf8"));
  const chrome = await launchChrome();
  try {
    const shots = [
      {
        filename: "hero-dark.png",
        width: 1440,
        height: 860,
        html: wrapHtml({ dark: true, theme, bodyHtml: heroBodyHtml({ isDark: true }) }),
      },
      {
        filename: "hero-light.png",
        width: 1440,
        height: 860,
        html: wrapHtml({ dark: false, theme, bodyHtml: heroBodyHtml({ isDark: false }) }),
      },
      {
        filename: "welcome-day-night.png",
        width: 1280,
        height: 480,
        html: splitIframePage(
          wrapHtml({ dark: false, theme, bodyHtml: welcomePaneHtml(false) }),
          wrapHtml({ dark: true, theme, bodyHtml: welcomePaneHtml(true) })
        ),
      },
      {
        filename: "companion-and-picker.png",
        width: 1280,
        height: 620,
        html: wrapHtml({ dark: false, theme, bodyHtml: companionAndPickerHtml() }),
      },
      {
        filename: "usage-dashboard.png",
        width: 1280,
        height: 540,
        html: splitIframePage(
          wrapHtml({ dark: true, theme, bodyHtml: usagePaneHtml() }),
          wrapHtml({ dark: false, theme, bodyHtml: usagePaneHtml() })
        ),
      },
    ];
    for (const s of shots) {
      const res = await capture(chrome.send, s);
      console.log(`Captured ${res.filename} (${res.width}x${res.height}@2x, ${res.bytes.toLocaleString()} bytes)`);
    }
  } finally {
    await chrome.close();
  }
}

main();
