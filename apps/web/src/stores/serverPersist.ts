import type { StateStorage } from "zustand/middleware";

/**
 * StateStorage backed by the launcher server (apps/server): zustand persist
 * envelopes travel as GET/PUT/DELETE `/api/persist/<key>` against an sqlite
 * file, reaching the server through the vite proxy in dev and preview.
 *
 * Failure behavior mirrors the stores' corrupt-payload discipline (see the
 * `merge` in stores/todos.ts): a read that cannot reach the server or comes
 * back non-OK starts the session empty with a directed console error — zustand
 * swallows a rejected `getItem` silently, so the adapter reports it itself.
 * A failed write keeps the in-memory state correct for the session and logs
 * per mutation; the loss is loud, not silent.
 *
 * localStorage is read exactly once, by the one-time migration in `getItem`:
 * when the server has no state for a key, a legacy `*-store-v1` payload is
 * pushed to the server and the key removed. It is never written again.
 */

const API_BASE = "/api/persist";

async function writeEnvelope(name: string, value: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/${name}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: value,
    });
    if (res.ok) return true;
    console.error(
      `server persist: write of "${name}" rejected (HTTP ${res.status}); the change stays in memory only`,
    );
    return false;
  } catch (error) {
    console.error(
      `server persist: cannot reach the launcher server, "${name}" change not persisted (${error})`,
    );
    return false;
  }
}

/**
 * One-time migration: the server has no state for `name`, so a leftover
 * localStorage payload (pre-#34 persistence) is pushed to the server. The
 * legacy key stays until the server has the data, so a failed push retries
 * on the next boot instead of dropping the data.
 */
async function migrateFromLocalStorage(name: string): Promise<string | null> {
  const legacy = localStorage.getItem(name);
  if (legacy === null) return null;
  try {
    JSON.parse(legacy);
  } catch (error) {
    console.error(
      `server persist: legacy "${name}" payload is not valid JSON, ignoring it (${error})`,
    );
    return null;
  }
  if (!(await writeEnvelope(name, legacy))) return null;
  localStorage.removeItem(name);
  return legacy;
}

async function readEnvelope(name: string): Promise<string | null> {
  const res = await fetch(`${API_BASE}/${name}`);
  if (res.status === 404) return migrateFromLocalStorage(name);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // The server returns the stored envelope verbatim; hand it through.
  return res.text();
}

export function createServerStorage(): StateStorage {
  // Writes are serialized per store so consecutive mutations cannot arrive
  // out of order and let a stale full-state PUT overwrite a newer one.
  let queue: Promise<unknown> = Promise.resolve();

  return {
    getItem: async (name) => {
      try {
        return await readEnvelope(name);
      } catch (error) {
        console.error(
          `server persist: cannot read "${name}" from the launcher server, starting empty (${error})`,
        );
        return null;
      }
    },
    setItem: (name, value) => {
      queue = queue
        .then(() => writeEnvelope(name, value))
        .catch(() => {
          // writeEnvelope already logged the directed error.
        });
      return queue;
    },
    removeItem: async (name) => {
      try {
        const res = await fetch(`${API_BASE}/${name}`, { method: "DELETE" });
        if (!res.ok) {
          console.error(`server persist: delete of "${name}" failed (HTTP ${res.status})`);
        }
      } catch (error) {
        console.error(`server persist: cannot reach the launcher server for delete (${error})`);
      }
    },
  };
}
