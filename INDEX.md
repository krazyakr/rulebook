# Index

Table of contents for this rulebook. **Agents: start here.**

## How to use

1. Identify the current phase of the task.
2. Open that phase's document and follow its rules and checklist.
3. Load only what is relevant — do not read the entire rulebook into context. The budget is generous even for low-sized windows (up to 256k tokens): the whole rulebook is ~14k tokens, and a phase's working set is ~3.5k tokens.

## Conventions

- All agent-created work products go in `.rulebook/` at the target repo's root — this folder is never committed.
- Create new task folders as `.rulebook/YYYY-MM-DDTHH-MM-SS-<task-slug>/`, using local creation time and a short kebab-case slug (e.g. `.rulebook/2026-12-29T16-25-26-user-auth/`).
- `<task-folder>` means the full directory name. Use the same folder for every artifact and leave existing folder names as they are.
- Never overwrite or delete another task's subfolder: history from past tasks is kept for reference.

## Phases

| # | Phase | Document | Output |
|---|-------|----------|--------|
| 1 | Discovery | [docs/01-discovery.md](docs/01-discovery.md) | Discovery brief (`.rulebook/<task-folder>/discovery.md`) |
| 2 | Architecture | [docs/02-architecture.md](docs/02-architecture.md) | Architecture proposal (`.rulebook/<task-folder>/architecture.md`) |
| 3 | Specification | [docs/03-specification.md](docs/03-specification.md) | Approved spec (`.rulebook/<task-folder>/spec.md`) |
| 4 | Implementation | [docs/04-implementation.md](docs/04-implementation.md) | TDD code conforming to the project's conventions, one commit per criterion (`.rulebook/<task-folder>/implementation.md`) |
| 5 | Testing | [docs/05-testing.md](docs/05-testing.md) | Test report (`.rulebook/<task-folder>/testing.md`) |
| 6 | Documentation | [docs/06-documentation.md](docs/06-documentation.md) | Updated docs + review-gated report (`.rulebook/<task-folder>/documentation.md`) |
| 7 | Deployment | [docs/07-deployment.md](docs/07-deployment.md) | PR against the parent branch + release record (`.rulebook/<task-folder>/deployment.md`) |

## Skills

Reusable, executable procedures for recurring tasks. Each skill lives in
`skills/<name>/SKILL.md` with frontmatter (`name`, `description`). Skills embed the
executable steps and reference the phase document for the authoritative rules.

| Skill | Phase | Purpose |
|-------|-------|---------|
| [run-discovery](skills/run-discovery/SKILL.md) | 1 — Discovery | Gather requirements via batched questions; write `.rulebook/<task-folder>/discovery.md` |
| [architecture-proposal](skills/architecture-proposal/SKILL.md) | 2 — Architecture | Turn the discovery brief into `.rulebook/<task-folder>/architecture.md` |
| [write-spec](skills/write-spec/SKILL.md) | 3 — Specification | Turn the architecture proposal into an approved `.rulebook/<task-folder>/spec.md` |
| [implement-spec](skills/implement-spec/SKILL.md) | 4 — Implementation | Build the approved spec test-first (TDD) in the project's conventions; plan + completion report |
| [run-tests](skills/run-tests/SKILL.md) | 5 — Testing | Verify coverage, add integration/NFR checks; write `.rulebook/<task-folder>/testing.md` |
| [write-docs](skills/write-docs/SKILL.md) | 6 — Documentation | Update project docs to the shipped state; human review before deployment |
| [deploy-release](skills/deploy-release/SKILL.md) | 7 — Deployment | Open the PR with green checks for human review and merge; the pipeline deploys on merge |

## Packaging — every agent sees the pipeline

The rulebook ships with universal agent entry points, so any AGENTS.md-aware tool picks it up automatically:

- `AGENTS.md` — the pipeline instructions, read natively by OpenCode, Codex, Claude Code (v2.1.277+), Gemini CLI, Cursor, and other AGENTS.md-aware tools.
- `CLAUDE.md` — imports `AGENTS.md` for Claude Code.
- `.github/copilot-instructions.md` — points VS Code Copilot at `AGENTS.md`.

Skills are standard Agent Skills (`skills/<name>/SKILL.md`). Tool discovery is wired by symlink:

| Tool | Instructions | Skills location |
|------|--------------|-----------------|
| OpenCode | `AGENTS.md` | `.opencode/skills/` — also reads `.claude/skills/` and `.agents/skills/` |
| Claude Code | `AGENTS.md` / `CLAUDE.md` | `.claude/skills/` |
| Codex | `AGENTS.md` | `.agents/skills/` |
| Others (Gemini, Cursor, Zed, Copilot…) | `AGENTS.md` | read `skills/<name>/SKILL.md` directly — they are plain markdown |

### Installing into a project

    ./install.sh [options] /path/to/project

Tool wiring is explicit — select the tools the project actually uses:

    ./install.sh /path/to/project --opencode         # OpenCode only
    ./install.sh /path/to/project --claude --codex   # Claude Code + Codex
    ./install.sh /path/to/project --all              # every tool below

| Option | Wires |
|--------|-------|
| `--opencode` | `.opencode/skills/` |
| `--claude` (alias `--claude-code`) | `.claude/skills/` + `CLAUDE.md` importing `AGENTS.md` |
| `--codex` | `.agents/skills/` |
| `--copilot` | `.github/copilot-instructions.md` |
| `--all` | everything above |

The rulebook itself, `AGENTS.md` (the universal entry point), and the OpenCode plugin are always installed, and `.rulebook/` is always added to `.gitignore` — options only add tool-specific skill wiring; with no options, only the rulebook + `AGENTS.md` + plugin are installed. Existing project files are never overwritten — at worst, a pointer is appended. Re-run after rulebook updates to refresh; `./install.sh [options] .` wires the rulebook repo itself.

### OpenCode plugin

`plugin/` packages the rulebook as an OpenCode plugin (`opencode-rulebook`): the 7 pipeline skills (deduplicated against discovered skills), detection-gated instruction injection, a `/rulebook` command, a `rulebook_status` agent tool, and spec-gate enforcement. Install and options: [`plugin/README.md`](plugin/README.md).

Directory installs carry it too: `install.sh` places it at `<project>/rulebook/plugin/` with its `content/` generated at install time.

The one-liner installer fetches a release from GitHub and drops it into `.opencode/plugins/` (`--global` for machine-wide) — OpenCode discovers it automatically:

    curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash
