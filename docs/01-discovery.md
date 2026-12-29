# Phase 1 — Discovery

## Purpose

Gather requirements, constraints, and context before any design work begins. Discovery always runs; its depth scales with the size of the task.

## Rules

- Start from the human's task prompt — never begin design from the prompt alone.
- Examine the existing codebase before asking questions the code can answer.
- Collect unknowns and ask them in batched rounds — never ask one question at a time.
- Never assume anything not confirmed by the existing codebase. Record codebase-confirmed inferences with a reference to the code that confirms them.
- Discovery is not complete until zero open questions remain.
- For a new task, create `.rulebook/YYYY-MM-DDTHH-MM-SS-<task-slug>/` at the project root. Take the project environment's local time at creation, with two-digit month, day, 24-hour hour, minute, and second. Use a short kebab-case slug, such as `user-auth`.
- When resuming the same task, reuse its folder, including an unprefixed folder. For a distinct task, create the final directory exclusively (for example, `mkdir` without `-p` on the task path). If the name already exists, preserve the existing folder and retry with a fresh local timestamp once it changes.
- Write the brief to `.rulebook/<task-folder>/discovery.md`, where `<task-folder>` is the full directory name. For example, at local time `2026-12-29 16:25:26`, write `.rulebook/2026-12-29T16-25-26-user-auth/discovery.md`. Use that same folder in all later phases. Never commit `.rulebook/` — add it to `.gitignore` if it is not already ignored.
- The brief must cover functional requirements, non-functional requirements, existing context, and open questions & assumptions.

## Checklist

- [ ] Read the task prompt and list the gaps
- [ ] Examine the existing codebase for answers
- [ ] Ask remaining unknowns in batched rounds until none remain
- [ ] Record codebase-confirmed assumptions with code references
- [ ] Create the timestamped task folder or reuse the same task's existing folder, and write the brief there with all four sections filled
- [ ] Ensure `.rulebook/` is listed in `.gitignore`
- [ ] Confirm zero open questions before declaring discovery complete

## Output

A discovery brief at `.rulebook/<task-folder>/discovery.md` with zero open questions — enough for the architecture phase to begin.

## Gate

No human approval: the brief flows directly into architecture. Human approval happens at the spec gate.

Depth scales with task size:

- **Full pipeline** — full brief covering all four sections.
- **Lightweight tasks** — a quick confirmation instead of a full brief (same questions answered, recorded more briefly).

## Template

```markdown
# Discovery Brief — <task name>

Date: <YYYY-MM-DD> · Task size: <full | lightweight>

## Functional Requirements

- ...

## Non-functional Requirements

- ...

## Existing Context

- ...

## Open Questions & Assumptions

| Question | Resolution | Confirmed by |
|----------|------------|--------------|
| ...      | ...        | human / codebase (`path/to/file`) |
```

Every row in the final table must carry a resolution — an empty resolution is an open question, and discovery is not complete while any remain.
