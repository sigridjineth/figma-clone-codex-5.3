import "dotenv/config";

import http from "node:http";
import type { IncomingMessage } from "node:http";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { prisma } from "../lib/db";
import { SESSION_COOKIE, verifySession } from "../lib/session";
import type { WSSharedDoc } from "@y/websocket-server/utils";
import type { RawData, WebSocket } from "ws";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";

const WS_PORT = Number(process.env.WS_PORT ?? "1234");

// Important: @y/websocket-server/utils is CJS and depends on CJS Yjs. If we import
// ESM y-protocols/y-redis, Node can load a second Yjs copy and break instanceof checks.
const cjsRequire = createRequire(import.meta.url);
const syncProtocol = cjsRequire(
  "y-protocols/dist/sync.cjs",
) as typeof import("y-protocols/sync");
const awarenessProtocol = cjsRequire(
  "y-protocols/dist/awareness.cjs",
) as typeof import("y-protocols/awareness");

function parseCookie(header: string | null | undefined) {
  const out: Record<string, string> = {};
  if (!header) return out;
  const parts = header.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function parseDocName(reqUrl: string | undefined | null) {
  // Incoming: "/file-<id>?share=<shareId>"
  const url = new URL(reqUrl ?? "/", "http://localhost");
  return { pathname: url.pathname, docName: url.pathname.slice(1), url };
}

async function canAccessFile(args: {
  userId: string | null;
  fileId: string;
  shareId: string | null;
}) {
  const { userId, fileId, shareId } = args;

  // Share links are view-only. If a shareId is present, we require it to be valid,
  // and we enforce read-only at the websocket protocol layer.
  if (shareId) {
    const file = await prisma.file.findFirst({
      where: { id: fileId, shareId },
      select: { id: true },
    });
    return file ? { ok: true as const, readOnly: true as const } : { ok: false as const };
  }

  if (!userId) return { ok: false as const };

  const file = await prisma.file.findFirst({
    where: {
      id: fileId,
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    select: {
      ownerId: true,
      members: {
        where: { userId },
        select: { role: true },
        take: 1,
      },
    },
  });
  if (!file) return { ok: false as const };

  if (file.ownerId === userId) return { ok: true as const, readOnly: false as const };

  const role = file.members[0]?.role ?? null;
  if (!role) return { ok: false as const };

  return { ok: true as const, readOnly: role === "VIEWER" };
}

async function main() {
  const useRedis = Boolean(process.env.REDIS_URL);

  // Must be set before importing @y/websocket-server/utils (it reads env at module init time).
  if (useRedis) {
    // Ensure the upstream module doesn't initialize LevelDB persistence when Redis is in use.
    delete process.env.YPERSISTENCE;
  } else {
    process.env.YPERSISTENCE ??= "./data/yjs";
    await mkdir(process.env.YPERSISTENCE, { recursive: true });
  }

  const { WebSocketServer } = await import("ws");
  const { docs, getPersistence, getYDoc, setPersistence, setupWSConnection } =
    cjsRequire("@y/websocket-server/utils") as typeof import("@y/websocket-server/utils");

  // Optional: production-ready persistence + multi-instance propagation via Redis.
  if (useRedis) {
    const { RedisPersistence } = cjsRequire("y-redis") as typeof import("y-redis");
    const rp = new RedisPersistence({ redisOpts: process.env.REDIS_URL });
    setPersistence({
      provider: rp,
      bindState: (docName: string, doc: WSSharedDoc) => rp.bindState(docName, doc),
      writeState: async (docName: string) => {
        await rp.closeDoc(docName);
      },
    });
    console.log("[ws] using Redis persistence");
  }

  const wsReadyStateConnecting = 0;
  const wsReadyStateOpen = 1;
  const pingTimeout = 30000;

  const messageSync = 0;
  const messageAwareness = 1;

  const toUint8Array = (data: RawData): Uint8Array => {
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data));
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  };

  const closeConn = (doc: WSSharedDoc, conn: WebSocket) => {
    if (doc.conns.has(conn)) {
      const controlledIds = doc.conns.get(conn);
      doc.conns.delete(conn);
      awarenessProtocol.removeAwarenessStates(
        doc.awareness,
        Array.from(controlledIds ?? []),
        null,
      );

      if (doc.conns.size === 0) {
        const persistence = getPersistence();
        if (persistence !== null) {
          persistence
            .writeState(doc.name, doc)
            .catch(() => null)
            .finally(() => {
              doc.destroy();
            });
        } else {
          doc.destroy();
        }
        docs.delete(doc.name);
      }
    }
    try {
      conn.close();
    } catch {
      // ignore
    }
  };

  const send = (doc: WSSharedDoc, conn: WebSocket, m: Uint8Array) => {
    if (conn.readyState !== wsReadyStateConnecting && conn.readyState !== wsReadyStateOpen) {
      closeConn(doc, conn);
      return;
    }
    try {
      conn.send(m, {}, (err) => {
        if (err) closeConn(doc, conn);
      });
    } catch {
      closeConn(doc, conn);
    }
  };

  const messageListenerReadOnly = (conn: WebSocket, doc: WSSharedDoc, message: Uint8Array) => {
    try {
      const decoder = decoding.createDecoder(message);
      const messageType = decoding.readVarUint(decoder);

      switch (messageType) {
        case messageSync: {
          const syncType = decoding.readVarUint(decoder);

          // Read-only policy:
          // - allow SyncStep1 (client asks for state) and reply with SyncStep2
          // - ignore SyncStep2 and Update (client attempting to write)
          if (syncType === syncProtocol.messageYjsSyncStep1) {
            const encoder = encoding.createEncoder();
            encoding.writeVarUint(encoder, messageSync);
            syncProtocol.readSyncStep1(decoder, encoder, doc);
            if (encoding.length(encoder) > 1) send(doc, conn, encoding.toUint8Array(encoder));
          }
          break;
        }
        case messageAwareness: {
          awarenessProtocol.applyAwarenessUpdate(
            doc.awareness,
            decoding.readVarUint8Array(decoder),
            conn,
          );
          break;
        }
        default:
          break;
      }
    } catch (err) {
      console.error(err);
      // Keep parity with the upstream server (emit doc error but don't crash the process).
      (doc as unknown as { emit: (evt: string, args: unknown[]) => void }).emit("error", [
        err,
      ]);
    }
  };

  const setupWSReadonlyConnection = (
    conn: WebSocket,
    req: IncomingMessage,
    { docName = (req.url || "").slice(1).split("?")[0], gc = true } = {},
  ) => {
    conn.binaryType = "arraybuffer";

    const doc = getYDoc(docName, gc);
    doc.conns.set(conn, new Set());

    conn.on("message", (raw) => messageListenerReadOnly(conn, doc, toUint8Array(raw)));

    // Check if connection is still alive
    let pongReceived = true;
    const pingInterval = setInterval(() => {
      if (!pongReceived) {
        if (doc.conns.has(conn)) closeConn(doc, conn);
        clearInterval(pingInterval);
      } else if (doc.conns.has(conn)) {
        pongReceived = false;
        try {
          conn.ping();
        } catch {
          closeConn(doc, conn);
          clearInterval(pingInterval);
        }
      }
    }, pingTimeout);

    conn.on("close", () => {
      closeConn(doc, conn);
      clearInterval(pingInterval);
    });
    conn.on("pong", () => {
      pongReceived = true;
    });

    // Initial sync + awareness snapshot
    {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, messageSync);
      syncProtocol.writeSyncStep1(encoder, doc);
      send(doc, conn, encoding.toUint8Array(encoder));

      const awarenessStates = doc.awareness.getStates();
      if (awarenessStates.size > 0) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, messageAwareness);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(
            doc.awareness,
            Array.from(awarenessStates.keys()),
          ),
        );
        send(doc, conn, encoding.toUint8Array(encoder));
      }
    }
  };

  const subscribedDocs = new WeakSet<object>();
  const touchTimers = new Map<string, NodeJS.Timeout>();
  const scheduleTouch = (fileId: string) => {
    const prev = touchTimers.get(fileId);
    if (prev) clearTimeout(prev);

    touchTimers.set(
      fileId,
      setTimeout(async () => {
        touchTimers.delete(fileId);
        await prisma.file
          .update({ where: { id: fileId }, data: { updatedAt: new Date() } })
          .catch(() => null);
      }, 1200),
    );
  };

  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("ok\n");
  });

  const wss = new WebSocketServer({ server });

  wss.on("connection", async (conn, req) => {
    const { docName, url } = parseDocName(req.url);

    // We only host file docs. Anything else gets dropped.
    if (!docName.startsWith("file-")) {
      conn.close(1008, "Invalid document name");
      return;
    }

    const fileId = docName.slice("file-".length);
    if (!fileId) {
      conn.close(1008, "Invalid document name");
      return;
    }

    const cookie = parseCookie(req.headers.cookie);
    const token = cookie[SESSION_COOKIE] ?? null;
    const userId = token ? await verifySession(token).catch(() => null) : null;

    const shareId = url.searchParams.get("share");

    const access = await canAccessFile({ userId, fileId, shareId });
    if (!access.ok) {
      conn.close(4403, "Forbidden");
      return;
    }

    const doc = getYDoc(docName);
    if (!subscribedDocs.has(doc)) {
      subscribedDocs.add(doc);
      doc.on("update", () => scheduleTouch(fileId));
    }

    if (access.readOnly) {
      setupWSReadonlyConnection(conn, req, { docName });
    } else {
      setupWSConnection(conn, req, { docName });
    }
  });

  server.listen(WS_PORT, "0.0.0.0", () => {
    console.log(`[ws] yjs server on ws://localhost:${WS_PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
