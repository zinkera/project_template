import { useEffect, useMemo, useRef, useState } from "react";
import { Star } from "lucide-react";
import { Input } from "@workspace/ui/components/input";
import { useAppRegistry } from "../stores/registry";
import { useFavoritesStore } from "../stores/favorites";
import { registerSearchFns } from "../hooks/useGlobalShortcuts";

/**
 * Search-first launcher: keyword filter over the app registry, arrow-key
 * navigation, Enter to open. Below the entry sits the favorites row —
 * one chip per favorited app, clicking it opens the app directly. Query,
 * highlight, and chips are transient/derived views; the app list always
 * derives from the registry store and favorites from their own store.
 */
export function SearchLauncher() {
  const apps = useAppRegistry((s) => s.apps);
  const openApp = useAppRegistry((s) => s.openApp);
  const favorites = useFavoritesStore((s) => s.favorites);
  const toggleFavorite = useFavoritesStore((s) => s.toggle);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // The global shortcut layer owns `/` and Escape (see hooks/useGlobalShortcuts.ts).
  // Escape-on-home resets the search; `/` focuses the input.
  useEffect(
    () =>
      registerSearchFns({
        focus: () => inputRef.current?.focus(),
        reset: () => {
          setQuery("");
          setHighlight(0);
          inputRef.current?.focus();
        },
      }),
    [],
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (app) =>
        app.title.toLowerCase().includes(q) ||
        app.keywords.some((keyword) => keyword.toLowerCase().includes(q)),
    );
  }, [apps, query]);

  // Unknown ids stay in storage but render nothing until they disappear.
  const favoriteApps = useMemo(
    () =>
      favorites
        .map((id) => apps.find((app) => app.id === id))
        .filter((app) => app !== undefined),
    [favorites, apps],
  );

  const active = matches.length === 0 ? -1 : Math.min(highlight, matches.length - 1);

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && matches.length > 0) {
      event.preventDefault();
      setHighlight((active + 1) % matches.length);
    } else if (event.key === "ArrowUp" && matches.length > 0) {
      event.preventDefault();
      setHighlight((active - 1 + matches.length) % matches.length);
    } else if (event.key === "Enter" && active >= 0) {
      openApp(matches[active].id);
    }
    // Escape is owned by the global shortcut layer (hooks/useGlobalShortcuts.ts).
  }

  return (
    <section className="flex w-full max-w-xl flex-col items-center gap-6">
      <h1 className="text-sm font-medium tracking-widest text-muted-foreground uppercase">
        应用市场
      </h1>
      <Input
        ref={inputRef}
        autoFocus
        type="search"
        placeholder="搜索应用或功能…"
        aria-label="搜索应用或功能"
        role="combobox"
        aria-expanded={matches.length > 0}
        aria-controls="app-list"
        aria-activedescendant={active >= 0 ? `app-option-${matches[active].id}` : undefined}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlight(0);
        }}
        onKeyDown={handleKeyDown}
        className="h-12 rounded-xl text-base"
      />

      {favoriteApps.length > 0 && (
        <div
          role="navigation"
          aria-label="收藏的应用"
          className="flex flex-wrap justify-center gap-2"
        >
          {favoriteApps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => openApp(app.id)}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground transition-colors hover:border-ring hover:bg-muted"
            >
              <Star className="size-3 fill-primary text-primary" aria-hidden="true" />
              {app.title}
            </button>
          ))}
        </div>
      )}

      {matches.length > 0 ? (
        <ul
          id="app-list"
          role="listbox"
          aria-label="应用列表"
          className="flex w-full flex-col gap-1"
        >
          {matches.map((app, index) => {
            const isFavorite = favorites.includes(app.id);
            return (
              <li
                key={app.id}
                className={`flex w-full items-center gap-1 rounded-xl border px-1 transition-colors ${
                  index === active
                    ? "border-border bg-muted"
                    : "border-transparent hover:bg-muted/60"
                }`}
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  id={`app-option-${app.id}`}
                  onClick={() => openApp(app.id)}
                  onMouseEnter={() => setHighlight(index)}
                  className="min-w-0 flex-1 rounded-lg px-3 py-3 text-left"
                >
                  <span className="block text-sm font-medium">{app.title}</span>
                  <span className="block text-xs text-muted-foreground">{app.description}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={isFavorite}
                  aria-label={`${isFavorite ? "取消收藏" : "收藏"}「${app.title}」`}
                  onClick={() => toggleFavorite(app.id)}
                  className="flex shrink-0 items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Star
                    className={`size-4 ${isFavorite ? "fill-primary text-primary" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        query.trim() !== "" && (
          <p className="text-sm text-muted-foreground" role="status">
            没有匹配「{query.trim()}」的应用
          </p>
        )
      )}
    </section>
  );
}
