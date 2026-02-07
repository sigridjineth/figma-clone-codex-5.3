import * as Y from "yjs";
import type { NodePatch, NodeType, SceneNode } from "@/components/editor/types";

export const LOCAL_ORIGIN = Symbol("local-origin");

export function getNodesMap(ydoc: Y.Doc) {
  return ydoc.getMap<Y.Map<unknown>>("nodes");
}

export function getOrderArray(ydoc: Y.Doc) {
  return ydoc.getArray<string>("order");
}

export function getNodeMap(ydoc: Y.Doc, id: string) {
  return getNodesMap(ydoc).get(id) ?? null;
}

function asNum(v: unknown, fallback: number) {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function asStr(v: unknown, fallback: string) {
  return typeof v === "string" ? v : fallback;
}

function asBool(v: unknown, fallback: boolean) {
  return typeof v === "boolean" ? v : fallback;
}

export function snapshotNode(id: string, node: Y.Map<unknown>): SceneNode {
  const type = asStr(node.get("type"), "rect") as NodeType;
  const base = {
    id,
    type,
    name: asStr(node.get("name"), type),
    x: asNum(node.get("x"), 0),
    y: asNum(node.get("y"), 0),
    w: asNum(node.get("w"), 120),
    h: asNum(node.get("h"), 90),
    rotation: asNum(node.get("rotation"), 0),
    opacity: asNum(node.get("opacity"), 1),
    fill: asStr(node.get("fill"), "#f4efe2"),
    stroke: asStr(node.get("stroke"), "#15130f"),
    strokeWidth: asNum(node.get("strokeWidth"), 1),
    radius: asNum(node.get("radius"), 16),
    locked: asBool(node.get("locked"), false),
  };

  if (type === "text") {
    return {
      ...base,
      type: "text",
      text: asStr(node.get("text"), "Text"),
      fontSize: asNum(node.get("fontSize"), 20),
    };
  }

  if (type === "ellipse") return { ...base, type: "ellipse" };
  return { ...base, type: "rect" };
}

export function snapshotScene(ydoc: Y.Doc) {
  const nodes = getNodesMap(ydoc);
  const order = getOrderArray(ydoc);

  const out: SceneNode[] = [];
  for (const id of order.toArray()) {
    const n = nodes.get(id);
    if (n) out.push(snapshotNode(id, n));
  }
  return out;
}

export function createNode(
  ydoc: Y.Doc,
  input: {
    type: NodeType;
    x: number;
    y: number;
    w: number;
    h: number;
  } & NodePatch,
) {
  const id = globalThis.crypto?.randomUUID?.() ?? `n_${Math.random().toString(16).slice(2)}`;
  const node = new Y.Map<unknown>();

  const type = input.type;
  const name =
    input.name ??
    (type === "rect" ? "Rectangle" : type === "ellipse" ? "Ellipse" : "Text");

  node.set("type", type);
  node.set("name", name);
  node.set("x", input.x);
  node.set("y", input.y);
  node.set("w", input.w);
  node.set("h", input.h);
  node.set("rotation", input.rotation ?? 0);
  node.set("opacity", input.opacity ?? 1);
  node.set("fill", input.fill ?? "#f4efe2");
  node.set("stroke", input.stroke ?? "#15130f");
  node.set("strokeWidth", input.strokeWidth ?? 1);
  node.set("radius", input.radius ?? 16);
  node.set("locked", input.locked ?? false);

  if (type === "text") {
    node.set("text", input.text ?? "Text");
    node.set("fontSize", input.fontSize ?? 24);
  }

  ydoc.transact(() => {
    getNodesMap(ydoc).set(id, node);
    getOrderArray(ydoc).push([id]);
  }, LOCAL_ORIGIN);

  return id;
}

export function patchNode(ydoc: Y.Doc, id: string, patch: NodePatch) {
  const node = getNodeMap(ydoc, id);
  if (!node) return;

  ydoc.transact(() => {
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      node.set(k, v as unknown);
    }
  }, LOCAL_ORIGIN);
}

export function deleteNode(ydoc: Y.Doc, id: string) {
  const nodes = getNodesMap(ydoc);
  const order = getOrderArray(ydoc);

  ydoc.transact(() => {
    nodes.delete(id);
    const arr = order.toArray();
    const idx = arr.indexOf(id);
    if (idx !== -1) order.delete(idx, 1);
  }, LOCAL_ORIGIN);
}
