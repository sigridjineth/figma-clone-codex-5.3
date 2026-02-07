declare module "y-redis" {
  import type * as Y from "yjs";
  import type { Observable } from "lib0/observable";

  export class RedisPersistence extends Observable<string> {
    constructor(opts?: { redisOpts?: unknown; redisClusterOpts?: unknown });
    bindState(name: string, ydoc: Y.Doc): unknown;
    closeDoc(name: string): Promise<unknown> | void;
  }
}

