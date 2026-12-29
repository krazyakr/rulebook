# Phase 3 — Specification

## Purpose

Turn the agreed design into a precise specification that an agent can implement without guessing. This is the primary human approval gate: implementation must not begin without an approved spec.

## Rules

- Read the task's architecture proposal (`.rulebook/<task-folder>/architecture.md`) — and the discovery brief behind it — before writing the spec. Never spec from conversation memory alone.
- Write the spec to `.rulebook/<task-folder>/spec.md`, in the same task subfolder. Never commit `.rulebook/`.
- A full spec covers all seven sections: Scope & non-goals, Behavior & user flows, Interfaces & API contracts, Acceptance criteria, Data model & storage, Error handling & edge cases, and Non-functional targets.
- Write acceptance criteria as numbered statements, each verifiable by a test. No vague criteria ("works correctly" is not a criterion).
- Start every spec with a status header: `Status: Draft`. Flip it to `Approved` with a date only when the human explicitly approves. Implementation must not begin while the status is Draft.
- If the human rejects or requests changes, revise per their feedback and re-present; the status stays Draft until approved.
- Any amendment to an approved spec requires explicit re-approval: flip the status back to Draft, get approval again, and only then continue implementation. Never patch an approved spec silently.
- Scale depth to task size: full-pipeline tasks get the complete spec; lightweight tasks get a simplified spec — Scope & Non-goals and Acceptance criteria only, in the same file.

## Checklist

- [ ] Read the task's architecture proposal and discovery brief
- [ ] Write the spec to `.rulebook/<task-folder>/spec.md`
- [ ] All seven sections present (or the simplified pair for lightweight tasks)
- [ ] Every acceptance criterion is a numbered, test-verifiable statement
- [ ] Status header starts as Draft
- [ ] Present the spec to the human and obtain explicit approval
- [ ] Flip the status to Approved with the date — only after approval
- [ ] No ambiguity left in the spec that implementation would have to guess at

## Output

An approved spec at `.rulebook/<task-folder>/spec.md` — the contract implementation builds against and testing verifies.

## Gate

This is the primary human approval gate: implementation must not begin without an approved spec. Approval is recorded in the spec's status header (`Draft` → `Approved`, with date). Any post-approval amendment returns the spec to Draft and requires re-approval. Projects may add further gates.

## Template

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

When the human approves, flip `Status: Draft` to `Status: Approved (<YYYY-MM-DD>)`. Lightweight tasks keep only **Scope & Non-Goals** and **Acceptance criteria**.
