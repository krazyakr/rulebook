import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { detectRulebook, buildInstructionText } from "../src/instructions.ts";

function fixture(): string {
  return mkdtempSync(join(tmpdir(), "rulebook-detect-"));
}

test("criterion 5: detection — .rulebook/ marker", () => {
  const dir = fixture();
  try {
    assert.equal(detectRulebook(dir), false);
    mkdirSync(join(dir, ".rulebook"));
    assert.equal(detectRulebook(dir), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("criterion 5: detection — rulebook/INDEX.md marker", () => {
  const dir = fixture();
  try {
    assert.equal(detectRulebook(dir), false);
    mkdirSync(join(dir, "rulebook"), { recursive: true });
    writeFileSync(join(dir, "rulebook", "INDEX.md"), "# Index\n");
    assert.equal(detectRulebook(dir), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("criterion 5: detection — AGENTS.md marker comment", () => {
  const dir = fixture();
  try {
    writeFileSync(join(dir, "AGENTS.md"), "# Agents\n\nno marker here\n");
    assert.equal(detectRulebook(dir), false);
    writeFileSync(join(dir, "AGENTS.md"), "# Agents\n\n<!-- rulebook -->\n");
    assert.equal(detectRulebook(dir), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("criterion 5: instruction text — ≤ 40 lines, complete contract", () => {
  const text = buildInstructionText();
  const lines = text.split("\n");
  assert.ok(lines.length <= 40, `instruction text must be ≤ 40 lines, got ${lines.length}`);

  // seven phases in order
  const order = [
    "discovery",
    "architecture",
    "specification",
    "implementation",
    "testing",
    "documentation",
    "deployment",
  ];
  let last = -1;
  for (const phase of order) {
    const idx = text.toLowerCase().indexOf(phase);
    assert.ok(idx > last, `phase "${phase}" missing or out of order`);
    last = idx;
  }

  // autonomy statement
  assert.match(text, /autonomously/i);

  // three human gates
  assert.match(text, /spec/i);
  assert.match(text, /docs gate|documentation review/i);
  assert.match(text, /release approval|release gate/i);

  // non-negotiables
  assert.match(text, /conversation memory/i);
  assert.match(text, /never commit .rulebook|\.rulebook.*never committed/i);
  assert.match(text, /stop at (the )?gates|never skip a gate/i);

  // pointers: skills + reference
  for (const skill of [
    "run-discovery",
    "architecture-proposal",
    "write-spec",
    "implement-spec",
    "run-tests",
    "write-docs",
    "deploy-release",
  ]) {
    assert.ok(text.includes(skill), `skill pointer missing: ${skill}`);
  }
  assert.match(text, /reference/i);
});