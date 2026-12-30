/** ChipCanvas 的框架无关设计模型、布局规则与几何工具。 */

export type Point = { x: number; y: number };

export type ChipComponentPin = {
  name: string;
  side: "left" | "right";
  offset: number;
};

export type RenderMode = "text" | "icon" | "icon-text" | "detailed";

export type ChipComponent = import("./mcu.js").McuNode & {
  /** Registry name or a custom 24 × 24 SVG path. */
  icon?: string | { path: string };
  iconPosition?: "left" | "top";
  renderMode?: RenderMode;
  id: string;
  label: string;
  description?: string;
  group?: string;
  moduleId?: string;
  layer: number;
  order?: number;
  position?: Point;
  width?: number;
  height?: number;
  color?: string;
  pins?: ChipComponentPin[];
  labelPlacement?: "center" | "top";
};

export type ChipSymbolKind = import("@chipcanvas/symbols").SymbolKind;

export type ChipSymbol = {
  id: string;
  kind: ChipSymbolKind;
  position: Point;
  mirror?: "horizontal" | "vertical";
  rotation?: 0 | 90 | 180 | 270;
  label?: string;
  value?: string;
  labelSide?: "left" | "right" | "top" | "bottom";
};

export type ChipConnection = {
  id: string;
  source: string;
  target: string;
  label?: string;
  kind?: "data" | "control" | "clock" | "reset" | "power";
  bus?: boolean;
  arrow?: boolean | "both";
};

export type ChipNetEndpoint = {
  side?: "left" | "right" | "top" | "bottom";
  componentId?: string;
  portId?: string;
  symbolId?: string;
  pin?: string;
};

export type ChipNet = {
  id: string;
  source: ChipNetEndpoint;
  target: ChipNetEndpoint;
  label?: string;
  kind?: "data" | "control" | "clock" | "reset" | "power";
  width?: number;
  showWidth?: boolean;
  bus?: boolean;
  arrow?: boolean | "both";
  /** Branches sharing a physical bus are highlighted together. */
  busId?: string;
  curve?: boolean;
  route?: Point[];
};

export type ChipGroup = {
  id: string;
  label: string;
  moduleId?: string;
  position: Point;
  width: number;
  height: number;
  color?: string;
  parentId?: string;
  labelSize?: number;
};

export type ChipModule = {
  id: string;
  label: string;
  parentId?: string;
  description?: string;
};

export type ChipPort = {
  id: string;
  label: string;
  side: "left" | "right" | "top" | "bottom";
  pin?: number;
  /** Label next to the endpoint, rotated on top/bottom edges. */
  compact?: boolean;
  position: Point;
  color?: string;
  /** Electrical role used by pinout renderers and importers. */
  kind?: ChipPortKind;
  /** Alternate functions advertised by the package data source. */
  functions?: string[];
  direction?: "in" | "out" | "inout";
  width?: number;
  componentId?: string;
  moduleId?: string;
};

export type ChipPortKind = "signal" | "power" | "ground" | "nc";

export type ChipViewKind = import("./diagrams.js").DiagramKind;

export type ChipBitField = {
  id?: string;
  reserved?: boolean;
  values?: { name: string; value?: string; description?: string }[];
  name: string;
  from: number;
  to: number;
  color?: string;
  description?: string;
  access?: ChipAccess;
  modifiedWriteValues?: ChipModifiedWriteValues;
};

export type ChipAccess =
  | "read-only"
  | "write-only"
  | "read-write"
  | "writeOnce"
  | "read-writeOnce";

export type ChipModifiedWriteValues =
  | "oneToClear"
  | "oneToSet"
  | "oneToToggle"
  | "zeroToClear"
  | "zeroToSet"
  | "zeroToToggle"
  | "clear"
  | "set"
  | "modify";

export type ChipMemoryRegion = {
  id: string;
  label: string;
  start: string;
  end: string;
  access?: ChipAccess;
  origin: "declared" | "inferred" | "manual";
};

export type ChipRegister = {
  peripheral?: string;
  offset?: string;
  size?: number;
  resetValue?: string;
  resetMask?: string;
  description?: string;
  id: string;
  label: string;
  address?: string;
  position: Point;
  width?: number;
  bits: ChipBitField[];
  access?: ChipAccess;
};

export type ChipBallKind = "signal" | "power" | "ground" | "nc";

export type ChipBall = {
  row: string;
  col: number;
  label?: string;
  kind?: ChipBallKind;
};

export type ChipBallMap = {
  id: string;
  label?: string;
  position: Point;
  rows: string[];
  columns: number[];
  pitch?: number;
  balls: ChipBall[];
};

export type ChipTimingLevel = "high" | "low" | "z" | "x" | "data";

export type ChipTimingTransition = {
  at: number;
  to: ChipTimingLevel;
  label?: string;
};

export type ChipTimingSignal = {
  id: string;
  label: string;
  initial: ChipTimingLevel;
  transitions?: ChipTimingTransition[];
};

export type ChipTimingMarker = { at: number; end?: number; label?: string };

export type ChipTiming = {
  spi?: import("./mcu.js").SpiOptions;
  id: string;
  unit?: string;
  scale?: number;
  duration: number;
  position?: Point;
  signals: ChipTimingSignal[];
  markers?: ChipTimingMarker[];
};

export type ChipStackLayer = {
  id: string;
  label: string;
  description?: string;
  width?: number;
  height?: number;
  color?: string;
};

export type ChipStackTsv = {
  x: number;
  from: string;
  to: string;
  label?: string;
};

export type ChipStack = {
  id: string;
  label?: string;
  position: Point;
  layers: ChipStackLayer[];
  layerGap?: number;
  depth?: number;
  tsvs?: ChipStackTsv[];
};

/** Each row is an instruction. The first entry is cycle 1. Null denotes an idle cycle. */
export type ChipPipeline = {
  position?: Point;
  rows: { instruction: string; cycles: (string | null)[] }[];
  activeCycle?: number;
};
export type ChipPlacement = {
  x: number;
  y: number;
  width?: number;
  height?: number;
  locked?: boolean;
  visible?: boolean;
};

export type ChipLegendItem = {
  label: string;
  color: string;
  /** Explicit view-local color binding for categorical legends. */
  componentIds?: string[];
  line?: "solid" | "dashed" | "bus" | "arrow" | "both";
  symbol?: "dot" | "ring" | "diamond" | "cross";
};

export type ChipLegend = {
  id: string;
  title?: string;
  type: "categorical" | "line" | "gradient" | "symbol";
  position: Point;
  visible?: boolean;
  columns?: number;
  items: ChipLegendItem[];
};

export type ChipView = {
  targetId?: string;
  scale?: "compact" | "proportional";
  bitsPerRow?: 8 | 16 | 32;
  showKey?: boolean;
  legends?: ChipLegend[];
  id: string;
  label?: string;
  kind: ChipViewKind;
  wiring?: import("./diagrams.js").Wiring;
  template?: string;
  variant?: string;
  placements: Record<string, ChipPlacement>;
  routes?: Record<string, Point[]>;
  viewport?: { width: number; height: number };
};

export type ChipDiagram = {
  title: string;
  modules?: ChipModule[];
  groups?: ChipGroup[];
  ports?: ChipPort[];
  symbols?: ChipSymbol[];
  components: ChipComponent[];
  /** Shorthand for constructing standalone diagrams. Projects persist typed nets. */
  connections?: ChipConnection[];
  nets?: ChipNet[];
  registers?: ChipRegister[];
  ballMaps?: ChipBallMap[];
  packageSection?: import("./packaging.js").PackageSection;
  wafer?: import("./maps.js").ChipWafer;
  heatmap?: import("./maps.js").ChipHeatmap;
  pipeline?: ChipPipeline;
  timing?: ChipTiming;
  frame?: import("./mcu.js").ChipFrame;
  stacks?: ChipStack[];
  regions?: ChipMemoryRegion[];
};

export type LayoutOptions = {
  direction?: "right" | "down";
  layerGap?: number;
  componentGap?: number;
  padding?: number;
};

export type LayoutResult = {
  positions: Record<string, Point>;
  width: number;
  height: number;
};
