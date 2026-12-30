# Rulebook

A tool-agnostic rulebook for developing software projects with AI agent assistance — written to be used equally by humans and agents.

Optimized for low-sized context windows (up to 256k tokens): the entire rulebook is ~57 KB (~14k tokens), and a single phase's working set is ~14 KB (~3.5k tokens) — each phase loads only its own documents, leaving most of the window for the work itself.

## Workflow

Work proceeds through phases, scaled to the size of the task: small changes take a lightweight path, while larger projects follow the full pipeline.

1. **Discovery** — gather requirements, constraints, and context
2. **Architecture** — propose the system design
3. **Specification** — write the spec for human approval
4. **Implementation** — build exactly what the approved spec defines
5. **Testing** — verify the implementation against the spec
6. **Documentation** — document what was built and how
7. **Deployment** — prepare and release

Approval gates are defined per project. For each project the rulebook states which phases may run autonomously and which require explicit human sign-off before moving on.

Discovery creates one folder per new task under `.rulebook/`, prefixed with its local creation date and time to the second, for example `.rulebook/2026-12-29T16-25-26-user-auth/`. All phases use that folder. Existing tasks keep their folder names. See the [Discovery guide](docs/01-discovery.md) for the naming rules.

## Structure

    README.md           You are here — overview and navigation
    INDEX.md            Table of contents for every rule and doc (agents: start here)
    AGENTS.md           Universal agent entry point — loaded by OpenCode, Codex, Claude Code, and more
    CLAUDE.md           Imports AGENTS.md for Claude Code
    docs/               Phase-by-phase guides, checklists, and templates
    skills/             Reusable agent skills for recurring tasks
    plugin/             OpenCode plugin package — the full pipeline for any OpenCode project
    test/               Dependency-free bash test suites
    .github/            GitHub workflows — v* tags publish releases automatically
    install.sh          Install the rulebook into a project, or wire agent tooling in place
    install-plugin.sh   One-liner installer for the OpenCode plugin (curl | bash)

## For AI agents

[`AGENTS.md`](AGENTS.md) is the entry point — most tools (OpenCode, Codex, Claude Code, and other AGENTS.md-aware agents) load it automatically. It gives the pipeline, where the rulebook lives, and the non-negotiables. [`INDEX.md`](INDEX.md) is the map: which rules exist and where they live. Load only the documents relevant to the current phase, and stop before any gated phase until the human approves.

## Install

The rulebook works with any AGENTS.md-aware agent. To install it into a project, select the tools you use:

    ./install.sh /path/to/project --opencode --claude --codex

(`--opencode`, `--claude`, `--codex`, `--copilot`, or `--all` — combine freely.) The rulebook is copied under `<project>/rulebook/` — the OpenCode plugin ships with it, content generated at install time — `AGENTS.md`, the universal entry point, is wired at the project root, the selected tools' skills directories are created (existing files are never overwritten — a pointer is appended at worst), and `.rulebook/` is added to `.gitignore`. Re-run after rulebook updates to refresh.

OpenCode projects can also use the bundled plugin ([`plugin/README.md`](plugin/README.md)) — installed by `install.sh` under `<project>/rulebook/plugin/`, or fetched as a release by the one-liner below: it registers the pipeline skills, injects the instructions into model calls, adds a `/rulebook` command and `rulebook_status` tool, and enforces the spec gate.

The one-liner installs it from the latest GitHub release — into the current project, or machine-wide with `--global`:

    curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash

## License

Released under the [MIT License](LICENSE).
