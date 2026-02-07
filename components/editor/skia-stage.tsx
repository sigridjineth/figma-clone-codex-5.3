"use client";

import * as React from "react";
import type * as Y from "yjs";
import type { Awareness } from "y-protocols/awareness";
import type { CanvasKit, Font, Paint, PathEffect, Surface, TextBlob } from "canvaskit-wasm";

import { loadCanvasKit } from "@/components/editor/canvaskit";
import { ckColor } from "@/components/editor/ck-color";
import { createNode, patchNode } from "@/components/editor/doc";
import type { SceneNode, Tool, UserPresence } from "@/components/editor/types";

type Viewport = { panX: number; panY: number; zoom: number };

type PaintSet = {
  fill: Paint;
  stroke: Paint;
  gridMajor: Paint;
  gridMinor: Paint;
  sel: Paint;
  handle: Paint;
  dash: PathEffect;
  cursor: Paint;
  cursorText: Paint;
};

export type SkiaStageHandle = {
  exportPNG: () => Promise<void>;
};

export const SkiaStage = React.forwardRef<SkiaStageHandle, {
  ydoc: Y.Doc;
  nodes: SceneNode[];
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  tool: Tool;
  setTool: (t: Tool) => void;
  awareness: Awareness | null;
  self: UserPresence;
  readOnly: boolean;
}>(
  function SkiaStage(
    {
      ydoc,
      nodes,
      selectedId,
      setSelectedId,
      tool,
      setTool,
      awareness,
      self,
      readOnly,
    },
    ref,
  ) {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  const ckRef = React.useRef<CanvasKit | null>(null);
  const surfaceRef = React.useRef<Surface | null>(null);

  const dprRef = React.useRef(1);
  const lastSizeRef = React.useRef<{ w: number; h: number } | null>(null);
  const viewportRef = React.useRef<Viewport>({ panX: 120, panY: 90, zoom: 1 });
  const viewportState = React.useState(viewportRef.current);
  const viewport = viewportState[0];
  const setViewport = viewportState[1];

  const nodesRef = React.useRef<SceneNode[]>(nodes);
  React.useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  const selectedIdRef = React.useRef<string | null>(selectedId);
  React.useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const toolRef = React.useRef<Tool>(tool);
  React.useEffect(() => {
    toolRef.current = tool;
  }, [tool]);

  const draggingRef = React.useRef<
    | null
    | {
        kind: "pan";
        startX: number;
        startY: number;
        panX0: number;
        panY0: number;
      }
    | {
        kind: "move";
        id: string;
        startX: number;
        startY: number;
        x0: number;
        y0: number;
      }
    | {
        kind: "create";
        id: string;
        startX: number;
        startY: number;
      }
    | {
        kind: "resize";
        id: string;
        handle: "nw" | "ne" | "se" | "sw";
        startX: number;
        startY: number;
        x0: number;
        y0: number;
        w0: number;
        h0: number;
      }
  >(null);

  const paintsRef = React.useRef<PaintSet | null>(null);

  const textBlobCacheRef = React.useRef(
    new Map<string, { text: string; fontSize: number; blob: TextBlob }>(),
  );
  const fontRef = React.useRef<Font | null>(null);

  const rafRef = React.useRef<number | null>(null);

  const exportPNG = React.useCallback(async () => {
    const CanvasKit = ckRef.current;
    const surface = surfaceRef.current;
    if (!CanvasKit || !surface) return;

    const image = surface.makeImageSnapshot();
    const bytes = image.encodeToBytes(CanvasKit.ImageFormat.PNG);
    image.delete();
    if (!bytes) return;

    // Make TS happy: CanvasKit types allow SharedArrayBuffer-backed views.
    // Copy to a fresh Uint8Array with an ArrayBuffer.
    const safe = Uint8Array.from(bytes);
    const blob = new Blob([safe], { type: "image/png" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `figment-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }, []);

  React.useImperativeHandle(ref, () => ({ exportPNG }), [exportPNG]);

  function screenToWorld(pt: { x: number; y: number }) {
    const v = viewportRef.current;
    return {
      x: (pt.x - v.panX) / v.zoom,
      y: (pt.y - v.panY) / v.zoom,
    };
  }

  function getPointer(e: React.PointerEvent) {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function hitTest(world: { x: number; y: number }) {
    const list = nodesRef.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const n = list[i];
      if (n.locked) continue;
      const x0 = Math.min(n.x, n.x + n.w);
      const x1 = Math.max(n.x, n.x + n.w);
      const y0 = Math.min(n.y, n.y + n.h);
      const y1 = Math.max(n.y, n.y + n.h);

      if (n.type === "ellipse") {
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        const rx = (x1 - x0) / 2;
        const ry = (y1 - y0) / 2;
        const dx = (world.x - cx) / (rx || 1);
        const dy = (world.y - cy) / (ry || 1);
        if (dx * dx + dy * dy <= 1) return n.id;
      } else {
        if (world.x >= x0 && world.x <= x1 && world.y >= y0 && world.y <= y1) {
          return n.id;
        }
      }
    }
    return null;
  }

  function normalizeRect(x: number, y: number, w: number, h: number) {
    const left = w >= 0 ? x : x + w;
    const top = h >= 0 ? y : y + h;
    return { x: left, y: top, w: Math.abs(w), h: Math.abs(h) };
  }

  async function initSkia() {
    if (ckRef.current) return;
    const CanvasKit = await loadCanvasKit();
    ckRef.current = CanvasKit;

    const fill = new CanvasKit.Paint();
    fill.setAntiAlias(true);
    fill.setStyle(CanvasKit.PaintStyle.Fill);

    const stroke = new CanvasKit.Paint();
    stroke.setAntiAlias(true);
    stroke.setStyle(CanvasKit.PaintStyle.Stroke);

    const gridMajor = new CanvasKit.Paint();
    gridMajor.setAntiAlias(true);
    gridMajor.setStyle(CanvasKit.PaintStyle.Stroke);
    gridMajor.setStrokeWidth(1);
    gridMajor.setColor(CanvasKit.Color(20, 16, 10, 0.09));

    const gridMinor = new CanvasKit.Paint();
    gridMinor.setAntiAlias(true);
    gridMinor.setStyle(CanvasKit.PaintStyle.Stroke);
    gridMinor.setStrokeWidth(1);
    gridMinor.setColor(CanvasKit.Color(20, 16, 10, 0.04));

    const dash = CanvasKit.PathEffect.MakeDash([6, 4], 0);
    const sel = new CanvasKit.Paint();
    sel.setAntiAlias(true);
    sel.setStyle(CanvasKit.PaintStyle.Stroke);
    sel.setStrokeWidth(1.25);
    sel.setColor(CanvasKit.Color(0, 183, 168, 1));
    sel.setPathEffect(dash);

    const handle = new CanvasKit.Paint();
    handle.setAntiAlias(true);
    handle.setStyle(CanvasKit.PaintStyle.Fill);
    handle.setColor(CanvasKit.Color(0, 183, 168, 1));

    const cursor = new CanvasKit.Paint();
    cursor.setAntiAlias(true);
    cursor.setStyle(CanvasKit.PaintStyle.Fill);

    const cursorText = new CanvasKit.Paint();
    cursorText.setAntiAlias(true);
    cursorText.setStyle(CanvasKit.PaintStyle.Fill);
    cursorText.setColor(CanvasKit.Color(20, 16, 10, 0.86));

    paintsRef.current = {
      fill,
      stroke,
      gridMajor,
      gridMinor,
      sel,
      handle,
      dash,
      cursor,
      cursorText,
    };

    fontRef.current = new CanvasKit.Font(null, 16);
  }

  function recreateSurface() {
    const CanvasKit = ckRef.current;
    const canvasEl = canvasRef.current;
    if (!CanvasKit || !canvasEl) return;

    surfaceRef.current?.delete();
    const surface = CanvasKit.MakeCanvasSurface(canvasEl);
    if (!surface) throw new Error("CanvasKit surface init failed");
    surfaceRef.current = surface;
  }

  function resize() {
    const host = stageRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    dprRef.current = dpr;

    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.floor(r.width * dpr));
    const h = Math.max(1, Math.floor(r.height * dpr));

    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const last = lastSizeRef.current;
    if (!last || last.w !== w || last.h !== h || !surfaceRef.current) {
      lastSizeRef.current = { w, h };
      recreateSurface();
    }
  }

  function draw() {
    const CanvasKit = ckRef.current;
    const surface = surfaceRef.current;
    const paints = paintsRef.current;
    if (!CanvasKit || !surface || !paints) return;

    const dpr = dprRef.current;
    const v = viewportRef.current;

    const canvas = surface.getCanvas();
    canvas.clear(CanvasKit.Color(251, 246, 234, 1));

    canvas.save();
    canvas.scale(dpr, dpr);

    // Grid (world-space)
    canvas.save();
    canvas.translate(v.panX, v.panY);
    canvas.scale(v.zoom, v.zoom);

    const w = surface.width() / dpr;
    const h = surface.height() / dpr;
    const leftWorld = (-v.panX / v.zoom) - 50;
    const topWorld = (-v.panY / v.zoom) - 50;
    const rightWorld = leftWorld + w / v.zoom + 100;
    const bottomWorld = topWorld + h / v.zoom + 100;

    const minor = 20;
    const major = 100;
    const xStart = Math.floor(leftWorld / minor) * minor;
    const yStart = Math.floor(topWorld / minor) * minor;

    for (let x = xStart; x < rightWorld; x += minor) {
      const p = x % major === 0 ? paints.gridMajor : paints.gridMinor;
      canvas.drawLine(x, topWorld, x, bottomWorld, p);
    }
    for (let y = yStart; y < bottomWorld; y += minor) {
      const p = y % major === 0 ? paints.gridMajor : paints.gridMinor;
      canvas.drawLine(leftWorld, y, rightWorld, y, p);
    }

    // Nodes
    const list = nodesRef.current;
    for (const n of list) {
      const rect = CanvasKit.LTRBRect(n.x, n.y, n.x + n.w, n.y + n.h);

      if (n.fill && n.opacity > 0) {
        paints.fill.setColor(ckColor(CanvasKit, n.fill, n.opacity));
        if (n.type === "rect") {
          const rr = CanvasKit.RRectXY(rect, n.radius, n.radius);
          canvas.drawRRect(rr, paints.fill);
        } else if (n.type === "ellipse") {
          canvas.drawOval(rect, paints.fill);
        } else if (n.type === "text") {
          // Text background uses fill, but we keep it transparent by default.
        }
      }

      if (n.type === "text") {
        const font = fontRef.current;
        if (font) {
          font.setSize(n.fontSize);
          const cached = textBlobCacheRef.current.get(n.id);
          const needs =
            !cached || cached.text !== n.text || cached.fontSize !== n.fontSize;
          if (needs) {
            cached?.blob?.delete?.();
            const blob = CanvasKit.TextBlob.MakeFromText(n.text, font);
            textBlobCacheRef.current.set(n.id, {
              text: n.text,
              fontSize: n.fontSize,
              blob,
            });
          }
          const blob = textBlobCacheRef.current.get(n.id)?.blob;
          if (blob) {
            paints.stroke.setStyle(CanvasKit.PaintStyle.Fill);
            paints.stroke.setColor(ckColor(CanvasKit, n.stroke, n.opacity));
            // Baseline sits at y; we nudge down for a friendlier "top-left" anchor.
            canvas.drawTextBlob(blob, n.x, n.y + n.fontSize, paints.stroke);
          }
        }
      }

      if (n.strokeWidth > 0) {
        paints.stroke.setStyle(CanvasKit.PaintStyle.Stroke);
        paints.stroke.setStrokeWidth(n.strokeWidth);
        paints.stroke.setColor(ckColor(CanvasKit, n.stroke, n.opacity));
        if (n.type === "rect") {
          const rr = CanvasKit.RRectXY(rect, n.radius, n.radius);
          canvas.drawRRect(rr, paints.stroke);
        } else if (n.type === "ellipse") {
          canvas.drawOval(rect, paints.stroke);
        }
      }
    }

    // Awareness cursors (world-space)
    if (awareness) {
      const states = awareness.getStates();
      states.forEach((state, clientId) => {
        const s = state as unknown as {
          user?: UserPresence;
          cursor?: { x: number; y: number };
        };
        const user = s.user;
        const cursor = s.cursor;
        if (!user || !cursor) return;
        if (user.id === self.id) return;

        paints.cursor.setColor(ckColor(CanvasKit, user.color, 0.9));
        canvas.drawCircle(cursor.x, cursor.y, 4, paints.cursor);

        // name label
        const label = user.name || `User ${clientId}`;
        const font = fontRef.current;
        if (font) {
          font.setSize(12);
          const blob = CanvasKit.TextBlob.MakeFromText(label, font);
          const padX = 6;
          const padY = 4;
          // CanvasKit's TextBlob bounds API isn't consistently typed across builds.
          // Use a cheap estimate for the label pill width.
          const w = Math.max(44, label.length * 7.2) + padX * 2;
          const h = 16 + padY * 2;
          const r = CanvasKit.RRectXY(
            CanvasKit.LTRBRect(cursor.x + 8, cursor.y + 8, cursor.x + 8 + w, cursor.y + 8 + h),
            10,
            10,
          );
          paints.fill.setColor(CanvasKit.Color(255, 252, 245, 0.92));
          canvas.drawRRect(r, paints.fill);
          paints.stroke.setStyle(CanvasKit.PaintStyle.Stroke);
          paints.stroke.setStrokeWidth(1);
          paints.stroke.setColor(ckColor(CanvasKit, user.color, 0.75));
          canvas.drawRRect(r, paints.stroke);
          canvas.drawTextBlob(blob, cursor.x + 8 + padX, cursor.y + 8 + padY + 12, paints.cursorText);
          blob.delete();
        }
      });
    }

    // Selection
    const selId = selectedIdRef.current;
    if (selId) {
      const n = list.find((x) => x.id === selId);
      if (n) {
        paints.sel.setStrokeWidth(1.25 / v.zoom);
        const rect = CanvasKit.LTRBRect(n.x, n.y, n.x + n.w, n.y + n.h);
        canvas.drawRect(rect, paints.sel);

        const pts = [
          { x: n.x, y: n.y },
          { x: n.x + n.w, y: n.y },
          { x: n.x + n.w, y: n.y + n.h },
          { x: n.x, y: n.y + n.h },
        ];
        for (const p of pts) {
          const r = 4.2 / v.zoom;
          const r2 = 2.2 / v.zoom;
          canvas.drawCircle(p.x, p.y, r, paints.handle);
          paints.fill.setColor(CanvasKit.Color(255, 252, 245, 1));
          canvas.drawCircle(p.x, p.y, r2, paints.fill);
        }
      }
    }

    canvas.restore(); // world
    canvas.restore(); // dpr

    surface.flush();
    rafRef.current = requestAnimationFrame(draw);
  }

  React.useEffect(() => {
    let ro: ResizeObserver | null = null;
    let cancelled = false;
    const host = stageRef.current;

    (async () => {
      try {
        await initSkia();
        if (cancelled) return;

        resize();
        ro = new ResizeObserver(() => resize());
        if (host) ro.observe(host);

        if (rafRef.current == null) rafRef.current = requestAnimationFrame(draw);
      } catch (err) {
        console.error(err);
      }
    })();

    return () => {
      cancelled = true;
      if (ro && host) ro.unobserve(host);

      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;

      const paints = paintsRef.current;
      paintsRef.current = null;
      paints?.fill.delete();
      paints?.stroke.delete();
      paints?.gridMajor.delete();
      paints?.gridMinor.delete();
      paints?.sel.delete();
      paints?.handle.delete();
      paints?.dash.delete();
      paints?.cursor.delete();
      paints?.cursorText.delete();

      fontRef.current?.delete();
      fontRef.current = null;

      const cache = textBlobCacheRef.current;
      textBlobCacheRef.current = new Map();
      cache.forEach((v) => v.blob.delete());

      surfaceRef.current?.delete();
      surfaceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const onWheel = (ev: Event) => {
      const e = ev as WheelEvent;
      if (!stageRef.current) return;

      // Ctrl/⌘ wheel to zoom, plain wheel to pan.
      const isZoom = e.ctrlKey || e.metaKey;
      const v = viewportRef.current;

      if (isZoom) {
        e.preventDefault();
        const delta = Math.max(-0.25, Math.min(0.25, -e.deltaY / 500));
        const nextZoom = Math.max(0.1, Math.min(6, v.zoom * (1 + delta)));

        const r = stageRef.current.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        const wx = (mx - v.panX) / v.zoom;
        const wy = (my - v.panY) / v.zoom;

        // Zoom around cursor
        v.zoom = nextZoom;
        v.panX = mx - wx * v.zoom;
        v.panY = my - wy * v.zoom;

        setViewport({ ...v });
        return;
      }

      // Pan
      v.panX -= e.deltaX;
      v.panY -= e.deltaY;
      setViewport({ ...v });
    };

    const el = stageRef.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setViewport]);

  function onPointerDown(e: React.PointerEvent) {
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);

    const p = getPointer(e);
    const world = screenToWorld(p);

    if (awareness) {
      awareness.setLocalStateField("cursor", { x: world.x, y: world.y });
    }

    const t = toolRef.current;
    if (readOnly) {
      // View mode: allow panning, but never mutate the document.
      const v = viewportRef.current;
      draggingRef.current = {
        kind: "pan",
        startX: p.x,
        startY: p.y,
        panX0: v.panX,
        panY0: v.panY,
      };
      return;
    }

    if (t === "hand") {
      const v = viewportRef.current;
      draggingRef.current = {
        kind: "pan",
        startX: p.x,
        startY: p.y,
        panX0: v.panX,
        panY0: v.panY,
      };
      return;
    }

    if (t === "rect" || t === "ellipse") {
      const id = createNode(ydoc, {
        type: t,
        x: world.x,
        y: world.y,
        w: 1,
        h: 1,
        fill: "#f4efe2",
        stroke: "#15130f",
        strokeWidth: 1,
        radius: t === "rect" ? 18 : 0,
      });
      setSelectedId(id);
      draggingRef.current = { kind: "create", id, startX: world.x, startY: world.y };
      return;
    }

    if (t === "text") {
      const id = createNode(ydoc, {
        type: "text",
        x: world.x,
        y: world.y,
        w: 240,
        h: 44,
        fill: "#00000000",
        stroke: "#15130f",
        strokeWidth: 0,
      });
      patchNode(ydoc, id, { text: "Text", fontSize: 26 });
      setSelectedId(id);
      setTool("select");
      return;
    }

    // select tool
    if (t === "select") {
      const selId = selectedIdRef.current;
      if (selId) {
        const n = nodesRef.current.find((x) => x.id === selId);
        if (n) {
          const hz = viewportRef.current.zoom;
          const r = 10 / hz; // constant-ish screen radius

          const handles = [
            { handle: "nw" as const, x: n.x, y: n.y },
            { handle: "ne" as const, x: n.x + n.w, y: n.y },
            { handle: "se" as const, x: n.x + n.w, y: n.y + n.h },
            { handle: "sw" as const, x: n.x, y: n.y + n.h },
          ];

          for (const h of handles) {
            const dx = world.x - h.x;
            const dy = world.y - h.y;
            if (dx * dx + dy * dy <= r * r) {
              draggingRef.current = {
                kind: "resize",
                id: n.id,
                handle: h.handle,
                startX: world.x,
                startY: world.y,
                x0: n.x,
                y0: n.y,
                w0: n.w,
                h0: n.h,
              };
              return;
            }
          }
        }
      }
    }

    const hit = hitTest(world);
    if (!hit) {
      setSelectedId(null);
      return;
    }

    setSelectedId(hit);
    const node = nodesRef.current.find((n) => n.id === hit);
    if (!node) return;
    draggingRef.current = {
      kind: "move",
      id: node.id,
      startX: world.x,
      startY: world.y,
      x0: node.x,
      y0: node.y,
    };
  }

  function onPointerMove(e: React.PointerEvent) {
    const p = getPointer(e);
    const world = screenToWorld(p);

    if (awareness) awareness.setLocalStateField("cursor", { x: world.x, y: world.y });

    const drag = draggingRef.current;
    if (!drag) return;

    if (drag.kind === "pan") {
      const v = viewportRef.current;
      v.panX = drag.panX0 + (p.x - drag.startX);
      v.panY = drag.panY0 + (p.y - drag.startY);
      setViewport({ ...v });
      return;
    }

    if (readOnly) return;

    if (drag.kind === "move") {
      const dx = world.x - drag.startX;
      const dy = world.y - drag.startY;
      patchNode(ydoc, drag.id, { x: drag.x0 + dx, y: drag.y0 + dy });
      return;
    }

    if (drag.kind === "resize") {
      const dx = world.x - drag.startX;
      const dy = world.y - drag.startY;

      let x = drag.x0;
      let y = drag.y0;
      let w = drag.w0;
      let h = drag.h0;

      if (drag.handle === "se") {
        w = drag.w0 + dx;
        h = drag.h0 + dy;
      } else if (drag.handle === "sw") {
        x = drag.x0 + dx;
        w = drag.w0 - dx;
        h = drag.h0 + dy;
      } else if (drag.handle === "ne") {
        y = drag.y0 + dy;
        w = drag.w0 + dx;
        h = drag.h0 - dy;
      } else if (drag.handle === "nw") {
        x = drag.x0 + dx;
        y = drag.y0 + dy;
        w = drag.w0 - dx;
        h = drag.h0 - dy;
      }

      const nr = normalizeRect(x, y, w, h);
      patchNode(ydoc, drag.id, {
        x: nr.x,
        y: nr.y,
        w: Math.max(4, nr.w),
        h: Math.max(4, nr.h),
      });
      return;
    }

    if (drag.kind === "create") {
      const w = world.x - drag.startX;
      const h = world.y - drag.startY;
      const nr = normalizeRect(drag.startX, drag.startY, w, h);
      patchNode(ydoc, drag.id, { x: nr.x, y: nr.y, w: nr.w, h: nr.h });
      return;
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    draggingRef.current = null;
  }

  return (
    <div
      ref={stageRef}
      className="relative h-full w-full overflow-hidden rounded-[2rem] border border-[color:rgba(28,22,12,0.14)] bg-[color:rgba(255,255,255,0.35)] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <canvas ref={canvasRef} className="h-full w-full" />

      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[color:rgba(255,255,255,0.6)] px-3 py-1 text-xs text-[color:rgba(21,19,15,0.68)] shadow-[0_18px_45px_rgba(20,16,10,0.10)]">
        <span className="font-mono">{Math.round(viewport.zoom * 100)}%</span>
        <span className="text-[color:rgba(21,19,15,0.42)]">•</span>
        <span className="font-mono">
          {Math.round(viewport.panX)},{Math.round(viewport.panY)}
        </span>
      </div>
    </div>
  );
  },
);
