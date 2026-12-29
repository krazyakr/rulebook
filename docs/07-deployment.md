# Phase 7 — Deployment

## Purpose

Prepare and release the software safely. The default outcome of this phase is a pull request: the agent consolidates the work into a PR against the parent branch with all checks green; humans review and merge; the deployment pipeline releases whatever lands on a deployable branch.

## Rules

- Start only when Phase 6 is complete: the documentation report at `.rulebook/<task-folder>/documentation.md` shows `Status: Reviewed`, and the upstream chain is intact — spec `Approved`, test evidence in `testing.md`, exception reviews done where they fired. Verify before preparing the release.
- The pipeline works on sub-branches — cut directly from main or from another sub-branch. By default, main is the deployable branch.
- Check the project's documentation for an explicit recorded deployment exception. Without one, the PR flow below is mandatory — never improvise an exception.
- Prepare the release in `.rulebook/<task-folder>/deployment.md`, starting with `Status: Pending`: version/tag, changelog cut, release notes, and rollback plan.
- Version releases using the project's existing convention; if none exists, use SemVer and tag the release commit.
- The changelog cut belongs to this phase: move the Unreleased entries under the new version and write the release notes.
- Write a rollback plan for every release — the concrete steps to return to the previous state. Documented is enough; it does not have to be rehearsed.
- Never commit secrets, and never echo them into reports — use the project's existing secrets mechanism.
- Open a pull request against the parent branch — the branch the work was cut from — and drive all PR checks to green. This is the default outcome of the phase.
- Present the PR to the human. The human asks other developers for review; once approved, the human merges. The agent never merges the PR.
- The produced code deploys only when it reaches a branch that already has its deployment pipeline implemented — the merge triggers deployment. The agent does not deploy directly.
- If the project has a recorded deployment exception, follow it exactly — including any direct-deploy steps, failure handling (execute the rollback plan and report; never leave a half-shipped state unreported), and smoke checks it specifies.
- Append the release record to `.rulebook/<task-folder>/deployment.md`: PR, checks status, version, tag.
- Never commit `.rulebook/`.
- Scale depth to task size: full tasks get the complete release treatment; lightweight tasks get a minimal release — version/tag, changelog cut, release notes, and a brief rollback plan — same PR flow, same gate.

## Checklist

- [ ] Phase 6 complete — docs report shows `Status: Reviewed`; upstream chain intact
- [ ] Project documentation checked for a recorded deployment exception (none → PR flow mandatory)
- [ ] Work on a sub-branch (cut from main or from another sub-branch)
- [ ] Release prepared in `.rulebook/<task-folder>/deployment.md` with `Status: Pending`
- [ ] Version follows the project's convention (or SemVer + tag when none exists)
- [ ] Changelog cut: Unreleased entries moved under the new version; release notes written
- [ ] Rollback plan documented — concrete steps back to the previous state
- [ ] No secrets in the release or the reports
- [ ] PR opened against the parent branch; all checks green
- [ ] PR presented to the human for review — not merged by the agent
- [ ] Release record appended: PR, checks status, version, tag

## Output

A pull request against the parent branch with all checks green — the default outcome — plus the release record at `.rulebook/<task-folder>/deployment.md` including the rollback plan. Deployment follows when the human-approved PR merges into a branch with a deployment pipeline.

## Gate

Human approval, always — exercised through the PR: the human asks other developers for review, and the PR merges only once approved. Recorded in the deployment report's status line (`Pending` → `Approved (<date>)`). The conditions are fixed by the pipeline: the upstream chain must be intact — spec `Approved`, test evidence present, docs `Reviewed` — and all PR checks green. The agent never merges and never deploys directly; the only deviation is an explicit deployment exception recorded in the project's documentation. The gate applies at every task size — it never shrinks. Projects may add further conditions (e.g. a required number of reviewer sign-offs).

## Template

```markdown
# Deployment — <task name>

Status: Pending · Date: <YYYY-MM-DD> · Task size: <full | lightweight>
Sources: `.rulebook/<task-folder>/spec.md`, `.rulebook/<task-folder>/testing.md`, `.rulebook/<task-folder>/documentation.md`

## Release

Version: <version> · Tag: <tag | "none — project convention">
PR: <link/number> · Checks: <green | failing + why>
Changelog: <Unreleased entries moved under <version>>
Release notes: <notes>

## Rollback Plan

1. <step>

## Release Record

Approved: <date | pending>
Merged: <date | pending>
Deployed via: <branch's pipeline | "recorded exception — describe">
Failures: <none | rollback executed + report>
```

When the human approves the PR, flip `Status: Pending` to `Status: Approved (<YYYY-MM-DD>)`. The agent never merges the PR and never deploys directly.
