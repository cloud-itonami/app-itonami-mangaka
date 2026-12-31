import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const STUDIO_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(STUDIO_DIR, "..");
const GEN_PAGE = join(STUDIO_DIR, "scripts", "gen-page.cljk");
const GUARD_TEST_FILES = new Set([
  "studio/test/awai-4144-design-tokens.test.mts",
]);
const BANNED = /jp-go-dds|jp_go_dds|jp-go-digital-design-system|dds\.lock|dds\.css|dads-|dds-ext-|jpGoDigitalDesignSystem/;

function runGenPage(cwd: string, args: string[] = [], extraEnv: Record<string, string> = {}) {
  return spawnSync("kbb", ["--backend", "sci", GEN_PAGE, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
  });
}

function withTempDir(fn: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), "mangaka-studio-"));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("gen-page.cljk writes dist/index.html and supports --check drift detection", () => {
  withTempDir((dir) => {
    const writeRes = runGenPage(dir);
    assert.equal(writeRes.status, 0, writeRes.stderr);
    assert.match(writeRes.stdout, /wrote dist\/index\.html/);
    assert.equal(existsSync(join(dir, "dist", "index.html")), true);

    const checkOk = runGenPage(dir, ["--check"]);
    assert.equal(checkOk.status, 0, checkOk.stderr);
    assert.match(checkOk.stdout, /dist\/index\.html up to date/);

    writeFileSync(join(dir, "dist", "index.html"), "<html>stale</html>\n", "utf8");
    const checkStale = runGenPage(dir, ["--check"]);
    assert.notEqual(checkStale.status, 0);
    assert.match(checkStale.stdout, /STALE: dist\/index\.html differs from its generator\./);
  });
});

test("generated studio host page ships canonical AWAI-4144 light/dark tokens and WCAG 2.2 AA guards", () => {
  withTempDir((dir) => {
    const res = runGenPage(dir);
    assert.equal(res.status, 0, res.stderr);
    const html = readFileSync(join(dir, "dist", "index.html"), "utf8");

    const expected = [
      "color-scheme: light dark",
      "--paper: #f6f3ec",
      "--surface: #fffdf7",
      "--ink: #172c29",
      "--muted: #415e57",
      "--action: #00655b",
      "--action-hover: #005047",
      "--on-action: #fffdf7",
      "--focus: #8e381e",
      "--line: #71867e",
      "--radius: .875rem",
      "--paper: #101918",
      "--surface: #1b2926",
      "--ink: #f0f5ee",
      "--muted: #b4c8bf",
      "--action: #8ee0c5",
      "--action-hover: #a9eedd",
      "--on-action: #0d241d",
      "--focus: #ffac84",
      "--line: #899e94",
      "prefers-color-scheme: dark",
      "44px",
      ":focus-visible",
      "3px solid var(--focus)",
      "prefers-reduced-motion: reduce",
      "forced-colors: active",
      '<meta name="genko-catalog" content="https://mangaka.itonami.cloud/api">',
      '<meta name="genko-image-api" content="https://api.murakumo.cloud/v1/images/generations">',
      '<div id="app">',
      '<script src="js/genko-app.js"></script>',
    ];
    for (const needle of expected) {
      assert.ok(html.includes(needle), `missing token/rule/markup in generated dist/index.html: ${needle}`);
    }
    assert.equal(BANNED.test(html), false, "generated dist/index.html must not contain legacy design-system references");
  });
});

test("gen-page.cljk reflects and HTML-escapes custom catalog and image-api env vars", () => {
  withTempDir((dir) => {
    const res = runGenPage(dir, [], {
      MANGAKA_CATALOG: 'https://example.test/api?a=1&b="2"',
      MANGAKA_IMAGE_API: "https://img.example.test/<gen>'x'",
    });
    assert.equal(res.status, 0, res.stderr);
    const html = readFileSync(join(dir, "dist", "index.html"), "utf8");
    assert.ok(
      html.includes('<meta name="genko-catalog" content="https://example.test/api?a=1&amp;b=&quot;2&quot;">'),
      "catalog meta should be HTML-escaped",
    );
    assert.ok(
      html.includes('<meta name="genko-image-api" content="https://img.example.test/&lt;gen&gt;&#39;x&#39;">'),
      "image-api meta should be HTML-escaped",
    );
  });
});

test("clj/deps.edn has no retired external design-system dependency", () => {
  const deps = readFileSync(join(ROOT, "clj", "deps.edn"), "utf8");
  assert.equal(BANNED.test(deps), false, "clj/deps.edn must not reference retired external design-system packages");
});

test("tracked non-markdown files have zero legacy design-system references outside guard tests", () => {
  const files = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter((f) => f && !f.endsWith(".md") && !GUARD_TEST_FILES.has(f));
  const hits: string[] = [];
  for (const rel of files) {
    const full = join(ROOT, rel);
    if (!existsSync(full)) continue;
    const lines = readFileSync(full, "utf8").split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (BANNED.test(lines[i]!)) {
        hits.push(`${rel}:${i + 1}: ${lines[i]!.slice(0, 120)}`);
      }
    }
  }
  assert.deepEqual(hits, [], hits.join("\n"));
});
