#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASELINE_PATH =
  "/Users/liran/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/e4eefc79-f902-4b5c-bc1e-80d28c21b330/scratch/baseline-t3-lirancode.json";
const REFACTORED_PATH = path.join(ROOT, "t3-lirancode.json");
const DEFAULT_SCREENSHOT_DIR =
  "/Users/liran/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/1087186b-f9f4-4c4b-930e-dddc3688b5dc";

const TRIALS = 3;

function parseArgs(argv) {
  let screenshotDir = process.env.SCREENSHOT_DIR || DEFAULT_SCREENSHOT_DIR;
  let baselinePath = process.env.BASELINE_PATH || BASELINE_PATH;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--screenshot-dir=")) {
      screenshotDir = arg.slice("--screenshot-dir=".length);
    } else if (arg === "--screenshot-dir" && argv[i + 1]) {
      screenshotDir = argv[++i];
    } else if (arg.startsWith("--baseline=")) {
      baselinePath = arg.slice("--baseline=".length);
    } else if (arg === "--baseline" && argv[i + 1]) {
      baselinePath = argv[++i];
    }
  }
  return { screenshotDir, baselinePath };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildPaletteVarCss(paletteObj) {
  if (!paletteObj) return "";
  const mapEntries = (obj) =>
    Object.entries(obj || {})
      .map(([k, v]) => {
        const kebab = k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
        return `--${kebab}:${v};--t3-${kebab}:${v};`;
      })
      .join("");
  const darkVars = mapEntries(paletteObj.colors);
  const lightVars = mapEntries(paletteObj.variants?.light);
  const d = paletteObj.colors || {};
  const l = paletteObj.variants?.light || {};
  return `
    :root.dark {
      --background:${d.canvas || "#171615"};
      --foreground:${d.text || "#F2F0EC"};
      --card:${d.surface || "#22211E"};
      --surface:${d.surface || "#22211E"};
      --chrome:${d.chrome || "#1D1C1A"};
      --border:${d.border || "#2F2D29"};
      --muted-foreground:${d.mutedForeground || "#9E9B95"};
      ${darkVars}
    }
    :root:not(.dark) {
      --background:${l.canvas || "#FAF8F4"};
      --foreground:${l.text || "#171614"};
      --card:${l.surface || "#FFFFFF"};
      --surface:${l.surface || "#FFFFFF"};
      --chrome:${l.chrome || "#F3F0E8"};
      --border:${l.border || "#E5E1D6"};
      --muted-foreground:${l.mutedForeground || "#68665F"};
      ${lightVars}
    }
  `;
}

// Low-specificity structural styles simulating T3 Code host layout/Tailwind primitives
const HOST_BASE_CSS = `
  :where(*, *::before, *::after) { box-sizing: border-box; }
  :where(html, body) {
    margin: 0;
    padding: 0;
    background: var(--background);
    color: var(--foreground);
    font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    line-height: 1.45;
  }
  :where(body) {
    font-size: 14px;
  }
  :where(.flex) { display: flex; }
  :where(.inline-flex) { display: inline-flex; }
  :where(.grid) { display: grid; }
  :where(.hidden) { display: none; }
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
  :where(.gap-3) { gap: 12px; }
  :where(.px-2) { padding-left: 8px; padding-right: 8px; }
  :where(.py-1) { padding-top: 4px; padding-bottom: 4px; }
  :where(.py-2) { padding-top: 8px; padding-bottom: 8px; }
  :where(.truncate) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :where(.pointer-events-none) { pointer-events: none; }
  :where(.rounded-full) { border-radius: 9999px; }
  :where(.size-4) { width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center; }
  :where(svg.lucide) { width: 16px; height: 16px; flex-shrink: 0; display: inline-block; }
  :where(.text-sm) { font-size: 14px; }
  :where(.text-xs) { font-size: 12px; }
  :where(.text-3xl) { font-size: 28px; line-height: 1.2; }
  :where(.font-medium) { font-weight: 500; }
  :where(.overflow-x-auto) { overflow-x: auto; }
  :where(.mx-auto) { margin-left: auto; margin-right: auto; }
  /* Real T3 Code competing non-:where() Tailwind utilities (must lose to our !important overrides) */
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
    width: 196px;
    min-width: 196px;
    max-width: 196px;
    height: 900px;
    background: var(--sidebar, var(--chrome));
    color: var(--sidebar-foreground, var(--foreground));
  }
  :where([data-slot="sidebar-inner"]) {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 8px;
    gap: 8px;
  }
  :where([data-testid="sidebar-row-card"], [data-testid="sidebar-row-folder"], [data-testid="sidebar-row-slim"]) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    color: var(--sidebar-foreground, var(--foreground));
  }
  :where([data-testid="sidebar-row-card"]) {
    padding: 0;
  }
  :where([data-testid="sidebar-row-card"] > div:last-child) {
    width: 100%;
    min-width: 0;
    flex: 1;
  }
  :where([data-testid="sidebar-row-folder"][data-sidebar-parent]) {
    position: relative;
    padding-left: 24px;
    height: 32px;
  }
  :where([data-testid="sidebar-row-folder"] > div:first-child) {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 1;
  }
  :where(.lc-cjk-badge) {
    width: 14px;
    min-height: 11px;
    right: -3px;
    bottom: -3px;
    background: var(--accent, #DF7A58);
    color: #fff;
    font-size: 8px;
    line-height: 1.1;
    text-align: center;
  }
  :where([data-workspace-area="conversation"]) {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: var(--canvas, var(--background));
  }
  :where([data-chat-column]) {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    min-width: 0;
  }
  :where([data-chat-header]) {
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 16px;
  }
  :where(.lc-reading-width) {
    width: 100%;
    max-width: var(--chat-content-max-width, 48rem);
    margin: 0 auto;
    padding: 16px;
  }
  :where([data-slot="composer-shell"]) {
    width: 100%;
    max-width: var(--chat-content-max-width, 48rem);
    margin: 0 auto;
    padding: 12px 16px 18px;
  }
  :where([data-slot="composer-host"]) {
    position: relative;
    border-radius: 14px;
    padding: 10px 12px;
    background: var(--surface);
  }
  [data-slot="composer-host"]::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    border: 1px solid transparent;
    border-radius: inherit;
  }
  :where([data-chat-composer-main-surface]) {
    position: relative;
  }
  :where(.composer-tiptap) {
    min-height: 44px;
    outline: none;
  }
  [data-composer-drawer-layer] {
    position: fixed;
    z-index: 50;
    display: flex;
    flex-direction: column;
  }
  :where([data-slot="popover-popup"]) {
    padding: 6px;
    max-height: 320px;
    overflow-y: auto;
    background: var(--surface-overlay, var(--surface));
    border: 1px solid var(--border);
  }
  :where([data-slot="combobox-item"]) {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 10px;
    border-radius: 8px;
    font-size: 13px;
  }
  :where([data-slot="combobox-item"] > [data-slot="combobox-item-content"]) {
    font-weight: 550;
    min-width: 110px;
  }
  :where([data-slot="combobox-item"] > [data-slot="kbd"]) {
    margin-left: auto;
    font-size: 11px;
    opacity: 0.72;
  }
  :where([data-slot="combobox-item"][aria-selected="true"]) {
    background: color-mix(in srgb, var(--o, #DF7A58) 14%, transparent);
  }
  :where([data-slot="tooltip-popup"]) {
    position: absolute;
    right: 12px;
    top: -32px;
    padding: 4px 8px;
  }
  :where(header[class*="@container/usage-header"]) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 18px;
    border-bottom: 1px solid var(--border);
  }
  :where([data-slot="toggle-group"]) {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  :where([data-slot="toggle"]) {
    padding: 4px 10px;
  }
  :where(.lc-usage-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  :where(.lc-totals-grid) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 12px;
  }
  :where(.lc-pool-grid) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    padding: 12px;
    border: 1px solid var(--border);
  }
  :where([data-slot="sidebar-footer"] ul) {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-around;
    gap: 6px;
    padding: 6px 4px;
    margin: 0;
  }
  :where([data-model-picker-content]) { display: flex; }
  :where([data-model-picker-sidebar] .min-h-full) { display: flex; }
  :where([data-model-picker-effort] [data-effort-level]) { display: flex; align-items: center; justify-content: space-between; }
`;

async function launchChrome() {
  assert.ok(fs.existsSync(CHROME_BIN), `Chrome binary not found at ${CHROME_BIN}`);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "t3lc-bench-"));
  const chrome = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu-sandbox",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );

  const exitPromise = new Promise((resolve) => {
    chrome.once("exit", resolve);
  });

  const devtoolsUrl = await new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools URL. stderr: ${stderr}`));
    }, 10_000);
    chrome.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    chrome.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  const baseHttp = devtoolsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*/, "");
  const targets = await (await fetch(`${baseHttp}/json/list`)).json();
  let pageTarget = targets.find((t) => t.type === "page");
  if (!pageTarget) {
    pageTarget = await (await fetch(`${baseHttp}/json/new?about:blank`, { method: "PUT" })).json();
  }

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", (e) => reject(new Error(`CDP WebSocket error: ${e.message || e}`)), {
      once: true,
    });
  });

  let nextId = 0;
  const pending = new Map();
  ws.addEventListener("close", () => {
    for (const { reject } of pending.values()) {
      reject(new Error("CDP WebSocket closed"));
    }
    pending.clear();
  });
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) {
        reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
      } else {
        resolve(msg.result);
      }
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (ws.readyState !== WebSocket.OPEN) {
        reject(new Error(`CDP WebSocket not open (state=${ws.readyState})`));
        return;
      }
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Performance.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });

  const close = async () => {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        await Promise.race([
          send("Browser.close"),
          new Promise((r) => setTimeout(r, 400)),
        ]);
      } catch {
        // ignore if socket closed immediately
      }
    }
    try {
      ws.close();
    } catch {
      // ignore
    }
    if (chrome.exitCode === null && chrome.signalCode === null) {
      chrome.kill("SIGTERM");
    }
    const killedTimer = setTimeout(() => {
      if (chrome.exitCode === null && chrome.signalCode === null) {
        chrome.kill("SIGKILL");
      }
    }, 1000);
    await exitPromise;
    clearTimeout(killedTimer);
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  };

  return { send, close };
}

async function getPerfMetrics(send) {
  const { metrics } = await send("Performance.getMetrics");
  const map = {};
  for (const item of metrics) {
    map[item.name] = item.value;
  }
  return {
    recalcStyleDurationMs: (map.RecalcStyleDuration || 0) * 1000,
    layoutDurationMs: (map.LayoutDuration || 0) * 1000,
    recalcStyleCount: map.RecalcStyleCount || 0,
  };
}

async function setPageContent(send, { dark = true, modeTheme = null, bodyHtml = "", extraCss = "" }) {
  const paletteCss = buildPaletteVarCss(modeTheme);
  const themeCss = modeTheme?.css || "";
  const html = `<!DOCTYPE html>
<html class="${dark ? "dark" : ""}">
<head>
<meta charset="utf-8" />
<style id="host-base">${HOST_BASE_CSS}</style>
<style id="palette-vars">${paletteCss}</style>
<style id="extra-layout">${extraCss}</style>
<style id="t3-theme-css">${themeCss}</style>
</head>
<body>${bodyHtml}</body>
</html>`;

  const { frameTree } = await send("Page.getFrameTree");
  await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
  await send("Runtime.evaluate", {
    expression: `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`,
    awaitPromise: true,
  });
}

function buildSidebarHtml(rowCount = 240) {
  const rows = [];
  for (let i = 0; i < rowCount; i++) {
    const isFolderChild = i % 5 === 2 || i % 5 === 3;
    const isPinned = i < 6;
    const isSettled = i >= rowCount - 10;
    const isWorking = !isPinned && !isSettled && i >= rowCount - 14;
    const testId = isFolderChild
      ? 'data-testid="sidebar-row-folder" data-sidebar-parent="true"'
      : i % 3 === 0
      ? 'data-testid="sidebar-row-slim"'
      : 'data-testid="sidebar-row-card"';

    if (i === 0) {
      rows.push(`<li data-testid="sidebar-pinned-header"></li>`);
    } else if (i === 6) {
      rows.push(`<li data-testid="sidebar-pinned-divider"></li>`);
    } else if (i === rowCount - 14) {
      rows.push(`<li data-testid="sidebar-working-h"><button data-testid="sidebar-working-shelf-toggle" aria-expanded="true"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 9 6 6 6-6"/></svg><span aria-hidden="true">Running</span><span>4</span></button></li>`);
    } else if (i === rowCount - 10) {
      rows.push(`<li data-testid="sidebar-settled-h"><button data-testid="sidebar-settled-shelf-toggle" aria-expanded="true"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 9 6 6 6-6"/></svg><span aria-hidden="true">Settled</span><span>10</span></button></li>`);
    }

    const badge =
      i % 4 === 0
        ? `<span class="pointer-events-none absolute rounded-full lc-cjk-badge" aria-hidden="true">活3</span>`
        : "";
    const status = isWorking
      ? `<span class="group/sidebar-status-slot"><span class="font-medium"><span>Working</span><span aria-hidden="true">运行中</span></span></span>`
      : `<span class="group/sidebar-status-slot"><time class="tabular-nums">2m</time></span>`;

    const currentAttr = i === 12 ? ' aria-current="page"' : "";
    const projAttr = isPinned ? ' data-project="alpha"' : ' data-project="beta"';

    if (testId.includes("sidebar-row-slim") || isFolderChild) {
      rows.push(`<li data-thread-item="true"${projAttr} data-idx="${i}">
      <a ${testId}${currentAttr} href="#t-${i}">
        <div>
          <span class="relative isolate flex shrink-0">
            <span class="size-4" data-slot="project-monogram"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/></svg></span>
            ${badge}
          </span>
          <span class="text-sm truncate">${isFolderChild ? "Child thread" : "Slim thread"} #${i}</span>
        </div>
        ${status}
      </a>
    </li>`);
    } else {
      rows.push(`<li data-thread-item="true"${projAttr} data-idx="${i}">
      <a ${testId}${currentAttr} href="#t-${i}">
        <div>
          <div>
            <span class="relative isolate flex shrink-0">
              <span class="size-4" data-slot="project-monogram"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/></svg></span>
              ${badge}
            </span>
            <span class="text-secondary-label">proj-${i % 6}</span>
            ${status}
          </div>
          <div>
            <span class="text-sm truncate">Refactor CSS engine #${i}</span>
            <span class="text-xs tabular-nums">+12/-4</span>
          </div>
          <div>
            <span class="text-xs truncate">main</span>
          </div>
        </div>
      </a>
    </li>`);
    }
  }

  return `
  <div data-slot="sidebar" style="width:196px;min-width:196px;max-width:196px;">
    <div data-slot="sidebar-inner">
      <div class="relative flex min-h-0 flex-1 flex-col">
        <div class="flex items-center justify-between">
          <a aria-label="T3 Code 首页" href="#" id="sb-brand-link"><span><svg id="sb-orig-logo" width="16" height="16" viewBox="0 0 16 16"><text x="0" y="13">T3</text></svg><span>Code</span></span></a>
          <div><div data-environment-identification="pill">Local</div></div>
          <div><button aria-label="后退">←</button><button aria-label="前进">→</button></div>
        </div>
        <div class="w-full shrink-0">
          <div data-slot="sidebar-group" data-sidebar="group" class="z-[1]">
            <div class="flex items-center gap-1" id="sb-action-group">
              <div class="flex h-8 min-w-0 flex-1 items-center gap-2 p-0 border-0 bg-transparent" id="sb-search-box"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/></svg><input type="search" placeholder="搜索" /></div>
              <div class="flex shrink-0 items-center" id="sb-action-bar">
                <button type="button" id="sb-proj-btn" class="relative size-7 shrink-0 bg-transparent p-0 border-0" aria-label="项目"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h18"/></svg></button>
                <button type="button" id="sb-new-btn" class="relative size-7 shrink-0 bg-transparent p-0 border-0" aria-label="新建会话"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg></button>
              </div>
            </div>
          </div>
        </div>
        <div data-slot="scroll-area" class="h-auto min-h-0 flex-1" style="flex:1;min-height:0;overflow:auto;">
          <div data-slot="scroll-area-viewport">
            <div data-slot="sidebar-content" data-sidebar="content" style="display:flex;flex-direction:column;">
              <div data-testid="sidebar-pinned-header" id="sb-empty-pinned-header"></div>
              <ul id="sb-thread-list">${rows.join("")}</ul>
            </div>
          </div>
        </div>
      </div>
      <div data-slot="sidebar-footer" style="margin-top:auto;">
        <ul data-slot="sidebar-menu" id="sb-footer-ul">
          <li><button type="button" data-slot="sidebar-menu-button" class="sb-foot-btn" aria-label="设置"><svg class="lucide" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/></svg></button></li>
          <li><button type="button" data-slot="sidebar-menu-button" class="sb-foot-btn" aria-label="PR"><svg class="lucide" viewBox="0 0 24 24"><path d="M6 3v12"/></svg></button></li>
          <li><button type="button" data-slot="sidebar-menu-button" class="sb-foot-btn" aria-label="Issues"><svg class="lucide" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg></button></li>
          <li><button type="button" data-slot="sidebar-menu-button" class="sb-foot-btn" aria-label="用量"><svg class="lucide" viewBox="0 0 24 24"><path d="M4 20V10"/></svg></button></li>
        </ul>
      </div>
    </div>
  </div>`;
}

function buildComposerSkillsInnerHtml(skillCount = 120, { active = false } = {}) {
  const items = [];
  for (let i = 0; i < skillCount; i++) {
    const selected = i === 0 ? ' aria-selected="true" data-selected="true"' : "";
    items.push(`<div data-slot="combobox-item" role="menuitem" data-skill-idx="${i}" data-name="skill-${i}"${selected}>
      <div data-slot="combobox-item-content"><div>$skill-${i}</div></div>
      <span class="text-xs">Run skill #${i}</span>
      <span data-slot="kbd">↵</span>
    </div>`);
  }

  return `
      <div data-slot="composer-shell">
        <form data-chat-composer-form="true">
          <div class="relative" id="composer-pet-wrap">
            <div data-chat-composer-main-surface="true">
              <div data-slot="composer-host">
                <div data-chat-composer-surface="true">
                  <div class="composer-tiptap ProseMirror" contenteditable="true" id="composer-editor"><p>${active ? "$skill-0 verify contrast &amp; layout" : '<br class="ProseMirror-trailingBreak">'}</p></div>
                  <div class="flex items-center justify-between py-1">
                    <button type="button" data-chat-provider-model-picker="true" aria-label="Orchestrator">Orchestrator</button>
                    <button type="submit" id="composer-submit"${active ? "" : " disabled"}><span class="absolute inset-0"></span><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
        <div data-composer-drawer-layer="true" id="composer-drawer-layer" style="position:fixed;z-index:50;left:40px;top:60px;width:440px;max-height:240px;">
          <div data-slot="tooltip-popup" id="skills-tooltip">Skill preview: $skill-0</div>
          <div data-slot="popover-popup" id="skills-popup">${items.join("")}</div>
        </div>
      </div>`;
}

function buildComposerSkillsHtml(skillCount = 120) {
  return `
  <div data-workspace-area="conversation" style="min-height:900px;justify-content:flex-end;">
    <div data-chat-column="true" style="justify-content:flex-end;">
      ${buildComposerSkillsInnerHtml(skillCount)}
    </div>
  </div>`;
}

function buildConversationAndUsageHtml(msgCount = 120) {
  const messages = [];
  for (let i = 0; i < msgCount; i++) {
    if (i % 4 === 0) {
      messages.push(`<div data-timeline-row-kind="message" data-message-role="user">
        <div data-user-message-bubble="true">User prompt #${i}: check CSS containment and contrast for 中文 &amp; English mix.</div>
      </div>`);
    } else if (i % 4 === 1) {
      messages.push(`<div data-timeline-row-kind="thinking"><button type="button" class="group/live-work" aria-expanded="true"><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/></svg><span>Thinking...</span></button></div>`);
      messages.push(`<div data-timeline-row-kind="work"><div role="button" data-v2-item-type="reasoning" aria-expanded="${i === 1 ? "true" : "false"}"><div><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/></svg><span>已思考 · Inspecting selector bottlenecks</span></div>${i === 1 ? `<div class="ms-7">Verifying editorial Didot wordmark, recessed 30px search bar, custom footer icons, and GPU-only thought transition.</div>` : ""}</div></div>`);
      messages.push(`<div data-timeline-row-kind="work"><span>Edited scripts/test.mjs</span></div>`);
      messages.push(`<div data-v2-item-type="subagent"><span>Subagent verifier</span><svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 18 6-6-6-6"/></svg></div>`);
    } else {
      messages.push(`<div data-timeline-row-kind="message">
        <div class="chat-markdown">
          <h2>Response Block ${i}</h2>
          <p>Mixed text <strong>LiranCode 优化</strong> with <code>var(--cta-bg)</code> and <a href="#ref-${i}">contrast spec</a>.</p>
          <blockquote>Verified WCAG AA contrast in dark and light modes.</blockquote>
          <div class="chat-markdown-codeblock"><div><span>mjs</span><button type="button">Copy</button></div><pre><code>const ratio = (l1 + 0.05) / (l2 + 0.05);</code></pre></div>
          <div class="chat-markdown-table-container"><table><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody><tr><td>Width</td><td>56rem</td></tr></tbody></table></div>
        </div>
      </div>`);
    }
  }

  return `
  <div style="display:flex;flex-direction:column;min-height:100vh;">
    <div data-workspace-area="conversation">
      <div data-chat-column="true">
        <div data-chat-header="true"><span>Thread Performance &amp; Contrast Review</span><span>56rem</span></div>
        <div class="messages-timeline-scroll" style="position:relative;">
          <div class="lc-reading-width mx-auto" id="chat-reading-col">
            <div data-thread-details-card="true"><div>Session details: 120 messages</div></div>
            ${messages.join("")}
            <div data-timeline-row-kind="message"><div class="chat-markdown" id="stream-target"><p>Streaming start...</p></div></div>
          </div>
          <div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:6px 16px;">
            <div data-testid="timeline-minimap" style="display:inline-flex;align-items:center;gap:6px;">
              <div data-minimap-strip="true" data-in-view="true" style="width:18px;height:4px;border-radius:99px;"></div>
              <div class="dropdown-glass" style="padding:3px 8px;border-radius:8px;">Jump to latest</div>
            </div>
            <button data-scroll-to-end="true" type="button" style="padding:4px 10px;border-radius:99px;">↓</button>
            <div data-thread-find-bar="true" style="padding:3px 8px;"><input value="Orchestrator" style="width:110px;" /></div>
          </div>
        </div>
      </div>
    </div>
    <section id="usage-root">
      <header class="@container/usage-header">
        <strong>Usage Dashboard</strong>
        <div data-slot="toggle-group" data-variant="segmented" id="usage-range-tg">
          <button data-slot="toggle" type="button" aria-pressed="false">24h</button>
          <button data-slot="toggle" type="button" aria-pressed="true" data-pressed="true">7d</button>
          <button data-slot="toggle" type="button" aria-pressed="false">30d</button>
          <button data-slot="toggle" type="button" aria-pressed="false">90d</button>
        </div>
      </header>
      <div class="usage-content">
        <div data-slot="scroll-area-viewport" style="padding:16px;">
          <div data-slot="toggle-group" data-variant="segmented" id="usage-tab-tg" style="margin-bottom:12px;">
            <button data-slot="toggle" type="button" aria-pressed="true" data-pressed="true">Cost</button>
            <button data-slot="toggle" type="button" aria-pressed="false">Tokens</button>
            <button data-slot="toggle" type="button" aria-pressed="false">Limits</button>
          </div>
          <section class="grid lc-usage-grid">
            <div><dl><dt>Anthropic</dt><dd class="tabular-nums">$18.40</dd></dl><dl><dt>OpenAI</dt><dd class="tabular-nums">$12.15</dd></dl></div>
            <div>
              <div style="position:relative;">
                <svg viewBox="0 0 320 90" width="320" height="90"><line class="text-border" x1="0" y1="70" x2="320" y2="70" stroke="currentColor"/><path fill="none" stroke="var(--o, #DF7A58)" stroke-width="2" d="M0 72 L60 56 L120 62 L180 34 L240 42 L320 18"/></svg>
                <div class="surface-glass" style="padding:4px 8px;display:inline-block;">Peak: $4.20</div>
              </div>
            </div>
          </section>
          <section style="margin-top:12px;">
            <dl class="grid lc-totals-grid">
              <div><dt>Requests</dt><dd class="tabular-nums">1,420</dd></div>
              <div><dt>Input</dt><dd class="tabular-nums">2.4M</dd></div>
              <div><dt>Output</dt><dd class="tabular-nums">680K</dd></div>
              <div><dt>Cache</dt><dd class="tabular-nums">84%</dd></div>
              <div><dt>Total</dt><dd class="tabular-nums">$30.55</dd></div>
            </dl>
          </section>
          <section style="margin-top:12px;">
            <div class="overflow-x-auto">
              <table class="w-full"><thead><tr><th>Model</th><th>Tokens</th><th>Cost</th></tr></thead><tbody><tr><td>Claude Sonnet</td><td class="tabular-nums">1.8M</td><td class="tabular-nums">$18.40</td></tr></tbody></table>
            </div>
          </section>
          <div class="grid lc-pool-grid" style="margin-top:12px;">
            <div class="@container/pool"><span class="text-3xl tabular-nums">64%</span><button type="button" class="w-full flex items-center" style="height:24px;position:relative;"><div aria-hidden="true" style="width:64%;height:100%;"><div style="height:100%;"><div style="background:var(--o, #DF7A58);height:100%;"></div></div></div><span aria-hidden="true" style="left:50%;position:absolute;top:0;bottom:0;"></span><span class="ms-auto">5h pool</span></button></div>
            <div class="@container/pool"><span class="text-3xl tabular-nums">41%</span><button type="button" class="w-full flex items-center" style="height:24px;position:relative;"><div aria-hidden="true" style="width:41%;height:100%;"><div style="height:100%;"><div style="background:var(--o, #DF7A58);height:100%;"></div></div></div><span aria-hidden="true" style="left:50%;position:absolute;top:0;bottom:0;"></span><span class="ms-auto">Weekly</span></button></div>
            <div class="@container/pool"><span class="text-3xl tabular-nums">19%</span><button type="button" class="w-full flex items-center" style="height:24px;position:relative;"><div aria-hidden="true" style="width:19%;height:100%;"><div style="height:100%;"><div style="background:var(--o, #DF7A58);height:100%;"></div></div></div><span aria-hidden="true" style="left:50%;position:absolute;top:0;bottom:0;"></span><span class="ms-auto">Burst</span></button></div>
          </div>
        </div>
      </div>
    </section>
  </div>`;
}

async function runSuite1Sidebar(send, mode) {
  await setPageContent(send, {
    dark: true,
    modeTheme: mode.theme,
    bodyHtml: buildSidebarHtml(240),
  });

  const layoutCheck = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const bar = document.getElementById("sb-action-bar");
      const proj = document.getElementById("sb-proj-btn").getBoundingClientRect();
      const nw = document.getElementById("sb-new-btn").getBoundingClientRect();
      const badges = [...document.querySelectorAll(".lc-cjk-badge")].map(el => el.getBoundingClientRect().height);
      const origLogo = document.getElementById("sb-orig-logo");
      const footerUl = document.getElementById("sb-footer-ul");
      const footerIcons = [...document.querySelectorAll(".sb-foot-btn")].map(btn => ({
        label: btn.getAttribute("aria-label"),
        svgDisplay: getComputedStyle(btn.querySelector("svg")).display,
        mask: getComputedStyle(btn, "::before").webkitMaskImage || getComputedStyle(btn, "::before").maskImage,
      }));
      const emptyPinned = document.getElementById("sb-empty-pinned-header");
      const searchBox = document.getElementById("sb-search-box");
      const threadList = document.getElementById("sb-thread-list");
      const titleWidths = [...document.querySelectorAll("[data-thread-item] .text-sm")].slice(0, 12).map(el => el.getBoundingClientRect().width);
      const iconWrapWidths = [...document.querySelectorAll("[data-thread-item] span.flex.shrink-0")].slice(0, 12).map(el => el.getBoundingClientRect().width);
      return {
        barScrollWidth: bar.scrollWidth,
        barClientWidth: bar.clientWidth,
        projTop: proj.top,
        newTop: nw.top,
        projHeight: proj.height,
        newHeight: nw.height,
        projBg: getComputedStyle(document.getElementById("sb-proj-btn")).backgroundColor,
        newBg: getComputedStyle(document.getElementById("sb-new-btn")).backgroundColor,
        searchHeight: searchBox.getBoundingClientRect().height,
        searchBottom: searchBox.getBoundingClientRect().bottom,
        searchBorderTop: getComputedStyle(searchBox).borderTopWidth,
        origLogoDisplay: getComputedStyle(origLogo).display,
        footerFlexDir: getComputedStyle(footerUl).flexDirection,
        footerBeforeContent: getComputedStyle(footerUl, "::before").content,
        footerIcons,
        emptyPinnedBeforeContent: getComputedStyle(emptyPinned, "::before").content,
        threadListBeforeContent: getComputedStyle(threadList, "::before").content,
        maxBadgeHeight: Math.max(...badges),
        minTitleWidth: Math.min(...titleWidths),
        maxIconWrapWidth: Math.max(...iconWrapWidths),
      };
    })()`,
  });

  const geo = layoutCheck.result.value;
  if (mode.id === "refactored") {
    assert.ok(
      geo.barScrollWidth <= geo.barClientWidth + 1,
      `Suite 1 action bar overflow: scrollWidth=${geo.barScrollWidth} > clientWidth=${geo.barClientWidth}`
    );
    assert.ok(
      Math.abs(geo.projTop - geo.newTop) <= 2 && geo.projHeight === 32 && geo.newHeight === 32,
      `Suite 1 action bar geometry broken: projTop=${geo.projTop}, newTop=${geo.newTop}, projH=${geo.projHeight}, newH=${geo.newHeight}`
    );
    assert.ok(
      geo.searchBottom < geo.projTop,
      `Row 1 Search must stack above Row 2 actions: searchBottom=${geo.searchBottom}, projTop=${geo.projTop}`
    );
    assert.notEqual(geo.newBg, "rgba(0, 0, 0, 0)", "New chat CTA background collapsed to transparent");
    assert.ok(geo.searchHeight === 32 && parseFloat(geo.searchBorderTop) >= 0.4, `Search box regression: h=${geo.searchHeight}, border=${geo.searchBorderTop}`);
    assert.equal(geo.origLogoDisplay, "none", "Original T3 SVG logo was not hidden (duplicate T3 T3 regression)");
    assert.notEqual(geo.footerFlexDir, "column", "Sidebar footer <ul> collapsed to vertical column");
    assert.equal(geo.footerBeforeContent, "none", `Sidebar footer <ul> got stray pseudo-heading: ${geo.footerBeforeContent}`);
    for (const fi of geo.footerIcons) {
      assert.equal(fi.svgDisplay, "none", `Footer button ${fi.label} original SVG not replaced`);
      assert.ok(fi.mask && fi.mask !== "none", `Footer button ${fi.label} missing custom mask SVG`);
    }
    assert.equal(geo.emptyPinnedBeforeContent, "none", `Empty sidebar-pinned-header rendered Pinned label: ${geo.emptyPinnedBeforeContent}`);
    assert.equal(geo.threadListBeforeContent, '"最近"', `Chinese thread list heading expected "最近", got ${geo.threadListBeforeContent}`);
    assert.ok(geo.maxBadgeHeight <= 14, `Suite 1 活3 badge height ${geo.maxBadgeHeight}px > 14px`);
    assert.ok(geo.minTitleWidth > 40, `Sidebar thread title squished: minTitleWidth=${geo.minTitleWidth}px`);
    assert.ok(geo.maxIconWrapWidth <= 28, `Sidebar thread icon wrapper expanded: maxIconWrapWidth=${geo.maxIconWrapWidth}px`);
  }

  const rowRects = (
    await send("Runtime.evaluate", {
      returnByValue: true,
      expression: `[...document.querySelectorAll("[data-thread-item] a")].slice(0, 12).map(a => {
        const r = a.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      })`,
    })
  ).result.value;

  const before = await getPerfMetrics(send);
  const t0 = performance.now();

  for (let tick = 0; tick < 60; tick++) {
    const pt = rowRects[tick % rowRects.length];
    if (pt) {
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pt.x, y: pt.y });
    }
    await send("Runtime.evaluate", {
      expression: `(() => {
        const tick = ${tick};
        const items = document.querySelectorAll("[data-thread-item]");
        const prev = document.querySelector("[data-thread-item] [aria-current]");
        if (prev) prev.removeAttribute("aria-current");
        const nextRow = items[(tick * 7) % items.length].querySelector("a");
        if (nextRow) nextRow.setAttribute("aria-current", "page");
        const projBtn = document.getElementById("sb-proj-btn");
        if (tick % 10 === 0) {
          projBtn.setAttribute("aria-label", "项目：t3-liran-code");
          for (const it of items) {
            it.style.display = it.dataset.project === "alpha" ? "" : "none";
          }
        } else if (tick % 10 === 5) {
          projBtn.setAttribute("aria-label", "项目");
          for (const it of items) it.style.display = "";
        }
        const settledToggle = document.querySelector("[data-testid=sidebar-settled-shelf-toggle]");
        if (settledToggle && tick % 15 === 0) {
          settledToggle.setAttribute("aria-expanded", settledToggle.getAttribute("aria-expanded") === "true" ? "false" : "true");
        }
        void document.body.offsetHeight;
        if (nextRow) void getComputedStyle(nextRow).boxShadow;
      })()`,
    });
  }

  const wallMs = performance.now() - t0;
  const after = await getPerfMetrics(send);

  return {
    wallMs,
    recalcStyleDurationMs: after.recalcStyleDurationMs - before.recalcStyleDurationMs,
    layoutDurationMs: after.layoutDurationMs - before.layoutDurationMs,
    recalcStyleCount: after.recalcStyleCount - before.recalcStyleCount,
    geo,
  };
}

async function runSuite2Composer(send, mode) {
  await setPageContent(send, {
    dark: true,
    modeTheme: mode.theme,
    bodyHtml: buildComposerSkillsHtml(120),
  });

  const before = await getPerfMetrics(send);
  const res = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const editor = document.getElementById("composer-editor");
      const submitBtn = document.getElementById("composer-submit");
      const popup = document.getElementById("skills-popup");
      const tooltip = document.getElementById("skills-tooltip");
      const items = [...popup.querySelectorAll("[data-slot=combobox-item]")];
      const tickTimes = [];
      const tStart = performance.now();

      for (let tick = 0; tick < 80; tick++) {
        const ts = performance.now();
        editor.textContent = "$skill-" + (tick % 12) + " " + "x".repeat((tick % 8) + 1);
        if (tick % 3 === 0) {
          submitBtn.removeAttribute("disabled");
          submitBtn.className = "";
        } else if (tick % 3 === 1) {
          submitBtn.removeAttribute("disabled");
          submitBtn.className = "bg-destructive/90";
        } else {
          submitBtn.setAttribute("disabled", "");
          submitBtn.className = "";
        }
        const phase = tick % 4;
        const limit = phase === 0 ? 120 : phase === 1 ? 40 : phase === 2 ? 15 : 120;
        for (let i = 0; i < items.length; i++) {
          items[i].style.display = i < limit ? "" : "none";
          items[i].removeAttribute("data-active");
          items[i].removeAttribute("data-highlighted");
        }
        const activeIdx = tick % limit;
        items[activeIdx].setAttribute("data-active", "true");
        items[activeIdx].setAttribute("data-highlighted", "true");
        tooltip.textContent = "Skill: $skill-" + activeIdx;
        tooltip.style.transform = "translateY(" + (-(tick % 6)) + "px)";

        void popup.offsetHeight;
        void getComputedStyle(submitBtn).backgroundColor;
        void getComputedStyle(items[activeIdx]).transform;
        tickTimes.push(performance.now() - ts);
      }

      const wallMs = performance.now() - tStart;
      const sorted = [...tickTimes].sort((a, b) => a - b);
      const p95TickMs = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
      return { wallMs, p95TickMs };
    })()`,
  });
  const after = await getPerfMetrics(send);

  return {
    wallMs: res.result.value.wallMs,
    p95TickMs: res.result.value.p95TickMs,
    recalcStyleDurationMs: after.recalcStyleDurationMs - before.recalcStyleDurationMs,
    layoutDurationMs: after.layoutDurationMs - before.layoutDurationMs,
    recalcStyleCount: after.recalcStyleCount - before.recalcStyleCount,
  };
}

async function runSuite3ConversationUsage(send, mode) {
  let totalWallMs = 0;
  let totalRecalcMs = 0;
  let totalLayoutMs = 0;
  let totalRecalcCount = 0;
  const widths = {};

  for (const dark of [true, false]) {
    await setPageContent(send, {
      dark,
      modeTheme: mode.theme,
      bodyHtml: buildConversationAndUsageHtml(120),
    });

    const widthVal = (
      await send("Runtime.evaluate", {
        returnByValue: true,
        expression: `document.getElementById("chat-reading-col").getBoundingClientRect().width`,
      })
    ).result.value;
    widths[dark ? "dark" : "light"] = widthVal;

    if (mode.id === "refactored") {
      assert.ok(
        Math.abs(widthVal - 896) <= 1,
        `Suite 3 (${dark ? "dark" : "light"}) reading column width ${widthVal}px !== 896px (56rem)`
      );
    }

    const before = await getPerfMetrics(send);
    const res = await send("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
        const target = document.getElementById("stream-target");
        const rangeBtns = [...document.querySelectorAll("#usage-range-tg [data-slot=toggle]")];
        const tabBtns = [...document.querySelectorAll("#usage-tab-tg [data-slot=toggle]")];
        const t0 = performance.now();

        for (let i = 0; i < 50; i++) {
          const p = document.createElement("p");
          p.innerHTML = "Streaming token chunk #" + i + " with <code>inline_fn()</code> and <strong>CJK 混排</strong>.";
          target.appendChild(p);

          for (const b of rangeBtns) {
            b.setAttribute("aria-pressed", "false");
            b.removeAttribute("data-pressed");
          }
          const rb = rangeBtns[i % rangeBtns.length];
          rb.setAttribute("aria-pressed", "true");
          rb.setAttribute("data-pressed", "true");

          for (const b of tabBtns) {
            b.setAttribute("aria-pressed", "false");
            b.removeAttribute("data-pressed");
          }
          const tb = tabBtns[i % tabBtns.length];
          tb.setAttribute("aria-pressed", "true");
          tb.setAttribute("data-pressed", "true");

          void document.getElementById("usage-root").offsetHeight;
          void target.scrollHeight;
        }
        return performance.now() - t0;
      })()`,
    });
    const after = await getPerfMetrics(send);

    totalWallMs += res.result.value;
    totalRecalcMs += after.recalcStyleDurationMs - before.recalcStyleDurationMs;
    totalLayoutMs += after.layoutDurationMs - before.layoutDurationMs;
    totalRecalcCount += after.recalcStyleCount - before.recalcStyleCount;
  }

  return {
    wallMs: totalWallMs,
    recalcStyleDurationMs: totalRecalcMs,
    layoutDurationMs: totalLayoutMs,
    recalcStyleCount: totalRecalcCount,
    widths,
  };
}

async function verifyComposerAndModelPickerInChrome(send, refactoredTheme, screenshotDir) {
  const modelPickerHtml = `
    <div style="display:flex;gap:24px;align-items:flex-end;padding:64px 24px 24px;">
      <div style="flex:1;min-width:460px;position:relative;padding-top:260px;">
        ${buildComposerSkillsInnerHtml(4, { active: true })}
      </div>
      <div data-slot="popover-popup" id="mp-popup" style="position:relative;">
        <div data-slot="popover-viewport">
          <div data-current="true">
            <div class="flex flex-col min-h-0">
              <div data-model-picker-content="true" id="mp-content">
                <div data-model-picker-sidebar="true">
                  <div class="min-h-0 flex-1 overflow-y-auto">
                    <div class="relative flex min-h-full flex-col gap-1 p-1">
                      <div data-model-picker-provider="favorites"><button type="button" aria-pressed="true"><svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z"/></svg></button></div>
                      <div aria-hidden="true" class="border-b"></div>
                      <div data-model-picker-provider="openai"><button type="button" aria-pressed="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg></button></div>
                      <div data-model-picker-provider="anthropic"><button type="button" aria-pressed="false"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16"/></svg></button></div>
                    </div>
                  </div>
                  <div class="shrink-0 p-1 pt-0"><button type="button" id="mp-add-provider" aria-label="Add provider"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg></button></div>
                </div>
                <div id="mp-list" class="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <label class="block"><div id="mp-search-wrap"><svg viewBox="0 0 24 24" width="14" height="14"><circle cx="11" cy="11" r="7"/></svg><input data-slot="combobox-input" placeholder="搜索模型..." /></div></label>
                  <div class="virtualized-scroll-fade">
                    <div data-slot="combobox-item" aria-selected="true" data-selected="true"><div data-slot="combobox-item-content"><div>SWE-2.1 · Devin</div></div><span data-slot="kbd">⌘2</span></div>
                    <div data-slot="combobox-item"><div data-slot="combobox-item-content"><div>Orchestrator (Neon)</div></div><span data-slot="kbd">⌘3</span></div>
                  </div>
                </div>
              </div>
              <div data-model-picker-effort="true">
                <div><div><span>Reasoning</span><span>SWE-2.1 · Devin</span></div></div>
                <div role="radiogroup" class="flex-col" id="mp-effort-rg">
                  <button type="button" data-effort-level="low" class="w-full" aria-checked="false"><span>Low</span><svg id="mp-effort-check" viewBox="0 0 24 24" width="12" height="12"><path d="M5 13l4 4L19 7"/></svg></button>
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
    </div>
  `;

  await setPageContent(send, {
    dark: false,
    modeTheme: refactoredTheme,
    bodyHtml: modelPickerHtml,
    extraCss: "#mp-popup { max-height: none !important; }",
  });

  const checks = (
    await send("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
        const drawer = document.getElementById("composer-drawer-layer");
        const petWrap = document.getElementById("composer-pet-wrap");
        const host = document.querySelector("[data-slot=composer-host]");
        const heartStyle = getComputedStyle(petWrap, "::after");
        const composerForm = document.querySelector("[data-chat-composer-form]");
        const submitBtn = document.getElementById("composer-submit");
        const petBeforeAnim = getComputedStyle(petWrap, "::before").animationName;
        const sparklesAnim = getComputedStyle(composerForm, "::after").animationName;
        submitBtn.className = "bg-destructive/90";
        void petWrap.offsetWidth;
        const workingPetAnim = getComputedStyle(petWrap, "::before").animationName;
        submitBtn.className = "";
        void petWrap.offsetWidth;
        const hostAfterStyle = getComputedStyle(host, "::after");
        const rg = document.getElementById("mp-effort-rg");
        const btns = [...rg.querySelectorAll("[data-effort-level]")];
        const firstRect = btns[0].getBoundingClientRect();
        const secondRect = btns[1].getBoundingClientRect();
        const checkSvg = document.getElementById("mp-effort-check");
        const mpSearchWrap = document.getElementById("mp-search-wrap");
        const mpContent = document.getElementById("mp-content");
        const mpSidebar = document.querySelector("[data-model-picker-sidebar]");
        const mpList = document.getElementById("mp-list");
        const mpAddProvider = document.getElementById("mp-add-provider");
        const mpProvider = document.querySelector("[data-model-picker-provider] button");
        const mpContentRect = mpContent.getBoundingClientRect();
        const mpSidebarRect = mpSidebar.getBoundingClientRect();
        const mpListRect = mpList.getBoundingClientRect();
        const mpProviderRect = mpProvider.getBoundingClientRect();
        const mpAddProviderRect = mpAddProvider.getBoundingClientRect();
        return {
          drawerPos: getComputedStyle(drawer).position,
          drawerBottom: drawer.getBoundingClientRect().bottom,
          hostTop: host.getBoundingClientRect().top,
          heartRight: parseFloat(heartStyle.right),
          heartBottom: parseFloat(heartStyle.bottom),
          petBeforeAnim,
          sparklesAnim,
          workingPetAnim,
          hostAfterBgImg: hostAfterStyle.backgroundImage,
          effortFlexDir: getComputedStyle(rg).flexDirection,
          effortFirstTop: firstRect.top,
          effortSecondTop: secondRect.top,
          effortFirstWidth: firstRect.width,
          effortSecondLeft: secondRect.left,
          effortCheckDisplay: getComputedStyle(checkSvg).display,
          mpSearchBorder: getComputedStyle(mpSearchWrap).borderTopWidth,
          mpContentDir: getComputedStyle(mpContent).flexDirection,
          mpContentWidth: mpContentRect.width,
          mpSidebarWidth: mpSidebarRect.width,
          mpSidebarHeight: mpSidebarRect.height,
          mpSidebarRight: mpSidebarRect.right,
          mpListLeft: mpListRect.left,
          mpProviderWidth: mpProviderRect.width,
          mpProviderHeight: mpProviderRect.height,
          mpProviderCount: document.querySelectorAll("[data-model-picker-provider]").length,
          mpAddProviderWidth: mpAddProviderRect.width,
          mpAddProviderHeight: mpAddProviderRect.height,
        };
      })()`,
    })
  ).result.value;

  assert.equal(checks.drawerPos, "fixed", `[data-composer-drawer-layer] must stay position:fixed, got ${checks.drawerPos}`);
  assert.ok(checks.drawerBottom <= checks.hostTop + 2, "Floating drawer must sit above composer, not inline inside");
  assert.ok(checks.heartRight >= 60 && checks.heartBottom > 40, `Heart bubble misplaced: right=${checks.heartRight}, bottom=${checks.heartBottom}`);
  assert.equal(checks.petBeforeAnim, "lcPetHappy", `Expected active typing pet animation lcPetHappy, got ${checks.petBeforeAnim}`);
  assert.equal(checks.workingPetAnim, "lcPetZoomies", `Expected AI-working pet animation lcPetZoomies, got ${checks.workingPetAnim}`);
  assert.notEqual(checks.sparklesAnim, "none", "Composer rising pixel steam/sparkles layer missing animation");
  assert.equal(checks.hostAfterBgImg, "none", "[data-slot=composer-host]::after must not carry heart background-image");
  assert.equal(checks.effortFlexDir, "row", `Model picker effort radiogroup must be horizontal row, got ${checks.effortFlexDir}`);
  assert.ok(Math.abs(checks.effortFirstTop - checks.effortSecondTop) <= 2 && checks.effortSecondLeft > checks.effortFirstWidth, "Effort pills stacked vertically instead of horizontal pills");
  assert.equal(checks.effortCheckDisplay, "none", "Effort level checkmark <svg> must be hidden");
  assert.ok(parseFloat(checks.mpSearchBorder) >= 0.9, `Model picker search input lost border: ${checks.mpSearchBorder}`);
  assert.equal(checks.mpContentDir, "row", `Model picker must keep provider rail and list side by side, got ${checks.mpContentDir}`);
  assert.ok(Math.abs(checks.mpSidebarWidth - 44) <= 1, `Provider rail width must stay 44px, got ${checks.mpSidebarWidth}`);
  assert.ok(checks.mpSidebarHeight > 300, `Provider rail collapsed vertically: ${checks.mpSidebarHeight}px`);
  assert.ok(checks.mpListLeft >= checks.mpSidebarRight - 1, "Model list must sit to the right of the provider rail");
  assert.ok(checks.mpProviderWidth >= 30 && checks.mpProviderHeight >= 30, `Provider icon hit area too small: ${checks.mpProviderWidth}x${checks.mpProviderHeight}`);
  assert.ok(checks.mpProviderCount >= 3, `Provider rail is missing entries: ${checks.mpProviderCount}`);
  assert.ok(checks.mpAddProviderWidth >= 20 && checks.mpAddProviderHeight >= 20, `Add-provider button is not clickable: ${checks.mpAddProviderWidth}x${checks.mpAddProviderHeight}`);

  fs.mkdirSync(screenshotDir, { recursive: true });
  const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  const mpOut = path.join(screenshotDir, "verify-model-picker-composer.png");
  fs.writeFileSync(mpOut, Buffer.from(data, "base64"));
  return { checks, mpOut };
}

async function captureVerificationScreenshots(send, refactoredTheme, screenshotDir) {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const convAndUsage = buildConversationAndUsageHtml(8).replace(
    'with <code>var(--cta-bg)</code> and <a href="#ref-2">contrast spec</a>.',
    'with <code>var(--cta-bg)</code>, <a class="chat-markdown-file-link" href="#file">src/03-composer-pet.css:54</a> and <a href="#ref-2">contrast spec</a>.'
  );
  const composerBlock = `<div style="padding-top:42px;">${buildComposerSkillsInnerHtml(6, { active: true })}</div>`;
  const anchor = '          <div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:6px 16px;">';
  const anchorFull = anchor + '\n            <div data-testid="timeline-minimap" style="display:inline-flex;align-items:center;gap:6px;">\n              <div data-minimap-strip="true" data-in-view="true" style="width:18px;height:4px;border-radius:99px;"></div>\n              <div class="dropdown-glass" style="padding:3px 8px;border-radius:8px;">Jump to latest</div>\n            </div>\n            <button data-scroll-to-end="true" type="button" style="padding:4px 10px;border-radius:99px;">↓</button>\n            <div data-thread-find-bar="true" style="padding:3px 8px;"><input value="Orchestrator" style="width:110px;" /></div>\n          </div>\n        </div>\n      </div>\n    </div>';
  const bodyWithComposer = convAndUsage.includes(anchorFull)
    ? convAndUsage.replace(
        anchorFull,
        `${anchor}\n            <div data-testid="timeline-minimap" style="display:inline-flex;align-items:center;gap:6px;">\n              <div data-minimap-strip="true" data-in-view="true" style="width:18px;height:4px;border-radius:99px;"></div>\n              <div class="dropdown-glass" style="padding:3px 8px;border-radius:8px;">Jump to latest</div>\n            </div>\n            <button data-scroll-to-end="true" type="button" style="padding:4px 10px;border-radius:99px;">↓</button>\n            <div data-thread-find-bar="true" style="padding:3px 8px;"><input value="Orchestrator" style="width:110px;" /></div>\n          </div>\n        </div>\n        <div data-chat-composer-overlay="true" style="text-align:center;padding:12px 0 4px;"><h1 style="font-size:20px;font-weight:500;margin:0;">New thread in <span data-draft-project-trigger="true">t3-liran-code</span></h1></div>\n        ${composerBlock}\n      </div>\n    </div>`
      )
    : convAndUsage + composerBlock;

  const sidebarHtml = buildSidebarHtml(28).replace(
    '<li data-testid="sidebar-pinned-header"></li>',
    `<li style="list-style:none;padding:2px 0;"><div role="button" data-testid="sidebar-draft-row" style="padding:6px 10px;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;"><span>Draft: New idea</span><span style="opacity:.65;font-size:11px;">draft</span></div></li><li data-testid="sidebar-pinned-header"></li>`
  );

  const rightPanelHtml = `
    <div data-workspace-area="panel" data-preview-panel-mode="inline" style="width:270px;min-width:270px;display:flex;flex-direction:column;position:relative;">
      <div role="separator" style="position:absolute;left:-2px;top:0;bottom:0;width:4px;display:flex;justify-content:center;"><span style="width:1px;height:100%;"></span></div>
      <div data-right-panel-tabbar="true" style="display:flex;align-items:center;gap:4px;padding:6px 10px;">
        <div data-active-tab="true" data-selected-tab="true" style="padding:4px 10px;font-size:12px;">03-composer-pet.css</div>
        <div data-active-tab="false" style="padding:4px 10px;font-size:12px;">Diff</div>
      </div>
      <div data-right-panel-surface-content="true" style="padding:10px;flex:1;display:flex;flex-direction:column;gap:4px;font-size:12.5px;">
        <div role="treeitem" style="padding:5px 8px;">src/styles/01-brand-sidebar.css</div>
        <div role="treeitem" style="padding:5px 8px;">src/styles/02-conversation-glow.css</div>
        <div role="treeitem" style="padding:5px 8px;">src/styles/03-composer-pet.css</div>
      </div>
      <aside data-thread-terminal-drawer="true" style="padding:10px 12px;font-family:monospace;font-size:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;opacity:.72;"><span>zsh · t3-liran-code</span><span class="pointer-events-auto inline-flex" style="padding:2px 8px;border-radius:6px;font-size:11px;">Clear</span></div>
        <div>✓ ALL TESTS PASSED · SYNC_OK</div>
      </aside>
    </div>
  `;

  const compositeBody = `
    <div style="display:flex;min-height:900px;width:1440px;">
      ${sidebarHtml}
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;">
        ${bodyWithComposer}
      </div>
      ${rightPanelHtml}
    </div>
  `;

  const saved = [];
  const propBgByMode = {};
  for (const [dark, filename] of [
    [true, "verify-dark.png"],
    [false, "verify-light.png"],
  ]) {
    await setPageContent(send, {
      dark,
      modeTheme: refactoredTheme,
      bodyHtml: compositeBody,
      extraCss: `
        [data-workspace-area="conversation"] { min-height: auto !important; padding-bottom: 12px; }
        [data-slot="sidebar"] { height: auto !important; min-height: 900px !important; width: 224px !important; min-width: 224px !important; max-width: 224px !important; }
        #composer-drawer-layer { display: none !important; }
      `,
    });
    const propBg = (
      await send("Runtime.evaluate", {
        returnByValue: true,
        expression: `getComputedStyle(document.querySelector("[data-chat-composer-main-surface]"), "::before").backgroundImage`,
      })
    ).result.value;
    propBgByMode[dark ? "dark" : "light"] = propBg;
    const { data } = await send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
    });
    const outFile = path.join(screenshotDir, filename);
    fs.writeFileSync(outFile, Buffer.from(data, "base64"));
    saved.push({
      path: outFile,
      mode: dark ? "Dark" : "Light",
      bytes: fs.statSync(outFile).size,
    });
  }
  assert.notEqual(
    propBgByMode.dark,
    propBgByMode.light,
    "Day Coffee Mug (light) and Night Lantern (dark) ::before backgroundImage must differ"
  );
  return saved;
}

function fmt(n, digits = 2) {
  return Number.isFinite(n) ? n.toFixed(digits) : "n/a";
}

function pctDiff(baseline, refactored) {
  if (!baseline || baseline === 0) return "0.0%";
  const pct = ((refactored - baseline) / baseline) * 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

async function runBenchmark() {
  const { screenshotDir, baselinePath } = parseArgs(process.argv.slice(2));
  assert.ok(fs.existsSync(baselinePath), `Baseline JSON not found: ${baselinePath}`);
  assert.ok(fs.existsSync(REFACTORED_PATH), `Refactored JSON not found: ${REFACTORED_PATH}`);

  const baselineTheme = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
  const refactoredTheme = JSON.parse(fs.readFileSync(REFACTORED_PATH, "utf8"));

  const modes = [
    { id: "bare", label: "Bare Native", theme: null },
    { id: "baseline", label: "Baseline", theme: baselineTheme },
    { id: "refactored", label: "Refactored", theme: refactoredTheme },
  ];

  const suites = [
    { key: "suite1", label: "Suite 1: Sidebar (240 rows, 196px, 60 ticks)", fn: runSuite1Sidebar },
    { key: "suite2", label: "Suite 2: Composer + 120 Skills (80 ticks)", fn: runSuite2Composer },
    { key: "suite3", label: "Suite 3: 120-msg Conv + Usage Dark/Light", fn: runSuite3ConversationUsage },
  ];

  const chrome = await launchChrome();
  try {
    const summary = {};

    for (const suite of suites) {
      summary[suite.key] = {};
      for (const mode of modes) {
        await suite.fn(chrome.send, mode);

        const trials = [];
        for (let t = 0; t < TRIALS; t++) {
          trials.push(await suite.fn(chrome.send, mode));
        }

        summary[suite.key][mode.id] = {
          label: mode.label,
          wallMs: median(trials.map((r) => r.wallMs)),
          recalcStyleDurationMs: median(trials.map((r) => r.recalcStyleDurationMs)),
          layoutDurationMs: median(trials.map((r) => r.layoutDurationMs)),
          recalcStyleCount: median(trials.map((r) => r.recalcStyleCount)),
          p95TickMs: trials[0].p95TickMs !== undefined ? median(trials.map((r) => r.p95TickMs)) : null,
          extra: trials[0].geo || trials[0].widths || null,
        };
      }
    }

    const mpVerify = await verifyComposerAndModelPickerInChrome(
      chrome.send,
      refactoredTheme,
      screenshotDir
    );
    const screenshots = await captureVerificationScreenshots(
      chrome.send,
      refactoredTheme,
      screenshotDir
    );
    screenshots.push({
      path: mpVerify.mpOut,
      mode: "Light (Composer + Model Picker)",
      bytes: fs.statSync(mpVerify.mpOut).size,
    });

    console.log(
      `\n=== T3 LiranCode Chrome Headless Benchmark (median of ${TRIALS} warmed trials) ===`
    );
    console.log(
      `CSS size: Baseline=${baselineTheme.css.length.toLocaleString()} chars | Refactored=${refactoredTheme.css.length.toLocaleString()} chars (${pctDiff(baselineTheme.css.length, refactoredTheme.css.length)})`
    );

    for (const suite of suites) {
      const s = summary[suite.key];
      console.log(`\n${suite.label}`);
      for (const m of modes) {
        const r = s[m.id];
        const p95Part = r.p95TickMs !== null ? ` | p95=${fmt(r.p95TickMs)}ms` : "";
        console.log(
          `  ${m.label.padEnd(12)} wall=${fmt(r.wallMs)}ms | recalcStyle=${fmt(r.recalcStyleDurationMs)}ms (${Math.round(r.recalcStyleCount)}x) | layout=${fmt(r.layoutDurationMs)}ms${p95Part}`
        );
      }
      console.log(
        `  Delta (Refactored vs Baseline): wall ${pctDiff(s.baseline.wallMs, s.refactored.wallMs)}, recalcStyle ${pctDiff(s.baseline.recalcStyleDurationMs, s.refactored.recalcStyleDurationMs)}, layout ${pctDiff(s.baseline.layoutDurationMs, s.refactored.layoutDurationMs)}`
      );
      if (s.refactored.extra) {
        console.log(`  Refactored invariants: ${JSON.stringify(s.refactored.extra)}`);
      }
    }

    console.log("\nVerification Screenshots:");
    for (const sc of screenshots) {
      console.log(`  Screenshot: ${sc.path} | Full-page verification (${sc.mode}, ${sc.bytes.toLocaleString()} bytes)`);
    }
  } finally {
    await chrome.close();
  }
}

runBenchmark();
