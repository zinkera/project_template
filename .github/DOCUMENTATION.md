# .github Governance & Automation

## Ownership

`.github/` owns the repository's governance and automation that runs on GitHub infrastructure: the contribution gate and AI first-pass review (`workflows/`, `scripts/`), issue templates, the PR evidence template, and the contributor trust list (`trusted-contributors`). It does not own application code (`src/DOCUMENTATION.md`), product stances (`.agents/skills/triage-issues/references/product-stances.md`), or GitHub repository settings — most notably the Actions event policy, which lives in repo Settings → Actions and is invisible from this repository. This directory documents the invariant that depends on that setting and routes the human-facing rule to CONTRIBUTING.md.

## Invariants

1. Every event declared in any workflow's `on:` block must be present in the repository's Actions event policy allowlist (repo Settings → Actions). GitHub blocks `pull_request_target` on public repositories by default; an unmapped event makes the run fail at startup — `startup_failure` in 0s with no jobs, cause visible only on the run page banner, not in the run list. How to check: collect the events from all `on:` blocks under `workflows/` (as of 2026-12: `pull_request_target`, `issues`, `schedule`, `workflow_dispatch`) and compare against the allowlist in repo settings.
2. `pull_request_target` workflows must never execute fork-controlled code. `actions/checkout` runs without a `ref` (yielding the trusted default branch); executed scripts (`scripts/pr-gate.cjs`, `scripts/pr-review.cjs`) come from this repository; PR content (diff, title, body) is consumed as data only. How to check: read every `pull_request_target` workflow — a checkout specifying the PR head or merge ref followed by any build/run step is a violation ("pwn request"; see GitHub's *Securely using pull_request_target* guide).

## Decisions

### Why an explicit event allowlist and not the platform default

The platform default blocks `pull_request_target` outright (enforced 2026-12-02), which kills the intake and review automations — they are this repository's contribution gate. The allowlist re-enables exactly the events the three workflows declare. Cost: the allowlist is repository *settings*, outside version control; adding a new event type to a workflow requires a settings update that no commit can enforce. That sync is the invariant above, routed from CONTRIBUTING.md. Checked: open a PR whose workflow declares an event absent from the allowlist; the run startup-fails with the reason on the run page banner.

### Why pull_request_target and not pull_request for intake and review

Fork PRs must be written back to: verdict comments, labels, auto-close without a linked issue, auto-reopen on accept. `pull_request` gives fork runs a read-only token and cannot do this. The elevated trust is safe here because of invariant 2 — nothing from the fork is ever executed. Checked: every step in both workflows reads PR metadata via `gh` or runs repository-owned scripts; no step references the PR head ref.
