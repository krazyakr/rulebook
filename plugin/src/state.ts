/**
 * State core: parses `.rulebook/<slug>/` artifacts into task state.
 *
 * The parser is the shared contract consumed by the /rulebook command, the
 * rulebook_status tool, and the enforcement hooks (see the approved spec,
 * .rulebook/opencode-plugin/spec.md). It reads the rulebook's existing
 * Status: line conventions — no new machine-readable format.
 */

import { readdirSync, readFileSync, statSync, type Dirent } from "node:fs";
import { join } from "node:path";

export type GateStatus = "absent" | "pending" | "approved" | "unknown";

export type SpecStatus = "absent" | "draft" | "approved" | "unknown";

/** implementation.md Status: parsing. Legacy artifacts without a Status line are complete. */
export type ImplStatus = "absent" | "in-progress" | "complete";

export interface TaskState {
  slug: string;
  /** Present primary artifact file names, in phase order. */
  artifacts: string[];
  /** 0–7: highest phase whose primary artifact exists. */
  furthestPhase: number;
  spec: SpecStatus;
  /** implementation.md lifecycle: absent / In progress / Complete (legacy = complete). */
  implementation: ImplStatus;
  docsGate: GateStatus;
  releaseGate: GateStatus;
  /** Max mtime across the task's artifacts (ms since epoch). */
  latestMtime: number;
}

/** Primary artifact per phase, in phase order (index 0 = phase 1). */
const PRIMARY_ARTIFACTS = [
  "discovery.md",
  "architecture.md",
  "spec.md",
  "implementation.md",
  "testing.md",
  "documentation.md",
  "deployment.md",
] as const;

export const PHASE_NAMES = [
  "not started",
  "discovery",
  "architecture",
  "specification",
  "implementation",
  "testing",
  "documentation",
  "deployment",
] as const;

/** A Status: line in an artifact's leading lines; returns the rest of the line. */
const STATUS_LINE = /^\s*Status:\s*(.+?)\s*$/;

function parseStatus(text: string): string | undefined {
  for (const line of text.split("\n").slice(0, 10)) {
    const match = STATUS_LINE.exec(line);
    if (match) return match[1];
  }
  return undefined;
}

/**
 * Reads an artifact's status text.
 * Returns null when the file is absent, undefined when present but carrying
 * no parseable Status: line, or the status text otherwise.
 */
function readStatus(taskDir: string, name: string): string | undefined | null {
  let text: string;
  try {
    text = readFileSync(join(taskDir, name), "utf8");
  } catch {
    return null;
  }
  return parseStatus(text);
}

function classifySpec(raw: string): SpecStatus {
  if (/^Draft\b/i.test(raw)) return "draft";
  if (/^Approved\b/i.test(raw)) return "approved";
  return "unknown";
}

function classifyImplementation(raw: string): ImplStatus {
  return /^In progress\b/i.test(raw) ? "in-progress" : "complete";
}

function classifyGate(raw: string, approvedWord: string): GateStatus {
  if (/^Pending\b/i.test(raw)) return "pending";
  if (new RegExp(`^${approvedWord}\\b`, "i").test(raw)) return "approved";
  return "unknown";
}

/**
 * Scans <projectDir>/.rulebook/ for task folders.
 * Returns [] when there is no .rulebook/ directory. Task folders without
 * any primary artifact are skipped (they are not tasks).
 */
export function scanTasks(projectDir: string): TaskState[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(join(projectDir, ".rulebook"), { withFileTypes: true });
  } catch {
    return [];
  }

  const tasks: TaskState[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const taskDir = join(projectDir, ".rulebook", entry.name);

    const artifacts: string[] = [];
    let furthestPhase = 0;
    let latestMtime = 0;
    for (let phase = 1; phase <= PRIMARY_ARTIFACTS.length; phase++) {
      const name = PRIMARY_ARTIFACTS[phase - 1];
      try {
        const stat = statSync(join(taskDir, name));
        if (!stat.isFile()) continue;
        artifacts.push(name);
        furthestPhase = phase;
        latestMtime = Math.max(latestMtime, stat.mtimeMs);
      } catch {
        // artifact absent — skip
      }
    }
    if (artifacts.length === 0) continue;

    const specRaw = readStatus(taskDir, "spec.md");
    const implRaw = readStatus(taskDir, "implementation.md");
    const docsRaw = readStatus(taskDir, "documentation.md");
    const releaseRaw = readStatus(taskDir, "deployment.md");

    tasks.push({
      slug: entry.name,
      artifacts,
      furthestPhase,
      spec: specRaw === null ? "absent" : specRaw === undefined ? "unknown" : classifySpec(specRaw),
      implementation:
        implRaw === null
          ? "absent"
          : implRaw === undefined
            ? "complete" // legacy artifacts predate the Status: line
            : classifyImplementation(implRaw),
      docsGate:
        docsRaw === null ? "absent" : docsRaw === undefined ? "unknown" : classifyGate(docsRaw, "Reviewed"),
      releaseGate:
        releaseRaw === null
          ? "absent"
          : releaseRaw === undefined
            ? "unknown"
            : classifyGate(releaseRaw, "Approved"),
      latestMtime,
    });
  }
  return tasks;
}

/** Most recent task: greatest latestMtime; ties broken by slug alphabetical order. */
export function mostRecent(tasks: readonly TaskState[]): TaskState | undefined {
  let best: TaskState | undefined;
  for (const t of tasks) {
    if (
      best === undefined ||
      t.latestMtime > best.latestMtime ||
      (t.latestMtime === best.latestMtime && t.slug.localeCompare(best.slug) < 0)
    ) {
      best = t;
    }
  }
  return best;
}

const SKILL_BY_PHASE = [
  null,
  "run-discovery",
  "architecture-proposal",
  "write-spec",
  "implement-spec",
  "run-tests",
  "write-docs",
  "deploy-release",
] as const;

/** The prescribed next step for a task: pending gates block, else next phase. */
export function nextStep(task: TaskState): string {
  if (task.furthestPhase >= 3 && (task.spec === "draft" || task.spec === "unknown")) {
    const detail =
      task.spec === "draft"
        ? "Status: Draft"
        : "no provable Approved status";
    return (
      `Spec gate — "${task.slug}": spec.md is ${detail}. Stop and ask the human to ` +
      `approve the spec; the Status: line flips to Approved (<date>) only on ` +
      `explicit approval. Implementation must not begin before that.`
    );
  }
  if (
    task.furthestPhase >= 4 &&
    task.implementation === "in-progress"
  ) {
    return (
      `Implementation in progress — "${task.slug}": implementation.md is Status: In progress. ` +
      `Continue phase 4 (skill: implement-spec) — append the completion report and flip the ` +
      `Status line to Complete (<date>) before phase 5.`
    );
  }
  if (task.furthestPhase >= 6 && task.docsGate === "pending") {
    return (
      `Docs gate — "${task.slug}": documentation.md is Pending review. Stop and ask ` +
      `the human to review the docs; the Status: line flips to Reviewed (<date>) only ` +
      `on explicit review. Deployment must not proceed before that.`
    );
  }
  if (task.furthestPhase >= 7) {
    if (task.releaseGate === "approved") {
      return `"${task.slug}" is complete — release approved, deployment shipped.`;
    }
    return (
      `Release gate — "${task.slug}": release approval is pending. The human approves ` +
      `in the pull request; deployment.md's Status: line flips to Approved (<date>) on ` +
      `explicit approval. Never merge or deploy on your own.`
    );
  }
  const next = task.furthestPhase + 1;
  return (
    `Next: phase ${next} — ${PHASE_NAMES[next]} (skill: ${SKILL_BY_PHASE[next]}). ` +
    `Read docs/${String(next).padStart(2, "0")}-${PHASE_NAMES[next]}.md first.`
  );
}

function describeSpec(spec: SpecStatus): string {
  switch (spec) {
    case "absent":
      return "no spec yet";
    case "draft":
      return "spec DRAFT (gate)";
    case "approved":
      return "spec approved";
    case "unknown":
      return "spec UNKNOWN (gate)";
  }
}

/**
 * Renders the report consumed by the /rulebook command and rulebook_status tool.
 * - default: all tasks with furthest phase, gates, and next step
 * - { slug }: one task's detail; unknown slug → not-found + known slugs
 * - { next }: the prescribed next step for the most recent task
 */
export function formatReport(
  tasks: TaskState[],
  opts: { slug?: string; next?: boolean } = {},
): string {
  if (opts.next) {
    const task = mostRecent(tasks);
    if (!task) {
      return "No rulebook tasks found — start Phase 1 (discovery) for your first task.";
    }
    return `Next step for ${task.slug}:\n${nextStep(task)}`;
  }

  if (opts.slug) {
    const task = tasks.find((t) => t.slug === opts.slug);
    if (!task) {
      const known = tasks.map((t) => t.slug).join(", ") || "(none)";
      return `"${opts.slug}" not found. Known tasks: ${known}`;
    }
    return [
      `Task: ${task.slug}`,
      `furthest phase: ${task.furthestPhase}/7 (${PHASE_NAMES[task.furthestPhase]})`,
      `artifacts: ${task.artifacts.join(", ")}`,
      `spec: ${describeSpec(task.spec)} · docs gate: ${task.docsGate} · release gate: ${task.releaseGate}`,
      nextStep(task),
    ].join("\n");
  }

  if (tasks.length === 0) {
    return "No rulebook tasks found in .rulebook/ — start one with the run-discovery skill.";
  }
  const lines = [`Rulebook status — ${tasks.length} task(s):`];
  for (const t of tasks) {
    lines.push(
      `${t.slug} — phase: ${t.furthestPhase} (${PHASE_NAMES[t.furthestPhase]}) · ` +
        `${describeSpec(t.spec)} · docs gate: ${t.docsGate} · release gate: ${t.releaseGate}`,
    );
    lines.push(`  ${nextStep(t)}`);
  }
  return lines.join("\n");
}