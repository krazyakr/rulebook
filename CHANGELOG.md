# Changelog

Notable changes to the rulebook and its packages are documented here. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
