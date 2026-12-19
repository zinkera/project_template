import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { deleteEnvelope, getEnvelope, putEnvelope } from "./persist.ts";

/**
 * Launcher persistence server: stores zustand persist envelopes in sqlite
 * under GET/PUT/DELETE /api/persist/<key>. Zero runtime dependencies beyond
 * zod (the repo's boundary parser); Node runs this TypeScript directly, the
 * same way it runs the root scripts/*.ts.
 */

// Hard-coded, paired with the vite proxy target in apps/web/vite.config.ts —
// an env override on one side of the pair and not the other would split them
// silently. Same origin by construction (dev/preview proxy, one origin in
// production), so there are no CORS headers to misconfigure.
const PORT = 3001;

// Sanity cap for a single-user local template, not adversarial protection:
// the body is buffered and rejected after 'end'.
const MAX_BODY_BYTES = 1024 * 1024;

function respond(res: ServerResponse, status: number, body?: unknown): void {
  res.statusCode = status;
  if (body !== undefined) {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(body));
    return;
  }
  res.end();
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const match = /^\/api\/persist\/([\w.-]+)$/.exec(url.pathname);
  const method = req.method ?? "";

  if (!match?.[1] || !["GET", "PUT", "DELETE"].includes(method)) {
    respond(res, 404, { error: "not found" });
    return;
  }
  const key = match[1];

  let result;
  if (method === "GET") {
    result = getEnvelope(key);
  } else if (method === "PUT") {
    const rawBody = await readBody(req);
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      result = { status: 413, body: { error: "payload exceeds 1 MiB cap" } };
    } else {
      result = putEnvelope(key, rawBody);
    }
  } else {
    result = deleteEnvelope(key);
  }

  console.log(`${method} ${url.pathname} → ${result.status}`);
  respond(res, result.status, result.body);
}

const server = createServer((req, res) => {
  void handle(req, res).catch((error: unknown) => {
    console.error(`launcher server: request failed:`, error);
    if (!res.headersSent) {
      respond(res, 500, { error: "internal error" });
    } else {
      res.end();
    }
  });
});

server.listen(PORT, () => {
  console.log(`launcher server listening on http://localhost:${PORT}`);
});
