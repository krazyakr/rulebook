#!/usr/bin/env bash
#
# Sync the bundled rulebook content (docs/ + skills/) into plugin/content/.
# The plugin reads only content/ at runtime, which makes the package
# self-contained — it works in projects (and on machines) where the
# rulebook repo is absent.
#
# Usage:
#   ./sync-content.sh          regenerate content/ from the rulebook root
#   ./sync-content.sh --check  exit 0 when content/ is fresh, 1 when stale
#
# RULEBOOK_ROOT overrides the rulebook root (used by the test suite).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${RULEBOOK_ROOT:-$(cd "$HERE/.." && pwd)}"
CONTENT="$HERE/content"

MODE="sync"
if [ "${1:-}" = "--check" ]; then MODE="check"; fi

build_content() {
  local dest="$1"
  rm -rf "$dest"
  mkdir -p "$dest/docs" "$dest/skills"
  cp "$ROOT"/docs/*.md "$dest/docs/"
  local dir name
  for dir in "$ROOT"/skills/*/; do
    name="$(basename "$dir")"
    mkdir -p "$dest/skills/$name"
    cp "$dir/SKILL.md" "$dest/skills/$name/SKILL.md"
  done
}

if [ "$MODE" = "check" ]; then
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  build_content "$tmp/content"
  if diff -r "$tmp/content" "$CONTENT" >/dev/null 2>&1; then
    echo "content is in sync"
    exit 0
  fi
  echo "content is stale — run ./sync-content.sh" >&2
  exit 1
fi

build_content "$CONTENT"
echo "content synced from $ROOT"