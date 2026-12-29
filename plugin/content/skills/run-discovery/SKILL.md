---
name: run-discovery
description: Run Phase 1 (Discovery) for a new task in the target project. Use when starting a new task, feature, or change and no discovery brief exists yet — gathers requirements via batched questions and writes .rulebook/<task-folder>/discovery.md.
---

# Run Discovery

Execute Phase 1 of the rulebook in the target project. The authoritative rules live in
`docs/01-discovery.md` within the rulebook — if this file and
that document ever disagree, the rulebook document wins.

## Steps

1. **Intake.** Read the human's task prompt. Never begin design from the prompt alone.
2. **Examine the codebase.** Look for answers in the existing code before asking anything.
3. **Batch questions.** Collect all unknowns and ask them in one round — never one at a
   time. Repeat rounds until none remain.
4. **Record assumptions.** An assumption is only allowed when confirmed by the existing
   codebase; record each one with a reference to the code that confirms it
   (`path/to/file`).
5. **Create or reuse the task folder.** When resuming the same task, reuse its folder,
   including an unprefixed folder. For a new task, make
   `.rulebook/YYYY-MM-DDTHH-MM-SS-<task-slug>/` at the project root. Use the project
   environment's local time at creation, with two-digit month, day, 24-hour hour,
   minute, and second. Use a short kebab-case slug. Ensure `.rulebook/` exists and is listed
   in `.gitignore`. Create the final directory exclusively (for example, `mkdir` without
   `-p` on the task path). If the name already exists, preserve the existing folder and
   retry with a fresh local timestamp once it changes.
6. **Write the brief.** Fill in all four sections with the template below and save it to
   `.rulebook/<task-folder>/discovery.md`, where `<task-folder>` is the full directory name
   (e.g. `.rulebook/2026-12-29T16-25-26-user-auth/discovery.md`). Use the same folder in
   later phases.
7. **Verify completion.** Discovery is complete only when zero open questions remain — every
   row of the questions table carries a resolution. Then announce readiness for Phase 2
   (Architecture).

## Depth

Scale to task size: full-pipeline tasks get the complete brief; lightweight tasks get a quick
confirmation (the same questions answered, recorded more briefly).

## Brief template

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
