---
name: implement-spec
description: Run Phase 4 (Implementation) for an approved spec. Use after write-spec approval — builds the code test-first (TDD) in the project's existing conventions (greenfield: controller + service with DTOs and entities), one commit per acceptance criterion, with a plan and completion report in .rulebook/<task-folder>/.
---

# Implement Spec

Execute Phase 4 of the rulebook in the target project. The authoritative rules live in
`docs/04-implementation.md` within the rulebook — if this
file and that document ever disagree, the rulebook document wins.

## Steps

1. **Verify the input.** The spec must exist at `.rulebook/<task-folder>/spec.md` with
   `Status: Approved`. If it does not, run `run-discovery`, `architecture-proposal`, and
   `write-spec` first.
2. **Read the spec and the architecture proposal.** Build exactly what the approved spec
   defines — nothing more, nothing less.
3. **Study the project's existing architecture and code conventions.** Examine the repo —
   directory layout, layering, naming, formatting/lint configuration, test patterns — and
   conform to them, unless the approved architecture proposal or spec explicitly directs
   otherwise; record what you observed, with file references, in the plan. Greenfield project
   with no conventions? Use the rulebook default: modules using a controller + service
   architecture with DTOs and entities — controllers thin, business logic in services, DTOs
   at the boundaries, entities as domain/persistence models. Need to introduce a new
   architecture or code convention that the proposal, the spec, and the default do not cover?
   Stop and propose it to the human — rationale and alternatives — and implement only after
   explicit approval. Never introduce a new pattern unilaterally.
4. **Write the plan** to `.rulebook/<task-folder>/implementation.md` before coding:
   per-criterion approach, files to touch, test framework, conventions observed, order of work.
5. **TDD — always.** For each acceptance criterion: write the failing test, implement until
   it passes, then refactor. Never write implementation code without a failing test.
6. **No test infrastructure?** Pick the ecosystem-standard framework for the stack, record
   the choice in the plan, and proceed.
7. **One commit per criterion.** Conventional Commits style with a criterion reference
   (e.g. `feat: add rate limiter (criterion 3)`). Follow the repo's existing conventions
   where they exist.
8. **Blockers:** a spec gap goes through the Phase 3 amendment + re-approval flow; anything
   else stops and asks the human. Never guess. Deviations from the spec are flagged before
   acceptance — never silently accepted.
9. **Out-of-scope findings:** never touch them; record in
   `.rulebook/<task-folder>/findings.md` and report to the human.
10. **Append the completion report** to `implementation.md` (criterion → test results,
   commits, deviations, findings, build status), then announce readiness for Phase 5
   (Testing).

## Plan & report template

```markdown
# Implementation — <task name>

Date: <YYYY-MM-DD> · Spec: `.rulebook/<task-folder>/spec.md` (Approved <date>)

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
