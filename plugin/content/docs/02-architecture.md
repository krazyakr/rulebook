# Phase 2 — Architecture

## Purpose

Propose a system design that satisfies the requirements gathered in discovery. The input is the task's discovery brief; the output is the agreed design the specification phase consumes.

## Rules

- Read the task's discovery brief (`.rulebook/<task-folder>/discovery.md`) before proposing — never design from the conversation alone.
- Write the proposal to `.rulebook/<task-folder>/architecture.md`, in the same task subfolder as the brief. Never commit `.rulebook/`.
- A full proposal covers all ten sections: Components & responsibilities, Data flow, Decisions & trade-offs, Technology choices, Risks & mitigations, Integration with existing code, Diagrams, Security impacts, Performance impacts, and Deployment impacts.
- Record each key decision in the single "Decisions & trade-offs" section — the decision, the alternatives considered, why it was chosen, and the trade-off accepted. Never create separate ADR files.
- Include mermaid diagrams when the system is non-trivial (more than a couple of components, or non-trivial data flow); prose is fine otherwise.
- Address security, performance, and deployment impacts explicitly — write "none" with a reason rather than leaving a section empty.
- If the architecture cannot satisfy the discovery requirements (impossible, or would need a scope change): stop and ask the human. The human decides whether to adjust requirements, adjust the design, or expand scope. Never rework the design or rewrite the brief silently.
- Scale depth to task size: full-pipeline tasks get the complete proposal; lightweight tasks get a one-paragraph summary in the same file.

## Checklist

- [ ] Read the task's discovery brief
- [ ] Examine the existing codebase the design must integrate with
- [ ] Write the proposal to `.rulebook/<task-folder>/architecture.md`
- [ ] All ten sections present (or the one-paragraph summary for lightweight tasks)
- [ ] Every key decision lists alternatives and trade-offs
- [ ] Mermaid diagrams included when the system is non-trivial
- [ ] Security, performance, and deployment impacts addressed
- [ ] No unresolved conflicts — any conflict was put to the human and their decision recorded
- [ ] Ready to proceed to specification

## Output

An architecture proposal at `.rulebook/<task-folder>/architecture.md` — the design the specification phase consumes.

## Gate

No human approval: the proposal flows directly into the specification. Human approval happens at the spec gate.

## Template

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

Lightweight tasks: replace all sections with a single paragraph capturing the design, the key decisions, and the impacts — same file, same name.
