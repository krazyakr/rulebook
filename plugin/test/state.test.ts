import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  utimesSync,
  chmodSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  scanTasks,
  mostRecent,
  formatReport,
  nextStep,
  type TaskState,
} from "../src/state.ts";

function makeProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-state-"));
  mkdirSync(join(dir, ".rulebook"), { recursive: true });
  return dir;
}

function writeTask(
  dir: string,
  slug: string,
  files: Record<string, string>,
  mtime?: Date,
): void {
  const taskDir = join(dir, ".rulebook", slug);
  mkdirSync(taskDir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(taskDir, name), content);
  }
  if (mtime) {
    for (const name of Object.keys(files)) {
      utimesSync(join(taskDir, name), mtime, mtime);
    }
  }
}

const cleanup: string[] = [];
function project(): string {
  const dir = makeProject();
  cleanup.push(dir);
  return dir;
}

test("criterion 6: no .rulebook → empty task list", () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-none-"));
  try {
    assert.deepEqual(scanTasks(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("criterion 6: task folder without primary artifacts is not a task", () => {
  const dir = project();
  writeTask(dir, "stray", { "findings.md": "only findings\n" });
  assert.deepEqual(scanTasks(dir), []);
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 6: spec status parsing — draft / approved / unknown / absent", () => {
  const dir = project();
  writeTask(dir, "draft-spec", {
    "discovery.md": "# Discovery\n",
    "spec.md": "# Spec\n\nStatus: Draft · Date: 2026-12-23 · Task size: full\n",
  });
  writeTask(dir, "approved-spec", {
    "discovery.md": "# Discovery\n",
    "spec.md": "# Spec\n\nStatus: Approved (2026-01-01) · Date: 2026-12-23\n",
  });
  writeTask(dir, "no-status-line", {
    "discovery.md": "# Discovery\n",
    "spec.md": "# Spec\n\nNo status anywhere in this file.\n".repeat(30),
  });
  writeTask(dir, "garbage-status", {
    "discovery.md": "# Discovery\n",
    "spec.md": "Status: Maybe\n",
  });
  writeTask(dir, "no-spec", { "discovery.md": "# Discovery\n" });

  const tasks = scanTasks(dir);
  const bySlug = Object.fromEntries(tasks.map((t) => [t.slug, t]));
  assert.equal(bySlug["draft-spec"]!.spec, "draft");
  assert.equal(bySlug["approved-spec"]!.spec, "approved");
  assert.equal(bySlug["no-status-line"]!.spec, "unknown");
  assert.equal(bySlug["garbage-status"]!.spec, "unknown");
  assert.equal(bySlug["no-spec"]!.spec, "absent");
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 6: docs and release gate parsing", () => {
  const dir = project();
  writeTask(dir, "gates", {
    "discovery.md": "d\n",
    "documentation.md": "Status: Pending · Date: 2026-12-01\n",
    "deployment.md": "Status: Approved (2026-12-20)\n",
  });
  writeTask(dir, "gates2", {
    "discovery.md": "d\n",
    "documentation.md": "Status: Reviewed (2026-12-02)\n",
    "deployment.md": "Status: Pending\n",
  });
  const bySlug = Object.fromEntries(scanTasks(dir).map((t) => [t.slug, t]));
  assert.equal(bySlug["gates"]!.docsGate, "pending");
  assert.equal(bySlug["gates"]!.releaseGate, "approved");
  assert.equal(bySlug["gates2"]!.docsGate, "approved");
  assert.equal(bySlug["gates2"]!.releaseGate, "pending");
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 6: furthest phase = highest phase with a primary artifact", () => {
  const dir = project();
  writeTask(dir, "p1", { "discovery.md": "d\n" });
  writeTask(dir, "p3", {
    "discovery.md": "d\n",
    "architecture.md": "a\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
  });
  writeTask(dir, "p5", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "i\n",
    "testing.md": "t\n",
    "findings.md": "out of scope\n",
  });
  writeTask(dir, "p7", {
    "discovery.md": "d\n",
    "documentation.md": "Status: Reviewed (2026-01-02)\n",
    "deployment.md": "Status: Pending\n",
  });
  const bySlug = Object.fromEntries(scanTasks(dir).map((t) => [t.slug, t]));
  assert.equal(bySlug["p1"]!.furthestPhase, 1);
  assert.equal(bySlug["p3"]!.furthestPhase, 3);
  assert.equal(bySlug["p5"]!.furthestPhase, 5);
  assert.equal(bySlug["p7"]!.furthestPhase, 7);
  assert.deepEqual(bySlug["p3"]!.artifacts, ["discovery.md", "architecture.md", "spec.md"]);
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 6/8: mostRecent — greatest mtime wins, ties break alphabetically", () => {
  const dir = project();
  const old = new Date("2026-01-01T00:00:00Z");
  const fresh = new Date("2026-12-01T00:00:00Z");
  writeTask(dir, "zzz-old", { "discovery.md": "d\n" }, old);
  writeTask(dir, "aaa-old", { "discovery.md": "d\n" }, old);
  writeTask(dir, "mmm-new", { "discovery.md": "d\n" }, fresh);

  const tasks = scanTasks(dir);
  assert.equal(mostRecent(tasks)?.slug, "mmm-new");

  const tied = tasks.filter((t) => t.latestMtime === old.getTime());
  const sorted = [...tied].sort(
    (a, b) => b.latestMtime - a.latestMtime || a.slug.localeCompare(b.slug),
  );
  assert.equal(mostRecent(sorted)?.slug, "aaa-old");
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 6: formatReport — empty, status, and single-task shapes", () => {
  assert.match(formatReport([]), /No rulebook tasks found/);

  const dir = project();
  writeTask(dir, "user-auth", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "i\n",
  });
  const tasks = scanTasks(dir);
  const report = formatReport(tasks);
  assert.match(report, /user-auth/);
  assert.match(report, /phase: 4/);
  assert.match(report, /spec approved/);

  const single = formatReport(tasks, { slug: "user-auth" });
  assert.match(single, /Task: user-auth/);
  assert.match(single, /artifacts: discovery\.md, spec\.md, implementation\.md/);

  const missing = formatReport(tasks, { slug: "nope" });
  assert.match(missing, /"nope" not found/);
  assert.match(missing, /Known tasks: user-auth/);
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 8: nextStep — gates block, otherwise next phase", () => {
  const task = (over: Partial<TaskState>): TaskState => ({
    slug: "t",
    artifacts: ["discovery.md"],
    furthestPhase: 1,
    spec: "absent",
    implementation: "absent",
    docsGate: "absent",
    releaseGate: "absent",
    latestMtime: 0,
    ...over,
  });

  assert.match(nextStep(task({})), /phase 2 — architecture/);
  assert.match(
    nextStep(task({ furthestPhase: 3, spec: "draft", artifacts: ["discovery.md", "spec.md"] })),
    /spec gate/i,
  );
  assert.match(
    nextStep(task({ furthestPhase: 3, spec: "unknown", artifacts: ["discovery.md", "spec.md"] })),
    /spec gate/i,
  );
  assert.match(
    nextStep(task({ furthestPhase: 6, docsGate: "pending" })),
    /docs gate/i,
  );
  assert.match(
    nextStep(task({ furthestPhase: 7, releaseGate: "pending" })),
    /release gate/i,
  );
  assert.match(nextStep(task({ furthestPhase: 7, releaseGate: "approved" })), /complete/i);
  assert.match(
    nextStep(task({ furthestPhase: 4, spec: "approved" })),
    /phase 5 — testing/,
  );
});

test("criterion 8: formatReport({ next }) targets the most recent task", () => {
  const dir = project();
  const old = new Date("2026-01-01T00:00:00Z");
  const fresh = new Date("2026-12-01T00:00:00Z");
  writeTask(dir, "old-task", { "discovery.md": "d\n" }, old);
  writeTask(
    dir,
    "new-task",
    { "discovery.md": "d\n", "spec.md": "Status: Approved (2026-01-01)\n" },
    fresh,
  );
  const report = formatReport(scanTasks(dir), { next: true });
  assert.match(report, /new-task/);
  assert.match(report, /phase 4 — implementation/);
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 7: nextStep — implementation in progress holds phase 5", () => {
  const inProgress: TaskState = {
    slug: "impl-task",
    artifacts: ["discovery.md", "spec.md", "implementation.md"],
    furthestPhase: 4,
    spec: "approved",
    implementation: "in-progress",
    docsGate: "absent",
    releaseGate: "absent",
    latestMtime: 0,
  };
  const msg = nextStep(inProgress);
  assert.match(msg, /impl-task/);
  assert.match(msg, /Status: In progress/);
  assert.match(msg, /implement-spec/);
  assert.match(msg, /Complete/);
  assert.doesNotMatch(msg, /phase 5 — testing/);

  // The spec gate fires first when both branches would match.
  assert.match(nextStep({ ...inProgress, spec: "draft" }), /spec gate/i);
});

test("criterion 8: legacy implementation.md (no Status line) keeps the phase 5 announcement", () => {
  const dir = project();
  writeTask(dir, "legacy-impl", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "# Implementation\n\nDate: 2026-01-01 · Spec: spec.md\n",
  });
  const task = scanTasks(dir).find((t) => t.slug === "legacy-impl")!;
  assert.equal(task.implementation, "complete");
  assert.match(nextStep(task), /phase 5 — testing/);
  rmSync(dir, { recursive: true, force: true });
});

test("edge: implementation absent does not block phase 5", () => {
  const t: TaskState = {
    slug: "no-impl",
    artifacts: ["discovery.md", "architecture.md", "spec.md", "implementation.md"],
    furthestPhase: 4,
    spec: "approved",
    implementation: "absent",
    docsGate: "absent",
    releaseGate: "absent",
    latestMtime: 0,
  };
  assert.match(nextStep(t), /phase 5 — testing/);
});

test("edge: unreadable implementation.md → absent (fail-open, no blocking)", () => {
  const dir = project();
  writeTask(dir, "unreadable", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "Status: In progress\n",
  });
  const impl = join(dir, ".rulebook", "unreadable", "implementation.md");
  chmodSync(impl, 0o000);
  try {
    const t = scanTasks(dir).find((x) => x.slug === "unreadable")!;
    assert.equal(t.implementation, "absent");
    assert.match(nextStep(t), /phase 5 — testing/);
  } finally {
    chmodSync(impl, 0o644);
    rmSync(dir, { recursive: true, force: true });
  }
});

test("integration: on-disk implementation.md drives the phase 5 hold and the flip", () => {
  const dir = project();
  const impl = join(dir, ".rulebook", "disk-task", "implementation.md");
  writeTask(dir, "disk-task", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "Status: In progress · Date: 2027-01-01\n",
  });

  // In progress on disk → scan → nextStep holds phase 5; report surfaces it.
  let t = scanTasks(dir).find((x) => x.slug === "disk-task")!;
  assert.equal(t.implementation, "in-progress");
  assert.match(nextStep(t), /implement-spec/);
  assert.match(formatReport([t], { next: true }), /Implementation in progress/);

  // Flip to Complete on disk → rescan → phase 5 announced.
  writeFileSync(impl, "Status: Complete (2027-01-02) · Date: 2027-01-01\n");
  t = scanTasks(dir).find((x) => x.slug === "disk-task")!;
  assert.equal(t.implementation, "complete");
  assert.match(nextStep(t), /phase 5 — testing/);
  rmSync(dir, { recursive: true, force: true });
});

test("criterion 6: implementation status parsing — absent / legacy / in-progress / other", () => {
  const dir = project();
  writeTask(dir, "impl-legacy", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "# Implementation\n\nDate: 2026-01-01 · Spec: spec.md\n",
  });
  writeTask(dir, "impl-in-progress", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "Status: In progress · Date: 2026-01-01\n",
  });
  writeTask(dir, "impl-complete", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "Status: Complete (2026-01-02) · Date: 2026-01-01\n",
  });
  writeTask(dir, "impl-garbage", {
    "discovery.md": "d\n",
    "spec.md": "Status: Approved (2026-01-01)\n",
    "implementation.md": "Status: Wibble\n",
  });
  writeTask(dir, "impl-none", { "discovery.md": "d\n" });

  const bySlug = Object.fromEntries(scanTasks(dir).map((t) => [t.slug, t]));
  assert.equal(bySlug["impl-legacy"]!.implementation, "complete");
  assert.equal(bySlug["impl-in-progress"]!.implementation, "in-progress");
  assert.equal(bySlug["impl-complete"]!.implementation, "complete");
  assert.equal(bySlug["impl-garbage"]!.implementation, "complete");
  assert.equal(bySlug["impl-none"]!.implementation, "absent");
  rmSync(dir, { recursive: true, force: true });
});