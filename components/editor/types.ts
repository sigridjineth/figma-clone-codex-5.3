export type Tool = "select" | "hand" | "rect" | "ellipse" | "text";

export type NodeType = "rect" | "ellipse" | "text";

export type BaseNode = {
  id: string;
  type: NodeType;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number; // 0..1
  fill: string; // "#RRGGBB"
  stroke: string; // "#RRGGBB"
  strokeWidth: number;
  radius: number;
  locked: boolean;
};

export type TextNode = BaseNode & {
  type: "text";
  text: string;
  fontSize: number;
};

export type ShapeNode = BaseNode & {
  type: "rect" | "ellipse";
};

export type SceneNode = ShapeNode | TextNode;

export type UserPresence = {
  id: string;
  name: string;
  color: string;
};

// Helpful for patching Y.Map fields regardless of node subtype.
export type NodeFields = BaseNode & {
  text?: string;
  fontSize?: number;
};

export type NodePatch = Partial<NodeFields>;
