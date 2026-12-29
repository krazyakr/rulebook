/**
 * Skill registration: the seven pipeline skills from the bundled content,
 * deduplicated against skills OpenCode already discovered (e.g. via the
 * install.sh wiring, which symlinks .opencode/skills → rulebook/skills).
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Plugin, Skill } from "@opencode/plugin";

export interface SkillRegistration {
  id: string;
  name: string;
  description: string;
  content: string;
  path: string;
}

interface Frontmatter {
  name?: string;
  description?: string;
}

/** Parses the simple single-line key: value frontmatter of a SKILL.md. */
export function parseFrontmatter(text: string): Frontmatter {
  if (!text.startsWith("---")) return {};
  const end = text.indexOf("\n---", 3);
  if (end === -1) return {};
  const out: Frontmatter = {};
  for (const line of text.slice(4, end).split("\n")) {
    const match = /^([A-Za-z_-]+):\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1];
    const value = match[2].trim();
    if (key === "name") out.name = value;
    if (key === "description") out.description = value;
  }
  return out;
}

/**
 * Builds one registration per skill directory under <contentDir>/skills/.
 * Returns [] when the content directory is missing (degrades, never throws).
 */
export function buildSkillRegistrations(contentDir: string): SkillRegistration[] {
  const skillsDir = join(contentDir, "skills");
  let entries: string[];
  try {
    entries = readdirSync(skillsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
  } catch {
    return [];
  }
  const registrations: SkillRegistration[] = [];
  for (const id of entries.sort()) {
    const path = join(skillsDir, id, "SKILL.md");
    let content: string;
    try {
      content = readFileSync(path, "utf8");
      statSync(path); // exists & readable
    } catch {
      continue; // malformed skill directories are skipped
    }
    const fm = parseFrontmatter(content);
    registrations.push({
      id,
      name: fm.name || id,
      description: fm.description ?? "",
      content,
      path,
    });
  }
  return registrations;
}

/**
 * Dedup rule (approved spec): skip a registration when the discovered skill
 * list already contains the same id OR the same name.
 */
export function dedupAgainst<T extends { id: string; name: string }>(
  discovered: readonly { id: string; name: string }[],
  registrations: readonly T[],
): T[] {
  const takenIds = new Set(discovered.map((d) => d.id));
  const takenNames = new Set(discovered.map((d) => d.name));
  return registrations.filter((r) => !takenIds.has(r.id) && !takenNames.has(r.name));
}

/** OpenCode adapter: registers the bundled skills, deduplicated. */
export async function registerSkills(
  ctx: Plugin.Context,
  contentDir: string,
): Promise<void> {
  const registrations = buildSkillRegistrations(contentDir);
  if (registrations.length === 0) {
    // A missing or skill-free content directory (e.g. a bare checkout where
    // content/ was never generated) degrades silently otherwise — warn so the
    // degraded state is discoverable. Never throws (spec: error handling).
    console.error(
      `[rulebook] no skills found in ${contentDir} — run plugin/sync-content.sh to generate the plugin content`,
    );
    return;
  }
  await ctx.skill.transform((editor) => {
    const discovered = editor.list();
    for (const r of dedupAgainst(discovered, registrations)) {
      editor.add({
        id: r.id as Skill.ID,
        name: r.name as Skill.Name,
        description: r.description,
        path: r.path as Skill.Info["path"],
        content: r.content,
      });
    }
  });
}