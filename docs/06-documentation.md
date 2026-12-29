# Phase 6 — Documentation

## Purpose

Document what was built and how to use, operate, and maintain it — reflecting the shipped state, not the planned state.

## Rules

- Start only when Phase 5 is complete: the test report exists at `.rulebook/<task-folder>/testing.md` and — if the exception gate fired — the human has reviewed it. Verify before documenting.
- Read the approved spec, the test report, and the shipped code before writing. Document what exists — never the planned state, never conversation memory alone.
- Ensure each of these exists and is updated for the shipped state:
  - **README** — overview and navigation
  - **Usage docs** — how to install, use, and operate
  - **Developer docs** — how to maintain, contribute, and run
  - **API reference** — handwritten, or generated from Swagger/OpenAPI annotations where the stack uses them
  - **Changelog** — entries drafted under an Unreleased section; Phase 7 cuts the release
  - **Inline code docs** — docstrings/comments where they aid maintenance
- A doc that does not apply to the project is skipped only with a reason recorded in the documentation report — never silently omitted.
- Edit the project's committed docs directly; they are the deliverable. Write a documentation report to `.rulebook/<task-folder>/documentation.md`. Never commit `.rulebook/`.
- Start the report with `Status: Pending`. Flip it to `Reviewed (<date>)` only when the human explicitly approves the docs. Deployment must not begin while the status is Pending.
- If the human requests changes, revise per their feedback and re-present; the status stays Pending until approved.
- Scale depth to task size: full tasks get the complete docs pass; lightweight tasks update only the docs the task touches — the review gate applies either way.

## Checklist

- [ ] Phase 5 complete — test report exists (exception review done, if it fired)
- [ ] Approved spec, test report, and shipped code read
- [ ] README updated to the shipped state
- [ ] Usage docs updated (or skip reason recorded)
- [ ] Developer docs updated (or skip reason recorded)
- [ ] API reference updated, incl. Swagger/OpenAPI annotations where applicable (or skip reason recorded)
- [ ] Changelog entries drafted under Unreleased (or skip reason recorded)
- [ ] Inline code docs added where they aid maintenance
- [ ] Documentation report written to `.rulebook/<task-folder>/documentation.md` with `Status: Pending`
- [ ] Docs presented to the human; status flipped to `Reviewed` only after approval

## Output

Updated project docs reflecting the shipped state, plus a documentation report at `.rulebook/<task-folder>/documentation.md` carrying the review status.

## Gate

Human review: the human reviews the documentation before deployment begins. The review is recorded in the report's status line (`Pending` → `Reviewed (<date>)`). The gate applies to lightweight tasks too — it never shrinks.

## Template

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
