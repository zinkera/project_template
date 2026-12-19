# apps/server/src DOCUMENTATION

## Ownership

`apps/server/src/` owns the launcher persistence server: the `/api/persist` HTTP surface, the sqlite database under `apps/server/data/` (gitignored), and the registry that maps persist keys to payload schemas. It does not own the client stores (`apps/web/src/stores/`), the vite proxy wiring (`apps/web/vite.config.ts`), or root/workspace scripts.

Neighbor routing:

- Client stores read and write through `apps/web/src/stores/serverPersist.ts`; the HTTP contract is GET/PUT/DELETE `/api/persist/<key>` with `{ state, version }` envelopes.
- Workspace wiring (root `package.json` scripts, `pnpm-workspace.yaml`) is owned at the root; `pnpm run dev` starts this server and the web app together.
- Contribution rules and the evidence contract live in `../../CONTRIBUTING.md`.

## Invariants

- Every PUT body is parsed and safeParsed against the registered schema for its key before it touches the database; unknown keys are rejected with 400 and never persisted. How to check: `curl -X PUT localhost:3001/api/persist/unknown-key --data '{}'` → 400; a `todo-store-v1` body with a non-boolean `done` → 400.
- The wire envelope is exactly `{ state, version }`; GET returns the stored envelope verbatim. How to check: PUT an envelope, GET it back, diff the bodies.
- The database file lives under `apps/server/data/` and is gitignored — no committed state. How to check: `git status` after running the server.
- The server is trust-no-client: malformed JSON, schema failures, and oversized bodies (1 MiB cap) are directed 4xx errors, never partial writes. How to check: send a >1 MiB PUT → 413; a broken-JSON PUT → 400.
- Persist keys and port are a fixed pair with the client: the key registry here mirrors the persist `name`s in `apps/web/src/stores/`, and port 3001 is hard-coded in lockstep with the vite proxy target. How to check: read `keySchemas` in `persist.ts` next to the `name` fields in the stores, and `PORT` in `main.ts` against `apps/web/vite.config.ts`.

## Decisions

### Why a key→schema registry over per-entity domain tables

Marketplace apps are heterogeneous: a SQL table per persisted store would put a migration and envelope/version plumbing in front of every future app. One sqlite table keyed by the store's persist `name`, with the server-side schema as the only extension point, makes "add a persisted store" one client store plus one registry line. The schema keeps the boundary honest: nothing unvalidated reaches the file. Checked: `keySchemas` in `persist.ts` is the only place a new key is declared.

### Why node:http + node:sqlite and no server framework

The repo's dependency stance is minimal, and Node ≥ 22.13 ships both an HTTP server and sqlite natively; it already runs the root `scripts/*.ts` directly, so this server runs its TypeScript directly too — no build step. The whole API is three routes; a framework would add a dependency to save ~40 lines. The one third-party import, zod, is the repo's sanctioned boundary parser — hand-rolled validation would break the parse-once invariant. Checked: `apps/server/package.json` dependencies lists only zod.

### Why no CORS headers and a hard-coded port

The web app always reaches the server same-origin: dev and preview go through the vite proxy, and a production deploy fronts both with one origin. CORS would only enable cross-origin calls that no legitimate caller makes. Port 3001 is hard-coded on both sides of the proxy pair because an env override on one side and not the other is a silent-split footgun. Checked: `PORT` in `main.ts` equals the proxy target in `apps/web/vite.config.ts`.

### Why whole-envelope PUT and not per-item sync

Todo lists and favorite ids are tens of items for a single user; diff/patch machinery and conflict merging cost more than they buy at that scale. The client is authoritative for its session and pushes the full validated envelope; concurrent tabs are last-write-wins, and the client serializes its own writes per store so mutations cannot arrive out of order. Checked: the write queue in `apps/web/src/stores/serverPersist.ts` chains every `setItem`.
