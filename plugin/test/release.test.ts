/**
 * Criterion 9: the release workflow generates plugin/content/ from the
 * tagged tree before staging the artifact — content/ is no longer committed,
 * so the zip must carry freshly generated content. Text-level assertions on
 * the workflow file (same style as readme.test.ts).
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginDir = join(fileURLToPath(import.meta.url), "..", "..");
const workflow = readFileSync(
  join(pluginDir, "..", ".github", "workflows", "release.yml"),
  "utf8",
);

test("criterion 9: the workflow generates content before staging the artifact", () => {
  const syncAt = workflow.indexOf("plugin/sync-content.sh");
  const stagingAt = workflow.indexOf("cp -R plugin/src plugin/content");
  assert.notEqual(syncAt, -1, "the workflow must run plugin/sync-content.sh");
  assert.notEqual(stagingAt, -1, "the workflow must stage plugin/src and plugin/content");
  assert.ok(
    syncAt < stagingAt,
    "content generation must precede the artifact staging block",
  );
});

test("criterion 9: the staged runtime set is unchanged", () => {
  // Same file set as before: package.json, lockfile (when present), src/, content/.
  assert.match(workflow, /cp plugin\/package\.json "\$STAGE\/opencode-rulebook\/"/);
  assert.match(workflow, /if \[ -f plugin\/package-lock\.json \]/);
  assert.match(workflow, /cp plugin\/package-lock\.json "\$STAGE\/opencode-rulebook\/"/);
  assert.match(workflow, /cp -R plugin\/src plugin\/content "\$STAGE\/opencode-rulebook\/"/);
  assert.match(workflow, /opencode-rulebook-\$\{VERSION\}\.zip/);
});

test("criterion 9: triggers and release logic are unchanged", () => {
  assert.match(workflow, /tags:\n\s+- "v\*"/);
  assert.match(workflow, /workflow_dispatch/);
  // CHANGELOG-derived notes logic still present.
  assert.match(workflow, /CHANGELOG\.md/);
  assert.match(workflow, /gh release (create|edit)/);
  assert.match(workflow, /--clobber/);
});