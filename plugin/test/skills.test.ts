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

function skillFile(dir: string, name: string, desc: string): void {
  mkdirSync(join(dir, name), { recursive: true });
  writeFileSync(
    join(dir, name, "SKILL.md"),
    `---\nname: ${name}\ndescription: ${desc}\n---\n\n# ${name}\n\nBody.\n`,
  );
}

test("criterion 3: registrations parse frontmatter from the bundled content", () => {
  const registrations = buildSkillRegistrations(join(pluginDir, "content"));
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
    assert.equal(r.path, join(pluginDir, "content", "skills", r.id, "SKILL.md"));
  }
  // descriptions come from the frontmatter, not the body
  const discovery = registrations.find((r) => r.id === "run-discovery")!;
  assert.match(discovery.description, /Phase 1 \(Discovery\)/);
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