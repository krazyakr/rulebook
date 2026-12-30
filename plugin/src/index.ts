/**
 * opencode-rulebook — the seven-phase rulebook pipeline as an OpenCode plugin.
 *
 * Registers (per the approved spec, .rulebook/opencode-plugin/spec.md):
 * - the 7 pipeline skills from bundled content, deduplicated against discovered skills
 * - pipeline instructions injected into model calls (only in rulebook-detected projects)
 * - the /rulebook command (status | tasks [slug] | next)
 * - the rulebook_status agent tool
 * - the bundled phase docs as a local reference
 * - spec-gate enforcement via the permission hook (opt out with enforce: false)
 *
 * Every registration is guarded: a failure is logged and skipped, never thrown
 * out of setup (spec: error handling).
 */

import { Plugin } from "@opencode/plugin";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { scanTasks } from "./state.ts";
import { registerSkills } from "./skills.ts";
import { registerRulebookCommand } from "./commands.ts";
import { buildRulebookStatusTool } from "./status-tool.ts";
import { detectRulebook, buildInstructionText } from "./instructions.ts";
import { decideEnforcement } from "./enforce.ts";

const CONTENT_DIR = join(fileURLToPath(import.meta.url), "..", "..", "content");

export default Plugin.define({
  id: "rulebook",
  async setup(ctx) {
    const projectDir = ctx.location.directory;
    const enforce = ctx.options?.enforce !== false;
    // Content directory: the optional contentDir plugin option (development/
    // test override) wins over the bundled <plugin>/content. Only a non-empty
    // string is honored; anything else falls back defensively.
    const optionContentDir = ctx.options?.contentDir;
    const contentDir =
      typeof optionContentDir === "string" && optionContentDir.length > 0
        ? optionContentDir
        : CONTENT_DIR;

    const guarded = async (
      label: string,
      fn: () => Promise<void> | void,
    ): Promise<void> => {
      try {
        await fn();
      } catch (err) {
        console.error(`[rulebook] ${label} failed:`, err);
      }
    };

    await guarded("skills", () => registerSkills(ctx, contentDir));

    await guarded("command", () => registerRulebookCommand(ctx));

    await guarded("tool", async () => {
      const tool = buildRulebookStatusTool({ projectDir });
      await ctx.tool.transform((editor) => {
        editor.add(tool);
      });
    });

    await guarded("reference", async () => {
      await ctx.reference.transform((editor) => {
        const add = editor.add;
        type Source = Parameters<typeof add>[1];
        editor.add("rulebook", { type: "local", path: contentDir } as Source);
      });
    });

    // Detection is evaluated once at setup and cached — no filesystem work
    // inside the per-call context hook (approved architecture).
    if (detectRulebook(projectDir)) {
      const text = buildInstructionText();
      await guarded("context hook", async () => {
        await ctx.session.hook("context", (input) => {
          input.system.push({ type: "text", text });
        });
      });
    }

    if (enforce) {
      await guarded("permission hook", async () => {
        await ctx.permission.hook("evaluate", (input) => {
          try {
            const tasks = scanTasks(projectDir);
            const decision = decideEnforcement(
              tasks,
              { action: input.action, resources: input.resources },
              { projectDir, enforce: true },
            );
            if (decision.deny) {
              input.effect = "deny";
              input.message = decision.message;
            }
          } catch (err) {
            // A failing check must not crash the hook; leave the evaluation
            // untouched rather than guessing.
            console.error("[rulebook] enforcement check failed:", err);
          }
        });
      });
    }
  },
});