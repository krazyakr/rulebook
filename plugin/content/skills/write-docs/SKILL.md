---
name: write-docs
description: Run Phase 6 (Documentation) for a tested task. Use after run-tests — updates the project's docs to the shipped state and writes the review-gated report to .rulebook/<task-folder>/documentation.md.
---

# Write Docs

Execute Phase 6 of the rulebook in the target project. The authoritative rules live in
`docs/06-documentation.md` within the rulebook — if this
file and that document ever disagree, the rulebook document wins.

## Steps

1. **Verify the input.** Phase 5 must be complete: the test report exists at
   `.rulebook/<task-folder>/testing.md` and — if the exception gate fired — the human reviewed
   it. If it does not, run `run-tests` first.
2. **Read the spec, the test report, and the shipped code.** Document what exists — the
   shipped state, never the planned state, never conversation memory alone.
3. **Update the docs** — README, usage docs, developer docs, API reference (handwritten, or
   generated from Swagger/OpenAPI annotations where the stack uses them), changelog entries
   under an Unreleased section, and inline code docs where they aid maintenance. A doc that
   does not apply is skipped only with a reason recorded in the report.
4. **Write the report** to `.rulebook/<task-folder>/documentation.md` using the template below,
   starting with `Status: Pending`. Lightweight tasks: update only the docs the task touches —
   the gate applies either way.
5. **Present the docs to the human and obtain explicit approval.** Only then flip the status
   to `Reviewed (<date>)`. Deployment must not begin while the status is Pending.
6. **Announce readiness for Phase 7** (Deployment) only once the status is Reviewed.

## Report template

```markdown
# Documentation — <task name>

Status: Pending · Date: <YYYY-MM-DD> · Task size: <full | lightweight>
Sources: `.rulebook/<task-folder>/spec.md`, `.rulebook/<task-folder>/testing.md`

## Docs Updated

| Doc | Change |
|-----|--------|
| README | ... |

## Skipped

- <none | doc — reason>

## Changelog

- Unreleased: <entries drafted | "none — no user-visible changes">
```

When the human approves, flip `Status: Pending` to `Status: Reviewed (<YYYY-MM-DD>)`.
