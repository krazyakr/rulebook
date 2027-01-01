# Phase 4 — Implementation

## Purpose

Build exactly what the approved spec defines — nothing more, nothing less — using test-driven development.

## Rules

- Start only from an **approved** spec (`.rulebook/<task-folder>/spec.md` with `Status: Approved`). Verify the status header before writing any code.
- Read the spec's acceptance criteria and the architecture proposal before coding. Never build from conversation memory alone.
- **Follow the project's existing architecture and code conventions.** Before writing code, study the repo — directory layout, layering, naming, formatting/lint configuration, test patterns — and conform to them, unless the approved architecture proposal or spec explicitly directs otherwise. Record the conventions observed, with file references, in the implementation plan.
- **Greenfield default:** when the project has no established architecture or conventions (a project being started), structure the code as modules using a controller + service architecture with DTOs and entities: controllers handle requests and stay thin, services hold the business logic, DTOs cross the boundaries, entities are the domain/persistence models.
- **New architecture or conventions require prior approval.** If the task calls for an architecture or code convention the project does not already have — and neither the approved architecture proposal, the spec, nor the greenfield default covers it — stop and propose it to the human, rationale and alternatives included, and implement only after explicit approval. Never introduce a new pattern unilaterally.
- Write a short implementation plan to `.rulebook/<task-folder>/implementation.md` before coding: per-criterion approach, files to touch, test framework, conventions observed, and order of work.
- Resuming an interrupted implementation: read `implementation.md`'s plan, reconcile it against `git log` (commit messages reference criteria), and continue from the first incomplete criterion. Git history is the authoritative progress record — never rely on conversation memory for what is done.
- **Always follow TDD**: for each acceptance criterion, write the failing test first, implement until it passes, then refactor. Never write implementation code without a failing test.
- If the repo has no test infrastructure, pick the ecosystem-standard framework for the stack, record the choice in the implementation plan, and proceed.
- Make one git commit per implemented acceptance criterion. The failing test and its implementation go in the same commit — test-first order applies to the work, not to commit boundaries; every commit leaves the test suite green. Message: Conventional Commits style with a criterion reference (e.g. `feat: add rate limiter (criterion 3)`). Follow the repo's existing commit and branch conventions where they exist.
- Verification-only criteria (no code change — e.g. 'the suite passes unmodified', 'docs describe the behavior'): no commit required; record the verification evidence (suite run, grep contract) in the completion report. If a new test is added to verify the criterion, it is one `test:` commit.
- Blockers: a gap in the spec goes through the Phase 3 amendment + re-approval flow; environment or other issues stop and ask the human. Never guess.
- Deviations from the spec are flagged to the human before acceptance — never silently accepted.
- Out-of-scope findings (bugs, tech debt, improvements): never touch them; record them in `.rulebook/<task-folder>/findings.md` and report to the human.
- Append a completion report to `.rulebook/<task-folder>/implementation.md` when done: per-criterion status with test results, deviations and their resolutions, findings, and build status.
- Set `Status: In progress` in the `implementation.md` header when the plan is written; when the completion report is appended, flip it to `Status: Complete (<date>)`. The pipeline's status tooling reads this line — Phase 5 is not announced until it flips.
- Never commit `.rulebook/`.

## Checklist

- [ ] Spec status is Approved — verified before coding
- [ ] Existing architecture and code conventions studied and recorded in the plan, with file references
- [ ] Greenfield: code follows the controller + service default with DTOs and entities
- [ ] New architecture or convention: proposed to the human and approved before implementation
- [ ] Implementation plan written to `.rulebook/<task-folder>/implementation.md`
- [ ] Test infrastructure exists, or the framework was chosen and recorded in the plan
- [ ] TDD cycle followed for every acceptance criterion: failing test → implement → refactor
- [ ] One commit per criterion — failing test bundled, suite green at every commit, Conventional style with criterion reference
- [ ] All deviations flagged to the human and resolved
- [ ] Out-of-scope findings recorded in `findings.md` and reported
- [ ] Completion report appended: criterion → test results, commits, build status
- [ ] `implementation.md` header: `Status: In progress` at plan time, flipped to `Status: Complete (<date>)` with the completion report

## Output

Working code implementing every acceptance criterion of the approved spec, built test-first with one commit per criterion, plus the plan and completion report in `.rulebook/<task-folder>/implementation.md`, its header flipped to `Status: Complete (<date>)`.

## Gate

Defined per project — but three points are fixed by the rulebook: implementation never starts on an unapproved spec, no deviation is silently accepted, and no new architecture or code convention is implemented without the human's prior approval. When to consult the human mid-implementation (e.g. scope changes) is a per-project decision.

## Template

```markdown
# Implementation — <task name>

Status: In progress · Date: <YYYY-MM-DD> · Spec: `.rulebook/<task-folder>/spec.md` (Approved <date>)

## Plan

Test framework: <framework, or "existing (<name>)">
Conventions: <existing — <where, e.g. src/api/, .eslintrc> | greenfield default (controller + service, DTOs + entities) | new — <proposal>, approved <date>>

| Criterion | Approach | Files |
|-----------|----------|-------|
| 1. ...    | ...      | ...   |

Order of work: ...

## Completion Report

| Criterion | Test | Commit | Status |
|-----------|------|--------|--------|
| 1. ...    | pass | `feat: ... (criterion 1)` | done |

Deviations: <none | list + human resolution>
Findings: <none | see findings.md>
Build: <pass/fail + how verified>
```
