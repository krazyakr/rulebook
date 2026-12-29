import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  utimesSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseCommand,
  buildRulebookCommand,
  USAGE,
} from "../src/commands.ts";

test("criterion 9: parseCommand — defaults, case-insensitivity, subcommands, slug", () => {
  assert.deepEqual(parseCommand(""), { kind: "run", sub: "status" });
  assert.deepEqual(parseCommand("   \t "), { kind: "run", sub: "status" });
  assert.deepEqual(parseCommand("status"), { kind: "run", sub: "status" });
  assert.deepEqual(parseCommand("STATUS"), { kind: "run", sub: "status" });
  assert.deepEqual(parseCommand("next"), { kind: "run", sub: "next" });
  assert.deepEqual(parseCommand("Tasks"), { kind: "run", sub: "tasks" });
  assert.deepEqual(parseCommand("tasks user-auth"), {
    kind: "run",
    sub: "tasks",
    slug: "user-auth",
  });
  // extra tokens beyond the slug are ignored
  assert.deepEqual(parseCommand("tasks alpha beta gamma"), {
    kind: "run",
    sub: "tasks",
    slug: "alpha",
  });
});

test("criterion 9: unknown subcommand → usage listing status, tasks, next", () => {
  assert.deepEqual(parseCommand("bogus"), { kind: "usage" });
  assert.deepEqual(parseCommand("tasks-now"), { kind: "usage" });
  assert.match(USAGE, /status/);
  assert.match(USAGE, /tasks/);
  assert.match(USAGE, /next/);
});

function fixtureProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-cmd-"));
  mkdirSync(join(dir, ".rulebook", "alpha"), { recursive: true });
  mkdirSync(join(dir, ".rulebook", "beta"), { recursive: true });
  writeFileSync(
    join(dir, ".rulebook", "alpha", "discovery.md"),
    "# Discovery\n",
  );
  writeFileSync(
    join(dir, ".rulebook", "beta", "spec.md"),
    "# Spec\n\nStatus: Approved (2026-12-01)\n",
  );
  return dir;
}

test("criteria 6/7: command delivers the right report per subcommand", async () => {
  const dir = fixtureProject();
  const delivered: { sessionID: string; text: string; delivery: string }[] = [];
  const cmd = buildRulebookCommand({
    projectDir: dir,
    deliver: async (sessionID, text, delivery) => {
      delivered.push({ sessionID, text, delivery });
    },
  });

  const run = (text: string) =>
    cmd.execute({
      sessionID: "ses_1",
      prompt: { text },
      delivery: "queue",
    });

  await run("");
  assert.match(delivered.at(-1)!.text, /alpha/);
  assert.match(delivered.at(-1)!.text, /beta/);
  assert.equal(delivered.at(-1)!.delivery, "queue");

  await run("tasks");
  assert.match(delivered.at(-1)!.text, /alpha/);
  assert.match(delivered.at(-1)!.text, /beta/);

  await run("tasks beta");
  assert.match(delivered.at(-1)!.text, /Task: beta/);
  assert.match(delivered.at(-1)!.text, /spec approved/);

  await run("tasks nope");
  assert.match(delivered.at(-1)!.text, /"nope" not found/);

  await run("bogus");
  assert.match(delivered.at(-1)!.text, /Usage: \/rulebook/);

  assert.equal(delivered.length, 5);
  rmSync(dir, { recursive: true, force: true });
});

test("command in a project without .rulebook reports no tasks", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-cmd-empty-"));
  const delivered: string[] = [];
  const cmd = buildRulebookCommand({
    projectDir: dir,
    deliver: async (_id, text, _d) => {
      delivered.push(text);
    },
  });
  await cmd.execute({ sessionID: "s", prompt: { text: "status" }, delivery: "steer" });
  assert.match(delivered[0], /No rulebook tasks found/);
  rmSync(dir, { recursive: true, force: true });
});

test("timestamp folders criterion 4: status finds both folder formats and next follows artifact mtime", async (t) => {
  const projectDir = mkdtempSync(join(tmpdir(), "rulebook-cmd-timestamp-"));
  t.after(() => rmSync(projectDir, { recursive: true, force: true }));
  const legacy = "user-auth";
  const timestamped = "2026-12-29T16-25-26-user-auth";
  const archived = "archive/old-user-auth";
  for (const [folder, mtime] of [[timestamped, 100], [legacy, 200], [archived, 300]] as const) {
    const dir = join(projectDir, ".rulebook", folder);
    mkdirSync(dir, { recursive: true });
    const artifact = join(dir, "discovery.md");
    writeFileSync(artifact, "# Discovery\n");
    utimesSync(artifact, mtime, mtime);
  }

  const delivered: string[] = [];
  const cmd = buildRulebookCommand({
    projectDir,
    deliver: async (_id, report) => { delivered.push(report); },
  });
  const run = (text: string) =>
    cmd.execute({ sessionID: "s", prompt: { text }, delivery: "queue" });

  await run("status");
  assert.match(delivered[0], /^Rulebook status — 2 task\(s\):/);
  assert.ok(delivered[0].includes(`\n${legacy} — phase: 1`));
  assert.ok(delivered[0].includes(`\n${timestamped} — phase: 1`));
  await run(`tasks ${timestamped}`);
  assert.ok(delivered[1].startsWith(`Task: ${timestamped}\n`));
  await run("next");
  assert.ok(delivered[2].startsWith(`Next step for ${legacy}:\n`));
});
