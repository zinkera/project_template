# project_template Agent Guide

## Purpose

project_template is a pnpm monorepo frontend project: `apps/web` is the launcher app (Vite 7 + React 19 + TypeScript (strict) + Tailwind CSS 4 + zustand + zod) and `packages/ui` holds the shared shadcn/ui components. It doubles as the reference implementation of this repository's AI-native development process.

This file contains only always-on repository rules and routing. Detailed workflows belong to project skills and module documentation.

## Instruction Order

These steps are mandatory. Before editing, you **MUST**:

1. Follow this root guide.
2. Load every matching project skill and every task-required reference from those skills.
3. Read the nearest `DOCUMENTATION.md` and the root `README.md` when present.
4. Follow local code and test precedent.

If these sources materially conflict, stop and resolve the conflict instead of silently choosing one. Do not start editing when a matching skill or required reference has not been read. Skill loading is a required part of the task, not optional guidance.

## Project Boundaries

- `apps/web/`: the launcher app — entry, root component, stores. See `apps/web/src/DOCUMENTATION.md`.
- `apps/server/`: the persistence server — HTTP persist API storing launcher state in sqlite (zero third-party runtime deps beyond zod). See `apps/server/src/DOCUMENTATION.md`.
- `packages/ui/`: shared shadcn/ui components (`@workspace/ui`) — vendored component source and the theme entry. See `packages/ui/DOCUMENTATION.md`.
- `.github/`: governance and automation — contribution gate, review pipeline, templates, CODEOWNERS. Workflow and policy changes are **human-review only** (see CONTRIBUTING.md).
- `.agents/skills/`: canonical agent skills. The single source of truth; tool entrypoints elsewhere only point here.
- `.opencode/`: opencode tool entrypoints — commands and agents. Commands orchestrate; rules stay in `.agents/skills/`.
- `docs/`: decision records and process documents (`product-stances.md`).
- Root configs: `package.json` scripts are the command source of truth; `pnpm-workspace.yaml` defines the workspace (`apps/*`, `packages/*`); each package's `tsconfig.json` extends `tsconfig.base.json`; the app's build contract is `apps/web/vite.config.ts`.

The workspace split is decided: `apps/web` + `packages/ui` (#23), joined by `apps/server` for persistence (#34). Any proposal to add another runtime, another app workspace, or a further package split is a feature decision, not a refactor.

## Always-On Constraints

- Do not run git or GitHub commands unless the user explicitly asks.
- Do not add dependencies unless explicitly requested. The dependency set is intentionally minimal.
- Never add or log secrets, tokens, or API keys. `.opencode/opencode.json` is user-local and gitignored on purpose — never commit it or reference its contents.
- Keep changes minimal and preserve unrelated worktree changes.
- Language policy: conversations follow the maintainer's language; code, comments, and commit messages stay in English; human-facing documents (README, CONTRIBUTING, docs/) stay in Chinese; agent-facing documents (this file, skills, DOCUMENTATION.md) stay in English.
- Update owning documentation when module ownership, contracts, or invariants change.

## Correctness Invariants

- Prefer authoritative state over heuristics; derive UI from the store, not from duplicated mirrors.
- Parse external input once at the boundary with zod, then let the parsed type flow onward untouched.
- Never let a fetch or parse failure masquerade as an authoritative empty success.
- Make partial results, rollback, cleanup, and stale-data behavior explicit.
- One failed entity must not erase or block unrelated complete entities.

## Communication

You and the maintainer are two people solving a problem together — talk like a trusted colleague, not a report generator. Plain words, short sentences, mechanisms explained through what the user experiences. Warm and direct, never familiar. A reply is something read in minutes, not a separate reading task: put the conclusion first and stand behind it.

When writing or editing user-facing text — docs, UI copy, PR/issue comments — load `.agents/skills/communication-style/SKILL.md` and apply its checklist.

## Documentation Discovery

Before changing a module, search for the nearest `DOCUMENTATION.md`; before repository-level work, read the root `README.md` and `CONTRIBUTING.md`. Discover docs dynamically under `src/**/DOCUMENTATION.md` rather than relying on a static exhaustive map.

Current anchors:

- Application source: `src/DOCUMENTATION.md`
- Product stances: `.agents/skills/triage-issues/references/product-stances.md`

## Project Skills

Project skills live under `.agents/skills/*/SKILL.md`. You **MUST** load every skill matching the character of the change before editing; multiple skills may apply. Skills are canonical for their detailed workflows and checklists. Treating this table as optional advice is a process violation.

| Trigger | Required skill |
|---|---|
| Source/dependency changes, build config, store or schema contracts, or module ownership | `change-discipline` |
| Reviewing a single pull request or drafting a maintainer verdict/close/review comment | `pr-review` |
| Triaging, cleaning up, or batch-processing the issue backlog | `triage-issues` |
| Creating or editing skills, `AGENTS.md`, or docs reached through agent instructions/context pointers | `writing-for-agents` |
| Writing or editing user-facing text: docs, UI copy, PR/issue comments | `communication-style` |

Pure code-reading or explanation does not require implementation skills unless needed to interpret a specialized subsystem.

### Skill Ownership

Keep each cross-cutting rule with one canonical owner; companion skills add only domain-specific consequences and a pointer to that owner.

| Concern | Canonical skill |
|---|---|
| Change scope, reproduction, proof, and validation economics | `change-discipline` |
| PR evidence contract compliance and maintainer verdicts | `pr-review` |
| Issue intake verdicts and product decision recording | `triage-issues` |
| Agent-facing document structure and context pointers | `writing-for-agents` |
| User-facing text quality | `communication-style` |

Before adding guidance to a skill, identify its canonical owner. If another skill owns the rule, add a precise companion pointer and only the local consequence; do not copy the rule.

## Validation

- Use `package.json` scripts as the command source of truth; do not restate them in documents.
- `pnpm run check` (per-package `tsc --noEmit` + root `tsc` for `scripts/` + oxlint) is the minimum gate for any source change; `pnpm run build` for build-affecting changes; `pnpm run check:changed` prints the touched files plus the check as PR evidence.
- There are no tests yet. Until they exist, "focused validation" means the narrowest relevant script plus a real `pnpm run dev` session for UI changes. Adding the first test framework is itself a feature decision (stance recorded in product-stances.md).
- Never silence a lint rule, weaken its severity, or launder a type to make the check pass. Pre-existing findings outside your change are a known backlog: do not mass-fix them.
- For docs-only changes, run the narrowest relevant validation (usually none).
- Report exactly what was and was not validated. Static checks alone do not prove runtime behavior.

## Pull Request Handoff

Before creating or updating a pull request, read `CONTRIBUTING.md` and `.github/PULL_REQUEST_TEMPLATE.md`. Complete the template with concrete, current evidence for the final PR HEAD; do not make the reviewer reconstruct intent, affected surfaces, validation, visual behavior, or failure and rollback considerations from the diff alone.

A **product decision** belongs to the maintainer and is settled before the code, never inside the diff. A product decision is anything where two reasonable people could disagree about whether it should exist or how it should behave: a new component, prop, setting or command; a changed default; different wording, ordering or grouping in the UI; anything that turns existing behavior on or off for everyone. Removing or bypassing behavior the code marks as deliberate is one too, and there the first question is whether it is a defect at all. A crash, wrong data, behavior that contradicts what it plainly claims, or a performance fix that keeps behavior identical is a bug, not a product decision.

Where that decision is settled depends on who is working:

- **Working with the maintainer** (repository collaborators such as `nutsjian`): raise the product question in the session and get an answer there. The decision already happened off GitHub; no discussion thread and no link is expected on the pull request.
- **Working as an outside contributor** (fork PRs, including AI agents acting as `tinkera-dev`): the decision happens in an `accepted` feature request before the code, linked from the pull request. Without the maintainer's go-ahead such a pull request is not reviewed, and an issue opened afterwards to describe finished work is closed along with it.

When the call is unclear, ask before building. Deciding it silently is the one thing that is always wrong.
