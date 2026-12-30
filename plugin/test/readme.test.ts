import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginDir = join(fileURLToPath(import.meta.url), "..", "..");
const readme = readFileSync(join(pluginDir, "README.md"), "utf8");

test("criterion 15: README documents both install levels", () => {
  assert.match(readme, /project/i);
  assert.match(readme, /plugins/, "documents the plugins config entry");
  assert.match(readme, /\.opencode\/plugins/, "documents the plugins directory option");
  assert.match(readme, /~\/\.config\/opencode|global/i, "documents the global install");
});

test("criterion 15: README documents the enforce option with an object-form example", () => {
  assert.match(readme, /enforce/);
  // object-form plugins entry carrying options
  assert.match(readme, /"package"/);
  assert.match(readme, /"options"/);
  const example = readme.match(/"plugins":\s*\[\s*\{[\s\S]*?\]/);
  assert.ok(example, "a concrete object-form plugins config example is present");
  assert.match(example![0], /"package"/);
  assert.match(example![0], /"options"/);
  assert.match(example![0], /enforce/);
});

test("criterion 15: README documents content sync", () => {
  assert.match(readme, /sync-content\.sh/);
  assert.match(readme, /--check/);
});

test("criterion 13: README states content/ is generated and git-ignored", () => {
  assert.match(readme, /generated/, "content/ is described as generated");
  assert.match(readme, /git-ignored/, "the generated state is git-ignored");
  assert.ok(
    !/content\/.*committed package/.test(readme),
    "no 'committed package' claim for content/",
  );
  assert.match(
    readme,
    /checkout/,
    "checkout users are told how to get content (run sync-content.sh)",
  );
});

test("criterion 13: README lists contentDir in the options reference", () => {
  assert.match(readme, /contentDir/, "the contentDir option is documented");
  // The options reference carries the full option signature.
  assert.match(
    readme,
    /enforce\?: boolean; contentDir\?: string/,
    "the options reference lists both options",
  );
});