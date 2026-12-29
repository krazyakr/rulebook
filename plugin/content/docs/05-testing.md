# Phase 5 — Testing

## Purpose

Verify that the implementation satisfies the specification: confirm every acceptance criterion and edge case is tested, verify the spec's non-functional targets, and produce the evidence record for the phase.

## Rules

- Start only when Phase 4 is complete: the implementation exists and the completion report in `.rulebook/<task-folder>/implementation.md` is written. Verify before testing.
- Read the approved spec and the implementation's completion report before testing. Never test from conversation memory alone.
- Verify coverage: every acceptance criterion has at least one passing test, and every edge case listed in the spec's Error Handling & Edge Cases section is covered. Write any missing tests.
- Add integration/E2E tests where components interact: test the boundaries named in the architecture proposal's data flow, not just per-criterion units.
- Verify the spec's Non-Functional Targets with concrete checks (benchmarks, load tests, security checks as the targets require); design the checks per task and record them in the test report.
- Run the full suite from a clean state — fresh build, no stale artifacts — and record the results as the phase's evidence.
- Failing tests: fix in place. One commit per fix, Conventional Commits style, following the repo's existing conventions. Never delete or skip a failing test to get green.
- Spec gaps found during testing (missing edge cases, unclear behavior, untestable criteria) go through the Phase 3 amendment + re-approval flow. Never patch the spec silently.
- Write the test report to `.rulebook/<task-folder>/testing.md`: per-criterion results, integration tests, NFR checks and how to run them, clean-run results, and failures found with their fixes.
- Never commit `.rulebook/`.

## Checklist

- [ ] Phase 4 complete — implementation and completion report exist
- [ ] Approved spec and completion report read
- [ ] Every acceptance criterion has at least one passing test
- [ ] Every edge case listed in the spec is covered by a test
- [ ] Integration/E2E tests added where components interact
- [ ] Non-functional targets verified with concrete checks, recorded
- [ ] Full suite run from a clean state — results recorded
- [ ] All failures fixed in place (one commit per fix) or routed to the amendment flow
- [ ] Test report written to `.rulebook/<task-folder>/testing.md`

## Output

A test report at `.rulebook/<task-folder>/testing.md` demonstrating that the implementation meets every acceptance criterion and edge case of the approved spec, plus the integration and NFR checks that back it up.

## Gate

Review on exceptions: a green suite with full criterion and edge-case coverage flows into documentation with no approval. If failures, deviations, or spec gaps surfaced during testing — even if they were fixed — the human reviews the test report before documentation begins.

## Template

```markdown
# Test Report — <task name>

Date: <YYYY-MM-DD> · Spec: `.rulebook/<task-folder>/spec.md` (Approved <date>)

## Coverage

| Criterion | Test | Result |
|-----------|------|--------|
| 1. ...    | ...  | pass   |

Edge cases covered: <list | "all spec edge cases">

## Integration Tests

- ...

## Non-Functional Checks

| Target | Check | Result |
|--------|-------|--------|
| ...    | ...   | pass   |

## Clean Run

Command: `<how to run the full suite>`
Result: <pass/fail summary>

## Failures & Fixes

- <none | test → fix → commit>

Spec gaps: <none | routed to amendment flow>
```
