import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildRulebookStatusTool } from "../src/status-tool.ts";

function fixtureProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-tool-"));
  mkdirSync(join(dir, ".rulebook", "alpha"), { recursive: true });
  mkdirSync(join(dir, ".rulebook", "beta"), { recursive: true });
  writeFileSync(join(dir, ".rulebook", "alpha", "discovery.md"), "# D\n");
  writeFileSync(
    join(dir, ".rulebook", "beta", "spec.md"),
    "# S\n\nStatus: Approved (2026-12-01)\n",
  );
  return dir;
}

test("criterion 10: tool contract — name, schema shape", () => {
  const tool = buildRulebookStatusTool({ projectDir: "/nonexistent" });
  assert.equal(tool.name, "rulebook_status");
  assert.ok(tool.description.length > 0);
  assert.deepEqual(tool.input, {
    type: "object",
    properties: { task: { type: "string" } },
    additionalProperties: false,
  });
});

test("criterion 10: no input → same report as status; task input scopes to slug", async () => {
  const dir = fixtureProject();
  const tool = buildRulebookStatusTool({ projectDir: dir });

  const all = await tool.execute({});
  const allText = (all.content as string) ?? "";
  assert.match(allText, /alpha/);
  assert.match(allText, /beta/);

  const scoped = await tool.execute({ task: "beta" });
  const scopedText = (scoped.content as string) ?? "";
  assert.match(scopedText, /Task: beta/);
  assert.doesNotMatch(scopedText, /Task: alpha/);

  const missing = await tool.execute({ task: "nope" });
  assert.match(((missing.content as string) ?? "") , /"nope" not found/);

  rmSync(dir, { recursive: true, force: true });
});

test("criterion 10: execute tolerates undefined input", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-tool-empty-"));
  const tool = buildRulebookStatusTool({ projectDir: dir });
  const result = await tool.execute(undefined);
  assert.match(((result.content as string) ?? ""), /No rulebook tasks found/);
  rmSync(dir, { recursive: true, force: true });
});