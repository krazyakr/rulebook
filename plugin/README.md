# opencode-rulebook

OpenCode plugin for the [rulebook](../README.md): the seven-phase pipeline —
discovery, architecture, specification, implementation, testing, documentation,
deployment — with human approval gates, packaged so any OpenCode project gets
the full workflow.

What the plugin registers:

- **7 skills** — `run-discovery`, `architecture-proposal`, `write-spec`,
  `implement-spec`, `run-tests`, `write-docs`, `deploy-release` — from bundled
  content, deduplicated against skills your project already discovered.
- **Pipeline instructions** injected into model calls, but only in projects
  where a rulebook is detected (`.rulebook/`, `rulebook/INDEX.md`, or an
  `AGENTS.md` carrying `<!-- rulebook -->`). A global install stays silent in
  unrelated projects.
- **`/rulebook` command** — `status` (all tasks: phase, gates, next step),
  `tasks [slug]` (detail one task), `next` (the prescribed next step).
- **`rulebook_status` tool** — the same report, agent-callable.
- **Spec-gate enforcement** — while the most recent task's `spec.md` is not
  provably `Approved`, `edit`/`bash`/`shell` actions are denied unless they stay
  under `.rulebook/` (shell command strings never do — see Enforcement
  behavior). The docs and release gates stay instruction-driven.

The bundled phase docs are also registered as a `rulebook` reference, so the
model can read the authoritative phase rules on demand.

## Install

The quickest way — fetches the latest release from GitHub and installs it into
`.opencode/plugins/` (OpenCode discovers it automatically; no config edits):

    curl -fsSL https://raw.githubusercontent.com/krazyakr/rulebook/main/install-plugin.sh | bash

Add `--global` for every project on the machine, pin a release with
`--version v0.1.0`, or remove an install with `--uninstall`; `--help` documents
all options. The remaining methods below install from a rulebook checkout.

### Project level

From a project that has the rulebook installed via `install.sh` (which places
it at `<target>/rulebook/`), add to the project's `opencode.json(c)`:

```json
{
  "plugins": ["./rulebook/plugin"]
}
```

Or drop (or symlink) the plugin directory under `.opencode/plugins/`:

```sh
mkdir -p .opencode/plugins
ln -s ../../rulebook/plugin .opencode/plugins/rulebook
```

OpenCode loads the plugin at startup and reloads on config save.

### Global level

For every project on the machine, add an entry to
`~/.config/opencode/opencode.json(c)` (absolute path), or copy the directory
under `~/.config/opencode/plugins/`:

```json
{
  "plugins": ["/absolute/path/to/rulebook/plugin"]
}
```

### Dependencies

The plugin depends on `@opencode/plugin`, which the OpenCode runtime resolves
for directory plugins — verified live on v2.5.1: the plugin loads and all
features register with no `node_modules` present. No install step is needed
at runtime.

`npm install` is only for development (typecheck and tests):

```sh
cd <path-to>/plugin && npm install
```

(`node_modules/` is git-ignored; `content/` and `src/` are the committed
package.)

## Options

Enforcement is on by default. Opt out per install with the object form of a
`plugins` entry:

```json
{
  "plugins": [
    { "package": "./rulebook/plugin", "options": { "enforce": false } }
  ]
}
```

`enforce: false` keeps skills, instructions, the command, the tool, and the
reference — it only disables the permission-hook denials.

## Interface reference

- **Plugin id:** `rulebook` (default export of `src/index.ts`; `package.json`
  exports `.` → `./src/index.ts`).
- **Options:** `{ enforce?: boolean }`, default `true`. No other options.
- **Command:** `/rulebook [subcommand] [task-folder]` — the subcommand is the first
  whitespace-delimited token of the prompt, case-insensitive; default `status`.
  - `status` — all tasks: folder name, furthest phase, gate states, recommended next step.
  - `tasks [task-folder]` — one task's artifacts and gate states; bare `tasks` lists folder names.
  - `next` — the prescribed next phase and any pending gate for the task with the
    most recently modified phase artifact.
- **Tool:** `rulebook_status` — input `{ task?: string }`, additional properties
  rejected; returns the status report, optionally scoped to one task.
- **Task identifier:** pass the exact folder name to `tasks` or `rulebook_status`,
  including the timestamp for new folders (for example `2026-12-29T16-25-26-user-auth`).
  Existing unprefixed folder names still work.
- **Status semantics:** the `Status:` line of each primary artifact decides the
  state — `spec.md`: `Draft` / `Approved (<date>)`; `documentation.md`:
  `Pending` / `Reviewed (<date>)`; `deployment.md`: `Pending` / `Approved
  (<date>)`. Anything that is not provably approved is treated as not approved
  (fail-closed). Only the spec gate is enforced in v1; the docs and release
  gates are reported but instruction-driven.

## Enforcement behavior

When the most recent task (greatest artifact mtime) has a `spec.md` whose
status is not provably `Approved` — `Draft`, missing, or malformed — the
plugin denies `edit`/`bash`/`shell` permission evaluations whose resources
fall outside the project's `.rulebook/`. Writing task artifacts under
`.rulebook/` stays allowed. `shell` evaluations carry a command string, which
never resolves under `.rulebook/`, so they are denied while the gate is armed
— read-only commands included; approve the spec (or set `enforce: false`) to
unblock. The deny message names the task and tells the agent to stop and
ask the human; the `Status:` line flips only on explicit approval.

A malformed status line fails **closed** (treated as not approved) — an
unparseable line is not proof of approval.

## Content sync

`content/` is a committed copy of the rulebook's `docs/` and `skills/`, which
makes the package self-contained. After changing either at the rulebook root,
regenerate and verify:

```sh
./sync-content.sh          # regenerate content/ from the rulebook root
./sync-content.sh --check  # exit 0 when fresh, 1 when stale
```

## Development

```sh
npm install
npm run typecheck   # tsc --noEmit (strict)
npm test            # node --test (built-in runner, TS via Node's type stripping)
```

OpenCode loads the TypeScript sources directly — there is no build step.
