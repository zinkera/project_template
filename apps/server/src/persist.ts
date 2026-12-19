import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { z } from "zod";

/**
 * Registry of persist keys and the schema each key's `state` must satisfy.
 *
 * The keys mirror the zustand persist `name`s in `apps/web/src/stores/`;
 * the schemas mirror the client store schemas. The server is the authority
 * for what it accepts: a payload its schema rejects is a 400 and never
 * reaches the database. Adding a persisted store = one client store plus
 * one entry here.
 */
const todosStateSchema = z.object({
  todos: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      done: z.boolean(),
    }),
  ),
});

const favoritesStateSchema = z.object({
  favorites: z.array(z.string().min(1)),
});

const keySchemas: Record<string, z.ZodType> = {
  "todo-store-v1": todosStateSchema,
  "favorites-store-v1": favoritesStateSchema,
};

/**
 * The wire envelope zustand persist writes: `{ state, version }`. version
 * is kept so a future store migration can see what it is migrating.
 */
function envelopeSchema(key: string): z.ZodType {
  return z.object({
    state: keySchemas[key],
    version: z.number().int(),
  });
}

const dataDir = fileURLToPath(new URL("../data/", import.meta.url));
mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(join(dataDir, "launcher.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS persist_state (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )
`);

export interface PersistResult {
  status: number;
  body?: unknown;
}

export function getEnvelope(key: string): PersistResult {
  const row = db.prepare("SELECT value FROM persist_state WHERE key = ?").get(key);
  if (!row) return { status: 404, body: { error: `no persisted state for "${key}"` } };
  // Written by this server as validated JSON text; an externally corrupted
  // file surfaces as the route's 500, not as silent data loss.
  return { status: 200, body: JSON.parse(row.value as string) };
}

export function putEnvelope(key: string, rawBody: string): PersistResult {
  if (!(key in keySchemas)) {
    return { status: 400, body: { error: `unknown persist key "${key}"` } };
  }
  let envelope: unknown;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { error: `body is not valid JSON` } };
  }
  const result = envelopeSchema(key).safeParse(envelope);
  if (!result.success) {
    return {
      status: 400,
      body: { error: `persist payload failed schema validation: ${result.error.message}` },
    };
  }
  db.prepare(
    `INSERT INTO persist_state (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, rawBody, new Date().toISOString());
  return { status: 204 };
}

export function deleteEnvelope(key: string): PersistResult {
  if (!(key in keySchemas)) {
    return { status: 400, body: { error: `unknown persist key "${key}"` } };
  }
  db.prepare("DELETE FROM persist_state WHERE key = ?").run(key);
  return { status: 204 };
}
