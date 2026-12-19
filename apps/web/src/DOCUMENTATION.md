# apps/web/src DOCUMENTATION

## Ownership

`apps/web/src/` owns the launcher app: the DOM entry point, the root component tree, and client-side stores. It does not own build wiring (`apps/web/vite.config.ts`), the page shell (`apps/web/index.html`), shared UI components, or the Tailwind/theme entry (`packages/ui`).

Neighbor routing:

- Build, plugins, and API proxying live in `apps/web/vite.config.ts`.
- HTML shell and mount target live in `apps/web/index.html`.
- shadcn/ui components and the theme entry live in `packages/ui` (see `packages/ui/DOCUMENTATION.md`).
- Launcher state persists on `apps/server` (`/api/persist` over sqlite); the web app reaches it same-origin through the vite proxy.
- Contribution rules and the evidence contract live in `../../CONTRIBUTING.md`.
- Store/schema conventions are defined in `.agents/skills/change-discipline/SKILL.md` and `../../AGENTS.md` → Correctness Invariants.

## Invariants

- `index.html` contains exactly one mount target `#root`; `main.tsx` is the only module that touches it.
- React renders in `StrictMode` — every component must survive double-invocation of render and effects.
- All shared state flows through zustand stores in `apps/web/src/`; components never duplicate store state into local mirrors (`useState` copies of store fields are a bug).
- Store state fields are validated by a zod schema exported from the same module that defines the store; the schema is the single source of truth for the state's shape.
- Persisted store state is untrusted: any store using `persist` must `safeParse` the rehydrated payload in `merge` against its schema and start empty with a directed console error on failure. How to check: read the `merge` in `stores/todos.ts`.
- Persisted store state lives on the launcher server through `stores/serverPersist.ts` (`/api/persist/<key>`); localStorage is read only by the one-time migration there and never written by store code. How to check: `grep -r localStorage src/` hits only `serverPersist.ts`.
- `activeAppId` in the registry store is always `null` or the id of an app in `apps` — `openApp` rejects unknown ids. How to check: read the guard in `stores/registry.ts`.
- The global shortcut layer owns exactly two keys: `/` focuses search (from an app, it goes home first — the launcher's `autoFocus` takes over) and `Escape` returns home from an app or resets the search (clear query + refocus) on home. App components own everything else and must call `stopPropagation()` on events they consume (the Todo draft's Escape clears the draft and stays in the app). The layer ignores default-prevented events, modifier combos, and `/` typed in editable targets. How to check: read `hooks/useGlobalShortcuts.ts`; `/` inside any input types a slash.
- The global layer reaches the search input through a callback registry (`registerSearchFns`), not through the store — query and focus stay transient component state per the decision below. How to check: `SearchLauncher.tsx` registers on mount; the store holds no query or focus fields.
- The launcher's visible app list is derived (query filter over `apps`), never stored; query and highlight are transient component state.
- `src/index.css` is the only style entry in the app: it imports `@workspace/ui/globals.css` (workspace theme) and `./styles/ambient.css` (app-owned decoration) and nothing else may bypass it. The Tailwind entry, theme tokens, and `@source` scanning live in `packages/ui/src/styles/globals.css`.
- The ambient background animates `transform`/`opacity` only and goes static under `prefers-reduced-motion`. How to check: read `styles/ambient.css`.
- `pnpm run check` passes with zero errors at every commit.

## Decisions

### Why zustand `create` and not React Context or lifted `useState`

The template's purpose is to demonstrate the canonical global-state pattern for derived apps: a store outside React, consumed via hook selectors. Context re-renders the whole subtree on value change and needs provider wiring; lifted state does not scale past one component. Checked: `stores/registry.ts` + `App.tsx`/`SearchLauncher.tsx` consume `useAppRegistry` with no provider in `main.tsx`.

### Why zod validates the seed at module load, not inside actions

The registry seed is static and self-produced; parsing it once at store creation documents the shape and catches a broken edit at startup with a directed error. When an app source becomes external, the same schema guards that boundary with `safeParse` at the I/O edge — the schema is written for that day, not against today's need. Checked: `stores/registry.ts` exports `appSchema` and parses the seed via `parseSeed`; actions hold no validation.

### Why the registry is a static seed without fabricated apps

The launcher lists only apps that exist in the registry, and the registry lists only apps the product actually has (today: Todo, marked as in development). Fabricated placeholder entries would make search lie about the product. Checked: `seed` in `stores/registry.ts` contains exactly the shipped or in-development apps (#24, #25).

### Why the registry maps ids to views outside the store

Registry entries stay serializable metadata (a zod schema cannot validate a React component), so `AppView.tsx` keeps an `appViews: Record<string, ComponentType>` that resolves the active id to a surface; ids without an entry render the placeholder. Adding an app = one seed entry + one view + one resolver line. Checked: `components/AppView.tsx`; the store holds no component references.

### Why the todo store validates its persisted payload on rehydration

The server's sqlite file is a real I/O boundary in both directions: the payload comes back from outside the app and may be stale, hand-edited, or corrupt. `merge` safeParses it and starts empty with a directed console error on failure — the corrupt state is unusable anyway, and rendering it would trade a clear error for unpredictable behavior. Checked: `stores/todos.ts` `merge`; corrupt the `value` of the `todo-store-v1` row in `apps/server/data/launcher.db` and reload — the list starts empty with the error in the console.

### Why server persistence replaced localStorage (#34)

Launcher state must survive browser resets and follow the user across browsers on one machine, which localStorage cannot do; the launcher server stores the same persist envelopes in sqlite instead (issue #34). localStorage is read exactly once — the one-time migration in `serverPersist.ts` pushes a legacy `*-store-v1` payload to the server on first boot and removes the key — and never written again. The rejected alternative, keeping localStorage as an offline fallback, would add dual-write/merge machinery for a single-user local launcher and leave two copies of the truth. Checked: seed a `todo-store-v1` localStorage entry, boot with an empty database, reload — the list reappears from the server and the localStorage key is gone.

### Why the persist adapter starts empty on transport failure

A read failure must not masquerade as an authoritative empty success (root invariant), and zustand swallows a rejected `getItem` silently — so `serverPersist.ts` catches transport errors itself and emits a directed console error before returning null, matching the corrupt-payload discipline of `merge`. Failed writes are logged per mutation and dropped: with the server down, in-memory state stays correct for the session and the loss is loud, not silent. Checked: stop the server, reload the app, read the console; add a todo and watch the write error appear.

### Why the favorites store keeps raw ids and the launcher filters them for display

Favorites persist as bare app ids; the chips render only ids that still exist in the registry (`favorites × apps` join in `SearchLauncher.tsx`). A removed app's id stays in storage but renders nothing — no render-time store mutation, and a re-added app resurfaces its old favorite for free. Checked: read `stores/favorites.ts` (id array only) and the `favoriteApps` memo.

### Why search query and highlight stay in component state while the list derives from the store

Query and highlight are transient UI state — nothing else reads them, and keeping them in the store would make every keystroke a store write. The visible list, by contrast, is derived in `SearchLauncher.tsx` from the store's `apps`, so filter results can never drift from the registry. Checked: no store field holds query/highlight; the filter is a `useMemo` over `apps`.

### Why the app imports the theme from `@workspace/ui` instead of owning an `index.css` theme

One theme source for every app in the workspace: tokens and the Tailwind entry live beside the components that consume them, so a second app joins without copying CSS. The app keeps a one-line `index.css` re-export as the single style import point. Checked: `src/index.css` contains only the `@import`, and `pnpm run build` inlines the theme into the bundle.

### Why Tailwind 4 via `@tailwindcss/vite` plugin and no config file

Tailwind 4's official Vite integration replaces the v3 postcss + config setup; a `tailwind.config.js` would be a v3-era cache that rots. Theming via CSS `@theme`. Recorded stance: `.agents/skills/triage-issues/references/product-stances.md`.

### Why explicit mount check and not a non-null assertion

`main.tsx` guards `#root` with an explicit null check and throws a directed error naming `index.html`. A non-null assertion (`getElementById('root')!`) is shorter, but it moves the failure inside `createRoot`, where React reports `Target container is not a DOM element.` with no hint that the mount target in `index.html` is what to check. The guard keeps the boundary honest: a misconfigured shell fails at the entry point with the fix in the message. Checked: rename `#root` in `index.html`, run `pnpm run dev`, and read the console.

### Why per-package tsconfig extending `tsconfig.base.json`

The workspace split made one root tsconfig wrong for every package at once (app needs DOM lib and JSX; `scripts/` needs node types). Strict flags stay identical for all packages by living in `tsconfig.base.json`; only per-package includes differ. Checked: compare `apps/web/tsconfig.json`, `packages/ui/tsconfig.json`, and the root `tsconfig.json` — the strictness deltas are zero.
