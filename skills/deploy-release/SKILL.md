---
name: deploy-release
description: Run Phase 7 (Deployment) for a documented task. Use after write-docs approval — consolidates the work into a PR against the parent branch with all checks green (the default outcome) and records the release in .rulebook/<task-folder>/deployment.md; the human reviews and merges, and the pipeline deploys on merge.
---

# Deploy Release

Execute Phase 7 of the rulebook in the target project. The authoritative rules live in
`docs/07-deployment.md` within the rulebook — if this file and
that document ever disagree, the rulebook document wins.

## Steps

1. **Verify the input.** Phase 6 must be complete: the documentation report shows
   `Status: Reviewed`, and the upstream chain is intact — spec `Approved`, test evidence in
   `testing.md`, exception reviews done where fired. If it does not, run `write-docs` first.
2. **Check for a recorded deployment exception** in the project's documentation. Without one,
   the PR flow below is mandatory — never improvise an exception.
3. **Work on a sub-branch** — cut directly from main (the default deployable branch) or from
   another sub-branch.
4. **Prepare the release** in `.rulebook/<task-folder>/deployment.md`, starting with
   `Status: Pending`: version/tag (the project's convention, else SemVer + tag), changelog
   cut (Unreleased → new version), release notes, rollback plan.
5. **Never commit secrets** and never echo them into reports — use the project's existing
   secrets mechanism.
6. **Open the pull request** against the parent branch — the branch the work was cut from —
   and drive all PR checks to green. This is the default outcome of the phase.
7. **Present the PR to the human.** The human asks other developers for review; once approved,
   the human merges. The agent never merges the PR and never deploys directly — the produced
   code deploys only when it reaches a branch that already has its deployment pipeline
   implemented, and the merge triggers deployment.
8. **Record the approval:** when the human approves, flip the status to
   `Approved (<date>)` and append the release record (PR, checks status, version, tag).
9. **If a recorded exception applies,** follow it exactly — including any direct-deploy
   steps, failure handling (execute the rollback plan and report; never leave a half-shipped
   state unreported), and smoke checks it specifies.
10. **Announce the phase complete** — the PR awaits human review; deployment follows the merge
    into a pipeline-enabled branch.

Lightweight tasks: minimal release — version/tag, changelog cut, release notes, brief
rollback plan — same PR flow, same gate.

## Deployment report template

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
