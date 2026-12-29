# AGENTS.md — the rulebook pipeline

This project is governed by the **rulebook**: a seven-phase pipeline for AI-assisted
software development — discovery, architecture, spec, implementation, testing,
documentation, deployment — with human approval gates. Every agent, on every tool,
works the pipeline.

**Context budget:** the rulebook is optimized for low-sized context windows (up to 256k
tokens) — the entire rulebook is ~14k tokens and a single phase's working set ~3.5k. Load
only the current phase's document and skill — not the whole rulebook.

## Where the rulebook lives

The rulebook root is the directory containing `INDEX.md`, `docs/`, and `skills/`:

- In the rulebook repo itself: the repository root.
- In a project where the rulebook is installed (`./install.sh`): `rulebook/`.

Every rulebook path in this file and in the skills is relative to the rulebook root.
`INDEX.md` is the map — start there.

## The pipeline

| # | Phase | Rules | Skill |
|---|-------|-------|-------|
| 1 | Discovery | `docs/01-discovery.md` | `run-discovery` |
| 2 | Architecture | `docs/02-architecture.md` | `architecture-proposal` |
| 3 | Specification | `docs/03-specification.md` | `write-spec` |
| 4 | Implementation | `docs/04-implementation.md` | `implement-spec` |
| 5 | Testing | `docs/05-testing.md` | `run-tests` |
| 6 | Documentation | `docs/06-documentation.md` | `write-docs` |
| 7 | Deployment | `docs/07-deployment.md` | `deploy-release` |

Work the phases in order. The phase doc is the authority on its rules; the skill holds the
executable steps for running the phase. If they disagree, the phase doc wins.

## Running a task

1. Identify the current phase. A new task starts at Phase 1 (Discovery); check
   `.rulebook/` for existing task artifacts to see how far it has gone.
2. Read that phase's doc before acting, and follow its checklist.
3. Use one `.rulebook/<task-folder>/` at the **project root** for all of a task's work
   products — next to `rulebook/` when installed — and never commit it. Create new folders as
   `.rulebook/YYYY-MM-DDTHH-MM-SS-<task-slug>/` using local creation time and a short
   kebab-case slug. Reuse an existing task's folder as named.
4. Stop at the gates. Three human gates (spec approval, docs review, release approval), plus
   the implementation rule that new architecture or code conventions need the human's prior
   approval. Never fabricate, assume, or infer an approval — when unsure, stop and ask.
5. Scale to task size: the phase docs define a lightweight track for small tasks and the
   full pipeline for substantial ones.

## Skills

The seven skills in `skills/` are standard Agent Skills — a folder with `SKILL.md` and
`name`/`description` frontmatter. Native discovery: OpenCode → `.opencode/skills/` (it also
reads `.claude/skills/` and `.agents/skills/`); Claude Code → `.claude/skills/`;
Codex → `.agents/skills/`. If your tool does not discover skills natively, they are plain
markdown — read `skills/<name>/SKILL.md` and follow it.

## Non-negotiables

- Never build from conversation memory — read the spec and the phase doc first.
- Never commit `.rulebook/`.
- Never skip a gate, never silently accept a deviation, never guess.
