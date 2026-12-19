import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";

import { createServerStorage } from "./serverPersist.ts";

const favoritesStateSchema = z.object({
  favorites: z.array(z.string().min(1)),
});

interface FavoritesState {
  /** App ids in the order they were favorited. May contain ids no longer in the registry. */
  favorites: string[];
  toggle: (id: string) => void;
}

/**
 * Favorite app ids persisted on the launcher server (sqlite via
 * apps/server). Same I/O discipline as the todo store: the rehydrated
 * payload is untrusted, so `merge` safeParses it and starts empty with a
 * directed console error on failure.
 */
export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set, get) => ({
      favorites: [],
      toggle: (id) => {
        const { favorites } = get();
        set({
          favorites: favorites.includes(id)
            ? favorites.filter((candidate) => candidate !== id)
            : [...favorites, id],
        });
      },
    }),
    {
      name: "favorites-store-v1",
      storage: createJSONStorage(createServerStorage),
      merge: (persisted, current) => {
        const result = favoritesStateSchema.safeParse(persisted);
        if (!result.success) {
          console.error(
            `favorites store: persisted state failed schema validation, starting empty (${result.error.message})`,
          );
          return current;
        }
        return { ...current, favorites: result.data.favorites };
      },
    },
  ),
);
