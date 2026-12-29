import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const phaseDoc = "docs/01-discovery.md";
const discoverySkill = "skills/run-discovery/SKILL.md";
const newTaskPath = ".rulebook/YYYY-MM-DDTHH-MM-SS-<task-slug>/";
const exampleBrief = ".rulebook/2026-12-29T16-25-26-user-auth/discovery.md";

function readSource(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
}

test("timestamp folders criterion 1: Discovery specifies the local timestamp and example path", () => {
  for (const path of [phaseDoc, discoverySkill]) {
    const text = readSource(path);
    assert.ok(text.includes(newTaskPath), path);
    assert.match(text, /local time/, path);
    assert.match(text, /24-hour/, path);
    assert.ok(text.includes(exampleBrief), path);
  }
});
