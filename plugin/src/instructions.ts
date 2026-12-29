/**
 * Detection-gated instruction injection.
 *
 * detectRulebook runs once at setup and is cached (approved architecture: no
 * filesystem work inside the per-call context hook). buildInstructionText is
 * the injected contract: ≤ 40 lines covering the phases, autonomy, gates,
 * non-negotiables, and pointers to skills and the rulebook reference.
 */

import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** True when any rulebook marker is present: .rulebook/, rulebook/INDEX.md, or the AGENTS.md marker. */
export function detectRulebook(dir: string): boolean {
  try {
    const rulebookDir = statSync(join(dir, ".rulebook"), { throwIfNoEntry: false });
    if (rulebookDir?.isDirectory()) return true;
    const index = statSync(join(dir, "rulebook", "INDEX.md"), { throwIfNoEntry: false });
    if (index?.isFile()) return true;
    const agents = statSync(join(dir, "AGENTS.md"), { throwIfNoEntry: false });
    if (agents?.isFile()) {
      const text = readFileSync(join(dir, "AGENTS.md"), "utf8");
      if (text.includes("<!-- rulebook -->")) return true;
    }
    return false;
  } catch {
    return false;
  }
}

const INSTRUCTION_TEXT = [
  "The rulebook governs this project: a seven-phase AI-assisted development",
  "pipeline with human approval gates. Work the phases in order.",
  "",
  "Phases: 1 Discovery → 2 Architecture → 3 Specification → 4 Implementation →",
  "5 Testing → 6 Documentation → 7 Deployment.",
  "",
  "Each phase has a skill: run-discovery, architecture-proposal, write-spec,",
  "implement-spec, run-tests, write-docs, deploy-release. The phase doc is the",
  "authority for its rules; the skill holds the executable steps. Phase docs are",
  "available through the rulebook reference (01-discovery.md … 07-deployment.md).",
  "",
  "Task artifacts go in .rulebook/<task-folder>/ at the project root, never committed.",
  "New folders use .rulebook/YYYY-MM-DDTHH-MM-SS-<task-slug>/ with local creation",
  "time and a short kebab-case slug. Reuse existing task folders as named.",
  "",
  "Phases 1, 2, 4, 5, 6 and 7 run autonomously up to their gates; Phase 3 ends",
  "at spec approval. Three human gates — never fabricate, assume, or infer an",
  "approval:",
  "- Spec gate: implementation starts only from a spec with Status: Approved.",
  "- Docs gate: deployment waits for the human's documentation review.",
  "- Release gate: merge/deploy waits for release approval, given in the PR.",
  "",
  "Non-negotiables:",
  "- Never build from conversation memory — read the spec and the phase doc first.",
  "- Never commit .rulebook/.",
  "- Never skip a gate; when unsure, stop and ask.",
  "",
  "Check pipeline state any time: /rulebook status, /rulebook next, or the",
  "rulebook_status tool.",
].join("\n");

/** The pipeline contract injected into model calls in rulebook-detected projects. */
export function buildInstructionText(): string {
  return INSTRUCTION_TEXT;
}
