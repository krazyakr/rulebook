/**
 * Spec-gate enforcement (v1 scope, per the approved spec + Amendment 1).
 *
 * On permission evaluations for `edit`/`bash`/`shell`, when the most recent
 * task has a spec.md that is not provably Approved (Draft, or missing/
 * malformed status), the action is denied unless every resource provably
 * resolves under the project's .rulebook/. `shell` is the action name
 * OpenCode v2.5.1 uses for command execution (resource = command string,
 * which never resolves under .rulebook/ → denied while armed); `bash` is
 * retained for version resilience. Docs and release gates stay
 * instruction-driven in v1.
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

  const task = mostRecent(tasks);
  if (!task) return { deny: false };
  if (task.spec !== "draft" && task.spec !== "unknown") return { deny: false };

  const resources = evaluation.resources ?? [];
  const allUnderRulebook =
    resources.length > 0 && resources.every((r) => underRulebook(context.projectDir, r));
  if (allUnderRulebook) return { deny: false };

  return { deny: true, message: denyMessage(task) };
}