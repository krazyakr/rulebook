#!/usr/bin/env bash
#
# Install the rulebook into a project, or wire tool directories in the
# rulebook repo itself. Tool wiring is explicit: select the tools the
# project actually uses.
#
# Usage:
#   ./install.sh [options] <target-project-dir>
#   ./install.sh [options] .        wire the rulebook repo itself
#
# Options — tool targets, combine freely:
#   --opencode    wire .opencode/skills/               (OpenCode)
#   --claude      wire .claude/skills/ + CLAUDE.md     (Claude Code; alias: --claude-code)
#   --codex       wire .agents/skills/                 (Codex)
#   --copilot     write .github/copilot-instructions.md (VS Code Copilot)
#   --all         all of the above
#
# The rulebook itself and the OpenCode plugin (rulebook/plugin/, with its
# content generated at install time) are always installed; a small rulebook
# section is merged into the project's agent instruction files — AGENTS.md
# always, CLAUDE.md with --claude, .github/copilot-instructions.md with
# --copilot — and .rulebook/ is always added to .gitignore. Options only add
# the tool-specific skill wiring.
#
# Existing project files are never overwritten — at worst, a section is
# appended. Re-run after rulebook updates to refresh an installation.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MARKER=".rulebook-install"

usage() {
  cat >&2 <<'EOF'
usage: install.sh [options] <target-project-dir>
       install.sh [options] .        wire the rulebook repo itself

options — tool targets, combine freely:
  --opencode    wire .opencode/skills/               (OpenCode)
  --claude      wire .claude/skills/ + CLAUDE.md     (Claude Code; alias: --claude-code)
  --codex       wire .agents/skills/                 (Codex)
  --copilot     write .github/copilot-instructions.md (VS Code Copilot)
  --all         all of the above

The rulebook + a rulebook section in AGENTS.md + the OpenCode plugin are
always installed; options add tool-specific skill wiring.
EOF
}

# link <link-path> <target> — replace symlinks only; never clobber a real directory
link() {
  local link="$1" target="$2"
  if [ -e "$link" ] && [ ! -L "$link" ]; then
    echo "warning: $link exists and is not a symlink — leaving it alone" >&2
    return 0
  fi
  ln -sfn "$target" "$link"
}

# add_rulebook_section <file> <pointer> — merge the rulebook section into an
# agent instruction file: create it when missing, append when the
# <!-- rulebook --> marker is absent, and never duplicate it.
add_rulebook_section() {
  local file="$1" pointer="$2"
  if [ -e "$file" ] && grep -qF '<!-- rulebook -->' "$file"; then
    echo "kept     $file (rulebook section already present)"
    return 0
  fi
  mkdir -p "$(dirname "$file")"
  if [ ! -e "$file" ]; then
    printf '%s\n\nThis project follows the rulebook pipeline — read `%s`.\n' \
      '<!-- rulebook -->' "$pointer" >"$file"
    echo "created  $file (rulebook section)"
  else
    # Start the section on a fresh line, separated by a blank line.
    if [ -s "$file" ] && [ -n "$(tail -c 1 "$file")" ]; then
      printf '\n' >>"$file"
    fi
    printf '\n%s\n\nThis project follows the rulebook pipeline — read `%s`.\n' \
      '<!-- rulebook -->' "$pointer" >>"$file"
    echo "appended rulebook section to $file"
  fi
}

TOOLS=()

has_tool() {
  local wanted="$1" x
  [ ${#TOOLS[@]} -eq 0 ] && return 1
  for x in "${TOOLS[@]}"; do
    [ "$x" = "$wanted" ] && return 0
  done
  return 1
}

add_tool() { has_tool "$1" || TOOLS+=("$1"); }

TARGET=""
for arg in "$@"; do
  case "$arg" in
    --opencode)             add_tool opencode ;;
    --claude|--claude-code) add_tool claude ;;
    --codex)                add_tool codex ;;
    --copilot)              add_tool copilot ;;
    --all)                  add_tool opencode; add_tool claude; add_tool codex; add_tool copilot ;;
    -h|--help)              usage; exit 0 ;;
    -*)                     echo "error: unknown option: $arg" >&2; usage; exit 1 ;;
    *) if [ -n "$TARGET" ]; then
         echo "error: more than one target directory: $TARGET and $arg" >&2
         exit 1
       fi
       TARGET="$arg" ;;
  esac
done

if [ -z "$TARGET" ]; then
  usage
  exit 1
fi

mkdir -p "$TARGET"
TARGET="$(cd "$TARGET" && pwd)"

# --- Wiring mode: the rulebook repo itself (flat layout) ---
if [ "$TARGET" = "$SRC" ]; then
  if [ ${#TOOLS[@]} -eq 0 ]; then
    echo "error: no tool selected — pass --opencode, --claude, --codex, --copilot, or --all" >&2
    usage
    exit 1
  fi
  if has_tool claude; then
    mkdir -p "$TARGET/.claude/skills"
    for dir in "$SRC"/skills/*/; do
      name="$(basename "$dir")"
      link "$TARGET/.claude/skills/$name" "../../skills/$name"
    done
    echo "wired    .claude/skills/ -> skills/ (Claude Code)"
  fi
  if has_tool codex; then
    mkdir -p "$TARGET/.agents/skills"
    for dir in "$SRC"/skills/*/; do
      name="$(basename "$dir")"
      link "$TARGET/.agents/skills/$name" "../../skills/$name"
    done
    echo "wired    .agents/skills/ -> skills/ (Codex)"
  fi
  if has_tool opencode; then
    mkdir -p "$TARGET/.opencode"
    link "$TARGET/.opencode/skills" "../skills"
    echo "wired    .opencode/skills/ -> skills/ (OpenCode)"
  fi
  if has_tool copilot; then
    echo "kept     .github/copilot-instructions.md (ships with the repo)"
  fi
  echo "Rulebook repo wiring complete."
  exit 0
fi

# --- Install mode: target project ---
RB="$TARGET/rulebook"

if [ -e "$RB" ] && [ ! -f "$RB/$MARKER" ]; then
  echo "error: $RB exists but is not a rulebook installation (missing $RB/$MARKER)." >&2
  echo "       Refusing to touch it — move it aside or choose another target." >&2
  exit 1
fi

# The plugin ships with every install; fail loudly — before touching the
# target — if the source tree is incomplete.
if [ ! -f "$SRC/plugin/package.json" ]; then
  echo "error: $SRC/plugin/package.json is missing — the plugin cannot be installed." >&2
  exit 1
fi

rm -rf "$RB"
mkdir -p "$RB"
cp "$SRC/INDEX.md" "$RB/"
cp -R "$SRC/docs" "$SRC/skills" "$RB/"

# Plugin runtime set — mirrors the release artifact (package.json,
# package-lock.json when present, src/, plus README/tsconfig/sync script).
# content/ is NOT copied: the installed sync-content.sh generates it in
# place, so it always matches the docs/ and skills/ installed alongside.
mkdir -p "$RB/plugin"
cp "$SRC/plugin/package.json" "$RB/plugin/"
if [ -f "$SRC/plugin/package-lock.json" ]; then
  cp "$SRC/plugin/package-lock.json" "$RB/plugin/"
fi
cp -R "$SRC/plugin/src" "$RB/plugin/"
cp "$SRC/plugin/README.md" "$SRC/plugin/tsconfig.json" "$SRC/plugin/sync-content.sh" "$RB/plugin/"
"$RB/plugin/sync-content.sh"

printf 'rulebook installed %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$RB/$MARKER"

# AGENTS.md at the project root — the agent's entry point; a small section
# is merged in, existing content is never touched
add_rulebook_section "$TARGET/AGENTS.md" "rulebook/INDEX.md"

# .gitignore guard: .rulebook/ must never be committed
if [ ! -f "$TARGET/.gitignore" ] || ! grep -qxF '.rulebook/' "$TARGET/.gitignore"; then
  printf '.rulebook/\n' >> "$TARGET/.gitignore"
  echo "added    .rulebook/ to .gitignore"
fi

# --- Tool-specific wiring ---
if has_tool opencode; then
  mkdir -p "$TARGET/.opencode"
  link "$TARGET/.opencode/skills" "../rulebook/skills"
  echo "wired    .opencode/skills -> rulebook/skills (OpenCode)"
fi

if has_tool claude; then
  mkdir -p "$TARGET/.claude/skills"
  for dir in "$RB"/skills/*/; do
    name="$(basename "$dir")"
    link "$TARGET/.claude/skills/$name" "../../rulebook/skills/$name"
  done
  echo "wired    .claude/skills -> rulebook/skills (Claude Code)"
  if [ ! -e "$TARGET/CLAUDE.md" ]; then
    printf '@AGENTS.md\n' > "$TARGET/CLAUDE.md"
    echo "created  CLAUDE.md (@AGENTS.md import)"
  elif grep -qxF '@AGENTS.md' "$TARGET/CLAUDE.md"; then
    echo "kept     CLAUDE.md (import already present)"
  else
    printf '@AGENTS.md\n' >> "$TARGET/CLAUDE.md"
    echo "appended @AGENTS.md import to CLAUDE.md"
  fi
fi

if has_tool codex; then
  mkdir -p "$TARGET/.agents/skills"
  for dir in "$RB"/skills/*/; do
    name="$(basename "$dir")"
    link "$TARGET/.agents/skills/$name" "../../rulebook/skills/$name"
  done
  echo "wired    .agents/skills -> rulebook/skills (Codex)"
fi

if has_tool copilot; then
  if [ ! -e "$TARGET/.github/copilot-instructions.md" ]; then
    mkdir -p "$TARGET/.github"
    printf '# Copilot instructions\n\nThis project follows the seven-phase rulebook pipeline. Read `AGENTS.md` first, then `rulebook/INDEX.md` (the rulebook map), and work the pipeline phase by phase — stopping at every human gate.\n' \
      > "$TARGET/.github/copilot-instructions.md"
    echo "created  .github/copilot-instructions.md (VS Code Copilot)"
  else
    echo "kept     .github/copilot-instructions.md (already present)"
  fi
fi

if [ ${#TOOLS[@]} -eq 0 ]; then
  echo
  echo "note: no tool selected — installed the rulebook + AGENTS.md section + plugin only."
  echo "      re-run with --opencode, --claude, --codex, --copilot, or --all to wire skill discovery."
fi

echo
echo "Rulebook installed under $RB — agents enter via the rulebook section in their instruction files; humans via rulebook/INDEX.md."
