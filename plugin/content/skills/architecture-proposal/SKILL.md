---
name: architecture-proposal
description: Run Phase 2 (Architecture) for a task with a completed discovery brief. Use after discovery and before specification — turns .rulebook/<task-folder>/discovery.md into an architecture proposal at .rulebook/<task-folder>/architecture.md.
---

# Architecture Proposal

Execute Phase 2 of the rulebook in the target project. The authoritative rules live in
`docs/02-architecture.md` within the rulebook — if this file
and that document ever disagree, the rulebook document wins.

## Steps

1. **Verify the input.** A discovery brief must exist at `.rulebook/<task-folder>/discovery.md`
   with zero open questions. If it does not, run the `run-discovery` skill first.
2. **Read the brief.** The proposal must answer the brief — never design from conversation
   memory alone.
3. **Examine the codebase.** Ground every integration claim in files you actually read; the
   design must work with the code that exists.
4. **Write the proposal** to `.rulebook/<task-folder>/architecture.md` using the template
   below — all ten sections for full-pipeline tasks, a one-paragraph summary for lightweight
   tasks.
5. **Record decisions** in the single "Decisions & trade-offs" section: the decision, the
   alternatives considered, why it was chosen, and the trade-off accepted. Never create
   separate ADR files.
6. **Diagrams.** Include mermaid diagrams when the system is non-trivial (more than a couple
   of components, or non-trivial data flow); prose otherwise.
7. **Conflicts.** If the architecture cannot satisfy the brief's requirements, stop and ask
   the human — never rework the design or rewrite the brief silently.
8. **No gate.** Once written, proceed to specification — the human approves the spec, not
   the proposal. Announce readiness for Phase 3.

## Proposal template

````markdown
# Architecture Proposal — <task name>

Date: <YYYY-MM-DD> · Task size: <full | lightweight> · Source brief: `.rulebook/<task-folder>/discovery.md`

## Components & Responsibilities

- ...

## Data Flow

...

## Decisions & Trade-offs

| Decision | Alternatives considered | Why chosen | Trade-off accepted |
|----------|-------------------------|------------|--------------------|
| ...      | ...                     | ...        | ...                |

## Technology Choices

- ...

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| ...  | ...        |

## Integration with Existing Code

- ...

## Diagrams

```mermaid
...
```

## Security Impacts

- ...

## Performance Impacts

- ...

## Deployment Impacts

- ...
````
