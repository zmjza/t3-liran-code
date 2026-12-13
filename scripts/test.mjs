#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildTheme, minifyCss, validateCssSyntax } from "./build.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const STYLES_DIR = path.join(SRC_DIR, "styles");
const PALETTE_PATH = path.join(SRC_DIR, "palette.json");
const OUT_PATH = path.join(ROOT, "t3-lirancode.json");

const MAX_COMPILED_CSS_CHARS = 70_000;
const EXPECTED_COLOR_KEYS = 61;
const MAX_HAS_SELECTORS = 20;
const MAX_BACKDROP_FILTER_DECLS = 4;
const MIN_CONTAIN_DECLS = 6;

const VAR_WHITELIST = new Set([
  "--chat-content-max-width",
  "--glass-opacity",
  "--glass-blur",
  "--glass-saturation",
  "--chat-composer-glass-surface",
  "--chat-composer-outline",
  "--tw-ring-color",
  "--fade-size",
]);

const ALLOWED_KEYFRAME_PROPS = new Set([
  "transform",
  "scale",
  "translate",
  "rotate",
  "opacity",
]);

const FORBIDDEN_TRANSITION_PROP_RE =
  /(?:^|[\s,])(?:box-shadow|filter|width|height|padding(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|background-position(?:-[xy])?)(?=$|[\s,])/i;

/**
 * Strips CSS comments, quoted strings, and url(...) contents outside strings
 * so static regexes never match inside SVG data URIs or string literals.
 */
function stripCommentsAndStrings(input, { keepUrlCall = true } = {}) {
  let out = "";
  let quote = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (quote) {
      if (ch === "\\" && i + 1 < input.length) {
        i++;
        continue;
      }
      if (ch === quote) {
        quote = null;
        out += '""';
      }
      continue;
    }

    if (ch === "/" && next === "*") {
      const end = input.indexOf("*/", i + 2);
      if (end === -1) throw new Error("Unclosed CSS comment detected");
      out += " ";
      i = end + 1;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }

    if (
      keepUrlCall &&
      (ch === "u" || ch === "U") &&
      /^url\s*\(/i.test(input.slice(i))
    ) {
      const openIdx = input.indexOf("(", i);
      let j = openIdx + 1;
      let uQuote = null;
      let depth = 1;
      while (j < input.length && depth > 0) {
        const c = input[j];
        if (uQuote) {
          if (c === "\\" && j + 1 < input.length) {
            j += 2;
            continue;
          }
          if (c === uQuote) uQuote = null;
        } else {
          if (c === '"' || c === "'") uQuote = c;
          else if (c === "(") depth++;
          else if (c === ")") depth--;
        }
        j++;
      }
      out += "url()";
      i = j - 1;
      continue;
    }

    out += ch;
  }
  return out;
}

function parseHexRgb(hex) {
  assert.match(hex, /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, `Invalid hex color: ${hex}`);
  let h = hex.slice(1);
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function assertContrastPairs(modeLabel, map, pairs, failures) {
  for (const [fgKey, bgKey, minRatio, category] of pairs) {
    const fg = map[fgKey];
    const bg = map[bgKey];
    assert.ok(fg && bg, `Missing palette key for WCAG check (${modeLabel}: ${fgKey} / ${bgKey})`);
    const ratio = contrastRatio(fg, bg);
    if (ratio < minRatio) {
      failures.push(
        `[${modeLabel}][${category}] ${fgKey}(${fg}) on ${bgKey}(${bg}) = ${ratio.toFixed(2)}:1 < ${minRatio.toFixed(1)}:1`
      );
    }
  }
}

function runWcgContrastGate(palette) {
  const textPairs = [
    ["text", "canvas", 4.5, "text"],
    ["text", "surface", 4.5, "text"],
    ["text", "surfaceRaised", 4.5, "text"],
    ["text", "surfaceOverlay", 4.5, "text"],
    ["textMuted", "canvas", 4.5, "text"],
    ["textMuted", "surface", 4.5, "text"],
    ["textMuted", "chrome", 4.5, "text"],
    ["toolbarForeground", "toolbar", 4.5, "text"],
    ["toolbarControlForeground", "toolbarControl", 4.5, "text"],
    ["toolbarControlForeground", "toolbarControlHover", 4.5, "text"],
    ["secondaryForeground", "secondary", 4.5, "text"],
    ["mutedForeground", "muted", 4.5, "text"],
    ["mutedForeground", "canvas", 4.5, "text"],
    ["mutedForeground", "surface", 4.5, "text"],
    ["secondaryLabel", "canvas", 4.5, "text"],
    ["secondaryLabel", "surface", 4.5, "text"],
    ["errorForeground", "errorSurface", 4.5, "text"],
    ["errorForeground", "canvas", 4.5, "text"],
    ["warningForeground", "warningSurface", 4.5, "text"],
    ["warningForeground", "canvas", 4.5, "text"],
    ["updateForeground", "updateSurface", 4.5, "text"],
    ["updateForeground", "canvas", 4.5, "text"],
    ["accentSurfaceForeground", "accentSurface", 4.5, "text"],
    ["accentSurfaceForeground", "canvas", 4.5, "text"],
    ["messageForeground", "messageSurface", 4.5, "text"],
    ["codeForeground", "codeBackground", 4.5, "text"],
    ["searchMatchForeground", "searchMatchBackground", 4.5, "text"],
    ["sidebarForeground", "sidebar", 4.5, "text"],
    ["sidebarForeground", "sidebarControlSurface", 4.5, "text"],
    ["sidebarForeground", "sidebarRowHover", 4.5, "text"],
    ["sidebarForeground", "sidebarRowActive", 4.5, "text"],
    ["sidebarForeground", "sidebarRowSelected", 4.5, "text"],
    ["sidebarMutedForeground", "sidebar", 4.5, "text"],
    ["sidebarMutedForeground", "sidebarControlSurface", 4.5, "text"],
    ["sidebarMutedForeground", "sidebarRowHover", 4.5, "text"],
    ["terminalForeground", "terminalBackground", 4.5, "text"],
    ["terminalForeground", "terminalSelection", 4.5, "text"],
  ];

  const uiAndCtaPairs = [
    ["accentForeground", "accent", 3.0, "ui/cta"],
    ["messageActionForeground", "messageAction", 3.0, "ui/cta"],
    ["messageActionForeground", "messageActionHover", 3.0, "ui/cta"],
    ["searchMatchActiveForeground", "searchMatchActiveBackground", 3.0, "active-match"],
    ["accent", "canvas", 3.0, "ui"],
    ["accent", "surface", 3.0, "ui"],
    ["focus", "canvas", 3.0, "ui"],
    ["focus", "surface", 3.0, "ui"],
    ["messageAction", "messageSurface", 3.0, "ui"],
    ["searchMatchActiveBackground", "canvas", 3.0, "ui"],
    ["error", "canvas", 3.0, "ui"],
    ["warning", "canvas", 3.0, "ui"],
    ["update", "canvas", 3.0, "ui"],
    ["iconMuted", "canvas", 3.0, "ui"],
    ["iconMuted", "surface", 3.0, "ui"],
    ["terminalCursor", "terminalBackground", 3.0, "ui"],
    ["sidebarMutedForeground", "sidebarRowActive", 3.0, "ui"],
    ["sidebarMutedForeground", "sidebarRowSelected", 3.0, "ui"],
  ];

  const placeholderPairs = [
    ["placeholder", "input", 3.0, "placeholder"],
    ["placeholder", "surface", 3.0, "placeholder"],
    ["placeholder", "canvas", 3.0, "placeholder"],
  ];

  const failures = [];
  const allPairs = [...textPairs, ...uiAndCtaPairs, ...placeholderPairs];
  assertContrastPairs("dark", palette.colors, allPairs, failures);
  assertContrastPairs("light", palette.variants.light, allPairs, failures);

  // Also check literal hex token contrast in 00-tokens-base.css when present
  const tokensCss = stripCommentsAndStrings(
    fs.readFileSync(path.join(STYLES_DIR, "00-tokens-base.css"), "utf8"),
    { keepUrlCall: true }
  );
  const extractHexTokens = (blockRe) => {
    const m = tokensCss.match(blockRe);
    if (!m) return {};
    const vars = {};
    for (const vm of m[1].matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g)) {
      vars[vm[1]] = vm[2];
    }
    return vars;
  };
  const darkCssVars = extractHexTokens(/:root\s*\{([^}]+)\}/);
  const lightCssVars = extractHexTokens(/:root:not\(\.dark\)\s*\{([^}]+)\}/);

  for (const [modeLabel, vars, pal] of [
    ["css-dark", darkCssVars, palette.colors],
    ["css-light", lightCssVars, palette.variants.light],
  ]) {
    const checkToken = (fgHex, bgHex, label, minRatio) => {
      if (!fgHex || !bgHex) return;
      const ratio = contrastRatio(fgHex, bgHex);
      if (ratio < minRatio) {
        failures.push(`[${modeLabel}] ${label} (${fgHex} on ${bgHex}) = ${ratio.toFixed(2)}:1 < ${minRatio.toFixed(1)}:1`);
      }
    };
    for (const fgKey of ["--hi", "--mu", "--mu3", "--pk"]) {
      for (const bgKey of ["--card-bg", "--pop", "--code-bg"]) {
        checkToken(vars[fgKey], vars[bgKey], `${fgKey} on ${bgKey}`, 4.5);
      }
      checkToken(vars[fgKey], pal.canvas, `${fgKey} on canvas`, 4.5);
    }
    checkToken(vars["--mu2"], pal.canvas, "--mu2 on canvas", 4.5);
    checkToken(vars["--mu2"], vars["--card-bg"], "--mu2 on --card-bg", 3.0);
    checkToken("#FFFFFF", vars["--cta-bg"], "#fff on --cta-bg", 3.0);
    checkToken("#FFFFFF", vars["--cta-hover"], "#fff on --cta-hover", 3.0);
    checkToken("#FFFFFF", vars["--cta-active"], "#fff on --cta-active", 3.0);
  }

  assert.equal(failures.length, 0, `WCAG contrast failures:\n  ${failures.join("\n  ")}`);
}

function runMinifierTests() {
  const sample = `
    /* strip comment */
    .foo :is(a, b) {
      border: 1px/*c*/solid var(--line);
      width: calc(100% - 12px);
      margin: calc(50%/*c*/+ 8px);
      background: url("data:image/svg+xml,<svg>keep space</svg>");
    }
  `;
  const minified = minifyCss(sample);
  assert.ok(!minified.includes("strip comment"), "Comments must be stripped");
  assert.ok(minified.includes("border:1px solid var(--line)"), `Comment between tokens must collapse to single space, got: ${minified}`);
  assert.ok(minified.includes("calc(100% - 12px)"), "calc() operator spaces must remain intact");
  assert.ok(minified.includes("calc(50% + 8px)"), "calc() with inline comment must keep valid operator spacing");
  assert.ok(minified.includes(".foo :is(a,b)"), "Descendant combinator space before :is() must remain intact");
  assert.ok(minified.includes('url("data:image/svg+xml,<svg>keep space</svg>")'), "Quoted SVG strings must remain untouched");

  // validateCssSyntax checks
  validateCssSyntax(minified);
  assert.throws(() => validateCssSyntax(".a{color:red"), "Unbalanced brace must throw");
  assert.throws(() => validateCssSyntax(".a{width:calc(100% - 2px}"), "Unbalanced paren must throw");
  assert.throws(() => validateCssSyntax('@import url("x.css");'), "@import must be rejected");
  assert.throws(() => validateCssSyntax('.a{background:url("https://example.com/a.png")}'), "Remote url(http...) must be rejected");
  assert.throws(() => validateCssSyntax(".a{background-image:image-set(url(a.png) 1x)}"), "image-set() must be rejected");
}

function runSourceStaticGates(styleFiles) {
  const definedVars = new Map(); // varName -> Set(file)
  const referencedVars = new Set();
  const hexViolations = [];

  for (const file of styleFiles) {
    const raw = fs.readFileSync(path.join(STYLES_DIR, file), "utf8");
    const stripped = stripCommentsAndStrings(raw, { keepUrlCall: true });

    for (const m of stripped.matchAll(/(?:^|[;{}])\s*(--[a-zA-Z0-9_-]+)\s*:/g)) {
      const varName = m[1];
      if (!definedVars.has(varName)) definedVars.set(varName, new Set());
      definedVars.get(varName).add(file);
    }

    for (const m of stripped.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
      referencedVars.add(m[1]);
    }

    // Zero hardcoded #RRGGBB hex colors in 01..06*.css outside url(...) strings (allow only #fff)
    if (file !== "00-tokens-base.css") {
      for (const m of stripped.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
        const hex = m[0];
        if (hex.toLowerCase() !== "#fff") {
          hexViolations.push(`${file}: ${hex}`);
        }
      }
    }
  }

  const deadVars = [];
  for (const [varName, files] of definedVars.entries()) {
    if (VAR_WHITELIST.has(varName)) continue;
    if (!referencedVars.has(varName)) {
      deadVars.push(`${varName} (defined in ${[...files].join(", ")})`);
    }
  }
  assert.equal(deadVars.length, 0, `Dead CSS variables detected:\n  ${deadVars.join("\n  ")}`);
  assert.equal(
    hexViolations.length,
    0,
    `Hardcoded hex colors forbidden in 01..06*.css outside url(...):\n  ${hexViolations.join("\n  ")}`
  );
}

function findMatchingParenEnd(str, openParenIndex) {
  let depth = 1;
  let i = openParenIndex + 1;
  while (i < str.length && depth > 0) {
    if (str[i] === "(") depth++;
    else if (str[i] === ")") depth--;
    i++;
  }
  return depth === 0 ? i : -1;
}

function extractBalancedBraceBlock(str, openBraceIndex) {
  let depth = 1;
  let i = openBraceIndex + 1;
  while (i < str.length && depth > 0) {
    if (str[i] === "{") depth++;
    else if (str[i] === "}") depth--;
    i++;
  }
  return depth === 0 ? i : -1;
}

function extractRuleBody(css, selector) {
  const selectorIndex = css.indexOf(selector);
  assert.ok(selectorIndex !== -1, `Missing CSS rule selector: ${selector}`);
  const openBraceIndex = selectorIndex + selector.length - 1;
  assert.equal(css[openBraceIndex], "{", `Missing opening brace for ${selector}`);
  const endIndex = extractBalancedBraceBlock(css, openBraceIndex);
  assert.ok(endIndex !== -1, `Unclosed CSS rule: ${selector}`);
  return css.slice(openBraceIndex + 1, endIndex - 1);
}

function runModelPickerCompatibilityGate(css) {
  const contentBody = extractRuleBody(css, "[data-model-picker-content]{");
  const rootDeclarations = contentBody.slice(0, contentBody.indexOf("&"));
  assert.ok(
    rootDeclarations.includes("flex-direction:row !important"),
    "Model picker content must keep the provider sidebar and model list side by side (T3 Code 0.1.16+)"
  );
  assert.ok(
    !rootDeclarations.includes("flex-direction:column !important"),
    "Model picker content must not stack the provider sidebar above the model list"
  );

  const sidebarSelector = "& > [data-model-picker-sidebar]{";
  const sidebarIndex = contentBody.indexOf(sidebarSelector);
  assert.ok(sidebarIndex !== -1, "Missing new vertical model-picker provider sidebar rule");
  const sidebarOpenBrace = sidebarIndex + sidebarSelector.length - 1;
  assert.equal(contentBody[sidebarOpenBrace], "{", "Missing opening brace for provider sidebar rule");
  const sidebarEnd = extractBalancedBraceBlock(contentBody, sidebarOpenBrace);
  assert.ok(sidebarEnd !== -1, "Unclosed model-picker provider sidebar rule");
  const sidebarBody = contentBody.slice(sidebarOpenBrace + 1, sidebarEnd - 1);

  assert.ok(sidebarBody.includes("width:44px !important"), "Provider sidebar must stay 44px wide");
  assert.ok(sidebarBody.includes("height:auto !important"), "Provider sidebar must grow with the picker");
  assert.ok(
    sidebarBody.includes("border-right:1px solid var(--line)"),
    "Provider sidebar must use a vertical divider"
  );
  assert.ok(sidebarBody.includes("width:36px !important"), "Provider icon hit area must be 36px wide");
  assert.ok(
    sidebarBody.includes("div:last-child:not(:first-child)"),
    "Provider sidebar add-provider row must be styled separately from the scroll list"
  );
  assert.ok(
    !sidebarBody.includes("height:46px !important"),
    "Forbidden old horizontal 46px provider bar (clips T3 Code 0.1.16 provider icons)"
  );
}

function runCompiledCssGates(css) {
  // Budget & basic security/integrity
  assert.ok(
    css.length <= MAX_COMPILED_CSS_CHARS,
    `Compiled CSS length ${css.length} exceeds ${MAX_COMPILED_CSS_CHARS} limit`
  );
  validateCssSyntax(css);

  assert.ok(!/url\(\s*['"]?\s*(?:https?:|\/\/)/i.test(css), "Forbidden remote url(http...) found");
  assert.ok(!/__[A-Z0-9_]+__/.test(css), "Found unreplaced placeholder token");

  const stripped = stripCommentsAndStrings(css, { keepUrlCall: true });
  assert.ok(!/@import\b/i.test(stripped), "Forbidden @import found");
  assert.ok(!/image-set\s*\(/i.test(stripped), "Forbidden image-set() found");

  // Validate calc() expressions
  for (const m of stripped.matchAll(/\bcalc\(/gi)) {
    const openIdx = m.index + m[0].length - 1;
    const endIdx = findMatchingParenEnd(stripped, openIdx);
    assert.ok(endIdx !== -1, "Unclosed calc() in compiled CSS");
    const inner = stripped.slice(openIdx + 1, endIdx - 1).trim();
    assert.ok(inner.length > 0, "Empty calc() found");
    assert.ok(
      !/(?:\d(?:px|%|rem|em|vw|vh|ch|pt|ex)?|\))[+-](?:\d|\.|var\(|calc\()/.test(inner) &&
        !/var\(--[^)]+\)[+-]/.test(inner),
      `Broken calc() spacing detected: calc(${inner})`
    );
  }

  // :has() budget, zero nesting, and banned patterns
  const hasMatches = [...stripped.matchAll(/:has\(/g)];
  assert.ok(
    hasMatches.length <= MAX_HAS_SELECTORS,
    `Total :has() count ${hasMatches.length} exceeds limit ${MAX_HAS_SELECTORS}`
  );
  for (const m of hasMatches) {
    const openIdx = m.index + 4; // index of '(' in ':has('
    const endIdx = findMatchingParenEnd(stripped, openIdx);
    assert.ok(endIdx !== -1, "Unclosed :has() in compiled CSS");
    const inner = stripped.slice(openIdx + 1, endIdx - 1);
    assert.ok(!inner.includes(":has("), `Forbidden nested :has() detected: :has(${inner})`);
  }

  assert.ok(
    !/\b(?:body|html):has\(|:root(?::not\([^)]*\))?:has\(/i.test(stripped),
    "Forbidden root-level :has() selector"
  );
  assert.ok(!/(?:^|[};]|\s):has\(/.test(stripped), "Forbidden unanchored :has() selector");
  assert.ok(
    !/\[data-slot=["']?sidebar["']?\]:has\(/.test(stripped),
    "Forbidden [data-slot=sidebar]:has() selector"
  );
  assert.ok(
    !/\[data-chat-column\]:not\(:has\(/.test(stripped),
    "Forbidden [data-chat-column]:not(:has( selector"
  );
  assert.ok(
    !/\[data-thread-item\]:has\(/.test(stripped),
    "Forbidden [data-thread-item]:has() selector"
  );
  assert.ok(
    !/\[data-slot=["']?collapsible["']?\]:has\(/.test(stripped),
    'Forbidden [data-slot="collapsible"]:has() selector'
  );
  for (const m of stripped.matchAll(/\ba:not\(/g)) {
    const endIdx = findMatchingParenEnd(stripped, m.index + 5);
    assert.ok(endIdx !== -1, "Unclosed a:not()");
    const inner = stripped.slice(m.index + 6, endIdx - 1);
    assert.ok(!inner.includes(":has("), `Forbidden a:not(...:has(...)) selector: a:not(${inner})`);
  }
  assert.ok(
    !/\.composer-tiptap[^};]*:has\(|:has\([^)]*\.composer-tiptap/.test(stripped),
    "Forbidden .composer-tiptap :has() selector"
  );
  assert.ok(!css.includes("ProseMirror-trailingBreak"), "Forbidden ProseMirror-trailingBreak selector");
  assert.ok(!/scroll-behavior\s*:\s*smooth/i.test(stripped), "Forbidden scroll-behavior:smooth");

  // Expensive CSS property gates
  const backdropFilterDecls = [...stripped.matchAll(/(?:^|[;{]\s*)(?:-webkit-)?backdrop-filter\s*:/gi)];
  assert.ok(
    backdropFilterDecls.length <= MAX_BACKDROP_FILTER_DECLS,
    `backdrop-filter declarations (${backdropFilterDecls.length}) exceed ${MAX_BACKDROP_FILTER_DECLS}`
  );
  assert.ok(
    !/text-rendering\s*:\s*optimizeLegibility/i.test(stripped),
    "Forbidden text-rendering:optimizeLegibility"
  );
  assert.ok(!/background-blend-mode\s*:/i.test(stripped), "Forbidden background-blend-mode");
  assert.ok(
    !/(?:^|[;{]\s*)(?:-webkit-)?filter\s*:/i.test(stripped),
    "Forbidden CSS filter: declaration"
  );

  // @keyframes compositor-only gate
  for (const m of stripped.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    const kfName = m[1];
    const openBraceIdx = m.index + m[0].length - 1;
    const endIdx = extractBalancedBraceBlock(stripped, openBraceIdx);
    assert.ok(endIdx !== -1, `Unclosed @keyframes ${kfName}`);
    const kfBody = stripped.slice(openBraceIdx + 1, endIdx - 1);
    for (const stopMatch of kfBody.matchAll(/\{([^}]*)\}/g)) {
      const decls = stopMatch[1].split(";").map((s) => s.trim()).filter(Boolean);
      for (const decl of decls) {
        const colonIdx = decl.indexOf(":");
        assert.ok(colonIdx !== -1, `Malformed declaration inside @keyframes ${kfName}: ${decl}`);
        const prop = decl.slice(0, colonIdx).trim().toLowerCase();
        assert.ok(
          ALLOWED_KEYFRAME_PROPS.has(prop),
          `Forbidden non-composited property "${prop}" inside @keyframes ${kfName}`
        );
      }
    }
  }

  // Zero repaint/layout transition: properties
  for (const m of stripped.matchAll(/(?:^|[;{]\s*)(transition(?:-property)?)\s*:\s*([^;{}]+)/gi)) {
    const propName = m[1];
    const rawVal = m[2].replace(/!important/gi, "").trim();
    assert.ok(
      !FORBIDDEN_TRANSITION_PROP_RE.test(rawVal),
      `Forbidden layout/repaint property in ${propName}: ${rawVal}`
    );
  }

  // No invalid nested '&' inside ::before/::after pseudo-element blocks (invalid CSS :is(...::before))
  for (const m of stripped.matchAll(/([^{};]*::(?:before|after)[^{};]*)\{/g)) {
    const openBraceIdx = m.index + m[0].length - 1;
    const endIdx = extractBalancedBraceBlock(stripped, openBraceIdx);
    assert.ok(endIdx !== -1, `Unclosed pseudo-element block: ${m[1].trim()}`);
    const inner = stripped.slice(openBraceIdx + 1, endIdx - 1);
    assert.ok(
      !inner.includes("&"),
      `Forbidden nested '&' inside pseudo-element block "${m[1].trim()}" (CSS :is() rejects pseudo-elements)`
    );
  }

  // No universal rightmost combinators (~ * or + *)
  assert.ok(
    !/[+~]\s*\*(?=[,{.\[:\s]|$)/.test(stripped),
    "Forbidden universal rightmost combinator (~ * or + *) detected"
  );

  // Containment gate
  const containDecls = [...stripped.matchAll(/(?:^|[;{]\s*)contain\s*:/gi)];
  assert.ok(
    containDecls.length >= MIN_CONTAIN_DECLS,
    `Expected at least ${MIN_CONTAIN_DECLS} contain: declarations, found ${containDecls.length}`
  );

  // Exactly 6 valid base64 <svg ...>...</svg> URIs
  const base64Svgs = [...css.matchAll(/url\(["']?(data:image\/svg\+xml;base64,([^"')]+))["']?\)/g)];
  assert.equal(base64Svgs.length, 6, `Expected 6 base64 SVGs, found ${base64Svgs.length}`);
  for (const [, fullUri, b64] of base64Svgs) {
    const decoded = Buffer.from(b64, "base64").toString("utf8");
    assert.ok(
      decoded.startsWith("<svg ") && decoded.endsWith("</svg>"),
      `Invalid decoded SVG for ${fullUri.slice(0, 48)}`
    );
  }

  // Required v4 markers
  const requiredSnippets = [
    "--chat-content-max-width:56rem",
    "LiranCode",
    "unicode-bidi:isolate",
    "Orchestrator",
    "anchor-scope:--lc-eff",
    "anchor-scope:--lc-tg",
    "inset:anchor(inside)",
    "data-sidebar-parent",
    "data-composer-drawer-layer",
    "container-name:lc-sb-act",
    "@container lc-sb-act",
    "prefers-reduced-motion",
    "prefers-reduced-transparency",
    "prefers-contrast:more",
    "forced-colors:active",
    "width:max-content !important",
    ":is(svg,span,div,img){display:none !important}",
    "ul:has(>li[data-thread-item])",
    "[data-testid=sidebar-pinned-header]:has(+li[data-thread-item])",
    "flex-direction:row !important",
    "width:auto !important",
    ":is(svg,span:not(:first-child)){display:none !important}",
    "Didot",
    "sidebar-footer",
    "lcThoughtIn",
    "lcBrainBreathe",
    "lcPetIdle",
    "lcPetHappy",
    "lcPetZoomies",
    "lcSparkleIdle",
    "lcHeroIn",
    "sidebar-draft-row",
    "data-right-panel-tabbar",
    "chat-markdown-file-link",
  ];
  for (const snippet of requiredSnippets) {
    assert.ok(css.includes(snippet), `Missing compiled CSS v4 marker: ${snippet}`);
  }

  // Real-app layout anti-regression gates (6 fixes from user screenshots)
  assert.ok(
    !stripped.includes("[data-slot=sidebar] ul:not(:empty)"),
    "Forbidden broad [data-slot=sidebar] ul:not(:empty) selector (breaks sidebar footer icon row)"
  );
  const drawerLayerBlock = stripped.match(/\[data-composer-drawer-layer\]\{([^}]*)\}/);
  assert.ok(drawerLayerBlock, "Missing [data-composer-drawer-layer] block");
  assert.ok(
    !/position\s*:\s*relative/i.test(drawerLayerBlock[1]),
    "Forbidden position:relative inside [data-composer-drawer-layer] (breaks floating / and $ popovers)"
  );
  assert.ok(
    !/\[data-slot=composer-host\]::after\b/.test(stripped),
    "Forbidden [data-slot=composer-host]::after rule (collides with host native overlay)"
  );
  assert.ok(
    !/\bfont\s*:[^;}]*\binherit\b/i.test(stripped),
    "Forbidden invalid CSS font shorthand with inherit keyword"
  );
  assert.ok(
    !/\[data-slot=sidebar\]\s*div:has\(/.test(stripped),
    "Forbidden bare [data-slot=sidebar] div:has() selector (causes 160ms+ global recalc)"
  );
  assert.ok(
    !/\[data-slot=sidebar-(?:inner|content)\]\s+\.flex\.shrink-0/.test(stripped),
    "Forbidden broad sidebar .flex.shrink-0 selector (squishes thread row icons/titles and triggers 1500+ container recalcs)"
  );
  assert.ok(
    !/\[data-slot=sidebar-(?:inner|content)\]\s*>\s*div(?:\.w-full)?\.shrink-0/.test(stripped),
    "Forbidden direct-child > div.shrink-0 under sidebar-inner/sidebar-content (real app wraps fixedHeader inside mI div.relative.flex)"
  );
  assert.ok(
    !/\[data-slot=popover-popup\]\s+div:has\(/.test(stripped),
    "Forbidden bare [data-slot=popover-popup] div:has() selector (slows $ skills popup filtering)"
  );
  runModelPickerCompatibilityGate(css);

  // Forbidden AI regressions
  const forbiddenSnippets = [
    "-webkit-background-clip:text",
    "inset 2px 0 0",
    "border-left:2px solid",
    "width:3px;height:18px",
  ];
  for (const forbidden of forbiddenSnippets) {
    assert.ok(!css.includes(forbidden), `Forbidden AI-template style resurfaced: ${forbidden}`);
  }

  return {
    hasCount: hasMatches.length,
    backdropFilterCount: backdropFilterDecls.length,
    containCount: containDecls.length,
    svgCount: base64Svgs.length,
  };
}

function runTests() {
  runMinifierTests();

  const buildInfo = buildTheme({ install: false });
  assert.equal(buildInfo.modules.length, 7, `Expected 7 CSS modules, got ${buildInfo.modules.length}`);

  const palette = JSON.parse(fs.readFileSync(PALETTE_PATH, "utf8"));
  const theme = JSON.parse(fs.readFileSync(OUT_PATH, "utf8"));

  assert.equal(theme.version, palette.version);
  assert.equal(theme.name, palette.name);
  assert.equal(theme.appearance, palette.appearance);
  assert.equal(theme.canvas, palette.canvas);
  assert.equal(theme.accent, palette.accent);
  assert.deepEqual(theme.colors, palette.colors);
  assert.deepEqual(theme.variants, palette.variants);

  const darkKeys = Object.keys(theme.colors);
  const lightKeys = Object.keys(theme.variants.light);
  assert.equal(darkKeys.length, EXPECTED_COLOR_KEYS);
  assert.equal(lightKeys.length, EXPECTED_COLOR_KEYS);
  assert.deepEqual([...darkKeys].sort(), [...lightKeys].sort(), "Dark and light palette key sets must match");

  runWcgContrastGate(palette);
  runSourceStaticGates(buildInfo.modules);
  const stats = runCompiledCssGates(theme.css);

  // Sync check with installed themes
  const installedThemePath = path.join(os.homedir(), ".t3", "userdata", "themes", "t3-lirancode.json");
  if (fs.existsSync(installedThemePath)) {
    const repoBytes = fs.readFileSync(OUT_PATH);
    const installedBytes = fs.readFileSync(installedThemePath);
    assert.ok(repoBytes.equals(installedBytes), "Installed t3-lirancode.json differs from built repo t3-lirancode.json");
  }

  const clawdPath = path.join(os.homedir(), ".t3", "userdata", "themes", "t3-clawd.json");
  if (fs.existsSync(clawdPath)) {
    const clawd = JSON.parse(fs.readFileSync(clawdPath, "utf8"));
    assert.equal(clawd.name, "T3 Clawd");
  }

  console.log(
    `ALL TESTS PASSED (CSS ${buildInfo.cssLength.toLocaleString()} / ${MAX_COMPILED_CSS_CHARS.toLocaleString()} chars, :has=${stats.hasCount}/${MAX_HAS_SELECTORS}, backdrop-filter=${stats.backdropFilterCount}/${MAX_BACKDROP_FILTER_DECLS}, contain=${stats.containCount}, ${stats.svgCount} valid SVGs, 61+61 WCAG-verified colors).`
  );
}

runTests();
