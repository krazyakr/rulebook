---
name: write-spec
description: Run Phase 3 (Specification) for a task with an architecture proposal. Use after architecture and before implementation — turns .rulebook/<task-folder>/architecture.md into an approved spec at .rulebook/<task-folder>/spec.md.
---

# Write Spec

Execute Phase 3 of the rulebook in the target project. The authoritative rules live in
`docs/03-specification.md` within the rulebook — if this
file and that document ever disagree, the rulebook document wins.

## Steps

1. **Verify the input.** The architecture proposal must exist at
    `.rulebook/<task-folder>/architecture.md`. If it does not, run `run-discovery` and then
   `architecture-proposal` first.
2. **Read the proposal and the discovery brief behind it.** The spec must answer both —
   never spec from conversation memory alone.
3. **Write the spec** to `.rulebook/<task-folder>/spec.md` using the template below — all
   seven sections for full-pipeline tasks; Scope & Non-goals plus Acceptance criteria only
   for lightweight tasks. Start with `Status: Draft`.
4. **Acceptance criteria** are numbered statements, each verifiable by a test. No vague
   criteria.
5. **Present the spec to the human and obtain explicit approval.** Only then flip the status
   header to `Approved (<date>)`. Implementation must not begin while the status is Draft.
6. **Post-approval changes:** any amendment to an approved spec requires explicit
   re-approval — flip the status back to Draft, get approval, then continue. Never patch
   silently.
7. **Announce readiness for Phase 4** (Implementation) only once the status is Approved.

## Spec template

```markdown
# Spec — <task name>

Status: Draft · Date: <YYYY-MM-DD> · Task size: <full | simplified>
Sources: `.rulebook/<task-folder>/architecture.md`, `.rulebook/<task-folder>/discovery.md`

## Scope & Non-Goals

### In scope

- ...

### Out of scope

- ...

## Behavior & User Flows

- ...

## Interfaces & API Contracts

- ...

## Data Model & Storage

- ...

## Error Handling & Edge Cases

- ...

## Non-Functional Targets

- ...

## Acceptance Criteria

1. ...
2. ...
```
