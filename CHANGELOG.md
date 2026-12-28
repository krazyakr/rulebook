# Changelog

Notable changes to the rulebook and its packages are documented here. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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