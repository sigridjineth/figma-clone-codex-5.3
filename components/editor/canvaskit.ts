import type { CanvasKit } from "canvaskit-wasm";

let ckPromise: Promise<CanvasKit> | null = null;

type CanvasKitInit = (opts: {
  locateFile: (file: string) => string;
}) => Promise<CanvasKit>;

export function loadCanvasKit(): Promise<CanvasKit> {
  if (ckPromise) return ckPromise;

  ckPromise = import("canvaskit-wasm/bin/full/canvaskit").then(async (mod: unknown) => {
    const maybeDefault = (mod as { default?: unknown }).default;
    const init = (typeof maybeDefault === "function" ? maybeDefault : mod) as unknown;
    if (typeof init !== "function") {
      throw new Error("CanvasKitInit: unexpected module shape");
    }

    return (init as CanvasKitInit)({
      locateFile: (file: string) => `/canvaskit/${file}`,
    });
  });

  return ckPromise;
}
