# Changelog

Notable changes to the rulebook and its packages are documented here. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] - 2027-01-01

### Changed

- **Phase 4 commit rules tightened:** the failing test and its implementation
  ship in the same criterion commit — test-first order applies to the work,
  not to commit boundaries — and every commit leaves the test suite green.
  New rules cover verification-only criteria (no commit required; evidence in
  the completion report; a verifying test is one `test:` commit) and resuming
  interrupted implementations (reconcile the plan against `git log`; git
  history is the authoritative progress record).
- **`implementation.md` gains a lifecycle:** the plan header carries
  `Status: In progress` and flips to `Status: Complete (<date>)` with the
  completion report — taught in the phase 4 doc and the `implement-spec`
  skill.

### Added

- **The plugin tracks implementation state:** `TaskState.implementation`
  parses `implementation.md`'s `Status:` line (legacy files without the line
  count as complete), and `/rulebook next` / `rulebook_status` hold the
  phase 5 announcement while implementation is in progress.
- **The plugin guards `.rulebook/` against commits:** `bash`/`shell` commands
  invoking git `add`/`commit`/`rm`/`stash` that reference a `.rulebook` path
  are denied whenever enforcement is on, regardless of task or spec state
  (`enforce: false` disables it alongside the spec gate).

## [0.5.0] - 2026-12-30

### Changed

- **Agents enter via a merged section, not a shipped file:** the rulebook no
  longer ships `AGENTS.md`; `install.sh` merges a small section — an
  `<!-- rulebook -->` marker plus a one-line pointer — into the project's
  agent instruction files instead: `AGENTS.md` always, `CLAUDE.md` with
  `--claude` (replacing the old `@AGENTS.md` import), and
  `.github/copilot-instructions.md` with `--copilot`. The pointer targets
  `rulebook/INDEX.md` in install mode and `INDEX.md` in wiring mode
  (`./install.sh .`). Missing files are created with the section; existing
  files are appended to and never overwritten; merging is idempotent, and
  plugin detection is unchanged.
- **Legacy installs keep their content:** re-running the installer appends the
  section below whatever is already there — an old copied `AGENTS.md` body or
  an old `@AGENTS.md` line in `CLAUDE.md` is left as-is; the import now loads
  an `AGENTS.md` that carries the section.

## [0.4.0] - 2026-12-30

### Changed

- **Plugin content is generated, not committed:** the files under
  `plugin/content/` are removed from the repo and git-ignored — the release
  workflow generates them from the tagged tree, and `install.sh` generates
  them inside the installed copy (release archives are unchanged in content).
  Loading the plugin from a bare checkout now needs `plugin/sync-content.sh`
  run first; until then the plugin degrades gracefully and warns.

### Added

- **`install.sh` installs the plugin:** the documented
  `"plugins": ["./rulebook/plugin"]` is now real — install mode copies the
  plugin's runtime set into `<target>/rulebook/plugin/` and generates its
  `content/` at install time; re-runs refresh it.
- **Plugin `contentDir` option:** overrides the bundled content directory
  (development/test override); only a non-empty string is honored.

## [0.3.0] - 2026-12-29

### Changed

- New rulebook task folders begin with the local creation date and time to the
  second, for example `.rulebook/2026-12-29T16-25-26-user-auth/`. Existing folder
  names remain valid, and `/rulebook next` still follows the most recently
  updated phase artifact.

## [0.2.0] - 2026-12-29

### Added

- **Automatic GitHub Releases:** pushing a `v*` tag now publishes the repo's
  release automatically (`.github/workflows/release.yml`) — notes are the
  matching CHANGELOG section for the tag's version (GitHub-generated notes as
  a fallback), tags with a prerelease identifier are marked as prereleases,
  and re-runs update the existing release instead of failing. A
  `workflow_dispatch` input allows manual runs, e.g. backfilling a release
  for an existing tag.
- **Release artifact:** every release carries `opencode-rulebook-<version>.zip`
  — the plugin's runtime files (`package.json`, `package-lock.json`, `src/`,
  `content/`) under a single top-level folder, built from the tagged commit.
  Ready for download, unzip, and install; dependencies are installed on the
  target with `npm install` (the lockfile ships for reproducibility), and
  nothing else — no `node_modules`, no dev files — is in the archive.
- **Plugin install script:** `install-plugin.sh` — a standalone `curl | bash`
  installer for the OpenCode plugin: the latest release (or a pinned
  `--version`, which skips the GitHub API) into the current project's
  `.opencode/plugins/`, `--global` for machine-wide installs, in-place updates
  on re-run, `--uninstall`, and opt-in `--with-deps`. OpenCode discovers the
  plugin directory automatically — no config-file edits.

## [0.1.0] - 2026-12-28

### Added

- **`plugin/` — `opencode-rulebook` v0.1.0 (pre-release):** an OpenCode plugin
  that gives any project the full rulebook pipeline — the 7 pipeline skills
  (deduplicated against already-discovered skills), detection-gated instruction
  injection, a `/rulebook` command (`status` / `tasks` / `next`), a
  `rulebook_status` agent tool, spec-gate enforcement (`edit`/`bash`/`shell`
  actions denied while the most recent task's spec is not provably Approved),
  the phase docs bundled as a `rulebook` reference, and `sync-content.sh` to
  keep `content/` fresh. Verified live on OpenCode v2.5.1 (project-level and
  global installs).
