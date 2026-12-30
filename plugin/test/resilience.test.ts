/**
 * Phase 5 — spec edge case "Load failures" (spec.md § Error Handling):
 * setup wraps registration in try/catch — individual failures are logged and
 * skipped, never thrown out of setup; a failing scan degrades to "no tasks".
 * Plus the NFR "zero filesystem work inside the context hook", proven
 * functionally: the hook keeps working after the project's .rulebook/ is
 * deleted from disk.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "@opencode/plugin";
import plugin from "../src/index.ts";
import { buildInstructionText } from "../src/instructions.ts";

interface MockCtx {
  skills: unknown[];
  commands: unknown[];
  tools: unknown[];
  references: [string, unknown][];
  hooks: Record<string, (input: any) => Promise<void> | void>;
  ctx: Plugin.Context;
}

function mockCtx(dir: string, opts: Record<string, unknown> = {}): MockCtx {
  const skills: unknown[] = [];
  const commands: unknown[] = [];
  const tools: unknown[] = [];
  const references: [string, unknown][] = [];
  const hooks: Record<string, (input: any) => Promise<void> | void> = {};
  const ctx: any = {
    location: { directory: dir },
    options: opts,
    skill: {
      transform: async (cb: (editor: any) => void) => {
        cb({ list: () => [], add: (s: unknown) => skills.push(s) });
      },
    },
    command: {
      transform: async (cb: (editor: any) => void) => {
        cb({ add: (c: unknown) => commands.push(c) });
      },
    },
    tool: {
      transform: async (cb: (editor: any) => void) => {
        cb({ add: (t: unknown) => tools.push(t) });
      },
    },
    reference: {
      transform: async (cb: (editor: any) => void) => {
        cb({ add: (name: string, source: unknown) => references.push([name, source]) });
      },
    },
    session: { hook: async (name: string, cb: any) => void (hooks[name] = cb) },
    permission: { hook: async (name: string, cb: any) => void (hooks[name] = cb) },
  };
  return { skills, commands, tools, references, hooks, ctx: ctx as Plugin.Context };
}

function detectedProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-resil-"));
  mkdirSync(join(dir, ".rulebook", "demo"), { recursive: true });
  writeFileSync(join(dir, ".rulebook", "demo", "spec.md"), "Status: Draft\n");
  return dir;
}

/**
 * Fixture content tree (7 fake skills with the real pipeline ids) — content/
 * is generated, not committed, so these tests never depend on bundled content.
 * Returns the temp dir; callers remove it.
 */
function fixtureContent(): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-resil-content-"));
  for (const id of [
    "architecture-proposal",
    "deploy-release",
    "implement-spec",
    "run-discovery",
    "run-tests",
    "write-docs",
    "write-spec",
  ]) {
    mkdirSync(join(dir, "skills", id), { recursive: true });
    writeFileSync(
      join(dir, "skills", id, "SKILL.md"),
      `---\nname: ${id}\ndescription: Fixture skill ${id}.\n---\n\nFixture body.\n`,
    );
  }
  return dir;
}

test("edge case: a throwing skill registration is logged and skipped, setup survives", async () => {
  const dir = detectedProject();
  const content = fixtureContent();
  const errors: string[] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => void errors.push(args.map(String).join(" "));
  try {
    const m = mockCtx(dir, { contentDir: content });
    (m.ctx as any).skill.transform = async () => {
      throw new Error("simulated skill editor failure");
    };
    await plugin.setup(m.ctx); // must not throw
    assert.equal(m.commands.length, 1, "command still registered");
    assert.equal(m.tools.length, 1, "tool still registered");
    assert.equal(m.references.length, 1, "reference still registered");
    assert.ok(m.hooks["context"], "context hook still armed");
    assert.ok(
      errors.some((e) => e.includes("[rulebook]") && e.includes("skills")),
      `failure logged with [rulebook] prefix, got: ${JSON.stringify(errors)}`,
    );
  } finally {
    console.error = origError;
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("edge case: a throwing command registration is logged and skipped", async () => {
  const dir = detectedProject();
  const content = fixtureContent();
  const errors: string[] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => void errors.push(args.map(String).join(" "));
  try {
    const m = mockCtx(dir, { contentDir: content });
    (m.ctx as any).command.transform = async () => {
      throw new Error("simulated command editor failure");
    };
    await plugin.setup(m.ctx);
    assert.equal(m.skills.length, 7, "skills still registered");
    assert.equal(m.tools.length, 1, "tool still registered");
    assert.ok(errors.some((e) => e.includes("[rulebook]") && e.includes("command")));
  } finally {
    console.error = origError;
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("edge case: a throwing permission-hook registration is logged and skipped", async () => {
  const dir = detectedProject();
  const content = fixtureContent();
  const errors: string[] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => void errors.push(args.map(String).join(" "));
  try {
    const m = mockCtx(dir, { contentDir: content });
    (m.ctx as any).permission.hook = async () => {
      throw new Error("simulated permission failure");
    };
    await plugin.setup(m.ctx);
    assert.equal(m.skills.length, 7);
    assert.ok(!m.hooks["evaluate"], "no enforcement hook when arming failed");
    assert.ok(errors.some((e) => e.includes("[rulebook]") && e.includes("permission")));
  } finally {
    console.error = origError;
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("edge case: unreadable .rulebook (file, not dir) degrades to no tasks, hook never throws", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-resil2-"));
  const content = fixtureContent();
  try {
    writeFileSync(join(dir, ".rulebook"), "not a directory\n"); // readdirSync → ENOTDIR
    const m = mockCtx(dir, { contentDir: content });
    await plugin.setup(m.ctx);
    const evaln: any = { action: "edit", resources: [join(dir, "src", "app.ts")], effect: "ask" };
    await m.hooks["evaluate"](evaln); // must not throw
    assert.equal(evaln.effect, "ask", "scan failure → no tasks → no enforcement");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("NFR: context hook does zero filesystem work per call", async () => {
  const dir = detectedProject();
  const content = fixtureContent();
  try {
    const m = mockCtx(dir, { contentDir: content });
    await plugin.setup(m.ctx);
    rmSync(join(dir, ".rulebook"), { recursive: true, force: true }); // delete from disk
    const system: { type: string; text: string }[] = [];
    await m.hooks["context"]({ system }); // still works — text was cached at setup
    assert.equal(system.length, 1);
    assert.equal(system[0].text, buildInstructionText());
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});