/**
 * The /rulebook command: one command with status | tasks [slug] | next subcommands.
 *
 * Pure parsing and report selection live here; delivery goes through an
 * injected function so the logic is unit-testable and the OpenCode adapter
 * (registerRulebookCommand) stays thin.
 */

import { formatReport, scanTasks } from "./state.ts";
import type { Plugin } from "@opencode/plugin";

export const USAGE = [
  "Usage: /rulebook [status | tasks [slug] | next]",
  "",
  "  status   all tasks — furthest phase, gate states, next step (default)",
  "  tasks    list task slugs, or detail one: /rulebook tasks <slug>",
  "  next     prescribed next step for the most recent task",
].join("\n");

export type ParsedCommand =
  | { readonly kind: "run"; readonly sub: "status" | "tasks" | "next"; readonly slug?: string }
  | { readonly kind: "usage" };

/** Subcommand = first whitespace-delimited token (case-insensitive); default status. */
export function parseCommand(text: string): ParsedCommand {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { kind: "run", sub: "status" };
  const head = tokens[0].toLowerCase();
  if (head === "status") return { kind: "run", sub: "status" };
  if (head === "next") return { kind: "run", sub: "next" };
  if (head === "tasks") {
    return tokens[1] ? { kind: "run", sub: "tasks", slug: tokens[1] } : { kind: "run", sub: "tasks" };
  }
  return { kind: "usage" };
}

export interface CommandDeps {
  projectDir: string;
  deliver: (sessionID: string, text: string, delivery: string) => Promise<void>;
}

export interface RulebookCommand {
  name: string;
  description: string;
  execute: (input: {
    sessionID: string;
    prompt: { text?: string };
    delivery: string;
  }) => Promise<void>;
}

/** Builds the command against injected deps (project dir + delivery). */
export function buildRulebookCommand(deps: CommandDeps): RulebookCommand {
  return {
    name: "rulebook",
    description: "Rulebook pipeline: status, tasks, next",
    execute: async (input) => {
      const parsed = parseCommand(input.prompt?.text ?? "");
      let report: string;
      if (parsed.kind === "usage") {
        report = USAGE;
      } else {
        const tasks = scanTasks(deps.projectDir);
        if (parsed.sub === "next") {
          report = formatReport(tasks, { next: true });
        } else if (parsed.sub === "tasks") {
          report = parsed.slug
            ? formatReport(tasks, { slug: parsed.slug })
            : tasks.length === 0
              ? "No rulebook tasks found."
              : `Tasks: ${tasks.map((t) => t.slug).join(", ")}`;
        } else {
          report = formatReport(tasks);
        }
      }
      await deps.deliver(input.sessionID, report, input.delivery);
    },
  };
}

/** OpenCode adapter: registers the command, delivering via ctx.session.prompt. */
export async function registerRulebookCommand(ctx: Plugin.Context): Promise<void> {
  const command = buildRulebookCommand({
    projectDir: ctx.location.directory,
    deliver: async (sessionID, text, delivery) => {
      await ctx.session.prompt({
        sessionID,
        text,
        delivery: delivery === "steer" ? "steer" : "queue",
      });
    },
  });
  await ctx.command.transform((editor) => {
    editor.add({
      name: command.name,
      description: command.description,
      execute: command.execute,
    });
  });
}