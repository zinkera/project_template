import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";

export const todoSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  done: z.boolean(),
});

export type Todo = z.infer<typeof todoSchema>;

const todoStateSchema = z.object({ todos: z.array(todoSchema) });

interface TodoState {
  todos: Todo[];
  add: (title: string) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
}

/**
 * Todo store with localStorage persistence. localStorage is a real I/O
 * boundary: the persisted payload is untrusted on rehydration, so `merge`
 * safeParses it against the schema. A failed parse starts the session
 * empty with a directed console error — the corrupt payload is unusable
 * either way, and a silent fallback would hide the data loss.
 */
export const useTodoStore = create<TodoState>()(
  persist(
    (set, get) => ({
      todos: [],
      add: (title) => {
        const trimmed = title.trim();
        if (!trimmed) return;
        set({
          todos: [
            ...get().todos,
            { id: crypto.randomUUID(), title: trimmed, done: false },
          ],
        });
      },
      toggle: (id) =>
        set({
          todos: get().todos.map((todo) =>
            todo.id === id ? { ...todo, done: !todo.done } : todo,
          ),
        }),
      remove: (id) => set({ todos: get().todos.filter((todo) => todo.id !== id) }),
    }),
    {
      name: "todo-store-v1",
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => {
        const result = todoStateSchema.safeParse(persisted);
        if (!result.success) {
          console.error(
            `todo store: persisted state failed schema validation, starting empty (${result.error.message})`,
          );
          return current;
        }
        return { ...current, todos: result.data.todos };
      },
    },
  ),
);
