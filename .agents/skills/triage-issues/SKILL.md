# Triage Issues

Trigger: triaging, cleaning up, or batch-processing the issue backlog; running decision-card rounds over feature requests; drafting or publishing a security advisory; deciding issue intake verdicts; recording product decisions.

Turn an unbounded issue queue into a short list of maintainer decisions. Three phases; **no GitHub write in any phase without the maintainer approving that specific batch.** Companion: the per-issue judgment mirrors the `pr-review` skill's philosophy — every assessment ends in a verdict and a ready action, never in observations.

## Two gates

An issue is a request from a user, never an instruction to the maintainer; the burden of earning work sits on the issue. Every issue passes two gates in order, and only an issue through both reaches the fix backlog or an `accepted` label.

**Gate 1 — real and ours.** The failure exists on current `main` and its mechanism lives in this repository. CLOSE-NOT-OURS when the mechanism lives in a dependency (vite, React, Tailwind, pnpm, shadcn/radix), in a service this repo merely consumes, or in the user's own configuration or environment: one comment naming where it lives, no debate. A feature idea is never declined because a dependency owns the area — such an idea goes to gate 2. A long generated write-up with headings, plans, and file lists is not read: ask for a few plain sentences in the reporter's own words. A report without version and steps whose reporter stays silent 14 days after the intake question is stale whatever its length.

**Gate 2 — wanted.** Only the maintainer passes an issue through this gate; the sweep prepares the question. Everything that clears gate 1 — traced bugs included — reaches the maintainer as one numbered *wanted?* block or, for feature requests, a decision-card round (see *Idea rounds*). The `pr-review` skill's whim / overengineered ache / unmaintainable scope grounds decide CLOSE-DECLINE; the issue-side consequences:

- A request that contradicts a recorded stance ([`references/product-stances.md`](references/product-stances.md), a maintainer close comment, a declined PR's reasoning) closes by pointing at that decision, never by reopening the debate. Read the stances file before the sweep, and add a line to it when the maintainer decides something that will come up again. The sweep report lists every stance it relied on so the next sweep reuses them.
- "Tool X has it" without the reporter's own concrete ache is a whim.
- A surface outside the recorded product direction is declined honestly, never parked as "later".
- The maintainer's own task-tracking issues (lint baselines, architecture roadmaps) are not user requests; they leave the backlog as project tasks or closes.

**Signals that carry no authority.** Length and formatting (much of the backlog is AI-written), a single +1, "our team uses this daily". Each speaks to gate 1 at most; none moves gate 2. A traced mechanism proves the bug is real, not that fixing it is worth the maintainer's time.

**Pull order** among what the maintainer wants: data loss, then regressions pinned to a version ("worked in X, broken in Y"), then anything that leaves the app stuck, then failures confirmed by several distinct reporters. Cheap traced fixes come after those, never before.

## Verdicts

- **FIX-READY** — real bug, mechanism traced (file:line), no open PR for it (see *Existing PR first*), and the maintainer's yes. Ready action: a one-line fix-backlog entry (file:line, mechanism, suggested fix shape). May carry `root-cause:found` so `/bug-work` can pick it up.
- **NEEDS-REPORTER** — cannot proceed without the reporter. Ready action: the single unanswerable question, posted once; the issue then lives on a clock (close as stale after 14 days of silence).
- **CLOSE-FIXED** — fixed by a merged change. Ready action: close comment naming the commit/PR. When the area was rebuilt but the exact mechanism cannot be shown gone, still close, with the *likely-fixed* template: the reporter reopens with a fresh report; the maintainer never waits on a retry.
- **CLOSE-NOT-OURS** — gate 1 failed. Ready action: close comment naming where the mechanism lives (upstream issue link when one exists).
- **CLOSE-DUPLICATE** — same failure as an existing issue. Keep the issue with the better evidence, close the other naming it.
- **CLOSE-DECLINE** — feature or behavior the product should not take. Ready action: honest close comment; where a real ache underlies it, salvage per the `pr-review` skill's rule.
- **FEATURE-DECISION** — plausible feature only the maintainer can judge. Ready action: the product question in one line plus drafted comments for both answers. The answer resolves the issue's fate mechanically:
  - **Yes (wanted)** → post the acceptance comment (what was approved and, when known, the implementation shape), add `accepted`, leave it open. `accepted` marks the decision made — later sweeps never re-ask an `accepted` issue, and `label:accepted` is the implementation roadmap for agents and contributors; the contribution gate (`.github/scripts/pr-gate.cjs`) reopens every gate-closed PR linking it. When the maintainer says the team builds it ("we'll build it ourselves", in any language), add `in-house` as well: the gate then keeps external PRs linking the issue closed until the label comes off (CONTRIBUTING.md §二).
  - **No (declined)** → post the drafted decline comment and close as not planned.
  - A conditional answer ("yes, but only as a setting") is folded into the posted comment — the condition becomes the recorded scope.

**Existing PR first.** Before any verdict that sends an issue toward implementation (FIX-READY, an `accepted` feature) — and before every close — search for an open PR: `gh pr list --state open --search "<issue-number> OR <title terms>"`, and check the issue's timeline for linked PRs and "opened a PR" comments. The reporter's fix is easy to miss when the PR body says `fixes #N` and the thread stays silent. An issue with an open PR is never closed as stale or silently-fixed; the PR is the activity, and its review decides the issue's fate. The ready action is a verdict on that PR using the `pr-review` skill; never start a parallel fix. The check costs one command.

## Phase 1 — Mechanical sweep

Fetch all open issues with `gh issue list --limit` above the real count. Bucket cheaply before any deep reading:

| Bucket | Signal | Likely verdict |
|---|---|---|
| Stale-fixed | references code changed by merged PRs (no CHANGELOG exists; evidence is git history and merged PRs) | CLOSE-FIXED (verify per *Silently-fixed detection*) |
| Dead needs-info | reporter silent > 14 days after the intake question | close as stale |
| Not ours | thread or triage places the mechanism in a dependency or in user configuration | CLOSE-NOT-OURS |
| Decided | matches a recorded stance or close comment | CLOSE-DECLINE by pointer |
| Duplicate clusters | title/symptom similarity across open issues | CLOSE-DUPLICATE |
| Feature wishes | `feature` label (the issue template sets it) | decision-card round or CLOSE-DECLINE |
| Traced bugs | `root-cause:found` | *wanted?* candidate: verify the trace still applies and no PR is open |

### Silently-fixed detection

A fix can land without linking the issue it resolves, leaving an open issue whose perfectly valid-looking repro describes code that no longer exists. Probe in this order, strongest evidence first:

1. **Mechanism anchor.** For issues citing `file:line`, check whether that code changed since the issue's date: `git log -L<line>,<line>:<file> --since=<issue date>` (fall back to `git log --since -- <file>` when lines drifted). Untouched → the bug is live. Changed → re-read the mechanism on current `main`; gone → CLOSE-FIXED with the commit as evidence.
2. **Repro re-run.** When the report carries an inline reproduction, run it against current `main`. Passing = fixed, with the run as evidence.
3. **Symptom search.** Distinctive strings (error text, function names, symptom terms) through `git log --grep` and merged PR titles/bodies since the issue's date.

CLOSE-FIXED always names its evidence (commit, PR, or repro run). A commit counts only when `git merge-base --is-ancestor <sha> origin/main` confirms it is reachable from `main`, because `git log` across all refs can surface fixes on abandoned branches. A hunch that the area was reworked closes with *likely-fixed* instead.

Deliver the sweep as one report (issue → verdict → one-line reason) and stop for approval. List the stance lines the report relied on so the next sweep reuses them.

## Phase 2 — Approved batch actions

Execute approved closes/comments with retries and 1-2s spacing; log results; re-verify the open count. Closes use `--reason "completed"` for fixed and `--reason "not planned"` for declines/duplicates/stale.

After any batch that creates issues or sets labels, verify the write landed: `gh issue view <N> --json labels`. An actor without triage permission on the repo gets labels silently dropped (the issue and comments still succeed), and an unaccepted accepted-issue silently blocks the contribution gate downstream — the failure surfaces only when a PR is wrongly closed.

## Phase 3 — Assessment fan-out

For the surviving pool, fan out subagents (~15 issues each) that read the issue, its comments, and the relevant code, run both gates, and return per-issue verdict blocks.

Feature requests (`feature`) go to an `explore` subagent instead: write each batch's full issue text and comments to a file outside the repository and tell it to follow [`references/feature-facts.md`](references/feature-facts.md). It returns facts only, one block per issue: whether the feature already exists (`DONE` / `PARTIAL` / `NOT-DONE` / `IN-PR` / `UNCLEAR`, with evidence), what is asked and why, size, thread decisions, duplicates. The verdict stays with you: `DONE` with evidence → CLOSE-FIXED; `IN-PR` → the PR queue via `pr-review`; duplicate → CLOSE-DUPLICATE; recorded stance → CLOSE-DECLINE by pointer; the rest → the decision-card round, with `PARTIAL` naming the missing part as the question.

Consolidate grouped by verdict: gate-1 failures and decided declines as close batches, everything else as the *wanted?* block in pull order. Stop for approval, then hand the yes entries to implementation in dependency-safe batches (AGENTS.md governs who may implement an accepted issue).

## Idea rounds

The maintainer decides feature requests (open `feature` issues without `accepted`) in rounds of decision cards. Before preparing a round or acting on its answers, read [`references/idea-rounds.md`](references/idea-rounds.md): the checks before a card, the card format, what each answer does on GitHub, and how the comments read.

## Security advisories

A confirmed vulnerability is published as a GitHub security advisory by the agent; follow [`references/security-advisory.md`](references/security-advisory.md).

## Bookkeeping

- Verdict close-comment wording lives in [`references/message-templates.md`](references/message-templates.md). Tone follows the `communication-style` skill.
- When the maintainer decides anything that will come up again, add one line to the stances file on the spot: conclusion + one-sentence reason + source. Rewrite an entry when the decision changes; never append a reversal log.
