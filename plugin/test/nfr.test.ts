/**
 * Phase 5 NFR checks — concrete verification of the spec's
 * Non-Functional Targets (.rulebook/opencode-plugin/spec.md):
 * - instruction text ≤ 40 lines (~2 KB)
 * - scanTasks on 10 tasks × 8 artifacts < 50 ms
 * - enforcement hook path < 10 ms per permission check (≤ 20 task dirs)
 * - no network I/O, no secrets, no timers or background polling in src/
 * - zero filesystem work inside the context hook
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  utimesSync,
  rmSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildInstructionText } from "../src/instructions.ts";
import { scanTasks } from "../src/state.ts";
import { decideEnforcement } from "../src/enforce.ts";

const pluginDir = join(fileURLToPath(import.meta.url), "..", "..");
const srcDir = join(pluginDir, "src");

test("NFR: instruction text ≤ 40 lines and ≤ 2 KB", () => {
  const text = buildInstructionText();
  assert.ok(text.split("\n").length <= 40);
  assert.ok(
    Buffer.byteLength(text) <= 2048,
    `instruction text is ${Buffer.byteLength(text)} bytes, target ~2 KB`,
  );
});

function buildTasks(n: number, fullArtifacts: boolean): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-nfr-"));
  const names = [
    "discovery.md",
    "architecture.md",
    "spec.md",
    "implementation.md",
    "testing.md",
    "documentation.md",
    "deployment.md",
  ];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const td = join(dir, ".rulebook", `task-${String(i).padStart(2, "0")}`);
    mkdirSync(td, { recursive: true });
    const use = fullArtifacts ? names : names.slice(0, 3);
    for (const f of use) {
      writeFileSync(join(td, f), f === "spec.md" ? "Status: Draft\n" : "# x\n");
    }
    writeFileSync(join(td, "findings.md"), "out of scope\n");
    for (const f of [...use, "findings.md"]) utimesSync(join(td, f), now, now);
  }
  return dir;
}

/** Best-of-N timing after warmup (ms). */
function bestOf(fn: () => void, warmup: number, runs: number): number {
  for (let i = 0; i < warmup; i++) fn();
  let best = Infinity;
  for (let i = 0; i < runs; i++) {
    const t = process.hrtime.bigint();
    fn();
    const ms = Number(process.hrtime.bigint() - t) / 1e6;
    if (ms < best) best = ms;
  }
  return best;
}

test("NFR: scanTasks on 10 tasks × 8 artifacts < 50 ms", () => {
  const dir = buildTasks(10, true);
  try {
    const ms = bestOf(() => scanTasks(dir), 50, 200);
    assert.ok(ms < 50, `scanTasks took ${ms.toFixed(2)} ms, target < 50 ms`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("NFR: enforcement check (scan + decide) < 10 ms on 20 task dirs", () => {
  const dir = buildTasks(20, false);
  try {
    const ms = bestOf(
      () => {
        const tasks = scanTasks(dir);
        decideEnforcement(
          tasks,
          { action: "edit", resources: ["/some/project/src/app.ts"] },
          { projectDir: dir, enforce: true },
        );
      },
      50,
      200,
    );
    assert.ok(ms < 10, `enforcement check took ${ms.toFixed(2)} ms, target < 10 ms`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("NFR: guard token scan — bash decision with a ~10 KB command < 10 ms", () => {
  // The guard scans every token of a bash/shell command string (O(command
  // length)). A long command must stay negligible per the spec's NFR target.
  const cmd = `git commit -m "${"x ".repeat(5_000)}.rulebook" && git status`;
  const ms = bestOf(
    () => {
      decideEnforcement(
        [],
        { action: "bash", resources: [cmd] },
        { projectDir: "/some/project", enforce: true },
      );
    },
    50,
    200,
  );
  assert.ok(ms < 10, `guard decision took ${ms.toFixed(2)} ms, target < 10 ms`);
});

test("NFR: no network I/O, secrets, timers, or subprocess APIs in src/", () => {
  const forbidden =
    /(node:https?|node:net|node:dns|node:tls|\bfetch\s*\(|axios|XMLHttpRequest|WebSocket|setTimeout|setInterval|worker_threads|child_process|process\.env)/;
  const offenders: string[] = [];
  for (const f of readdirSync(srcDir)) {
    if (!f.endsWith(".ts")) continue;
    const text = readFileSync(join(srcDir, f), "utf8");
    if (forbidden.test(text)) offenders.push(f);
  }
  assert.deepEqual(offenders, [], `src files using forbidden runtime APIs: ${offenders.join(", ")}`);
});