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

test("timestamp folders criterion 2: phases reuse the established folder and protect existing tasks", () => {
  for (const path of [phaseDoc, discoverySkill]) {
    const text = readSource(path);
    assert.match(text, /resum\w*[^.]*reuse[^.]*unprefixed/is, path);
    assert.match(text, /exclusiv\w*/i, path);
    assert.match(text, /preserve the existing folder[^.]*retry with a fresh local timestamp/is, path);
  }

  const phases = [
    ["02-architecture", "architecture-proposal", "architecture.md"],
    ["03-specification", "write-spec", "spec.md"],
    ["04-implementation", "implement-spec", "implementation.md"],
    ["05-testing", "run-tests", "testing.md"],
    ["06-documentation", "write-docs", "documentation.md"],
    ["07-deployment", "deploy-release", "deployment.md"],
  ];
  for (const [phase, skill, artifact] of phases) {
    for (const path of [`docs/${phase}.md`, `skills/${skill}/SKILL.md`]) {
      const text = readSource(path);
      assert.ok(text.includes(`.rulebook/<task-folder>/${artifact}`), path);
      assert.ok(!text.includes(".rulebook/<task-slug>/"), path);
    }
  }
});
