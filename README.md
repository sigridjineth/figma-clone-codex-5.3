Figment is a Figma-style collaborative design tool built with:

- **CanvasKit (Skia WASM)** for rendering
- **Yjs + WebSockets** for realtime collaboration (cursors + shared doc)
- **Next.js App Router** for the product UI + API routes
- **Prisma + SQLite** for users + file metadata

## Features

- Canvas tools: select/move/resize, hand (pan), rectangle, ellipse, text
- Layers + properties panels
- Realtime multi-cursor presence
- Share links (view-only, enforced in the WebSocket server)
- PNG export (CanvasKit snapshot)

## Local Dev

1. Install deps

```bash
npm install
```

2. Run migrations

```bash
npm run db:migrate
```

3. Start dev (Next.js + Yjs WS server)

```bash
npm run dev
```

Open `http://localhost:3000`, sign up, create a file, then open the same file in a second tab to test live cursors.

## Production

1. Build

```bash
npm run build
```

2. Start (Next.js + collaboration server)

```bash
npm start
```

## Env Vars

- `DATABASE_URL` (default: `file:./dev.db`)
- `SESSION_SECRET` (JWT signing secret)
- `WS_PORT` (default: `1234`)
- `NEXT_PUBLIC_WS_URL` (default: `ws://localhost:1234`)
- `YPERSISTENCE` (LevelDB dir; default: `./data/yjs`)
- `REDIS_URL` (optional; if set, Redis is used for Yjs persistence instead of LevelDB)

## Notes

- CanvasKit WASM is served from `public/canvaskit/canvaskit.wasm` (copied on `postinstall`).
- Yjs persistence is stored in `./data/yjs` (LevelDB) by default, or Redis when `REDIS_URL` is set.
