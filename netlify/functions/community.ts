import { Handler } from "@netlify/functions";
import { connectLambda, getStore, Store } from "@netlify/blobs";

interface VoteTally {
  up: number;
  down: number;
}

// Graceful fallback store for environments where Netlify Blobs isn't initialized yet
const memoryFallback = new Map<string, VoteTally>();

function sanitizeKey(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, '_')
    .slice(0, 110);
}

function getBlobsStore(event: any): Store | null {
  try {
    if (event) {
      connectLambda(event);
    }
    return getStore("hatty-community");
  } catch {
    return null;
  }
}

async function readTally(store: Store | null, key: string): Promise<VoteTally> {
  if (store) {
    try {
      const data = (await store.get(key, { type: "json" })) as Partial<VoteTally> | null;
      if (data && typeof data === "object") {
        return {
          up: Math.max(0, Number(data.up) || 0),
          down: Math.max(0, Number(data.down) || 0),
        };
      }
    } catch {
      // Fallback below
    }
  }
  const mem = memoryFallback.get(key);
  return mem ? { ...mem } : { up: 0, down: 0 };
}

async function writeTally(store: Store | null, key: string, tally: VoteTally): Promise<boolean> {
  const clean: VoteTally = {
    up: Math.max(0, Math.round(tally.up)),
    down: Math.max(0, Math.round(tally.down)),
  };
  memoryFallback.set(key, clean);
  if (memoryFallback.size > 500) {
    const oldest = memoryFallback.keys().next().value;
    if (oldest) memoryFallback.delete(oldest);
  }
  if (store) {
    try {
      await store.setJSON(key, clean);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function buildCallResponse(mode: string, day: string, tally: VoteTally, persistent: boolean) {
  const total = tally.up + tally.down;
  const upPct = total > 0 ? Math.round((tally.up / total) * 100) : 50;
  return {
    ok: true,
    type: "call",
    mode,
    day,
    up: tally.up,
    down: tally.down,
    total,
    upPct,
    downPct: 100 - upPct,
    live: true,
    persistent,
  };
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

export const handler: Handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  const store = getBlobsStore(event);
  const persistent = Boolean(store);

  if (event.httpMethod === "GET") {
    const type = event.queryStringParameters?.type;

    if (type === "call") {
      const mode = event.queryStringParameters?.mode === "world" ? "world" : "crypto";
      const day = sanitizeKey(event.queryStringParameters?.day || new Date().toISOString().slice(0, 10));
      const key = `call:${mode}:${day}`;
      const tally = await readTally(store, key);
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, "Cache-Control": "no-store, max-age=0" },
        body: JSON.stringify(buildCallResponse(mode, day, tally, persistent)),
      };
    }

    if (type === "pulse") {
      const rawIds = event.queryStringParameters?.ids || "";
      const idList = rawIds
        .split(",")
        .map(s => s.trim())
        .filter(Boolean)
        .slice(0, 40);

      const counts: Record<string, VoteTally> = {};
      await Promise.all(
        idList.map(async (id) => {
          const key = `pulse:${sanitizeKey(id)}`;
          const tally = await readTally(store, key);
          if (tally.up > 0 || tally.down > 0) {
            counts[id] = tally;
          }
        })
      );

      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, "Cache-Control": "no-store, max-age=0" },
        body: JSON.stringify({ ok: true, type: "pulse", counts, live: true, persistent }),
      };
    }

    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ ok: false, error: "Invalid community query type" }),
    };
  }

  if (event.httpMethod === "POST") {
    let body: any = null;
    try {
      body = event.body ? JSON.parse(event.body) : null;
    } catch {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ ok: false, error: "Invalid JSON body" }),
      };
    }

    if (!body || typeof body !== "object") {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({ ok: false, error: "Missing payload" }),
      };
    }

    if (body.type === "call") {
      const mode = body.mode === "world" ? "world" : "crypto";
      const day = sanitizeKey(body.day || new Date().toISOString().slice(0, 10));
      const direction = body.direction === "down" ? "down" : body.direction === "up" ? "up" : null;
      if (!direction) {
        return {
          statusCode: 400,
          headers: CORS_HEADERS,
          body: JSON.stringify({ ok: false, error: "Invalid direction" }),
        };
      }
      const key = `call:${mode}:${day}`;
      const tally = await readTally(store, key);
      if (direction === "up") tally.up += 1;
      else tally.down += 1;
      const saved = await writeTally(store, key, tally);
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
        body: JSON.stringify(buildCallResponse(mode, day, tally, saved)),
      };
    }

    if (body.type === "pulse") {
      const articleId = typeof body.articleId === "string" ? body.articleId.trim() : "";
      if (!articleId) {
        return {
          statusCode: 400,
          headers: CORS_HEADERS,
          body: JSON.stringify({ ok: false, error: "articleId is required" }),
        };
      }
      const prevVote = body.prevVote === "up" || body.prevVote === "down" ? body.prevVote : null;
      const nextVote = body.nextVote === "up" || body.nextVote === "down" ? body.nextVote : null;
      const key = `pulse:${sanitizeKey(articleId)}`;
      const tally = await readTally(store, key);
      if (prevVote === "up" && tally.up > 0) tally.up -= 1;
      if (prevVote === "down" && tally.down > 0) tally.down -= 1;
      if (nextVote === "up") tally.up += 1;
      if (nextVote === "down") tally.down += 1;
      const saved = await writeTally(store, key, tally);
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
        body: JSON.stringify({
          ok: true,
          type: "pulse",
          articleId,
          up: tally.up,
          down: tally.down,
          live: true,
          persistent: saved,
        }),
      };
    }

    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ ok: false, error: "Unsupported community action" }),
    };
  }

  return {
    statusCode: 405,
    headers: CORS_HEADERS,
    body: JSON.stringify({ ok: false, error: "Method not allowed" }),
  };
};
