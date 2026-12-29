#!/usr/bin/env bash
#
# install-plugin.sh — install the opencode-rulebook OpenCode plugin, locally
# (current project) or globally (every project on the machine).
#
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash
#
set -euo pipefail

usage() {
  cat <<'EOF'
usage: install-plugin.sh [options]

Install the opencode-rulebook OpenCode plugin — the rulebook pipeline
for any OpenCode project.

options:
  --global, -g      install for every project (~/.config/opencode/plugins/)
  --version <tag>   install a specific release, e.g. v0.1.0 (env: RULEBOOK_VERSION)
  --with-deps       also install npm dependencies inside the plugin directory
  --uninstall       remove an existing installation (add --global for the global one)
  -h, --help        show this help and exit

Without options, the latest release is installed into the current
directory's .opencode/plugins/ — OpenCode discovers it automatically.

examples:
  curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash
  curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash -s -- --global
  curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash -s -- --version v0.1.0
  ./install-plugin.sh --uninstall --global
EOF
}

err() {
  printf 'error: %s\n' "$1" >&2
  exit 1
}

# dest_state <path> — classify a destination path; sets DEST_STATE to one of:
# absent | ours | foreign | symlink | file
dest_state() {
  local d="$1" name
  if [ -L "$d" ]; then
    DEST_STATE="symlink"
  elif [ ! -e "$d" ]; then
    DEST_STATE="absent"
  elif [ ! -d "$d" ]; then
    DEST_STATE="file"
  elif [ -f "$d/package.json" ]; then
    name="$(sed -n 's/.*"name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
      "$d/package.json" | sed -n '1p')"
    if [ "$name" = "opencode-rulebook" ]; then
      DEST_STATE="ours"
    else
      DEST_STATE="foreign"
    fi
  else
    DEST_STATE="foreign"
  fi
}

GLOBAL=0
UNINSTALL=0
WITH_DEPS=0
PINNED=0
VERSION=""

while [ $# -gt 0 ]; do
  case "$1" in
    --global|-g) GLOBAL=1; shift ;;
    --with-deps) WITH_DEPS=1; shift ;;
    --uninstall) UNINSTALL=1; shift ;;
    -h|--help)   usage; exit 0 ;;
    --version=*) PINNED=1; VERSION="${1#--version=}"; shift ;;
    --version)
      [ $# -ge 2 ] || err "--version needs a value"
      PINNED=1
      VERSION="$2"
      shift 2
      ;;
    -*) printf 'error: unknown option: %s\n' "$1" >&2; usage >&2; exit 1 ;;
    *)  printf 'error: unexpected argument: %s\n' "$1" >&2; usage >&2; exit 1 ;;
  esac
done

# env fallback for --version (the flag wins)
if [ "$PINNED" = 0 ] && [ -n "${RULEBOOK_VERSION:-}" ]; then
  PINNED=1
  VERSION="$RULEBOOK_VERSION"
fi

# --uninstall takes no version and installs no dependencies
if [ "$UNINSTALL" = 1 ]; then
  [ "$PINNED" = 0 ] || err "--uninstall cannot be combined with --version (or RULEBOOK_VERSION)"
  [ "$WITH_DEPS" = 0 ] || err "--uninstall cannot be combined with --with-deps"
fi

# --- destination ---
if [ "$GLOBAL" = 1 ]; then
  DEST_ROOT="${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins"
else
  DEST_ROOT="$PWD/.opencode/plugins"
fi
DEST="$DEST_ROOT/opencode-rulebook"

# --- uninstall: remove the managed install (no network, no downloads) ---
if [ "$UNINSTALL" = 1 ]; then
  dest_state "$DEST"
  case "$DEST_STATE" in
    absent)
      printf 'nothing to remove — %s is not installed\n' "$DEST"
      exit 0
      ;;
    ours)
      rm -rf "$DEST"
      printf 'removed    %s\n' "$DEST"
      exit 0
      ;;
    symlink)
      err "refusing to remove symlink: $DEST — remove the link manually"
      ;;
    foreign)
      err "refusing to remove foreign directory: $DEST — move it aside manually"
      ;;
    file)
      err "refusing to remove non-directory: $DEST"
      ;;
  esac
fi

# --- required tools (checked up front, before any work) ---
command -v curl >/dev/null 2>&1 || err "curl is required but was not found in PATH"

# --- platform note (non-fatal): Linux and macOS are the supported targets ---
PLATFORM="$(uname -s 2>/dev/null || printf 'unknown\n')"
case "$PLATFORM" in
  Linux|Darwin) ;;
  *) printf 'warning: untested platform (%s) — continuing\n' "$PLATFORM" >&2 ;;
esac

# --- version: validate the raw input, then normalize the leading "v" ---
TAG=""
if [ "$PINNED" = 1 ]; then
  [ -n "$VERSION" ] || err "empty version"
  case "$VERSION" in
    [!v0-9]*|*[!A-Za-z0-9._-]*) err "invalid version: $VERSION" ;;
  esac
  case "$VERSION" in
    v*) TAG="$VERSION" ;;
    *)  TAG="v$VERSION" ;;
  esac
fi

REPO="krazyakr/rulebook"

# --- resolve the version to install ---
if [ "$PINNED" = 0 ]; then
  RESP="$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" 2>/dev/null)" ||
    err "could not reach the GitHub API for $REPO (network or rate limit) — retry later, or pin a release with --version <tag>, e.g. --version v0.1.0"
  TAG="$(printf '%s\n' "$RESP" | sed -n 's/.*"tag_name": "\([^"]*\)".*/\1/p' | sed -n '1p')"
  [ -n "$TAG" ] || err "no GitHub releases found for $REPO — pin a version with --version <tag>"
  # the same charset gate guards tags before they reach any URL
  case "$TAG" in
    [!v0-9]*|*[!A-Za-z0-9._-]*) err "unexpected release tag from the GitHub API: $TAG" ;;
  esac
fi
VER="${TAG#v}"

# --- stage: download, extract, validate ---
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

URL="https://github.com/$REPO/releases/download/$TAG/opencode-rulebook-$VER.zip"
ZIP="$TMP/opencode-rulebook.zip"
curl -fsSL -o "$ZIP" "$URL" || err "download failed: $URL"

# extraction: first working tool of unzip, bsdtar, tar (macOS tar is bsdtar
# and reads zips; GNU tar fails on them)
EXTRACTED=0
if command -v unzip >/dev/null 2>&1 && unzip -qq "$ZIP" -d "$TMP" 2>/dev/null; then
  EXTRACTED=1
elif command -v bsdtar >/dev/null 2>&1 && bsdtar -xf "$ZIP" -C "$TMP" 2>/dev/null; then
  EXTRACTED=1
elif command -v tar >/dev/null 2>&1 && tar -xf "$ZIP" -C "$TMP" 2>/dev/null; then
  EXTRACTED=1
fi
[ "$EXTRACTED" = 1 ] ||
  err "could not extract $ZIP — no working extraction tool found; install unzip or bsdtar"

STAGED="$TMP/opencode-rulebook"
[ -f "$STAGED/package.json" ] || err "staged package invalid: package.json missing"
grep -qF 'opencode-rulebook' "$STAGED/package.json" ||
  err "staged package invalid: not opencode-rulebook"
[ -f "$STAGED/src/index.ts" ] || err "staged package invalid: src/index.ts missing"
[ -d "$STAGED/content/skills" ] ||
  err "staged package invalid: content/skills missing"

# --- place ---
mkdir -p "$DEST_ROOT"

# Refuse to touch anything that is not a plugin install we own; genuine
# previous installs are replaced in place (the update path).
dest_state "$DEST"
case "$DEST_STATE" in
  absent)  ;;
  ours)    rm -rf "$DEST" ;;
  symlink) err "refusing to replace symlink: $DEST — move it aside manually" ;;
  foreign) err "refusing to touch foreign directory: $DEST — move it aside manually" ;;
  file)    err "refusing to overwrite non-directory: $DEST — move it aside manually" ;;
esac

mv "$STAGED" "$DEST"

printf 'installed  opencode-rulebook %s -> %s\n' "$VER" "$DEST"

# --- dependencies (opt-in, after placement) ---
if [ "$WITH_DEPS" = 1 ]; then
  command -v npm >/dev/null 2>&1 ||
    err "npm not found in PATH — the plugin is installed at $DEST and OpenCode resolves @opencode/plugin at runtime, so it still works; install npm and re-run with --with-deps to populate node_modules"
  if [ -f "$DEST/package-lock.json" ]; then
    (cd "$DEST" && npm ci --omit=dev) || err "npm ci failed inside $DEST"
  else
    (cd "$DEST" && npm install --omit=dev) || err "npm install failed inside $DEST"
  fi
  printf 'deps       npm dependencies installed in %s\n' "$DEST"
fi

printf 'note       OpenCode discovers plugins automatically — restart OpenCode (or save any config file) to load it.\n'
printf 'note       plugin options (e.g. enforce: false) need a plugins entry in opencode.json(c) — directory installs carry none.\n'