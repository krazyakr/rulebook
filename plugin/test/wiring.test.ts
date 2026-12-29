/**
 * Wiring test: runs the plugin's real setup() against a mock ctx and asserts
 * every registration the spec requires. Complements the pure-module tests and
 * precedes the live OpenCode check (criterion 14).
 *
 * plugin/content/ is generated, not committed — so every test drives setup()
 * with a fixture content tree via the contentDir option (the documented
 * dev/test override) instead of depending on bundled content.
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
import { fileURLToPath } from "node:url";
import type { Plugin } from "@opencode/plugin";
import plugin from "../src/index.ts";

/** The default content directory, as src/index.ts resolves it. */
const DEFAULT_CONTENT_DIR = join(
  fileURLToPath(import.meta.url),
  "..",
  "..",
  "content",
);

const SKILL_IDS = [
  "architecture-proposal",
  "deploy-release",
  "implement-spec",
  "run-discovery",
  "run-tests",
  "write-docs",
  "write-spec",
];

/**
 * Builds a fixture content tree (7 skills carrying the real pipeline ids,
 * fixture descriptions) in a temp dir; caller removes it.
 */
function fixtureContent(): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-content-"));
  for (const id of SKILL_IDS) {
    mkdirSync(join(dir, "skills", id), { recursive: true });
    writeFileSync(
      join(dir, "skills", id, "SKILL.md"),
      `---\nname: ${id}\ndescription: Fixture skill ${id} for wiring tests.\n---\n\nFixture body for ${id}.\n`,
    );
  }
  return dir;
}

interface HookRegistry {
  [name: string]: (input: any) => Promise<void> | void;
}

function mockCtx(dir: string, options: Record<string, unknown> = {}) {
  const skills: unknown[] = [];
  const commands: any[] = [];
  const tools: any[] = [];
  const references: [string, unknown][] = [];
  const hooks: HookRegistry = {};

  const ctx = {
    location: { directory: dir },
    options,
    skill: {
      transform: async (cb: (editor: any) => void) => {
        cb({
          list: () => (ctx as any).__discovered ?? [],
          add: (s: unknown) => skills.push(s),
        });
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
    session: {
      hook: async (name: string, cb: (input: any) => Promise<void> | void) => {
        hooks[name] = cb;
      },
    },
    permission: {
      hook: async (name: string, cb: (input: any) => Promise<void> | void) => {
        hooks[name] = cb;
      },
    },
    __skills: skills,
    __commands: commands,
    __tools: tools,
    __references: references,
    __hooks: hooks,
  };
  return ctx as unknown as Plugin.Context & typeof ctx;
}

function rulebookProject(specStatus = "Status: Draft · Date: 2026-12-23"): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-wiring-"));
  mkdirSync(join(dir, ".rulebook", "demo"), { recursive: true });
  writeFileSync(join(dir, ".rulebook", "demo", "discovery.md"), "# D\n");
  writeFileSync(join(dir, ".rulebook", "demo", "spec.md"), `# S\n\n${specStatus}\n`);
  return dir;
}

test("wiring: detected project registers all five features + both hooks", async () => {
  const dir = rulebookProject();
  const content = fixtureContent();
  try {
    const ctx = mockCtx(dir, { contentDir: content });
    await plugin.setup(ctx);

    assert.equal(ctx.__skills.length, 7, "all 7 skills registered");
    assert.deepEqual(
      ctx.__skills.map((s: any) => s.id).sort(),
      SKILL_IDS,
    );
    for (const s of ctx.__skills as any[]) {
      assert.ok(s.description.length > 0);
      assert.match(s.content, /^---\nname:/);
    }

    assert.equal(ctx.__commands.length, 1);
    assert.equal(ctx.__commands[0].name, "rulebook");

    assert.equal(ctx.__tools.length, 1);
    assert.equal(ctx.__tools[0].name, "rulebook_status");

    assert.equal(ctx.__references.length, 1);
    assert.equal(ctx.__references[0][0], "rulebook");
    assert.equal((ctx.__references[0][1] as any).type, "local");

    assert.ok(ctx.__hooks["context"], "context hook armed in detected project");
    assert.ok(ctx.__hooks["evaluate"], "permission hook armed by default");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("wiring: contentDir option wins over the default content directory", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-plain-"));
  const content = fixtureContent();
  try {
    const ctx = mockCtx(dir, { contentDir: content });
    await plugin.setup(ctx);

    // The fixture's descriptions prove the option's tree — not the bundled
    // content — was read.
    for (const s of ctx.__skills as any[]) {
      assert.match(s.description, /^Fixture skill /);
      assert.match(s.content, /Fixture body/);
    }
    // The reference points at the resolved content directory too.
    assert.equal((ctx.__references[0][1] as any).path, content);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("wiring: empty, non-string, and absent contentDir fall back to the default", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-plain-"));
  try {
    // Empty string: not a usable path — falls back to the default.
    const emptyCtx = mockCtx(dir, { contentDir: "" });
    await plugin.setup(emptyCtx);
    assert.equal((emptyCtx.__references[0][1] as any).path, DEFAULT_CONTENT_DIR);

    // Non-string: ignored defensively — falls back to the default.
    const numberCtx = mockCtx(dir, { contentDir: 42 });
    await plugin.setup(numberCtx);
    assert.equal((numberCtx.__references[0][1] as any).path, DEFAULT_CONTENT_DIR);

    // Absent: the default applies.
    const absentCtx = mockCtx(dir);
    await plugin.setup(absentCtx);
    assert.equal((absentCtx.__references[0][1] as any).path, DEFAULT_CONTENT_DIR);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("wiring: empty content directory logs exactly one warning naming it", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-plain-"));
  const emptyContent = mkdtempSync(join(tmpdir(), "rulebook-empty-content-"));
  const errors: unknown[][] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args);
  };
  try {
    const ctx = mockCtx(dir, { contentDir: emptyContent });
    await plugin.setup(ctx);

    assert.equal(ctx.__skills.length, 0, "no skills from a skill-free directory");
    const warnings = errors.filter((a) => String(a[0]).startsWith("[rulebook]"));
    assert.equal(warnings.length, 1, "exactly one warning for missing content");
    assert.ok(
      String(warnings[0][0]).includes(emptyContent),
      "the warning names the resolved content directory",
    );
  } finally {
    console.error = originalError;
    rmSync(dir, { recursive: true, force: true });
    rmSync(emptyContent, { recursive: true, force: true });
  }
});

test("wiring: registered skills produce no content warning", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-plain-"));
  const content = fixtureContent();
  const errors: unknown[][] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args);
  };
  try {
    const ctx = mockCtx(dir, { contentDir: content });
    await plugin.setup(ctx);
    assert.equal(ctx.__skills.length, 7);
    const warnings = errors.filter((a) => String(a[0]).startsWith("[rulebook]"));
    assert.equal(warnings.length, 0, "no warning when skills register");
  } finally {
    console.error = originalError;
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("wiring: undetected project still registers skills/command/tool/reference, no context hook", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-plain-"));
  const content = fixtureContent();
  try {
    const ctx = mockCtx(dir, { contentDir: content });
    await plugin.setup(ctx);
    assert.equal(ctx.__skills.length, 7);
    assert.equal(ctx.__commands.length, 1);
    assert.equal(ctx.__tools.length, 1);
    assert.ok(!ctx.__hooks["context"], "no injection without a rulebook marker");
    assert.ok(ctx.__hooks["evaluate"], "enforcement arms regardless (no-ops without tasks)");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("wiring: enforce:false opts out of the permission hook", async () => {
  const dir = rulebookProject();
  const content = fixtureContent();
  try {
    const ctx = mockCtx(dir, { enforce: false, contentDir: content });
    await plugin.setup(ctx);
    assert.ok(!ctx.__hooks["evaluate"]);
    assert.ok(ctx.__hooks["context"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("wiring: dedup against discovered skills", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-dedup-"));
  const content = fixtureContent();
  try {
    const ctx = mockCtx(dir, { contentDir: content });
    (ctx as any).__discovered = [
      { id: "run-discovery", name: "run-discovery" },
      { id: "some-other", name: "write-spec" },
    ];
    await plugin.setup(ctx);
    const ids = (ctx.__skills as any[]).map((s) => s.id).sort();
    assert.deepEqual(ids, [
      "architecture-proposal",
      "deploy-release",
      "implement-spec",
      "run-tests",
      "write-docs",
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("wiring: context hook appends the instruction system part", async () => {
  const dir = rulebookProject();
  const content = fixtureContent();
  try {
    const ctx = mockCtx(dir, { contentDir: content });
    await plugin.setup(ctx);
    const system: { type: string; text: string }[] = [];
    await ctx.__hooks["context"]({ system });
    assert.equal(system.length, 1);
    assert.equal(system[0].type, "text");
    assert.match(system[0].text, /Discovery/);
    assert.match(system[0].text, /Deploy/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});

test("wiring: permission hook denies edit outside .rulebook on Draft spec, allows on Approved", async () => {
  const draftDir = rulebookProject("Status: Draft");
  const content = fixtureContent();
  try {
    const ctx = mockCtx(draftDir, { contentDir: content });
    await plugin.setup(ctx);

    const denied: any = {
      action: "edit",
      resources: [join(draftDir, "src", "app.ts")],
      effect: "ask",
    };
    await ctx.__hooks["evaluate"](denied);
    assert.equal(denied.effect, "deny");
    assert.match(denied.message, /demo/);

    const allowed: any = {
      action: "edit",
      resources: [join(draftDir, ".rulebook", "demo", "spec.md")],
      effect: "ask",
    };
    await ctx.__hooks["evaluate"](allowed);
    assert.equal(allowed.effect, "ask", "under .rulebook/ stays untouched");

    const unrelated: any = { action: "read", resources: [], effect: "ask" };
    await ctx.__hooks["evaluate"](unrelated);
    assert.equal(unrelated.effect, "ask");
  } finally {
    rmSync(draftDir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }

  const approvedDir = rulebookProject("Status: Approved (2026-12-23)");
  const approvedContent = fixtureContent();
  try {
    const ctx = mockCtx(approvedDir, { contentDir: approvedContent });
    await plugin.setup(ctx);
    const evaln: any = {
      action: "edit",
      resources: [join(approvedDir, "src", "app.ts")],
      effect: "ask",
    };
    await ctx.__hooks["evaluate"](evaln);
    assert.equal(evaln.effect, "ask");
  } finally {
    rmSync(approvedDir, { recursive: true, force: true });
    rmSync(approvedContent, { recursive: true, force: true });
  }
});

test("wiring: command execute delivers the report through ctx.session.prompt", async () => {
  const dir = rulebookProject("Status: Approved (2026-12-23)");
  const content = fixtureContent();
  try {
    // Build a ctx whose session.prompt captures calls, then drive the command.
    const prompts: { sessionID: string; text: string; delivery?: string }[] = [];
    const ctx = mockCtx(dir, { contentDir: content });
    (ctx as any).session.prompt = async (input: any) => {
      prompts.push(input);
    };
    await plugin.setup(ctx);

    const command = ctx.__commands[0];
    await command.execute({
      sessionID: "ses_x",
      prompt: { text: "next" },
      delivery: "queue",
    });
    assert.equal(prompts.length, 1);
    assert.equal(prompts[0].sessionID, "ses_x");
    assert.equal(prompts[0].delivery, "queue");
    assert.match(prompts[0].text, /demo/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(content, { recursive: true, force: true });
  }
});