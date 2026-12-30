#!/usr/bin/env bash
#
# Tests for install.sh — live, sandboxed, dependency-free, offline.
#
# Usage:
#   ./test/install.sh [filter]    run tests whose name contains <filter>
#
# Every test runs in its own sandbox: the install target is a temp dir, and
# the fixture-repo tests build a minimal rulebook source tree (no
# plugin/content — it is generated at install time).
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
SCRIPT="$REPO/install.sh"
FILTER="${1:-}"

PASS=0
FAIL=0
SKIP=0
DEFER=0
CUR=""
TFAILS=""
SANDBOXES=""

# --- sandbox & run helpers ---

sandbox() {
  local d
  d="$(mktemp -d "${TMPDIR:-/tmp}/rbtest.XXXXXX")"
  mkdir -p "$d/target"
  SANDBOXES="$SANDBOXES $d"
  printf '%s\n' "$d"
}

# run <sandbox> <script> [args...] — runs the script in the sandbox; sets RC, OUT, ERR
run() {
  local sb="$1" script="$2"
  shift 2
  (
    cd "$sb" &&
      bash "$script" "$@" >"$sb/out" 2>"$sb/err"
  )
  RC=$?
  OUT="$(cat "$sb/out")"
  ERR="$(cat "$sb/err")"
}

# fixture_repo <sandbox> — a minimal but complete rulebook source tree in
# <sandbox>/src (INDEX.md, docs/, skills/, plugin/ runtime set,
# install.sh). No plugin/content: the installer generates it. Prints the root.
fixture_repo() {
  local root="$1/src"
  mkdir -p "$root/docs" "$root/skills/run-discovery" "$root/plugin/src"
  printf '# Index\n' >"$root/INDEX.md"
  printf '# Phase 1 — Discovery\n\nFixture discovery doc.\n' >"$root/docs/01-discovery.md"
  printf -- '---\nname: run-discovery\ndescription: Fixture discovery skill.\n---\n\nBody.\n' \
    >"$root/skills/run-discovery/SKILL.md"
  printf '{\n  "name": "opencode-rulebook"\n}\n' >"$root/plugin/package.json"
  printf 'export default {};\n' >"$root/plugin/src/index.ts"
  cp "$REPO/plugin/sync-content.sh" "$root/plugin/sync-content.sh"
  printf '# Plugin\n' >"$root/plugin/README.md"
  printf '{\n  "compilerOptions": {}\n}\n' >"$root/plugin/tsconfig.json"
  cp "$REPO/install.sh" "$root/install.sh"
  printf '%s\n' "$root"
}

# --- assertions (append to TFAILS; test is ok only when TFAILS is empty) ---

fail() { TFAILS="$TFAILS
  - $1"; }

chk_rc() {
  [ "$RC" = "$1" ] || fail "exit code: want $1, got $RC (stderr: $(printf '%s' "$ERR" | head -c 200))"
}

chk_out() {
  printf '%s' "$OUT" | grep -qF -- "$1" || fail "stdout missing: $1"
}

chk_err() {
  printf '%s' "$ERR" | grep -qF -- "$1" || fail "stderr missing: $1"
}

chk_file() {
  [ -f "$1" ] || fail "missing file: $1"
}

chk_dir() {
  [ -d "$1" ] || fail "missing dir: $1"
}

chk_gone() {
  [ ! -e "$1" ] || fail "should not exist: $1"
}

# chk_same <a> <b> — byte-identical files
chk_same() {
  cmp -s "$1" "$2" || fail "not byte-identical: $1 vs $2"
}

# --- test cases ---

test_00_no_shipped_instruction_files() {
  # The rulebook ships no agent instruction files — the installer merges a
  # section into the target's files instead.
  chk_gone "$REPO/AGENTS.md"
  chk_gone "$REPO/CLAUDE.md"
}

test_01_structure() {
  chk_file "$SCRIPT"
  [ -x "$SCRIPT" ] || fail "not executable"
  head -1 "$SCRIPT" | grep -qxF '#!/usr/bin/env bash' || fail "bad shebang"
  grep -q '^set -euo pipefail$' "$SCRIPT" || fail "missing set -euo pipefail"
  bash -n "$SCRIPT" || fail "syntax error (bash -n)"
}

test_02_installs_plugin_with_generated_content() {
  local sb
  sb="$(sandbox)"

  # Real repo, temp target: the documented "./rulebook/plugin" must exist and
  # carry freshly generated content.
  run "$sb" "$SCRIPT" "$sb/target"
  chk_rc 0

  local p="$sb/target/rulebook/plugin"
  chk_dir "$p"
  chk_file "$p/package.json"
  chk_file "$p/src/index.ts"
  chk_file "$p/sync-content.sh"
  [ -x "$p/sync-content.sh" ] || fail "installed sync-content.sh is not executable"
  chk_file "$p/README.md"
  chk_file "$p/tsconfig.json"
  if [ -f "$REPO/plugin/package-lock.json" ]; then
    chk_file "$p/package-lock.json"
  fi

  # Generated content: 7 docs + 7 SKILL.md, byte-identical to the sources.
  local n f name
  n="$(find "$p/content/docs" -name '*.md' 2>/dev/null | wc -l)"
  [ "$n" = 7 ] || fail "content/docs has $n files, want 7"
  for f in "$REPO"/docs/*.md; do
    chk_same "$f" "$p/content/docs/$(basename "$f")"
  done
  n="$(find "$p/content/skills" -name 'SKILL.md' 2>/dev/null | wc -l)"
  [ "$n" = 7 ] || fail "content/skills has $n SKILL.md files, want 7"
  for f in "$REPO"/skills/*/SKILL.md; do
    name="$(basename "$(dirname "$f")")"
    chk_same "$f" "$p/content/skills/$name/SKILL.md"
  done

  # The explicit file list keeps dev clutter out of the installed copy.
  chk_gone "$p/node_modules"
  chk_gone "$p/test"
}

test_03_missing_package_json_fails_loudly() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"
  rm "$src/plugin/package.json"

  run "$sb" "$src/install.sh" "$sb/target"
  chk_rc 1
  chk_err "plugin/package.json"
  # Fail loudly before touching the target: no plugin directory left behind.
  chk_gone "$sb/target/rulebook/plugin"
}

test_04_rerun_refreshes_installed_content() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"

  run "$sb" "$src/install.sh" "$sb/target"
  chk_rc 0
  local p="$sb/target/rulebook/plugin"
  chk_same "$src/docs/01-discovery.md" "$p/content/docs/01-discovery.md"
  chk_same "$src/skills/run-discovery/SKILL.md" "$p/content/skills/run-discovery/SKILL.md"

  # Update the source doc, re-run: the installed content must refresh — no
  # stale content may survive a re-install.
  printf '\nUpdated after install.\n' >>"$src/docs/01-discovery.md"
  run "$sb" "$src/install.sh" "$sb/target"
  chk_rc 0
  chk_same "$src/docs/01-discovery.md" "$p/content/docs/01-discovery.md"
  grep -q "Updated after install." "$p/content/docs/01-discovery.md" ||
    fail "stale content survived the re-install"
}

test_05_installed_content_consumable_by_plugin() {
  local sb p
  sb="$(sandbox)"

  # E2E of the install path's boundary (architecture data flow #3): the
  # installed sync-content.sh generates content/; the plugin's real reader
  # (src/skills.ts, shipped inside the installed copy) must consume it —
  # exactly the 7 pipeline skills, parseable frontmatter, real descriptions.
  # Dependency-free: skills.ts only type-imports @opencode/plugin, so plain
  # node (type stripping) reads the installed tree without node_modules.
  run "$sb" "$SCRIPT" "$sb/target"
  chk_rc 0
  [ -z "$TFAILS" ] || return # install failed; the E2E below would be noise
  p="$sb/target/rulebook/plugin"
  chk_file "$p/src/skills.ts"

  local out rc2
  out="$(node --input-type=module -e "
    const { buildSkillRegistrations } = await import('$p/src/skills.ts');
    const regs = buildSkillRegistrations('$p/content');
    const want = ['architecture-proposal', 'deploy-release', 'implement-spec',
      'run-discovery', 'run-tests', 'write-docs', 'write-spec'];
    const ids = regs.map((r) => r.id).sort();
    if (JSON.stringify(ids) !== JSON.stringify(want)) {
      console.log('ids mismatch: ' + JSON.stringify(ids));
      process.exit(1);
    }
    for (const r of regs) {
      if (r.description.length <= 10) { console.log('weak description: ' + r.id); process.exit(1); }
      if (!r.content.startsWith('---')) { console.log('no frontmatter: ' + r.id); process.exit(1); }
    }
    console.log('ok');
  " 2>&1)"
  rc2=$?
  [ "$rc2" = 0 ] || fail "installed content not consumable by the plugin reader (rc=$rc2): $out"
  [ "$out" = ok ] || fail "unexpected reader output: $out"
}

test_06_fresh_install_creates_agents_section() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"

  run "$sb" "$src/install.sh" "$sb/target"
  chk_rc 0
  chk_out "created  $sb/target/AGENTS.md (rulebook section)"

  local a="$sb/target/AGENTS.md"
  chk_file "$a"
  # Exactly the three-line section — nothing else.
  local expected='<!-- rulebook -->

This project follows the rulebook pipeline — read `rulebook/INDEX.md`.'
  [ "$(cat "$a")" = "$expected" ] || fail "AGENTS.md is not exactly the rulebook section: $(cat "$a")"
  # The rulebook itself ships no AGENTS.md.
  chk_gone "$sb/target/rulebook/AGENTS.md"
}

test_07_tool_instruction_files() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"

  run "$sb" "$src/install.sh" --claude --copilot "$sb/target"
  chk_rc 0

  local c="$sb/target/CLAUDE.md" p="$sb/target/.github/copilot-instructions.md"
  chk_file "$c"
  chk_file "$p"
  for f in "$c" "$p"; do
    grep -qF '<!-- rulebook -->' "$f" || fail "missing rulebook marker in $f"
    grep -qF 'read `rulebook/INDEX.md`' "$f" || fail "missing pointer in $f"
  done
  # The @AGENTS.md import mechanism is gone.
  ! grep -qF '@AGENTS.md' "$c" || fail "CLAUDE.md still carries the @AGENTS.md import"
}

test_08_existing_agents_preserved() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"
  printf '# Project instructions\n\nDo things carefully.' >"$sb/target/AGENTS.md"

  run "$sb" "$src/install.sh" "$sb/target"
  chk_rc 0
  chk_out "appended rulebook section to $sb/target/AGENTS.md"

  local a="$sb/target/AGENTS.md"
  # Original content preserved byte-for-byte at the start.
  head -1 "$a" | grep -qxF '# Project instructions' || fail "original first line not preserved"
  grep -qxF 'Do things carefully.' "$a" || fail "original content not preserved"
  # Section appended exactly once, on its own line after a blank line
  # (the file above deliberately has no trailing newline).
  [ "$(grep -cF '<!-- rulebook -->' "$a")" = 1 ] || fail "marker not appended exactly once"
  grep -qF 'read `rulebook/INDEX.md`' "$a" || fail "missing pointer"
  awk '/^<!-- rulebook -->$/{ if (prev != "") exit 1 } { prev = $0 }' "$a" ||
    fail "section not preceded by a blank line"
}

test_09_wiring_mode_sections() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"

  run "$sb" "$src/install.sh" --claude --copilot "$src"
  chk_rc 0

  local a="$src/AGENTS.md" c="$src/CLAUDE.md" p="$src/.github/copilot-instructions.md" f
  chk_file "$a"
  chk_file "$c"
  chk_file "$p"
  for f in "$a" "$c" "$p"; do
    grep -qF '<!-- rulebook -->' "$f" || fail "missing rulebook marker in $f"
    grep -qF 'read `INDEX.md`' "$f" || fail "missing INDEX.md pointer in $f"
    # Flat layout: never the installed-layout pointer.
    ! grep -qF 'rulebook/INDEX.md' "$f" || fail "wrong pointer in $f"
  done
  # Skill wiring still happens.
  chk_dir "$src/.claude/skills"
  # The stale "ships with the repo" message is gone.
  ! printf '%s%s' "$OUT" "$ERR" | grep -qF 'ships with the repo' ||
    fail "stale copilot message still emitted"
}

test_10_rerun_idempotent() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"
  printf '# Project instructions\n' >"$sb/target/AGENTS.md"

  # Install mode: every touched file byte-identical after a re-run.
  run "$sb" "$src/install.sh" --claude --copilot "$sb/target"
  chk_rc 0
  local files="$sb/target/AGENTS.md $sb/target/CLAUDE.md $sb/target/.github/copilot-instructions.md"
  local snap="$sb/snap" f
  mkdir -p "$snap"
  for f in $files; do
    cp "$f" "$snap/$(basename "$f")"
    [ "$(grep -cF '<!-- rulebook -->' "$f")" = 1 ] || fail "marker not exactly once after first run: $f"
  done
  run "$sb" "$src/install.sh" --claude --copilot "$sb/target"
  chk_rc 0
  for f in $files; do
    chk_same "$snap/$(basename "$f")" "$f"
    chk_out "kept     $f (rulebook section already present)"
  done

  # Wiring mode: same guarantee for the files it creates in the source tree.
  run "$sb" "$src/install.sh" --claude --copilot "$src"
  chk_rc 0
  local wfiles="$src/AGENTS.md $src/CLAUDE.md $src/.github/copilot-instructions.md"
  for f in $wfiles; do
    cp "$f" "$snap/wired-$(basename "$f")"
  done
  run "$sb" "$src/install.sh" --claude --copilot "$src"
  chk_rc 0
  for f in $wfiles; do
    chk_same "$snap/wired-$(basename "$f")" "$f"
    chk_out "kept     $f (rulebook section already present)"
  done
}

test_11_legacy_claude_import_untouched() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"
  # A legacy CLAUDE.md created by the old installer: @AGENTS.md import plus
  # project content, no rulebook marker.
  printf '@AGENTS.md\n\n# Claude project notes\n' >"$sb/target/CLAUDE.md"

  run "$sb" "$src/install.sh" --claude "$sb/target"
  chk_rc 0

  local c="$sb/target/CLAUDE.md"
  # The legacy import line and all existing content are left untouched.
  head -1 "$c" | grep -qxF '@AGENTS.md' || fail "legacy @AGENTS.md import was modified"
  grep -qxF '# Claude project notes' "$c" || fail "existing CLAUDE.md content not preserved"
  # The section is appended below, exactly once.
  [ "$(grep -cF '<!-- rulebook -->' "$c")" = 1 ] || fail "marker not appended exactly once"
  grep -qF 'read `rulebook/INDEX.md`' "$c" || fail "missing pointer"
}

test_12_wiring_requires_tool() {
  local sb src
  sb="$(sandbox)"
  src="$(fixture_repo "$sb")"

  # Wiring mode with no tool option still errors out (unchanged).
  run "$sb" "$src/install.sh" "$src"
  chk_rc 1
  chk_err "no tool selected"
  # It fails before touching anything.
  chk_gone "$src/AGENTS.md"
  chk_gone "$src/CLAUDE.md"
  chk_gone "$src/.github/copilot-instructions.md"
}

test_13_docs_describe_section_merging() {
  # Criterion 10: the docs present INDEX.md as the map and describe section
  # merging — no claim of a shipped/copied agent instruction file.
  local readme="$REPO/README.md" index="$REPO/INDEX.md"

  # The README structure tree carries no AGENTS.md / CLAUDE.md lines.
  local tree
  tree="$(sed -n '/^## Structure$/,/^## /p' "$readme")"
  [ -n "$tree" ] || fail "could not extract the structure tree"
  ! printf '%s' "$tree" | grep -qF 'AGENTS.md' || fail "structure tree still lists AGENTS.md"
  ! printf '%s' "$tree" | grep -qF 'CLAUDE.md' || fail "structure tree still lists CLAUDE.md"

  # Both docs present INDEX.md as the map.
  grep -qF '](INDEX.md) is the map' "$readme" || fail "README does not present INDEX.md as the map"
  grep -qF 'Agents: start here' "$index" || fail "INDEX.md does not present itself as the agents' map"

  # INDEX.md states the rulebook ships no instruction files and that the
  # installer merges the section instead.
  grep -qF 'ships no agent instruction files' "$index" ||
    fail "INDEX.md does not state that no instruction files ship"
  grep -qF 'installer merges a small section' "$index" ||
    fail "INDEX.md does not describe section merging"
}

test_14_installed_tree_detected_by_plugin() {
  local sb
  sb="$(sandbox)"

  # E2E of the architecture data flow's last hop: a real install (real repo,
  # temp target) is detected by the plugin's real detector — the copy shipped
  # inside the installed tree. Dependency-free: instructions.ts only imports
  # node:fs/node:path, so plain node (type stripping) reads it without
  # node_modules.
  run "$sb" "$SCRIPT" --all "$sb/target"
  chk_rc 0
  [ -z "$TFAILS" ] || return # install failed; the E2E below would be noise

  # Data flow #3: the section's pointer resolves — the map exists where the
  # installed section points (rulebook/INDEX.md, relative to the target).
  chk_file "$sb/target/rulebook/INDEX.md"

  # Data flow #4: detectRulebook sees the installer's output — the marker in
  # AGENTS.md and rulebook/INDEX.md — and reports the project as governed.
  local out rc2
  out="$(node --input-type=module -e "
    const { detectRulebook } = await import('$sb/target/rulebook/plugin/src/instructions.ts');
    if (!detectRulebook('$sb/target')) { console.log('not detected'); process.exit(1); }
    console.log('ok');
  " 2>&1)"
  rc2=$?
  [ "$rc2" = 0 ] || fail "installed tree not detected by the plugin (rc=$rc2): $out"
  [ "$out" = ok ] || fail "unexpected detector output: $out"
}

# --- runner ---

run_one() {
  local fn="$1"
  CUR="${fn#test_}"
  TFAILS=""
  DEFER=0
  "$fn"
  if [ "$DEFER" = 1 ]; then
    SKIP=$((SKIP + 1))
    printf 'skip %s (deferred to a later phase)\n' "$CUR"
  elif [ -z "$TFAILS" ]; then
    PASS=$((PASS + 1))
    printf 'ok   %s\n' "$CUR"
  else
    FAIL=$((FAIL + 1))
    printf 'FAIL %s%s\n' "$CUR" "$TFAILS"
  fi
}

for fn in $(declare -F | sed -n 's/^declare -f //p' | grep '^test_' | sort); do
  case "$fn" in
    *"$FILTER"*) run_one "$fn" ;;
  esac
done

# shellcheck disable=SC2086  # SANDBOXES is a whitespace-separated list of dirs
rm -rf $SANDBOXES

printf '\n%d passed, %d failed, %d skipped\n' "$PASS" "$FAIL" "$SKIP"
[ "$FAIL" -eq 0 ]