import { test } from "node:test";
import assert from "node:assert/strict";
import { decideEnforcement, isRulebookCommitCommand } from "../src/enforce.ts";
import type { TaskState } from "../src/state.ts";

const PROJECT = "/home/dev/project";

function task(over: Partial<TaskState> = {}): TaskState {
  return {
    slug: "demo-task",
    artifacts: ["discovery.md", "spec.md"],
    furthestPhase: 3,
    spec: "draft",
    implementation: "absent",
    docsGate: "absent",
    releaseGate: "absent",
    latestMtime: 0,
    ...over,
  };
}

const CTX = { projectDir: PROJECT, enforce: true };

test("criterion 11 (amended): draft spec denies edit/bash/shell outside .rulebook/, message names the task", () => {
  const tasks = [task()];
  const denied = decideEnforcement(tasks, { action: "edit", resources: ["src/app.ts"] }, CTX);
  assert.equal(denied.deny, true);
  assert.match(denied.message!, /demo-task/);
  assert.match(denied.message!, /spec/i);
  assert.match(denied.message!, /ask the human|human approval/i);

  const deniedBash = decideEnforcement(
    tasks,
    { action: "bash", resources: ["npm test"] },
    CTX,
  );
  assert.equal(deniedBash.deny, true);

  // Amendment 1: OpenCode v2.5.1 reports shell executions as action "shell"
  // with the command string as resource (verified live). A command string
  // never resolves under .rulebook/ → denied while the gate is armed.
  const deniedShell = decideEnforcement(
    tasks,
    { action: "shell", resources: ["echo hello-rulebook"] },
    CTX,
  );
  assert.equal(deniedShell.deny, true);
  assert.match(deniedShell.message!, /demo-task/);
  assert.match(deniedShell.message!, /ask the human|human approval/i);
});

test("amendment 1: shell evaluations follow the same gate semantics as edit", () => {
  // armed + empty resources → deny (fail closed)
  assert.equal(
    decideEnforcement([task()], { action: "shell", resources: [] }, CTX).deny,
    true,
  );
  // approved spec → shell allowed
  assert.equal(
    decideEnforcement(
      [task({ spec: "approved" })],
      { action: "shell", resources: ["npm test"] },
      CTX,
    ).deny,
    false,
  );
  // gate not armed (no tasks) → shell allowed
  assert.equal(
    decideEnforcement([], { action: "shell", resources: ["npm test"] }, CTX).deny,
    false,
  );
  // enforce: false → shell allowed
  assert.equal(
    decideEnforcement(
      [task()],
      { action: "shell", resources: ["npm test"] },
      { projectDir: PROJECT, enforce: false },
    ).deny,
    false,
  );
});

test("criterion 11: resources under .rulebook/ are allowed", () => {
  const tasks = [task()];
  const allowed = decideEnforcement(
    tasks,
    { action: "edit", resources: [`${PROJECT}/.rulebook/demo-task/spec.md`] },
    CTX,
  );
  assert.equal(allowed.deny, false);

  const allowedRel = decideEnforcement(
    tasks,
    { action: "edit", resources: [".rulebook/demo-task/implementation.md"] },
    CTX,
  );
  assert.equal(allowedRel.deny, false);
});

test("criterion 11: mixed resources deny if any is outside .rulebook/", () => {
  const denied = decideEnforcement(
    [task()],
    {
      action: "edit",
      resources: [`${PROJECT}/.rulebook/demo-task/spec.md`, "src/other.ts"],
    },
    CTX,
  );
  assert.equal(denied.deny, true);
});

test("criterion 11: path escape via .. is denied", () => {
  const denied = decideEnforcement(
    [task()],
    { action: "edit", resources: [`${PROJECT}/.rulebook/../src/app.ts`] },
    CTX,
  );
  assert.equal(denied.deny, true);
});

test("criterion 11: empty resources deny while the gate is armed", () => {
  const denied = decideEnforcement(
    [task()],
    { action: "bash", resources: [] },
    CTX,
  );
  assert.equal(denied.deny, true);
});

test("criterion 12: approved spec, no tasks, enforce:false → no denial", () => {
  const approved = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "edit", resources: ["src/app.ts"] },
    CTX,
  );
  assert.equal(approved.deny, false);

  const noTasks = decideEnforcement([], { action: "edit", resources: ["x"] }, CTX);
  assert.equal(noTasks.deny, false);

  const optedOut = decideEnforcement(
    [task()],
    { action: "edit", resources: ["src/app.ts"] },
    { projectDir: PROJECT, enforce: false },
  );
  assert.equal(optedOut.deny, false);
});

test("criterion 12/13: other actions untouched; spec absent does not arm the gate", () => {
  assert.equal(
    decideEnforcement([task()], { action: "read", resources: ["x"] }, CTX).deny,
    false,
  );
  assert.equal(
    decideEnforcement([task()], { action: "websearch", resources: [] }, CTX).deny,
    false,
  );
  // spec.md absent (e.g. only discovery exists) → no implementation to block
  assert.equal(
    decideEnforcement([task({ spec: "absent" })], { action: "edit", resources: ["x"] }, CTX).deny,
    false,
  );
});

test("criterion 13: unknown spec status (unprovable approval) fires the gate", () => {
  const denied = decideEnforcement(
    [task({ spec: "unknown" })],
    { action: "edit", resources: ["src/app.ts"] },
    CTX,
  );
  assert.equal(denied.deny, true);
  assert.match(denied.message!, /demo-task/);
});

test("most recent task decides: an older approved task does not unblock", () => {
  const tasks = [
    task({ slug: "old-approved", spec: "approved", latestMtime: 100 }),
    task({ slug: "new-draft", spec: "draft", latestMtime: 200 }),
  ];
  const denied = decideEnforcement(tasks, { action: "edit", resources: ["x"] }, CTX);
  assert.equal(denied.deny, true);
  assert.match(denied.message!, /new-draft/);
});

test("criterion 9: isRulebookCommitCommand — git add/commit/rm/stash referencing .rulebook deny", () => {
  assert.equal(isRulebookCommitCommand("git add .rulebook/x"), true);
  assert.equal(isRulebookCommitCommand('git commit -m "msg" .rulebook/'), true);
  assert.equal(isRulebookCommitCommand("git rm .rulebook/y"), true);
  assert.equal(isRulebookCommitCommand("git stash push .rulebook/z"), true);
  assert.equal(isRulebookCommitCommand("git -C dir add .rulebook/y"), true);
  // Every `git` token is examined — a compound command still trips the guard.
  assert.equal(isRulebookCommitCommand("echo git && git add .rulebook"), true);
});

test("criterion 9: isRulebookCommitCommand — ordinary git and non-git commands pass", () => {
  assert.equal(isRulebookCommitCommand("git status"), false);
  assert.equal(isRulebookCommitCommand("git log --oneline"), false);
  assert.equal(isRulebookCommitCommand("git add src/"), false);
  assert.equal(isRulebookCommitCommand("git add -A"), false);
  assert.equal(isRulebookCommitCommand("git stash"), false);
  assert.equal(isRulebookCommitCommand("git restore --staged ."), false);
  assert.equal(isRulebookCommitCommand("npm test"), false);
});

test("criterion 10: guard denies .rulebook commit regardless of task state", () => {
  // Approved spec, a task present — guard still fires (task-independent).
  const approved = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "bash", resources: ["git add .rulebook/demo-task/spec.md"] },
    CTX,
  );
  assert.equal(approved.deny, true);
  assert.match(approved.message!, /rulebook/i);
  assert.match(approved.message!, /never/i);
  assert.match(approved.message!, /pathspec|restore/i);

  // No tasks at all — guard still fires.
  const noTasks = decideEnforcement(
    [],
    { action: "shell", resources: ["git commit -m x .rulebook/"] },
    CTX,
  );
  assert.equal(noTasks.deny, true);

  // shell action with the command string as resource.
  const shell = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "shell", resources: ["git rm .rulebook/y"] },
    CTX,
  );
  assert.equal(shell.deny, true);
});

test("criterion 10: guard message wins when the spec gate would also fire", () => {
  const denied = decideEnforcement(
    [task({ spec: "draft" })],
    { action: "bash", resources: ["git add .rulebook/spec.md"] },
    CTX,
  );
  assert.equal(denied.deny, true);
  // Guard message, not the spec-gate message.
  assert.match(denied.message!, /pathspec|restore/i);
  assert.doesNotMatch(denied.message!, /spec gate/i);
});

test("criterion 10: enforce:false disables the guard", () => {
  const allowed = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "bash", resources: ["git add .rulebook/x"] },
    { projectDir: PROJECT, enforce: false },
  );
  assert.equal(allowed.deny, false);
});

test("criterion 10: guard never denies edit actions or .rulebook/ writes", () => {
  // edit action with a .rulebook path — allowed (task artifacts are authored).
  const edit = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "edit", resources: [`${PROJECT}/.rulebook/demo-task/implementation.md`] },
    CTX,
  );
  assert.equal(edit.deny, false);

  // edit action whose resource merely mentions .rulebook — not a commit command.
  const editNonGit = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "edit", resources: ["src/.rulebook-helper.ts"] },
    CTX,
  );
  assert.equal(editNonGit.deny, false);

  // bash command that is ordinary git (no .rulebook) — untouched.
  const ordinary = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "bash", resources: ["git add src/"] },
    CTX,
  );
  assert.equal(ordinary.deny, false);
});

test("edge: empty resources never match the guard (spec gate unchanged)", () => {
  // Not armed (approved spec) → allowed.
  const allowed = decideEnforcement(
    [task({ spec: "approved" })],
    { action: "bash", resources: [] },
    CTX,
  );
  assert.equal(allowed.deny, false);

  // Armed (draft spec) → the spec gate still fails closed on empty resources.
  const denied = decideEnforcement(
    [task({ spec: "draft" })],
    { action: "bash", resources: [] },
    CTX,
  );
  assert.equal(denied.deny, true);
});

test("edge: guard false positives are fail-closed and documented bypasses pass", () => {
  // A commit message that merely mentions `git add .rulebook` still matches —
  // accepted false positive (fail-closed), per the spec.
  assert.equal(
    isRulebookCommitCommand('git commit -m "do not run git add .rulebook"'),
    true,
  );

  // Documented bypasses: no .rulebook token, or a non-commit subcommand.
  assert.equal(isRulebookCommitCommand("git add -f ."), false);
  assert.equal(isRulebookCommitCommand("git diff"), false);
  assert.equal(isRulebookCommitCommand("git diff -- .rulebook/"), false);
  assert.equal(isRulebookCommitCommand("git restore --staged ."), false);
});