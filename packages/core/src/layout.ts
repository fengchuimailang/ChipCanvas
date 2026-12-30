import { legendSize } from "./legend.js";
import { sectionOrigin, sectionGeometry } from "./packaging.js";
import { mapOrigin, mapSize } from "./maps.js";
import type {
  ChipDiagram,
  ChipComponent,
  ChipView,
  LayoutOptions,
  LayoutResult,
  Point,
  ChipRegister,
  ChipTiming,
  ChipPipeline,
  ChipStack,
  ChipBallMap,
} from "./model.js";

export function viewComponents(
  diagram: ChipDiagram,
  view?: ChipView,
): ChipComponent[] {
  if (!view) return diagram.components;
  return diagram.components
    .filter((c) => view.placements[c.id]?.visible !== false)
    .map((component) => {
      const placement = view.placements[component.id];
      if (placement?.width === undefined && placement?.height === undefined)
        return component;
      return {
        ...component,
        width: placement.width ?? component.width,
        height: placement.height ?? component.height,
      };
    });
}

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

export function pipelineSize(p: ChipPipeline) {
  const columns = p.rows.reduce((n, r) => Math.max(n, r.cycles.length), 0);
  const left = Math.max(
    150,
    ...p.rows.map((r) => r.instruction.length * 9 + 26),
  );
  return {
    columns,
    left,
    width: left + columns * 58,
    height: p.rows.length * 45 + 56,
  };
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

  const visible = viewComponents(diagram, view);
  for (const component of visible) {
    const layer = layers.get(component.layer) ?? [];
    layer.push(component);
    layers.set(component.layer, layer);
  }

  const orderedLayers = [...layers.entries()].sort(
    ([left], [right]) => left - right,
  );
  const positions: Record<string, Point> = {};
  let cursor = padding;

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

  const componentBounds = visible.map((component) => {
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
  for (const legend of view?.legends ?? []) {
    if (legend.visible === false) continue;
    const size = legendSize(legend);
    extraBounds.push({
      right: legend.position.x + size.width,
      bottom: legend.position.y + size.height,
    });
  }
  for (const { position, kind, label, value } of diagram.symbols ?? [])
    extraBounds.push({
      right: position.x + 32,
      bottom: position.y + (label || value ? 44 : kind === "ground" ? 14 : 32),
    });
  if (diagram.symbols?.length && !visible.length)
    for (const { position, side, label } of diagram.ports ?? [])
      extraBounds.push({
        right: position.x + (side === "right" ? 90 + label.length * 8 : 0),
        bottom: position.y + 25,
      });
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
  if (diagram.packageSection) {
    const { x, y } = diagram.packageSection.position ?? sectionOrigin;
    const { width, height } = sectionGeometry(diagram.packageSection);
    extraBounds.push({ right: x + width, bottom: y + height });
  }
  for (const map of [diagram.wafer, diagram.heatmap]) {
    if (!map) continue;
    const { x, y } = map.position ?? mapOrigin;
    const { width, height } = mapSize(map);
    extraBounds.push({ right: x + width, bottom: y + height });
  }
  if (diagram.pipeline) {
    const { x, y } = diagram.pipeline.position ?? { x: 48, y: 48 };
    const size = pipelineSize(diagram.pipeline);
    extraBounds.push({ right: x + size.width, bottom: y + size.height });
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
