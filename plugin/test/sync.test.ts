import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
  cpSync,
  chmodSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginDir = join(fileURLToPath(import.meta.url), "..", "..");
const repoRoot = join(pluginDir, "..");

function runSync(args: string[], cwd: string): void {
  execFileSync("./sync-content.sh", args, { cwd, stdio: "pipe" });
}

test("criterion 2: sync copies exactly 7 docs + 7 skills, byte-identical to sources", () => {
  runSync([], pluginDir);

  const docs = readdirSync(join(pluginDir, "content", "docs")).sort();
  assert.equal(docs.length, 7, "content/docs must hold exactly the 7 phase docs");
  for (const f of docs) {
    assert.ok(docs.includes(f));
    assert.equal(
      readFileSync(join(pluginDir, "content", "docs", f), "utf8"),
      readFileSync(join(repoRoot, "docs", f), "utf8"),
      `${f} must be byte-identical to the repo source`,
    );
  }

  const skills = readdirSync(join(pluginDir, "content", "skills")).sort();
  assert.equal(skills.length, 7, "content/skills must hold exactly the 7 skill dirs");
  for (const s of skills) {
    assert.equal(
      readFileSync(join(pluginDir, "content", "skills", s, "SKILL.md"), "utf8"),
      readFileSync(join(repoRoot, "skills", s, "SKILL.md"), "utf8"),
      `${s}/SKILL.md must be byte-identical to the repo source`,
    );
  }
});

test("criterion 2: --check exits 0 when fresh, 1 when stale", () => {
  runSync(["--check"], pluginDir); // fresh → exit 0 (throws otherwise)

  const fixture = mkdtempSync(join(tmpdir(), "rulebook-sync-"));
  try {
    mkdirSync(join(fixture, "plugin"));
    mkdirSync(join(fixture, "docs"), { recursive: true });
    cpSync(join(pluginDir, "sync-content.sh"), join(fixture, "plugin", "sync-content.sh"));
    chmodSync(join(fixture, "plugin", "sync-content.sh"), 0o755);
    for (let i = 1; i <= 7; i++) {
      writeFileSync(join(fixture, "docs", `0${i}-phase.md`), `phase ${i}\n`);
    }
    for (const s of ["run-discovery", "deploy-release"]) {
      mkdirSync(join(fixture, "skills", s), { recursive: true });
      writeFileSync(join(fixture, "skills", s, "SKILL.md"), `---\nname: ${s}\ndescription: d\n---\n`);
    }

    runSync([], join(fixture, "plugin"));
    runSync(["--check"], join(fixture, "plugin")); // fresh → 0

    writeFileSync(join(fixture, "docs", "01-phase.md"), "phase 1 CHANGED\n");
    assert.throws(() => runSync(["--check"], join(fixture, "plugin")), "stale content must exit 1");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test("NFR: sync-content.sh is idempotent — re-running yields identical content", () => {
  const fixture = mkdtempSync(join(tmpdir(), "rulebook-sync-idem-"));
  try {
    mkdirSync(join(fixture, "plugin"));
    mkdirSync(join(fixture, "docs"), { recursive: true });
    cpSync(join(pluginDir, "sync-content.sh"), join(fixture, "plugin", "sync-content.sh"));
    chmodSync(join(fixture, "plugin", "sync-content.sh"), 0o755);
    for (let i = 1; i <= 7; i++) {
      writeFileSync(join(fixture, "docs", `0${i}-phase.md`), `phase ${i}\n`);
    }
    for (const s of ["run-discovery", "deploy-release"]) {
      mkdirSync(join(fixture, "skills", s), { recursive: true });
      writeFileSync(join(fixture, "skills", s, "SKILL.md"), `---\nname: ${s}\ndescription: d\n---\n`);
    }

    runSync([], join(fixture, "plugin"));
    const first = readFileSync(join(fixture, "plugin", "content", "docs", "01-phase.md"), "utf8");
    runSync([], join(fixture, "plugin")); // re-run
    const second = readFileSync(join(fixture, "plugin", "content", "docs", "01-phase.md"), "utf8");
    assert.equal(second, first, "content must be identical after a second run");
    assert.doesNotThrow(() => runSync(["--check"], join(fixture, "plugin")), "still fresh after re-run");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});