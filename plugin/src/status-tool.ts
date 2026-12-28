/**
 * The rulebook_status tool: agent-callable view of the same data the
 * /rulebook command reports. Pure factory; the OpenCode adapter in index.ts
 * registers it through ctx.tool.transform.
 */

import { formatReport, scanTasks } from "./state.ts";

export interface StatusToolDeps {
  projectDir: string;
}

export interface RulebookStatusTool {
  name: string;
  description: string;
  input: {
    type: "object";
    properties: { task: { type: "string" } };
    additionalProperties: false;
  };
  /** OpenCode validates input against `input` before calling; the param is typed unknown at the boundary. */
  execute: (input: unknown) => Promise<{ content: string }>;
}

export function buildRulebookStatusTool(deps: StatusToolDeps): RulebookStatusTool {
  return {
    name: "rulebook_status",
    description:
      "Report rulebook pipeline state for the project: tasks in .rulebook/ with " +
      "furthest phase, gate states, and the prescribed next step. Omit `task` for " +
      "all tasks; pass a task slug to scope the report to one task.",
    input: {
      type: "object",
      properties: { task: { type: "string" } },
      additionalProperties: false,
    },
    execute: async (raw: unknown) => {
      const input = raw as { task?: string } | undefined;
      const tasks = scanTasks(deps.projectDir);
      const slug = input?.task;
      return { content: formatReport(tasks, slug ? { slug } : {}) };
    },
  };
}