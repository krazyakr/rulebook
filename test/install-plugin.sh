#!/usr/bin/env bash
#
# Tests for install-plugin.sh — live, sandboxed, dependency-free.
#
# Usage:
#   ./test/install-plugin.sh [filter]    run tests whose name contains <filter>
#
# Needs: network access (GitHub releases), curl, and (for the deps test) npm.
# Every test runs in its own sandbox: HOME, project cwd, TMPDIR, and
# XDG_CONFIG_HOME are redirected, so nothing touches the real system.
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
SCRIPT="$REPO/install-plugin.sh"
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
  mkdir -p "$d/home" "$d/proj" "$d/tmp" "$d/xdg"
  SANDBOXES="$SANDBOXES $d"
  printf '%s\n' "$d"
}

# run <sandbox> [args...] — runs the script in the sandbox; sets RC, OUT, ERR
# HOME and TMPDIR are always sandboxed; XDG_CONFIG_HOME only when a test puts
# it in RUN_ENV (so the $HOME/.config fallback stays testable).
RUN_ENV=()
run() {
  local sb="$1"
  shift
  (
    cd "$sb/proj" &&
    env HOME="$sb/home" TMPDIR="$sb/tmp" ${RUN_ENV[@]+"${RUN_ENV[@]}"} \
      bash "$SCRIPT" "$@" >"$sb/out" 2>"$sb/err"
  )
  RC=$?
  OUT="$(cat "$sb/out")"
  ERR="$(cat "$sb/err")"
}

# linktools <sandbox-subdir> <tool>... — fakebin of symlinks to real tools
linktools() {
  local sb="$1" d
  shift
  d="$sb/$1"
  shift
  mkdir -p "$d"
  local t
  for t in "$@"; do
    ln -sf "$(command -v "$t")" "$d/$t"
  done
  printf '%s\n' "$d"
}

# writebin <path> <shebang-safe-body...> — creates an executable stub
writebin() {
  local p="$1"
  shift
  printf '%s\n' "$@" >"$p"
  chmod +x "$p"
}

# payloadcurl <sandbox> <bin-dir> <payload-file> — a curl stub that writes
# <payload-file> to the -o target, simulating a download of bad content
payloadcurl() {
  local sb="$1" bin="$2" payload="$3"
  writebin "$bin/curl" "#!/bin/sh
out=
prev=
for a in \"\$@\"; do
  if [ \"\$prev\" = \"-o\" ]; then out=\"\$a\"; fi
  prev=\"\$a\"
done
[ -n \"\$out\" ] || exit 1
cat \"$payload\" > \"\$out\"
"
}

# logcurl <sandbox> <bin-dir> — a curl stub that appends every invocation's
# arguments to <sandbox>/curl.log, then delegates to the real curl
logcurl() {
  local sb="$1" bin="$2"
  ln -sf "$(command -v curl)" "$bin/realcurl"
  writebin "$bin/curl" "#!/bin/sh
printf '%s\n' \"\$*\" >> \"$sb/curl.log\"
exec \"$bin/realcurl\" \"\$@\""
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

# --- test cases ---

test_01_structure() {
  chk_file "$SCRIPT"
  [ -x "$SCRIPT" ] || fail "not executable"
  head -1 "$SCRIPT" | grep -qxF '#!/usr/bin/env bash' || fail "bad shebang"
  grep -q '^set -euo pipefail$' "$SCRIPT" || fail "missing set -euo pipefail"
  bash -n "$SCRIPT" || fail "syntax error (bash -n)"
  ! grep -qw 'sudo' "$SCRIPT" || fail "contains sudo"
  ! grep -qw 'eval' "$SCRIPT" || fail "contains eval"
}

test_02_help_and_args() {
  local sb
  sb="$(sandbox)"

  # --help → usage on stdout, exit 0
  run "$sb" --help
  chk_rc 0
  chk_out "usage:"
  chk_out "--global"
  chk_out "--version"
  chk_out "--with-deps"
  chk_out "--uninstall"
  chk_out "RULEBOOK_VERSION"
  chk_out "raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh"
  chk_out "bash -s --"
  [ -s "$sb/out" ] || fail "--help printed nothing"

  # -h behaves the same
  run "$sb" -h
  chk_rc 0
  chk_out "usage:"

  # unknown flag → error on stderr + usage, exit 1
  run "$sb" --bogus
  chk_rc 1
  chk_err "error:"
  chk_err "usage:"

  # positional argument → error, exit 1
  run "$sb" some/path
  chk_rc 1
  chk_err "error:"
}

test_03_uninstall_conflicts() {
  local sb
  sb="$(sandbox)"

  run "$sb" --uninstall --version v0.1.0
  chk_rc 1
  chk_err "error:"

  run "$sb" --uninstall --version=v0.1.0
  chk_rc 1
  chk_err "error:"

  RUN_ENV=(RULEBOOK_VERSION=v0.1.0)
  run "$sb" --uninstall
  chk_rc 1
  chk_err "error:"

  RUN_ENV=()
  run "$sb" --uninstall --with-deps
  chk_rc 1
  chk_err "error:"
}

test_04_version_validation() {
  local sb
  sb="$(sandbox)"

  # malformed versions → exit 1, error, nothing installed
  run "$sb" --version ../evil
  chk_rc 1
  chk_err "error:"
  [ ! -e "$sb/proj/.opencode" ] || fail "installed despite invalid version"

  run "$sb" --version "v 0.1"
  chk_rc 1
  chk_err "error:"

  run "$sb" --version -x
  chk_rc 1
  chk_err "error:"

  run "$sb" --version=-x
  chk_rc 1
  chk_err "error:"

  run "$sb" --version=
  chk_rc 1
  chk_err "error:"
  [ ! -e "$sb/proj/.opencode" ] || fail "installed despite empty version"

  # prerelease tags are valid inputs; no such release exists, so the 404
  # error must name the exact tag and asset URL — proving the normalization
  run "$sb" --version v1.2.0-rc.1
  chk_rc 1
  chk_err "error:"
  chk_err "v1.2.0-rc.1"
  chk_err "opencode-rulebook-1.2.0-rc.1.zip"

  # a missing leading v is added
  run "$sb" --version 1.2.0-rc.1
  chk_rc 1
  chk_err "error:"
  chk_err "v1.2.0-rc.1"
  chk_err "opencode-rulebook-1.2.0-rc.1.zip"
}

test_05_local_install_latest() {
  local sb
  sb="$(sandbox)"

  # bare run → latest release into <cwd>/.opencode/plugins/
  run "$sb"
  chk_rc 0
  local p="$sb/proj/.opencode/plugins/opencode-rulebook"
  chk_file "$p/package.json"
  grep -qF 'opencode-rulebook' "$p/package.json" 2>/dev/null ||
    fail "package.json is not opencode-rulebook"
  chk_file "$p/src/index.ts"
  chk_dir "$p/content/skills"
  local n
  n="$(find "$p/content/skills" -mindepth 1 -maxdepth 1 | wc -l)"
  [ "$n" = 7 ] || fail "expected 7 skill dirs, got $n"
  chk_out "installed"
  chk_out "$p"
  # staging cleaned up
  [ -z "$(ls -A "$sb/tmp")" ] || fail "temp dir not cleaned"
}

test_06_global_install() {
  local sb
  sb="$(sandbox)"

  # --global with XDG_CONFIG_HOME → $XDG/opencode/plugins/
  RUN_ENV=(XDG_CONFIG_HOME="$sb/xdg")
  run "$sb" --global
  chk_rc 0
  chk_file "$sb/xdg/opencode/plugins/opencode-rulebook/package.json"
  chk_file "$sb/xdg/opencode/plugins/opencode-rulebook/src/index.ts"
  [ ! -e "$sb/proj/.opencode" ] || fail "global install also wrote to the project"

  # -g alias, target dir does not exist yet
  RUN_ENV=(XDG_CONFIG_HOME="$sb/xdg2")
  run "$sb" -g
  chk_rc 0
  chk_file "$sb/xdg2/opencode/plugins/opencode-rulebook/package.json"

  # XDG_CONFIG_HOME unset → $HOME/.config/opencode/plugins/
  RUN_ENV=()
  run "$sb" --global
  chk_rc 0
  chk_file "$sb/home/.config/opencode/plugins/opencode-rulebook/package.json"
}

# install_v010 <sandbox> — asserts the installed tree is version 0.1.0
assert_v010() {
  grep -q '"version": "0.1.0"' \
    "$1/proj/.opencode/plugins/opencode-rulebook/package.json" 2>/dev/null ||
    fail "expected opencode-rulebook 0.1.0: $2"
}

test_07_pinned_versions() {
  local sb
  local p

  # --version v0.1.0
  sb="$(sandbox)"
  run "$sb" --version v0.1.0
  chk_rc 0
  assert_v010 "$sb" "--version v0.1.0"

  # --version=0.1.0 (equals form, no leading v)
  sb="$(sandbox)"
  run "$sb" --version=0.1.0
  chk_rc 0
  assert_v010 "$sb" "--version=0.1.0"

  # RULEBOOK_VERSION env
  sb="$(sandbox)"
  RUN_ENV=(RULEBOOK_VERSION=v0.1.0)
  run "$sb"
  chk_rc 0
  assert_v010 "$sb" "RULEBOOK_VERSION env"
  RUN_ENV=()

  # flag wins over env (env pins a nonexistent version, flag pins v0.1.0)
  sb="$(sandbox)"
  RUN_ENV=(RULEBOOK_VERSION=v999.0.0)
  run "$sb" --version v0.1.0
  chk_rc 0
  assert_v010 "$sb" "flag over env"
  RUN_ENV=()

  # pinned install makes no API call: a curl stub that fails on api.github.com
  # must not break it (the download still goes through, delegated to real curl)
  sb="$(sandbox)"
  local bin="$sb/bin" realcurl
  realcurl="$(command -v curl)"
  mkdir -p "$bin"
  writebin "$bin/curl" "#!/bin/sh
case \"\$*\" in
  *api.github.com*) exit 22 ;;
esac
exec $realcurl \"\$@\""
  RUN_ENV=(PATH="$bin:$PATH")
  run "$sb" --version v0.1.0
  chk_rc 0
  assert_v010 "$sb" "pinned skips the API"
  RUN_ENV=()
}

test_08_update_in_place() {
  local sb
  sb="$(sandbox)"
  local p="$sb/proj/.opencode/plugins/opencode-rulebook"

  # first install
  run "$sb"
  chk_rc 0
  chk_file "$p/package.json"

  # plant a marker from the "previous" install
  printf 'stale\n' > "$p/MARKER"

  # re-run must replace the tree in place
  run "$sb"
  chk_rc 0
  chk_file "$p/package.json"
  chk_file "$p/src/index.ts"
  chk_gone "$p/MARKER"
  # no nested re-install (mv into an existing dir would create this)
  [ ! -e "$p/opencode-rulebook" ] || fail "re-install nested a second tree"
}

test_09_refusals() {
  local sb p before

  # foreign directory at the destination (someone else's plugin)
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$p"
  printf '{\n  "name": "someone-elses-plugin",\n  "version": "1.0.0"\n}\n' > "$p/package.json"
  printf 'keepme\n' > "$p/precious.txt"
  before="$(find "$p" -type f | sort)"
  run "$sb"
  chk_rc 1
  chk_err "error:"
  chk_err "$p"
  [ "$(find "$p" -type f | sort)" = "$before" ] || fail "foreign dir was modified"
  chk_gone "$p/precious.txt.bak"

  # symlink at the destination
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$sb/proj/.opencode/plugins" "$sb/outside"
  printf 'target\n' > "$sb/outside/file"
  ln -s "$sb/outside" "$p"
  run "$sb"
  chk_rc 1
  chk_err "error:"
  chk_err "$p"
  [ -L "$p" ] || fail "symlink at destination was replaced"
  [ "$(readlink "$p")" = "$sb/outside" ] || fail "symlink target changed"

  # regular file at the destination
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$sb/proj/.opencode/plugins"
  printf 'not a plugin\n' > "$p"
  run "$sb"
  chk_rc 1
  chk_err "error:"
  chk_err "$p"
  if [ ! -f "$p" ] || [ "$(cat "$p")" != "not a plugin" ]; then
    fail "file at destination was modified"
  fi

  # a genuine previous install is NOT refused (sanity: owner check passes)
  sb="$(sandbox)"
  run "$sb"
  chk_rc 0
  run "$sb"
  chk_rc 0

  # the install refusals tell the user how to fix it ("move it aside")
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$p"
  printf '{\n  "name": "someone-elses-plugin"\n}\n' > "$p/package.json"
  run "$sb" --version v0.1.0
  chk_rc 1
  chk_err "move it aside"

  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$sb/proj/.opencode/plugins" "$sb/outside"
  ln -s "$sb/outside" "$p"
  run "$sb" --version v0.1.0
  chk_rc 1
  chk_err "move it aside"

  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$sb/proj/.opencode/plugins"
  printf 'not a plugin\n' > "$p"
  run "$sb" --version v0.1.0
  chk_rc 1
  chk_err "move it aside"
}

test_10_uninstall() {
  local sb p

  # managed install → removed, exit 0; second run → "nothing to remove", exit 0
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  run "$sb"
  chk_rc 0
  chk_dir "$p"
  run "$sb" --uninstall
  chk_rc 0
  chk_gone "$p"
  run "$sb" --uninstall
  chk_rc 0
  chk_out "nothing to remove"

  # global uninstall
  sb="$(sandbox)"
  RUN_ENV=(XDG_CONFIG_HOME="$sb/xdg")
  run "$sb" --global
  chk_rc 0
  chk_dir "$sb/xdg/opencode/plugins/opencode-rulebook"
  run "$sb" --global --uninstall
  chk_rc 0
  chk_gone "$sb/xdg/opencode/plugins/opencode-rulebook"
  RUN_ENV=()

  # foreign dir → refuse, exit 1, intact
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$p"
  printf '{\n  "name": "someone-elses-plugin"\n}\n' > "$p/package.json"
  run "$sb" --uninstall
  chk_rc 1
  chk_err "error:"
  chk_file "$p/package.json"

  # symlink → refuse, exit 1, link intact
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  mkdir -p "$sb/proj/.opencode/plugins" "$sb/outside"
  ln -s "$sb/outside" "$p"
  run "$sb" --uninstall
  chk_rc 1
  chk_err "error:"
  [ -L "$p" ] || fail "symlink was removed"

  # uninstall makes no network call: a curl stub that always fails must not
  # matter (nothing to download)
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  run "$sb"
  chk_rc 0
  local bin="$sb/bin" realcurl
  realcurl="$(command -v curl)"
  mkdir -p "$bin"
  writebin "$bin/curl" "#!/bin/sh
echo 'curl should not run during uninstall' >&2
exit 22"
  RUN_ENV=(PATH="$bin:/usr/bin:/bin")
  run "$sb" --uninstall
  chk_rc 0
  chk_gone "$p"
  RUN_ENV=()
}

test_11_with_deps() {
  local sb p bin

  # live install with --with-deps → npm ci path → node_modules present
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  run "$sb" --with-deps
  chk_rc 0
  chk_dir "$p/node_modules"
  chk_dir "$p/node_modules/@opencode/plugin"
  chk_file "$p/package.json"

  # npm missing from PATH → error noting the plugin is installed anyway,
  # exit 1, plugin tree still complete
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  bin="$(linktools "$sb" bin bash curl sed grep mktemp unzip mkdir mv rm)"
  RUN_ENV=(PATH="$bin")
  run "$sb" --with-deps
  chk_rc 1
  chk_err "error:"
  chk_err "npm"
  chk_err "installed"
  chk_file "$p/package.json"
  chk_file "$p/src/index.ts"
  chk_dir "$p/content/skills"
  RUN_ENV=()
}

test_15_api_failure_modes() {
  local sb bin realcurl

  # API unreachable (network/rate limit) → error mentions GitHub API and the
  # --version workaround; nothing installed
  sb="$(sandbox)"
  realcurl="$(command -v curl)"
  bin="$sb/bin"
  mkdir -p "$bin"
  writebin "$bin/curl" "#!/bin/sh
case \"\$*\" in
*api.github.com*) exit 22 ;;
esac
exec $realcurl \"\$@\""
  RUN_ENV=(PATH="$bin:$PATH")
  run "$sb"
  chk_rc 1
  chk_err "error:"
  chk_err "GitHub API"
  chk_err "--version"
  chk_gone "$sb/proj/.opencode"
  RUN_ENV=()

  # API reachable but no releases (empty object) → error names the repo
  sb="$(sandbox)"
  realcurl="$(command -v curl)"
  bin="$sb/bin"
  mkdir -p "$bin"
  writebin "$bin/curl" "#!/bin/sh
case \"\$*\" in
*api.github.com*) echo '{}'; exit 0 ;;
esac
exec $realcurl \"\$@\""
  RUN_ENV=(PATH="$bin:$PATH")
  run "$sb"
  chk_rc 1
  chk_err "error:"
  chk_err "no GitHub releases found"
  chk_err "krazyakr/rulebook"
  chk_gone "$sb/proj/.opencode"
  RUN_ENV=()
}

test_12_tool_checks_and_extraction() {
  local sb bin p realunzip

  # missing curl → error naming curl, exit 1, before any download
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash)"
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 1
  chk_err "error:"
  chk_err "curl"
  chk_gone "$sb/proj/.opencode"
  RUN_ENV=()

  # no unzip/bsdtar, GNU tar only → error naming unzip/bsdtar, dest untouched
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash curl sed grep mktemp mkdir mv rm tar)"
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 1
  chk_err "error:"
  chk_err "unzip"
  chk_err "bsdtar"
  chk_gone "$sb/proj/.opencode"
  RUN_ENV=()

  # bsdtar shim (translates -xf/-C to the real unzip) → success via fallback
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  bin="$(linktools "$sb" bin bash curl sed grep mktemp mkdir mv rm)"
  realunzip="$(command -v unzip)"
  writebin "$bin/bsdtar" "#!/bin/sh
file=
dir=
while [ \$# -gt 0 ]; do
  case \"\$1\" in
    -xf) file=\"\$2\"; shift 2 ;;
    -C) dir=\"\$2\"; shift 2 ;;
    *) shift ;;
  esac
done
exec $realunzip -qq \"\$file\" -d \"\$dir\""
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 0
  chk_file "$p/package.json"
  chk_file "$p/src/index.ts"
  RUN_ENV=()
}

test_13_asset_missing() {
  local sb
  sb="$(sandbox)"

  # pinned tag with no release asset → error names tag + asset URL, dest untouched
  run "$sb" --version v99.99.99
  chk_rc 1
  chk_err "error:"
  chk_err "v99.99.99"
  chk_err "opencode-rulebook-99.99.99.zip"
  chk_gone "$sb/proj/.opencode"
}

test_14_curl_pipe_bash() {
  local sb
  sb="$(sandbox)"
  local p="$sb/proj/.opencode/plugins/opencode-rulebook"

  # the script arrives via stdin (the curl | bash contract) and installs from a
  # sandboxed cwd — proving no stdin reads and no repo-context dependency
  (
    cd "$sb/proj" &&
      env HOME="$sb/home" TMPDIR="$sb/tmp" \
        curl -fsSL "file://$SCRIPT" | bash -s -- --version v0.1.0
  ) >"$sb/out" 2>"$sb/err"
  RC=$?
  OUT="$(cat "$sb/out")"
  ERR="$(cat "$sb/err")"
  chk_rc 0
  chk_file "$p/package.json"
  chk_file "$p/src/index.ts"
  chk_out "installed"
}

test_16_platform_warning() {
  local sb bin p

  # faked uname reporting Windows_NT → stderr warning, install continues
  sb="$(sandbox)"
  p="$sb/proj/.opencode/plugins/opencode-rulebook"
  bin="$(linktools "$sb" bin bash curl sed grep mktemp unzip mkdir mv rm)"
  writebin "$bin/uname" "#!/bin/sh
printf 'Windows_NT\n'"
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 0
  chk_err "warning"
  chk_err "untested platform"
  chk_file "$p/package.json"
  chk_file "$p/src/index.ts"
  RUN_ENV=()

  # sanity: Linux uname → no warning, install succeeds
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash curl sed grep mktemp unzip mkdir mv rm)"
  writebin "$bin/uname" "#!/bin/sh
printf 'Linux\n'"
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 0
  printf '%s' "$ERR" | grep -qi "untested" && fail "warning shown on Linux"
  chk_file "$sb/proj/.opencode/plugins/opencode-rulebook/package.json"
  RUN_ENV=()
}

test_17_docs() {
  # criterion 17 (phase 6 deliverable): README, INDEX, and plugin/README
  # advertise the one-liner install; CHANGELOG has an Unreleased entry
  # describing the script. Live assertions — replaces the phase 5 deferral.
  local oneliner='curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash'

  grep -qF -- "$oneliner" "$REPO/README.md" ||
    fail "README.md does not advertise the one-liner"
  grep -qF -- "$oneliner" "$REPO/INDEX.md" ||
    fail "INDEX.md does not advertise the one-liner"
  grep -qF -- "$oneliner" "$REPO/plugin/README.md" ||
    fail "plugin/README.md does not advertise the one-liner"

  # the CHANGELOG documents the script under a released version (the phase 7
  # changelog cut moved the entry out of Unreleased)
  awk '/^## \[0/{f=1;next} /^## \[Unreleased\]/{f=0} f' "$REPO/CHANGELOG.md" |
    grep -qF 'install-plugin.sh' ||
    fail "CHANGELOG has no released-version section mentioning install-plugin.sh"
}

test_18_write_confinement() {
  local sb stray top

  sb="$(sandbox)"

  # snapshot HOME and XDG before the cycle
  find "$sb/home" | sort > "$sb/home.before"
  find "$sb/xdg" | sort > "$sb/xdg.before"

  # full cycle: install -> update -> uninstall -> reinstall -> uninstall
  # (pinned: no API needed)
  run "$sb" --version v0.1.0
  chk_rc 0
  run "$sb" --version v0.1.0
  chk_rc 0
  run "$sb" --uninstall
  chk_rc 0

  # reinstalling after uninstall works from a clean slate
  run "$sb" --version v0.1.0
  chk_rc 0
  chk_file "$sb/proj/.opencode/plugins/opencode-rulebook/package.json"
  run "$sb" --uninstall
  chk_rc 0

  # HOME and XDG untouched by the whole cycle
  find "$sb/home" | sort > "$sb/home.after"
  diff -q "$sb/home.before" "$sb/home.after" >/dev/null 2>&1 ||
    fail "HOME was modified outside the contract"
  find "$sb/xdg" | sort > "$sb/xdg.after"
  diff -q "$sb/xdg.before" "$sb/xdg.after" >/dev/null 2>&1 ||
    fail "XDG_CONFIG_HOME was modified"

  # cwd: only the (now empty) .opencode tree may remain — no stray files
  stray="$(find "$sb/proj" -type f)"
  [ -z "$stray" ] || fail "stray files in cwd: $stray"
  top="$(ls -A "$sb/proj")"
  case "$top" in
    ""|.opencode) ;;
    *) fail "unexpected top-level entries in cwd: $top" ;;
  esac

  # temp staging removed on every exit path
  [ -z "$(ls -A "$sb/tmp")" ] || fail "temp staging dir not empty after exit"
}

test_edge_invalid_assets() {
  local sb bin

  # corrupt zip: the download "succeeds" but the bytes are garbage — the
  # extraction chain must fail and the destination must stay untouched
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash cat sed grep mktemp unzip mkdir mv rm tar uname)"
  printf 'this is not a zip file\n' > "$sb/garbage"
  payloadcurl "$sb" "$bin" "$sb/garbage"
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 1
  chk_err "error:"
  chk_err "extract"
  chk_gone "$sb/proj/.opencode"
  RUN_ENV=()

  # valid zip, incomplete tree: a required file is missing — error, nothing
  # placed (stage-validate-move order)
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash cat sed grep mktemp unzip mkdir mv rm tar uname)"
  mkdir -p "$sb/fixture/opencode-rulebook"
  printf 'partial\n' > "$sb/fixture/opencode-rulebook/README.md"
  (cd "$sb/fixture" && zip -qr "$sb/partial.zip" opencode-rulebook)
  payloadcurl "$sb" "$bin" "$sb/partial.zip"
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 1
  chk_err "error:"
  chk_err "package.json"
  chk_gone "$sb/proj/.opencode"
  RUN_ENV=()
}

test_nfr_api_call_budget() {
  local sb bin n

  # --help: usage without touching the network at all
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash cat sed grep mktemp mkdir mv rm)"
  logcurl "$sb" "$bin"
  RUN_ENV=(PATH="$bin")
  run "$sb" --help
  chk_rc 0
  [ ! -s "$sb/curl.log" ] || fail "--help made a network call: $(cat "$sb/curl.log")"

  # --uninstall with nothing installed: no network, no downloads
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash sed grep mktemp mkdir mv rm)"
  logcurl "$sb" "$bin"
  RUN_ENV=(PATH="$bin")
  run "$sb" --uninstall
  chk_rc 0
  chk_out "nothing to remove"
  [ ! -s "$sb/curl.log" ] || fail "--uninstall made a network call: $(cat "$sb/curl.log")"

  # pinned install: exactly one network call — the asset download, no API
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash sed grep mktemp unzip mkdir mv rm tar uname)"
  logcurl "$sb" "$bin"
  RUN_ENV=(PATH="$bin")
  run "$sb" --version v0.1.0
  chk_rc 0
  n="$(grep -c '' "$sb/curl.log" 2>/dev/null || printf '0\n')"
  [ "$n" = 1 ] || fail "pinned install made $n network calls, want 1"
  grep -q "api.github.com" "$sb/curl.log" &&
    fail "pinned install called the GitHub API"
  grep -q "releases/download/v0.1.0" "$sb/curl.log" ||
    fail "pinned install did not download the v0.1.0 asset"

  # unpinned install: exactly two network calls — one API lookup, one download
  sb="$(sandbox)"
  bin="$(linktools "$sb" bin bash sed grep mktemp unzip mkdir mv rm tar uname)"
  logcurl "$sb" "$bin"
  RUN_ENV=(PATH="$bin")
  run "$sb"
  chk_rc 0
  n="$(grep -c '' "$sb/curl.log" 2>/dev/null || printf '0\n')"
  [ "$n" = 2 ] || fail "unpinned install made $n network calls, want 2"
  [ "$(grep -c 'api.github.com' "$sb/curl.log")" = 1 ] ||
    fail "unpinned install made $(grep -c 'api.github.com' "$sb/curl.log") API calls, want 1"
  [ "$(grep -c 'releases/download' "$sb/curl.log")" = 1 ] ||
    fail "unpinned install did not make exactly one asset download"
  RUN_ENV=()
}

# --- runner ---

run_one() {
  local fn="$1"
  CUR="${fn#test_}"
  TFAILS=""
  DEFER=0
  RUN_ENV=()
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