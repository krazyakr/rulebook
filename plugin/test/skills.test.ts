// Test-name criterion numbers: unnumbered legacy references ("criterion 3",
// "criterion 4") point at the archived opencode-plugin spec; "criterion 5"
// refers to the current spec (.rulebook/2026-12-29T22-03-35-dedup-plugin-content).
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
import {
  buildSkillRegistrations,
  dedupAgainst,
} from "../src/skills.ts";

const pluginDir = join(fileURLToPath(import.meta.url), "..", "..");
const repoRoot = join(pluginDir, "..");

function skillFile(dir: string, name: string, desc: string): void {
  mkdirSync(join(dir, name), { recursive: true });
  writeFileSync(
    join(dir, name, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${desc}\n---\n\n# ${name}\n\nBody.\n`,
  );
}

test("criterion 5: the real skill sources at the repo root parse with valid frontmatter", () => {
  // content/ is generated, so the tests validate the authored sources
  // directly: the repo root has the same skills/<id>/SKILL.md layout.
  const registrations = buildSkillRegistrations(repoRoot);
  const ids = registrations.map((r) => r.id).sort();
  assert.deepEqual(ids, [
    "architecture-proposal",
    "deploy-release",
    "implement-spec",
    "run-discovery",
    "run-tests",
    "write-docs",
    "write-spec",
  ]);
  for (const r of registrations) {
    assert.equal(r.name, r.id, `name defaults to the directory name when absent`);
    assert.ok(r.description.length > 10, `${r.id} needs a real description`);
    assert.match(r.content, /^---\nname:/, `${r.id} content is the SKILL.md text`);
    assert.equal(r.path, join(repoRoot, "skills", r.id, "SKILL.md"));
  }
  // descriptions come from the frontmatter, not the body
  const discovery = registrations.find((r) => r.id === "run-discovery")!;
  assert.match(discovery.description, /Phase 1 \(Discovery\)/);
});

test("criterion 5: frontmatter parsing against a fixture tree", () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-skills-fixture-"));
  try {
    skillFile(join(dir, "skills"), "alpha", "First fixture skill.");
    skillFile(join(dir, "skills"), "beta", "Second fixture skill.");
    skillFile(join(dir, "skills"), "gamma", "Third fixture skill.");
    const registrations = buildSkillRegistrations(dir);
    assert.deepEqual(
      registrations.map((r) => r.id),
      ["alpha", "beta", "gamma"],
    );
    for (const r of registrations) {
      assert.equal(r.name, r.id);
      assert.ok(r.description.length > 0);
      assert.match(r.content, /^---\nname:/);
      assert.equal(r.path, join(dir, "skills", r.id, "SKILL.md"));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("criterion 3: frontmatter name overrides the directory name", () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-skills-"));
  try {
    mkdirSync(join(dir, "skills", "custom"), { recursive: true });
    writeFileSync(
      join(dir, "skills", "custom", "SKILL.md"),
      `---\nname: Custom Skill\ndescription: A custom skill.\n---\n\nbody\n`,
    );
    const [r] = buildSkillRegistrations(dir);
    assert.equal(r.id, "custom");
    assert.equal(r.name, "Custom Skill");
    assert.equal(r.description, "A custom skill.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("criterion 3: missing or malformed content degrades to no registrations", () => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-skills-bad-"));
  try {
    assert.deepEqual(buildSkillRegistrations(join(dir, "nowhere")), []);
    mkdirSync(join(dir, "skills", "broken"), { recursive: true });
    writeFileSync(join(dir, "skills", "broken", "SKILL.md"), "no frontmatter\n");
    const regs = buildSkillRegistrations(dir);
    assert.equal(regs.length, 1);
    assert.equal(regs[0].description, "");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("criterion 4: dedup skips discovered ids and names", () => {
  const registrations = [
    { id: "alpha", name: "Alpha", content: "a", path: "/p/a", description: "d" },
    { id: "beta", name: "Beta", content: "b", path: "/p/b", description: "d" },
    { id: "gamma", name: "Gamma", content: "c", path: "/p/c", description: "d" },
  ];
  const discovered = [
    { id: "beta", name: "Something else" }, // same id
    { id: "other", name: "Gamma" }, // same name, different id
  ];
  const kept = dedupAgainst(discovered, registrations);
  assert.deepEqual(
    kept.map((r) => r.id),
    ["alpha"],
  );
});

test("criterion 4: no overlap keeps everything; empty discovered keeps everything", () => {
  const registrations = [{ id: "x", name: "X", content: "", path: "", description: "" }];
  assert.deepEqual(dedupAgainst([], registrations), registrations);
  assert.deepEqual(
    dedupAgainst([{ id: "unrelated", name: "Unrelated" }], registrations),
    registrations,
  );
});