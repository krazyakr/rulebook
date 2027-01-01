/**
 * Permission enforcement: the spec gate and the .rulebook/ commit guard.
 *
 * Spec gate — on permission evaluations for `edit`/`bash`/`shell`, when the
 * most recent task has a spec.md that is not provably Approved (Draft, or
 * missing/malformed status), the action is denied unless every resource
 * provably resolves under the project's .rulebook/. `shell` is the action
 * name OpenCode v2.5.1 uses for command execution (resource = command
 * string, which never resolves under .rulebook/ → denied while armed);
 * `bash` is retained for version resilience. Docs and release gates stay
 * instruction-driven in v1.
 *
 * Commit guard — task-independent, checked before the spec gate so its
 * message wins: `bash`/`shell` commands invoking git add/commit/rm/stash
 * that reference a .rulebook path are denied (isRulebookCommitCommand —
 * token-based, no shell parsing, fail-closed). Task artifacts are local and
 * git-ignored; the guard is defense-in-depth, not the primary safeguard.
 *
 * Both denials are disabled by `enforce: false`.
 */

import { resolve, sep } from "node:path";
import { mostRecent, type TaskState } from "./state.ts";

export interface EnforcementContext {
  projectDir: string;
  enforce: boolean;
}

export interface EnforcementDecision {
  deny: boolean;
  message?: string;
}

const ENFORCED_ACTIONS = new Set(["edit", "bash", "shell"]);

/** Git subcommands that can move .rulebook/ content into git history. */
const COMMIT_SUBCOMMANDS = new Set(["add", "commit", "rm", "stash"]);

/** Flags whose following token is the flag's value, not a subcommand. */
const VALUE_FLAGS = new Set(["-c", "-C", "--git-dir", "--work-tree", "--namespace"]);

/**
 * True when a bash/shell command string invokes git add/commit/rm/stash and
 * references a .rulebook path. Token-based, no shell parsing: every `git`
 * token is examined, the first non-flag token after it is the subcommand
 * candidate (value-taking flags consume their value), and any token
 * containing `.rulebook` trips the guard. Fail-closed on ambiguity — e.g.
 * `.rulebook` mentioned inside a commit message also denies.
 */
export function isRulebookCommitCommand(command: string): boolean {
  const tokens = command.split(/\s+/).filter(Boolean);
  if (!tokens.some((t) => t.includes(".rulebook"))) return false;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== "git") continue;
    for (let j = i + 1; j < tokens.length; j++) {
      const token = tokens[j];
      if (token.startsWith("-")) {
        if (VALUE_FLAGS.has(token)) j++; // skip the flag's value
        continue;
      }
      if (COMMIT_SUBCOMMANDS.has(token)) return true;
      break; // the first non-flag token is the subcommand — stop here
    }
  }
  return false;
}

/** True when the resolved path lies strictly under <projectDir>/.rulebook/. */
function underRulebook(projectDir: string, resource: string): boolean {
  if (!resource) return false;
  const rulebookRoot = resolve(projectDir, ".rulebook") + sep;
  const resolved = resolve(projectDir, resource);
  return resolved.startsWith(rulebookRoot);
}

function denyMessage(task: TaskState): string {
  const detail =
    task.spec === "draft"
      ? "is in Draft"
      : "has no provable Approved status (missing or malformed Status: line)";
  return (
    `Rulebook spec gate — task "${task.slug}": spec.md ${detail}. ` +
    `Implementation must not begin before the human approves the spec. ` +
    `Stop this work and ask the human to review the spec; the Status: line flips ` +
    `to Approved (<date>) only on explicit approval. ` +
    `Writes under .rulebook/ (task artifacts) remain allowed.`
  );
}

function guardMessage(): string {
  return (
    `Rulebook guard — .rulebook/ task artifacts are local and git-ignored; ` +
    `they must never be committed. Use explicit pathspecs for files outside ` +
    `.rulebook/; if something was staged by mistake, unstage it with ` +
    `git restore --staged <paths>.`
  );
}

/**
 * Pure decision function. No-op when: enforcement is off, the action is not
 * edit/bash/shell, there are no tasks, or the most recent task's spec is
 * absent or provably Approved. Otherwise deny unless every resource resolves
 * under .rulebook/ (empty or unresolvable resources deny — fail closed).
 */
export function decideEnforcement(
  tasks: readonly TaskState[],
  evaluation: { action: string; resources: readonly string[] },
  context: EnforcementContext,
): EnforcementDecision {
  if (!context.enforce) return { deny: false };
  if (!ENFORCED_ACTIONS.has(evaluation.action)) return { deny: false };

  // .rulebook commit guard — task-independent, checked before the spec gate so
  // its message wins when both would fire. Only bash/shell carry commands;
  // edit resources are paths and are never denied by the guard.
  if (evaluation.action === "bash" || evaluation.action === "shell") {
    const resources = evaluation.resources ?? [];
    if (resources.some((r) => isRulebookCommitCommand(r))) {
      return { deny: true, message: guardMessage() };
    }
  }

  const task = mostRecent(tasks);
  if (!task) return { deny: false };
  if (task.spec !== "draft" && task.spec !== "unknown") return { deny: false };

  const resources = evaluation.resources ?? [];
  const allUnderRulebook =
    resources.length > 0 && resources.every((r) => underRulebook(context.projectDir, r));
  if (allUnderRulebook) return { deny: false };

  return { deny: true, message: denyMessage(task) };
}