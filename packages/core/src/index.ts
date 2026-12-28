/** ChipCanvas 的框架无关设计模型、布局规则与几何工具。 */

export type Point = { x: number; y: number };

export type ChipComponentPin = {
  name: string;
  side: "left" | "right";
  offset: number;
};

export type ChipComponent = {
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
  shape?: "rect" | "state";
  initial?: boolean;
};

export type ChipSymbolKind =
  | "resistor"
  | "capacitor"
  | "inductor"
  | "ground"
  | "terminal"
  | "junction"
  | "mux"
  | "divider";

export type ChipSymbol = {
  id: string;
  kind: ChipSymbolKind;
  position: Point;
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
};

export type ChipNetEndpoint = {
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
  bus?: boolean;
  arrow?: boolean;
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
  position: Point;
  color?: string;
  direction?: "in" | "out" | "inout";
  width?: number;
  componentId?: string;
  moduleId?: string;
};

export type ChipViewKind =
  | "architecture"
  | "clock-domain"
  | "power-domain"
  | "package-2d"
  | "ball-map"
  | "floorplan"
  | "memory-map"
  | "timing"
  | "fsm"
  | "stack-3d"
  | "application";

export type ChipBitField = {
  name: string;
  from: number;
  to: number;
  color?: string;
  description?: string;
};

export type ChipRegister = {
  id: string;
  label: string;
  address?: string;
  position: Point;
  width?: number;
  bits: ChipBitField[];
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

export type ChipTimingLevel = "high" | "low" | "z" | "data";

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

export type ChipTimingMarker = { at: number; label?: string };

export type ChipTiming = {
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

export type ChipPlacement = {
  x: number;
  y: number;
  width?: number;
  height?: number;
  locked?: boolean;
  visible?: boolean;
};

export type ChipView = {
  id: string;
  label?: string;
  kind: ChipViewKind;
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
  connections: ChipConnection[];
  nets?: ChipNet[];
  registers?: ChipRegister[];
  ballMaps?: ChipBallMap[];
  timing?: ChipTiming;
  stacks?: ChipStack[];
  views?: ChipView[];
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

/** 寄存器位域行的内容尺寸（位编号与名称绘制在行上方）。 */
export function registerSize(register: ChipRegister): {
  width: number;
  height: number;
} {
  return { width: register.width ?? 640, height: 40 };
}

/** BGA 球栅阵列的内容尺寸，含行列编号边距。 */
export function ballMapSize(map: ChipBallMap): {
  width: number;
  height: number;
} {
  const pitch = map.pitch ?? 44;
  return {
    width: map.columns.length * pitch + 56,
    height: map.rows.length * pitch + 56,
  };
}

/** 时序波形的内容尺寸：左侧信号名列加时间轴。 */
export function timingSize(timing: ChipTiming): {
  width: number;
  height: number;
} {
  const scale = timing.scale ?? 60;
  return {
    width: 120 + timing.duration * scale + 24,
    height: timing.signals.length * 64 + 56,
  };
}

/** 堆叠侧视图的内容尺寸，含伪 3D 深度偏移。 */
export function stackSize(stack: ChipStack): { width: number; height: number } {
  const depth = stack.depth ?? 26;
  const gap = stack.layerGap ?? 34;
  const widths = stack.layers.map((layer) => layer.width ?? 260);
  const heights = stack.layers.map((layer) => layer.height ?? 30);
  const totalHeight =
    heights.reduce((sum, height) => sum + height, 0) +
    gap * Math.max(0, stack.layers.length - 1);
  return {
    width: Math.max(...widths, 0) + depth + 8,
    height: totalHeight + depth + 32,
  };
}

/** 将旧版连接对象转换为带端点引用的网络对象，保持数据格式向后兼容。 */
export function normalizeNets(diagram: ChipDiagram): ChipNet[] {
  const legacyNets = diagram.connections.map((connection) => ({
    id: connection.id,
    source: endpointReference(connection.source, diagram),
    target: endpointReference(connection.target, diagram),
    label: connection.label,
    kind: connection.kind,
    bus: connection.bus,
  }));
  return diagram.nets?.length ? diagram.nets : legacyNets;
}

function endpointReference(id: string, diagram: ChipDiagram): ChipNetEndpoint {
  if (diagram.ports?.some((port) => port.id === id)) return { portId: id };
  if (diagram.symbols?.some((symbol) => symbol.id === id))
    return { symbolId: id };
  return { componentId: id };
}

/** 按组件声明的层级与顺序生成可预测的初始布局。 */
export function layoutDiagram(
  diagram: ChipDiagram,
  options: LayoutOptions = {},
  view?: ChipView,
): LayoutResult {
  const direction = options.direction ?? "right";
  const layerGap = options.layerGap ?? 110;
  const componentGap = options.componentGap ?? 42;
  const padding = options.padding ?? 48;
  const layers = new Map<number, ChipComponent[]>();

  for (const component of diagram.components) {
    const layer = layers.get(component.layer) ?? [];
    layer.push(component);
    layers.set(component.layer, layer);
  }

  const orderedLayers = [...layers.entries()].sort(
    ([left], [right]) => left - right,
  );
  const positions: Record<string, Point> = {};
  let cursor = padding;
  let crossExtent = 0;

  orderedLayers.forEach(([, components], layerIndex) => {
    components.sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
    let crossCursor = padding;

    for (const component of components) {
      const width = component.width ?? 190;
      const height = component.height ?? 92;
      const placement = view?.placements[component.id];
      positions[component.id] = placement
        ? { x: placement.x, y: placement.y }
        : component.position
          ? { ...component.position }
          : direction === "right"
            ? { x: cursor, y: crossCursor }
            : { x: crossCursor, y: cursor };
      crossCursor += (direction === "right" ? height : width) + componentGap;
    }

    crossExtent = Math.max(crossExtent, crossCursor - componentGap + padding);
    const maxSize = Math.max(
      ...components.map((component) =>
        direction === "right"
          ? (component.width ?? 190)
          : (component.height ?? 92),
      ),
      0,
    );
    cursor += maxSize + (layerIndex < orderedLayers.length - 1 ? layerGap : 0);
  });

  const componentBounds = diagram.components.map((component) => {
    const position = positions[component.id];
    return {
      right: position.x + (component.width ?? 190),
      bottom: position.y + (component.height ?? 92),
    };
  });
  const groupBounds = (diagram.groups ?? []).map((group) => ({
    right: group.position.x + group.width,
    bottom: group.position.y + group.height,
  }));
  const extraBounds: { right: number; bottom: number }[] = [];
  for (const register of diagram.registers ?? []) {
    const size = registerSize(register);
    extraBounds.push({
      right: register.position.x + size.width,
      bottom: register.position.y + size.height,
    });
  }
  for (const map of diagram.ballMaps ?? []) {
    const size = ballMapSize(map);
    extraBounds.push({
      right: map.position.x + size.width,
      bottom: map.position.y + size.height,
    });
  }
  if (diagram.timing) {
    const position = diagram.timing.position ?? { x: 24, y: 24 };
    const size = timingSize(diagram.timing);
    extraBounds.push({
      right: position.x + size.width,
      bottom: position.y + size.height,
    });
  }
  for (const stack of diagram.stacks ?? []) {
    const size = stackSize(stack);
    extraBounds.push({
      right: stack.position.x + size.width,
      bottom: stack.position.y + size.height,
    });
  }
  const right = Math.max(
    ...componentBounds.map((bounds) => bounds.right),
    ...groupBounds.map((bounds) => bounds.right),
    ...extraBounds.map((bounds) => bounds.right),
    padding,
  );
  const bottom = Math.max(
    ...componentBounds.map((bounds) => bounds.bottom),
    ...groupBounds.map((bounds) => bounds.bottom),
    ...extraBounds.map((bounds) => bounds.bottom),
    padding,
  );
  return { positions, width: right + padding, height: bottom + padding };
}

/** 依次直角连接源端点、route 全部折点与目标端点；route 为空时用中点肘形走线。 */
export function routePoints(
  source: Point,
  route: Point[] | undefined,
  target: Point,
): Point[] {
  const middleX = (source.x + target.x) / 2;
  const waypoints = route?.length
    ? route
    : [
        { x: middleX, y: source.y },
        { x: middleX, y: target.y },
      ];
  const points: Point[] = [source];
  for (const point of waypoints) appendOrthogonalPoint(points, point);
  appendOrthogonalPoint(points, target);
  return points;
}

function appendOrthogonalPoint(points: Point[], target: Point) {
  const current = points.at(-1)!;
  if (current.x !== target.x && current.y !== target.y) {
    points.push({ x: target.x, y: current.y });
  }
  if (current.x !== target.x || current.y !== target.y) points.push(target);
}

/** 将折点列表转换为 SVG polyline 路径。 */
export function polylinePath(points: Point[]): string {
  return points.length
    ? points
        .map(
          (point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`,
        )
        .join(" ")
    : "";
}

/** 将组件位置映射到视图布局，供宿主保存独立的视图状态。 */
export function placementsFromPositions(
  positions: Record<string, Point>,
  previous: ChipView,
): ChipView {
  const placements = { ...previous.placements };
  for (const [id, position] of Object.entries(positions)) {
    placements[id] = { ...placements[id], ...position };
  }
  return { ...previous, placements };
}

/** 将连线端点转换为带直角拐点的 SVG 路径。 */
export function connectionPath(
  source: Point,
  sourceWidth: number,
  target: Point,
  targetHeight: number,
  direction: "right" | "down" = "right",
): string {
  if (direction === "right") {
    const startX = source.x + sourceWidth;
    const startY = source.y;
    const endX = target.x;
    const endY = target.y;
    const middleX = (startX + endX) / 2;
    return `M ${startX} ${startY} H ${middleX} V ${endY} H ${endX}`;
  }

  const startX = source.x;
  const startY = source.y + targetHeight;
  const endX = target.x;
  const endY = target.y;
  const middleY = (startY + endY) / 2;
  return `M ${startX} ${startY} V ${middleY} H ${endX} V ${endY}`;
}
