---
name: run-tests
description: Run Phase 5 (Testing) for an implemented task. Use after implement-spec — verifies criterion and edge-case coverage, adds integration/E2E and NFR checks, and writes the test report to .rulebook/<task-folder>/testing.md.
---

# Run Tests

Execute Phase 5 of the rulebook in the target project. The authoritative rules live in
`docs/05-testing.md` within the rulebook — if this file and that
document ever disagree, the rulebook document wins.

## Steps

1. **Verify the input.** Phase 4 must be complete: code exists and the completion report is in
   `.rulebook/<task-folder>/implementation.md`. If it does not, run `implement-spec` first.
2. **Read the spec and the completion report.** Test against the approved spec — never from
   conversation memory alone.
3. **Verify coverage.** Every acceptance criterion has at least one passing test; every edge
   case in the spec's Error Handling & Edge Cases section is covered. Write any missing tests.
4. **Add integration/E2E tests** where components interact, following the architecture
   proposal's data flow — not just per-criterion units.
5. **Verify non-functional targets** with concrete checks designed per task (benchmarks, load
   tests, security checks as the targets require); record them in the report.
6. **Clean full-suite run** — fresh state, no stale artifacts — and record the results.
7. **Fix failures in place**, one commit per fix, Conventional Commits style. Never delete or
   skip a failing test to get green. Spec gaps go through the Phase 3 amendment + re-approval
   flow — never patch the spec silently.
8. **Write the test report** to `.rulebook/<task-folder>/testing.md` using the template below.
9. **Gate:** a green suite with full coverage flows to Phase 6 (Documentation). If failures,
   deviations, or spec gaps surfaced during testing — even if fixed — have the human review
   the report before documentation begins.

## Test report template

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
