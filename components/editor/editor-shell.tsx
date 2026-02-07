"use client";

import * as React from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import type { Awareness } from "y-protocols/awareness";
import {
  ArrowLeft,
  Circle,
  Download,
  Hand,
  MousePointer2,
  Redo2,
  Share2,
  Square,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  deleteNode,
  getNodesMap,
  getOrderArray,
  patchNode,
  snapshotScene,
  LOCAL_ORIGIN,
} from "@/components/editor/doc";
import { cn } from "@/components/ui/cn";
import type { SceneNode, Tool, UserPresence } from "@/components/editor/types";
import { SkiaStage, type SkiaStageHandle } from "@/components/editor/skia-stage";

function colorFromId(id: string) {
  // Tiny deterministic palette.
  const palette = ["#00b7a8", "#e24c2f", "#1f6feb", "#0ea5e9", "#b45309"];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function labelForTool(t: Tool) {
  if (t === "select") return "Select";
  if (t === "hand") return "Hand";
  if (t === "rect") return "Rect";
  if (t === "ellipse") return "Ellipse";
  return "Text";
}

export function EditorShell({
  mode,
  file,
  user,
  shareId,
}: {
  mode: "edit" | "view";
  file: { id: string; name: string; shareId: string | null; ownerId: string };
  user: { id: string; email: string; name: string | null };
  shareId?: string;
}) {
  const readOnly = mode !== "edit";

  const [tool, setTool] = React.useState<Tool>("select");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const [wsStatus, setWsStatus] = React.useState<
    "connecting" | "connected" | "disconnected"
  >("connecting");
  const [synced, setSynced] = React.useState(false);

  const [share, setShare] = React.useState(file.shareId);
  const [toast, setToast] = React.useState<string | null>(null);

  const [ydoc, setYDoc] = React.useState<Y.Doc | null>(null);
  const [nodes, setNodes] = React.useState<SceneNode[]>([]);
  const [awareness, setAwareness] = React.useState<Awareness | null>(null);
  const [collaborators, setCollaborators] = React.useState<UserPresence[]>([]);
  const providerRef = React.useRef<WebsocketProvider | null>(null);
  const undoRef = React.useRef<Y.UndoManager | null>(null);
  const stageHandleRef = React.useRef<SkiaStageHandle | null>(null);

  const self: UserPresence = React.useMemo(
    () => ({
      id: user.id,
      name: user.name?.trim() || user.email.split("@")[0] || "You",
      color: colorFromId(user.id),
    }),
    [user.email, user.id, user.name],
  );

  React.useEffect(() => {
    if (readOnly) setTool("hand");
  }, [readOnly]);

  React.useEffect(() => {
    const d = new Y.Doc();
    setYDoc(d);

    return () => {
      providerRef.current?.destroy();
      providerRef.current = null;
      undoRef.current = null;
      setAwareness(null);
      setCollaborators([]);
      setNodes([]);
      d.destroy();
    };
  }, [file.id]);

  React.useEffect(() => {
    if (!ydoc) return;

    const wsUrl =
      (process.env.NEXT_PUBLIC_WS_URL as string | undefined) ??
      "ws://localhost:1234";

    const room = `file-${file.id}`;
    const provider = new WebsocketProvider(wsUrl, room, ydoc, {
      connect: true,
      params: shareId ? { share: shareId } : {},
    });
    providerRef.current = provider;

    provider.on("status", ({ status }) => setWsStatus(status));
    provider.on("sync", (isSynced: boolean) => setSynced(isSynced));

    provider.awareness.setLocalStateField("user", self);
    setAwareness(provider.awareness as unknown as Awareness);

    const nodes = getNodesMap(ydoc);
    const order = getOrderArray(ydoc);
    const undo = new Y.UndoManager([nodes, order], {
      trackedOrigins: new Set([LOCAL_ORIGIN]),
      captureTimeout: 350,
    });
    undoRef.current = undo;

    const syncNodes = () => setNodes(snapshotScene(ydoc));
    syncNodes();
    nodes.observeDeep(syncNodes);
    order.observe(syncNodes);

    const syncCollabs = () => {
      const users: UserPresence[] = [];
      provider.awareness.getStates().forEach((s) => {
        const u = (s as { user?: UserPresence }).user;
        if (u && u.id !== self.id) users.push(u);
      });
      setCollaborators(users.slice(0, 6));
    };
    syncCollabs();
    provider.awareness.on("change", syncCollabs);

    return () => {
      provider.awareness.off("change", syncCollabs);
      nodes.unobserveDeep(syncNodes);
      order.unobserve(syncNodes);
      provider.destroy();
      providerRef.current = null;
      undo.destroy();
      undoRef.current = null;
      setAwareness(null);
      setCollaborators([]);
    };
  }, [file.id, self, shareId, ydoc]);

  const selected = React.useMemo(
    () => (selectedId ? nodes.find((n) => n.id === selectedId) ?? null : null),
    [nodes, selectedId],
  );

  React.useEffect(() => {
    if (!selectedId) return;
    if (!nodes.some((n) => n.id === selectedId)) setSelectedId(null);
  }, [nodes, selectedId]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA"))
        return;

      const k = e.key.toLowerCase();

      if (!readOnly && (e.metaKey || e.ctrlKey) && k === "z") {
        e.preventDefault();
        const undo = undoRef.current;
        if (!undo) return;
        if (e.shiftKey) undo.redo();
        else undo.undo();
        return;
      }

      if (k === "v") setTool("select");
      if (k === "h") setTool("hand");
      if (k === "r") setTool("rect");
      if (k === "o") setTool("ellipse");
      if (k === "t") setTool("text");
      if (k === "escape") setSelectedId(null);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [readOnly]);

  async function onShare() {
    if (readOnly) return;
    let next = share;
    if (!next) {
      const res = await fetch(`/api/files/${file.id}/share`, { method: "POST" });
      const data = (await res.json().catch(() => null)) as
        | { shareId?: string; error?: string }
        | null;
      if (!res.ok || !data?.shareId) {
        setToast(data?.error ?? "Could not create share link.");
        return;
      }
      next = data.shareId;
      setShare(next);
    }

    const url = `${window.location.origin}/share/${next}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setToast("Share link copied.");
  }

  async function onExport() {
    await stageHandleRef.current?.exportPNG();
  }

  function onDeleteSelected() {
    if (!ydoc || !selectedId || readOnly) return;
    deleteNode(ydoc, selectedId);
    setSelectedId(null);
  }

  function onUndo() {
    if (readOnly) return;
    undoRef.current?.undo();
  }

  function onRedo() {
    if (readOnly) return;
    undoRef.current?.redo();
  }

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="h-full w-full">
      <div className="mx-auto flex h-full max-w-[1600px] flex-col px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link href={readOnly ? "/" : "/app"}>
              <Button variant="ghost" size="sm" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                {readOnly ? "Home" : "Dashboard"}
              </Button>
            </Link>
            <div className="ml-1 flex flex-col">
              <div className="flex items-center gap-2">
                <div className="font-[var(--font-display)] text-xl tracking-tight text-[var(--ink)]">
                  {file.name}
                </div>
                {readOnly ? (
                  <span className="rounded-full border border-[var(--border)] bg-[color:rgba(255,255,255,0.55)] px-2 py-0.5 text-[10px] font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.62)]">
                    VIEW ONLY
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 text-xs text-[color:rgba(21,19,15,0.6)]">
                <span
                  className={cn(
                    "inline-flex h-2 w-2 rounded-full",
                    wsStatus === "connected" && "bg-[var(--accent)]",
                    wsStatus === "connecting" && "bg-[color:rgba(226,76,47,0.6)]",
                    wsStatus === "disconnected" && "bg-[color:rgba(226,76,47,0.85)]",
                  )}
                />
                <span className="capitalize">{wsStatus}</span>
                <span className="text-[color:rgba(21,19,15,0.35)]">•</span>
                <span>{synced ? "Synced" : "Syncing…"}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center -space-x-2 sm:flex">
              <div
                className="relative z-10 grid h-9 w-9 place-items-center rounded-full border border-[var(--border)] bg-[color:rgba(255,255,255,0.65)] text-xs font-semibold text-[var(--ink)] shadow-[0_18px_45px_rgba(20,16,10,0.10)]"
                title={self.name}
                style={{ outline: `2px solid ${self.color}`, outlineOffset: "-2px" }}
              >
                {initials(self.name)}
              </div>
              {collaborators.map((u, idx) => (
                <div
                  key={`${u.id}-${idx}`}
                  className="grid h-9 w-9 place-items-center rounded-full border border-[var(--border)] bg-[color:rgba(255,255,255,0.65)] text-xs font-semibold text-[var(--ink)] shadow-[0_18px_45px_rgba(20,16,10,0.10)]"
                  title={u.name}
                  style={{ outline: `2px solid ${u.color}`, outlineOffset: "-2px" }}
                >
                  {initials(u.name)}
                </div>
              ))}
            </div>

            {!readOnly ? (
              <>
                <Button variant="outline" size="sm" onClick={onUndo} title="Undo (Ctrl/⌘+Z)">
                  <Undo2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRedo}
                  title="Redo (Shift+Ctrl/⌘+Z)"
                >
                  <Redo2 className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={onShare} title="Copy share link">
                  <Share2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Share</span>
                </Button>
              </>
            ) : null}

            <Button
              variant="outline"
              size="sm"
              onClick={onExport}
              title="Export PNG"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </div>
        </div>

        <div className="mt-4 grid flex-1 gap-4 lg:grid-cols-[280px_1fr_320px]">
          <Card className="hidden p-4 lg:block">
            <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
              TOOLS
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <ToolButton
                active={tool === "select"}
                icon={<MousePointer2 className="h-4 w-4" />}
                label="V Select"
                onClick={() => setTool("select")}
                disabled={readOnly}
              />
              <ToolButton
                active={tool === "hand"}
                icon={<Hand className="h-4 w-4" />}
                label="H Hand"
                onClick={() => setTool("hand")}
                disabled={readOnly}
              />
              <ToolButton
                active={tool === "rect"}
                icon={<Square className="h-4 w-4" />}
                label="R Rect"
                onClick={() => setTool("rect")}
                disabled={readOnly}
              />
              <ToolButton
                active={tool === "ellipse"}
                icon={<Circle className="h-4 w-4" />}
                label="O Ellipse"
                onClick={() => setTool("ellipse")}
                disabled={readOnly}
              />
              <ToolButton
                active={tool === "text"}
                icon={<Type className="h-4 w-4" />}
                label="T Text"
                onClick={() => setTool("text")}
                disabled={readOnly}
              />
            </div>

            <div className="mt-6 text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
              LAYERS
            </div>

            <div className="mt-3 space-y-1">
              {nodes.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[color:rgba(255,255,255,0.35)] px-4 py-3 text-sm text-[color:rgba(21,19,15,0.62)]">
                  No layers yet. Pick a tool and draw.
                </div>
              ) : (
                nodes
                  .slice()
                  .reverse()
                  .map((n) => (
                    <button
                      key={n.id}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2 text-left text-sm",
                        "transition-colors",
                        selectedId === n.id
                          ? "border-[color:rgba(0,183,168,0.35)] bg-[color:rgba(0,183,168,0.10)]"
                          : "border-[var(--border)] bg-[color:rgba(255,255,255,0.35)] hover:bg-[color:rgba(255,255,255,0.55)]",
                      )}
                      onClick={() => setSelectedId(n.id)}
                    >
                      <span className="truncate text-[color:rgba(21,19,15,0.8)]">
                        {n.name || n.type}
                      </span>
                      <span className="font-mono text-[10px] text-[color:rgba(21,19,15,0.48)]">
                        {n.type}
                      </span>
                    </button>
                  ))
              )}
            </div>
          </Card>

          <div className="min-h-[480px]">
            {ydoc ? (
              <SkiaStage
                ref={stageHandleRef}
                ydoc={ydoc}
                nodes={nodes}
                selectedId={selectedId}
                setSelectedId={setSelectedId}
                tool={tool}
                setTool={setTool}
                awareness={awareness}
                self={self}
                readOnly={readOnly}
              />
            ) : (
              <Card className="grid h-full min-h-[480px] place-items-center p-8">
                <div className="text-sm text-[color:rgba(21,19,15,0.68)]">
                  Loading CanvasKit…
                </div>
              </Card>
            )}
          </div>

          <Card className="p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
                  PROPERTIES
                </div>
                <div className="mt-2 text-sm text-[color:rgba(21,19,15,0.68)]">
                  {selected ? (
                    <span>
                      Editing{" "}
                      <span className="font-medium text-[var(--ink)]">
                        {selected.name || selected.type}
                      </span>
                    </span>
                  ) : (
                    <span>Select a layer to edit</span>
                  )}
                </div>
              </div>

              {!readOnly && selected ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDeleteSelected}
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : null}
            </div>

            {selected && ydoc ? (
              <div className="mt-4 space-y-3">
                <PropRow
                  label="Name"
                  value={selected.name}
                  onChange={(v) => patchNode(ydoc, selected.id, { name: v })}
                  readOnly={readOnly}
                />

                <div className="grid grid-cols-2 gap-3">
                  <PropRow
                    label="X"
                    value={String(Math.round(selected.x))}
                    onChange={(v) =>
                      patchNode(ydoc, selected.id, { x: Number(v) })
                    }
                    readOnly={readOnly}
                  />
                  <PropRow
                    label="Y"
                    value={String(Math.round(selected.y))}
                    onChange={(v) =>
                      patchNode(ydoc, selected.id, { y: Number(v) })
                    }
                    readOnly={readOnly}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <PropRow
                    label="W"
                    value={String(Math.round(selected.w))}
                    onChange={(v) =>
                      patchNode(ydoc, selected.id, { w: Math.max(1, Number(v)) })
                    }
                    readOnly={readOnly}
                  />
                  <PropRow
                    label="H"
                    value={String(Math.round(selected.h))}
                    onChange={(v) =>
                      patchNode(ydoc, selected.id, { h: Math.max(1, Number(v)) })
                    }
                    readOnly={readOnly}
                  />
                </div>

                {selected.type === "rect" ? (
                  <PropRow
                    label="Radius"
                    value={String(Math.round(selected.radius))}
                    onChange={(v) =>
                      patchNode(ydoc, selected.id, { radius: Math.max(0, Number(v)) })
                    }
                    readOnly={readOnly}
                  />
                ) : null}

                {selected.type === "text" ? (
                  <>
                    <PropRow
                      label="Text"
                      value={selected.text}
                      onChange={(v) => patchNode(ydoc, selected.id, { text: v })}
                      readOnly={readOnly}
                    />
                    <PropRow
                      label="Font size"
                      value={String(selected.fontSize)}
                      onChange={(v) =>
                        patchNode(ydoc, selected.id, {
                          fontSize: Math.max(6, Number(v)),
                        })
                      }
                      readOnly={readOnly}
                    />
                  </>
                ) : null}

                <div className="grid grid-cols-2 gap-3">
                  <ColorRow
                    label="Fill"
                    value={selected.fill}
                    onChange={(v) => patchNode(ydoc, selected.id, { fill: v })}
                    readOnly={readOnly}
                  />
                  <ColorRow
                    label="Stroke"
                    value={selected.stroke}
                    onChange={(v) => patchNode(ydoc, selected.id, { stroke: v })}
                    readOnly={readOnly}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <PropRow
                    label="Stroke width"
                    value={String(selected.strokeWidth)}
                    onChange={(v) =>
                      patchNode(ydoc, selected.id, {
                        strokeWidth: Math.max(0, Number(v)),
                      })
                    }
                    readOnly={readOnly}
                  />
                  <PropRow
                    label="Opacity"
                    value={String(Math.round(selected.opacity * 100))}
                    onChange={(v) =>
                      patchNode(ydoc, selected.id, {
                        opacity: Math.max(0, Math.min(1, Number(v) / 100)),
                      })
                    }
                    readOnly={readOnly}
                  />
                </div>

                <div className="rounded-3xl border border-[var(--border)] bg-[color:rgba(255,255,255,0.4)] p-4">
                  <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
                    QUICK TIP
                  </div>
                  <div className="mt-2 text-sm leading-6 text-[color:rgba(21,19,15,0.68)]">
                    Current tool:{" "}
                    <span className="font-medium text-[var(--ink)]">
                      {labelForTool(tool)}
                    </span>{" "}
                    (V/H/R/O/T). Ctrl or ⌘ wheel zooms.
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-3xl border border-[var(--border)] bg-[color:rgba(255,255,255,0.35)] p-4 text-sm text-[color:rgba(21,19,15,0.66)]">
                Select a layer or draw something new.
              </div>
            )}
          </Card>
        </div>
      </div>

      {toast ? (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border)] bg-[color:rgba(255,255,255,0.75)] px-5 py-2 text-sm text-[color:rgba(21,19,15,0.72)] shadow-[0_18px_45px_rgba(20,16,10,0.14)] backdrop-blur">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function ToolButton({
  icon,
  label,
  active,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      className={cn(
        "flex items-center gap-2 rounded-2xl border px-3 py-2 text-left text-sm transition-colors",
        active
          ? "border-[color:rgba(0,183,168,0.35)] bg-[color:rgba(0,183,168,0.10)]"
          : "border-[var(--border)] bg-[color:rgba(255,255,255,0.35)] hover:bg-[color:rgba(255,255,255,0.6)]",
        disabled && "opacity-50 pointer-events-none",
      )}
      onClick={onClick}
    >
      {icon}
      <span className="text-[color:rgba(21,19,15,0.72)]">{label}</span>
    </button>
  );
}

function PropRow({
  label,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  readOnly: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
        {label.toUpperCase()}
      </div>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        className={readOnly ? "opacity-80" : undefined}
      />
    </div>
  );
}

function ColorRow({
  label,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  readOnly: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="text-xs font-medium tracking-[0.18em] text-[color:rgba(21,19,15,0.58)]">
        {label.toUpperCase()}
      </div>
      <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[color:rgba(255,255,255,0.55)] px-3 py-2">
        <input
          type="color"
          value={value.startsWith("#") && value.length >= 4 ? value.slice(0, 7) : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          disabled={readOnly}
          className="h-7 w-9 cursor-pointer rounded-md border border-[color:rgba(28,22,12,0.18)] bg-transparent"
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
          className="w-full bg-transparent font-mono text-xs text-[color:rgba(21,19,15,0.7)] outline-none"
        />
      </div>
    </div>
  );
}
