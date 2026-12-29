import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginDir = join(fileURLToPath(import.meta.url), "..", "..");
const repoRoot = join(pluginDir, "..");

/** Runs a git command against the repo root and returns its trimmed stdout. */
function git(args: string[]): string {
  return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
}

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

test("criterion 16: .gitignore ignores generated content, leaves plugin sources committable", () => {
  const lines = readFileSync(join(repoRoot, ".gitignore"), "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  assert.ok(
    lines.includes("plugin/node_modules/"),
    ".gitignore must contain plugin/node_modules/",
  );
  // plugin/content/ is a build-generated artifact (plugin/sync-content.sh) —
  // it must be ignored so no second authored copy creeps back into the repo.
  assert.ok(
    lines.includes("plugin/content/"),
    '.gitignore must contain "plugin/content/" — content is generated, not committed',
  );
  const forbidden = new Set(["plugin", "plugin/", "/plugin", "/plugin/", "content", "content/"]);
  for (const l of lines) {
    assert.ok(!forbidden.has(l), `pattern "${l}" would ignore plugin sources (criterion 16)`);
  }
  // check-ignore: the generated artifact is ignored; the sources are not.
  // (exit 0 = ignored, 1 = not ignored; -q only takes a single pathname)
  assert.equal(
    spawnSync("git", ["check-ignore", "-q", "plugin/content/docs/01-discovery.md"], { cwd: repoRoot }).status,
    0,
    "plugin/content/ must be git-ignored",
  );
  for (const f of ["plugin/src/index.ts", "plugin/test/sync.test.ts", "install.sh"]) {
    assert.equal(
      spawnSync("git", ["check-ignore", "-q", f], { cwd: repoRoot }).status,
      1,
      `${f} must not be git-ignored`,
    );
  }
});

test("content is generated, not tracked", () => {
  // The 14 content files are build artifacts; none may linger in the git index.
  assert.equal(
    git(["ls-files", "plugin/content"]),
    "",
    "plugin/content/ must not be tracked — it is generated at build time",
  );
  // The sources themselves remain tracked.
  const srcs = new Set(git(["ls-files", "plugin/src"]).split("\n"));
  for (const f of [
    "plugin/src/index.ts",
    "plugin/src/skills.ts",
    "plugin/src/state.ts",
    "plugin/src/enforce.ts",
    "plugin/src/instructions.ts",
    "plugin/src/commands.ts",
    "plugin/src/status-tool.ts",
  ]) {
    assert.ok(srcs.has(f), `${f} must stay tracked`);
  }
});