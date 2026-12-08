#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const STYLES_DIR = path.join(SRC_DIR, "styles");
const PALETTE_PATH = path.join(SRC_DIR, "palette.json");
const OUT_PATH = path.join(ROOT, "t3-lirancode.json");

const MAX_CSS_CHARS = 100_000;
const EXPECTED_COLOR_KEYS = 61;

/**
 * String- and comment-aware CSS minifier.
 * Preserves every byte inside quoted strings (including data:image/svg+xml URIs)
 * and preserves spaces inside calc()/color-mix() and descendant combinators.
 */
export function minifyCss(input) {
  // Pass 1: Strip CSS comments outside quoted strings
  let noComments = "";
  let quote = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (quote) {
      noComments += ch;
      if (ch === "\\" && i + 1 < input.length) {
        noComments += next;
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      noComments += ch;
      continue;
    }

    if (ch === "/" && next === "*") {
      const end = input.indexOf("*/", i + 2);
      if (end === -1) {
        throw new Error("Unclosed CSS comment detected");
      }
      noComments += " ";
      i = end + 1;
      continue;
    }

    noComments += ch;
  }

  if (quote) {
    throw new Error(`Unclosed CSS string (${quote}) detected`);
  }

  // Pass 2: Collapse whitespace outside strings and trim safe punctuation spaces
  let out = "";
  quote = null;
  let pendingSpace = false;

  const noSpaceBefore = new Set(["{", "}", ";", ",", ")"]);
  const noSpaceAfter = new Set(["{", "}", ";", ",", ":", "("]);

  for (let i = 0; i < noComments.length; i++) {
    const ch = noComments[i];
    const next = noComments[i + 1];

    if (quote) {
      if (pendingSpace) {
        out += " ";
        pendingSpace = false;
      }
      out += ch;
      if (ch === "\\" && i + 1 < noComments.length) {
        out += next;
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }

    if (ch === '"' || ch === "'") {
      if (pendingSpace) {
        const prevChar = out[out.length - 1];
        if (prevChar && !noSpaceAfter.has(prevChar)) out += " ";
        pendingSpace = false;
      }
      quote = ch;
      out += ch;
      continue;
    }

    if (/\s/.test(ch)) {
      pendingSpace = true;
      continue;
    }

    if (ch === "}" && out.endsWith(";")) {
      out = out.slice(0, -1);
    }

    if (pendingSpace) {
      const prevChar = out[out.length - 1];
      if (
        prevChar &&
        !noSpaceAfter.has(prevChar) &&
        !noSpaceBefore.has(ch)
      ) {
        out += " ";
      }
      pendingSpace = false;
    }

    out += ch;
  }

  return out.trim();
}

/**
 * Validates balanced braces/parentheses, absence of unclosed tokens outside strings,
 * and rejection of remote URLs, @import, and image-set().
 */
export function validateCssSyntax(css) {
  let braceDepth = 0;
  let parenDepth = 0;
  let quote = null;
  let outsideStrings = "";

  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    const next = css[i + 1];
    if (quote) {
      if (ch === "\\" && i + 1 < css.length) {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      outsideStrings += ch;
      continue;
    }
    outsideStrings += ch;
    if (ch === "/" && next === "*") {
      throw new Error("Residual comment marker found in minified CSS");
    }
    if (ch === "{") braceDepth++;
    else if (ch === "}") {
      braceDepth--;
      if (braceDepth < 0) throw new Error("Unmatched closing brace '}' in CSS");
    } else if (ch === "(") parenDepth++;
    else if (ch === ")") {
      parenDepth--;
      if (parenDepth < 0) throw new Error("Unmatched closing paren ')' in CSS");
    }
  }

  if (quote) throw new Error(`Unclosed string (${quote}) in minified CSS`);
  if (braceDepth !== 0) throw new Error(`Unbalanced braces (depth=${braceDepth})`);
  if (parenDepth !== 0) throw new Error(`Unbalanced parentheses (depth=${parenDepth})`);

  if (/url\(\s*['"]?https?:/i.test(css)) {
    throw new Error("Remote url(http...) is forbidden in theme CSS");
  }
  if (/@import\b/i.test(outsideStrings)) {
    throw new Error("@import is forbidden in theme CSS");
  }
  if (/(?:-webkit-)?image-set\(/i.test(outsideStrings)) {
    throw new Error("image-set() is forbidden in theme CSS");
  }
}

export function buildTheme({ install = false } = {}) {
  const palette = JSON.parse(fs.readFileSync(PALETTE_PATH, "utf8"));
  const darkKeys = Object.keys(palette.colors || {});
  const lightKeys = Object.keys(palette.variants?.light || {});
  if (darkKeys.length !== EXPECTED_COLOR_KEYS || lightKeys.length !== EXPECTED_COLOR_KEYS) {
    throw new Error(
      `Expected ${EXPECTED_COLOR_KEYS} dark and ${EXPECTED_COLOR_KEYS} light color keys, got ${darkKeys.length} and ${lightKeys.length}`
    );
  }

  const styleFiles = fs
    .readdirSync(STYLES_DIR)
    .filter((f) => f.endsWith(".css"))
    .sort();
  if (styleFiles.length === 0) {
    throw new Error("No CSS modules found in src/styles/");
  }

  const minifiedModules = styleFiles.map((file) => {
    const raw = fs.readFileSync(path.join(STYLES_DIR, file), "utf8");
    return minifyCss(raw);
  });

  const css = minifiedModules.filter(Boolean).join("\n");
  validateCssSyntax(css);

  if (css.length >= MAX_CSS_CHARS) {
    throw new Error(`CSS length ${css.length} reaches or exceeds ${MAX_CSS_CHARS} character limit`);
  }

  const requiredMarkers = [
    "--chat-content-max-width:56rem",
    "Orchestrator",
    "@container/usage-header",
    "prefers-reduced-motion:reduce",
    "prefers-reduced-transparency:reduce",
    "prefers-contrast:more",
    "forced-colors:active",
    "unicode-bidi:isolate",
    "data:image/svg+xml;base64,",
  ];
  for (const marker of requiredMarkers) {
    if (!css.includes(marker)) {
      throw new Error(`Missing required CSS marker: ${marker}`);
    }
  }

  const theme = { ...palette, css };
  const serialized = JSON.stringify(theme, null, 2) + "\n";
  // Verify round-trip JSON parsing
  JSON.parse(serialized);
  fs.writeFileSync(OUT_PATH, serialized, "utf8");

  const installedPaths = [];
  if (install) {
    const t3ThemePath = path.join(os.homedir(), ".t3", "userdata", "themes", "t3-lirancode.json");
    fs.mkdirSync(path.dirname(t3ThemePath), { recursive: true });
    fs.writeFileSync(t3ThemePath, serialized, "utf8");
    installedPaths.push(t3ThemePath);

    const backupDir = path.join(os.homedir(), ".t3", "t3-clawd-src");
    if (fs.existsSync(backupDir)) {
      const backupPath = path.join(backupDir, "t3-lirancode.json");
      fs.writeFileSync(backupPath, serialized, "utf8");
      installedPaths.push(backupPath);
    }
  }

  return {
    outPath: OUT_PATH,
    modules: styleFiles,
    cssLength: css.length,
    remainingBudget: MAX_CSS_CHARS - css.length,
    totalBytes: Buffer.byteLength(serialized, "utf8"),
    installedPaths,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const install = process.argv.includes("--install");
  const result = buildTheme({ install });
  console.log(`Built ${path.basename(result.outPath)} from ${result.modules.length} CSS modules.`);
  console.log(`CSS length: ${result.cssLength.toLocaleString()} / ${MAX_CSS_CHARS.toLocaleString()} chars (remaining budget: ${result.remainingBudget.toLocaleString()} chars)`);
  console.log(`Total file size: ${result.totalBytes.toLocaleString()} bytes`);
  if (result.installedPaths.length > 0) {
    console.log("Installed to:");
    for (const p of result.installedPaths) console.log(`  - ${p}`);
  }
}
