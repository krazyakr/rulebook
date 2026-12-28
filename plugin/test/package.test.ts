import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginDir = join(fileURLToPath(import.meta.url), "..", "..");

test("criterion 1: package.json declares the plugin contract", () => {
  const pkg = JSON.parse(readFileSync(join(pluginDir, "package.json"), "utf8"));
  assert.equal(pkg.name, "opencode-rulebook");
  assert.equal(pkg.type, "module");
  assert.deepEqual(pkg.exports, { ".": "./src/index.ts" });
  assert.deepEqual(pkg.files, ["src", "content"]);
  assert.equal(pkg.dependencies?.["@opencode/plugin"], "^2.5.0");
});

test("criterion 1: tsc --noEmit passes over plugin/", () => {
  execFileSync("npx", ["tsc", "--noEmit"], { cwd: pluginDir, stdio: "pipe" });
});

test("criterion 16: .gitignore lists plugin/node_modules/ and leaves plugin sources committable", () => {
  const repoRoot = join(pluginDir, "..");
  const lines = readFileSync(join(repoRoot, ".gitignore"), "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  assert.ok(
    lines.includes("plugin/node_modules/"),
    ".gitignore must contain plugin/node_modules/",
  );
  const forbidden = new Set(["plugin", "plugin/", "/plugin", "/plugin/", "content", "content/"]);
  for (const l of lines) {
    assert.ok(!forbidden.has(l), `pattern "${l}" would ignore plugin sources (criterion 16)`);
  }
  // The git check-ignore half of criterion 16 is deferred until the repo is
  // initialized (user directive: no commits, 2026-12-23) — flagged in testing.md.
});