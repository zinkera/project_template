import { useEffect } from "react";
import { useAppRegistry } from "../stores/registry";

/**
 * Global keyboard layer — owns exactly two navigation keys:
 *
 * - `/`      focus the search input; from inside an app, go home first
 *            (the launcher's autoFocus takes over on mount).
 * - `Escape` inside an app, return home; on home, reset the search
 *            (clear the query and refocus the input).
 *
 * Convention for apps: components handle their own keys locally and call
 * stopPropagation() on events they consume (e.g. the Todo draft input's
 * Escape clears the draft). The global layer deliberately ignores events
 * that are already default-prevented, ignores editable targets for `/`,
 * and ignores key modifiers — typing `/` in any input is never hijacked.
 *
 * The search input lives inside SearchLauncher's local state, so the
 * layer reaches it through a callback registry instead of a store (query
 * and focus are transient UI state by decision, see DOCUMENTATION.md).
 */

type SearchFocus = () => void;

let focusSearchFn: SearchFocus | null = null;
let resetSearchFn: SearchFocus | null = null;

export function registerSearchFns(fns: { focus: SearchFocus; reset: SearchFocus }) {
  focusSearchFn = fns.focus;
  resetSearchFn = fns.reset;
  return () => {
    focusSearchFn = null;
    resetSearchFn = null;
  };
}

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return (
    el?.tagName === "INPUT" ||
    el?.tagName === "TEXTAREA" ||
    el?.isContentEditable === true
  );
}

export function useGlobalShortcuts() {
  const activeAppId = useAppRegistry((s) => s.activeAppId);
  const closeApp = useAppRegistry((s) => s.closeApp);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "/" && !isEditable(event.target)) {
        event.preventDefault();
        if (activeAppId !== null) closeApp();
        else focusSearchFn?.();
      } else if (event.key === "Escape") {
        if (activeAppId !== null) {
          event.preventDefault();
          closeApp();
        } else {
          resetSearchFn?.();
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeAppId, closeApp]);
}
