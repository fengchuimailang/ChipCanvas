import { Background } from "./renderers/Background.js";
import { SymbolView } from "./renderers/SymbolView.js";
import { PortView } from "./renderers/PortView.js";
import { exportSvgFile, exportPngFile } from "./export.js";
/** ChipCanvas 的 React SVG 画布组件与架构图编辑状态。 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent, PointerEvent, WheelEvent } from "react";
import {
  layoutDiagram,
  normalizeNets,
  placementsFromPositions,
  polylinePath,
  registerSize,
  routePoints,
  type ChipBallKind,
  type ChipBallMap,
  type ChipComponent,
  type ChipDiagram,
  type ChipGroup,
  type ChipNet,
  type ChipNetEndpoint,
  type ChipPort,
  type ChipRegister,
  type ChipStack,
  type ChipSymbol,
  type ChipTiming,
  type ChipTimingLevel,
  type ChipView,
  type LayoutOptions,
  type Point,
} from "@chipcanvas/core";

export type ChipCanvasProps = {
  diagram: ChipDiagram;
  layoutOptions?: LayoutOptions;
  view?: ChipView;
  className?: string;
  onComponentClick?: (component: ChipComponent) => void;
  onPositionsChange?: (positions: Record<string, Point>) => void;
  onViewChange?: (view: ChipView) => void;
};

type DragState =
  | {
      kind: "component";
      id: string;
      pointer: Point;
      origin: Point;
      originPositions: Record<string, Point>;
    }
  | { kind: "pan"; pointer: Point; origin: Point };

type HistoryState = {
  past: Record<string, Point>[];
  future: Record<string, Point>[];
};

type ResolvedEndpoint = {
  point: Point;
  component?: ChipComponent;
  port?: ChipPort;
  symbol?: ChipSymbol;
};

type NetGeometry = { path: string; labelPoint: Point };

/** 提供可缩放、平移、选择、对齐和撤销重做的芯片架构画布。 */
export function ChipCanvas({
  diagram,
  layoutOptions,
  view,
  className,
  onComponentClick,
  onPositionsChange,
  onViewChange,
}: ChipCanvasProps) {
  const initialLayout = useMemo(
    () => layoutDiagram(diagram, layoutOptions, view),
    [diagram, layoutOptions, view],
  );
  const [positions, setPositions] = useState(initialLayout.positions);
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    future: [],
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeNetId, setActiveNetId] = useState<string>();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const dragState = useRef<DragState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const positionsRef = useRef(initialLayout.positions);

  const componentsById = useMemo(
    () =>
      new Map(diagram.components.map((component) => [component.id, component])),
    [diagram.components],
  );
  const portsById = useMemo(
    () => new Map((diagram.ports ?? []).map((port) => [port.id, port])),
    [diagram.ports],
  );
  const symbolsById = useMemo(
    () => new Map((diagram.symbols ?? []).map((symbol) => [symbol.id, symbol])),
    [diagram.symbols],
  );
  const nets = useMemo(() => normalizeNets(diagram), [diagram]);

  useEffect(() => {
    if (!samePositions(positionsRef.current, initialLayout.positions)) {
      positionsRef.current = initialLayout.positions;
      setPositions(initialLayout.positions);
      setHistory({ past: [], future: [] });
      setSelectedIds([]);
      setActiveNetId(undefined);
    }
  }, [initialLayout]);

  const currentView = view ?? {
    id: "default",
    kind: "architecture" as const,
    placements: {},
  };

  function pointerPosition(event: PointerEvent<SVGSVGElement>): Point {
    const matrix = svgRef.current?.getScreenCTM();
    if (!matrix) return { x: event.clientX, y: event.clientY };
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    );
    return { x: point.x, y: point.y };
  }

  function notifyPositions(next: Record<string, Point>) {
    onPositionsChange?.(next);
    onViewChange?.(placementsFromPositions(next, currentView));
  }

  function componentPosition(id: string): Point | undefined {
    return positions[id] ?? initialLayout.positions[id];
  }

  function commitPositions(next: Record<string, Point>, previous = positions) {
    positionsRef.current = next;
    setPositions(next);
    setHistory((current) => ({
      past: [...current.past, previous],
      future: [],
    }));
    notifyPositions(next);
  }

  function beginComponentDrag(
    event: PointerEvent<SVGGElement>,
    component: ChipComponent,
  ) {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragState.current = {
      kind: "component",
      id: component.id,
      pointer: pointerPosition(event as unknown as PointerEvent<SVGSVGElement>),
      origin: componentPosition(component.id) ?? { x: 0, y: 0 },
      originPositions: { ...positions },
    };
  }

  function beginPan(event: PointerEvent<SVGSVGElement>) {
    if (
      event.target instanceof Element &&
      event.target.closest(".chipcanvas__interactive")
    )
      return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragState.current = {
      kind: "pan",
      pointer: pointerPosition(event),
      origin: pan,
    };
  }

  function movePointer(event: PointerEvent<SVGSVGElement>) {
    const activeDrag = dragState.current;
    if (!activeDrag) return;
    const pointer = pointerPosition(event);
    const dx = pointer.x - activeDrag.pointer.x;
    const dy = pointer.y - activeDrag.pointer.y;
    if (activeDrag.kind === "pan") {
      setPan({ x: activeDrag.origin.x + dx, y: activeDrag.origin.y + dy });
      return;
    }
    const next = {
      ...positions,
      [activeDrag.id]: {
        x: activeDrag.origin.x + dx / zoom,
        y: activeDrag.origin.y + dy / zoom,
      },
    };
    positionsRef.current = next;
    setPositions(next);
    notifyPositions(next);
  }

  function endPointer() {
    const activeDrag = dragState.current;
    if (activeDrag?.kind === "component") {
      setPositions((current) => {
        if (samePositions(current, activeDrag.originPositions)) return current;
        setHistory((historyState) => ({
          past: [...historyState.past, activeDrag.originPositions],
          future: [],
        }));
        return current;
      });
    }
    dragState.current = null;
  }

  function handleWheel(event: WheelEvent<SVGSVGElement>) {
    event.preventDefault();
    setZoom((current) =>
      Math.min(2.5, Math.max(0.45, current * (event.deltaY < 0 ? 1.1 : 0.9))),
    );
  }

  function selectComponent(
    event: MouseEvent<SVGGElement>,
    component: ChipComponent,
  ) {
    setSelectedIds((current) =>
      event.shiftKey
        ? current.includes(component.id)
          ? current.filter((id) => id !== component.id)
          : [...current, component.id]
        : [component.id],
    );
    onComponentClick?.(component);
  }

  function undo() {
    setHistory((current) => {
      const previous = current.past.at(-1);
      if (!previous) return current;
      positionsRef.current = previous;
      setPositions(() => {
        notifyPositions(previous);
        return previous;
      });
      return {
        past: current.past.slice(0, -1),
        future: [positions, ...current.future],
      };
    });
  }

  function redo() {
    setHistory((current) => {
      const next = current.future[0];
      if (!next) return current;
      positionsRef.current = next;
      setPositions(() => {
        notifyPositions(next);
        return next;
      });
      return {
        past: [...current.past, positions],
        future: current.future.slice(1),
      };
    });
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        event.shiftKey ? redo() : undo();
      }
      if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  function alignSelected(mode: "left" | "top" | "distribute") {
    if (selectedIds.length < 2) return;
    const next = { ...positions };
    const selected = selectedIds
      .map((id) => ({ id, point: positions[id] }))
      .filter((item) => item.point);
    if (mode === "left") {
      const x = Math.min(...selected.map((item) => item.point.x));
      selected.forEach(({ id, point }) => {
        next[id] = { ...point, x };
      });
    } else if (mode === "top") {
      const y = Math.min(...selected.map((item) => item.point.y));
      selected.forEach(({ id, point }) => {
        next[id] = { ...point, y };
      });
    } else if (selected.length > 2) {
      const ordered = [...selected].sort(
        (left, right) => left.point.x - right.point.x,
      );
      const first = ordered[0].point.x;
      const last = ordered.at(-1)!.point.x;
      ordered.forEach(({ id, point }, index) => {
        next[id] = {
          ...point,
          x: first + ((last - first) * index) / (ordered.length - 1),
        };
      });
    }
    commitPositions(next);
  }

  function restoreLayout() {
    commitPositions(initialLayout.positions);
    setHistory({ past: [], future: [] });
    setPan({ x: 0, y: 0 });
    setZoom(1);
  }

  function resolveEndpoint(
    endpoint: ChipNetEndpoint,
  ): ResolvedEndpoint | undefined {
    if (endpoint.portId) {
      const port = portsById.get(endpoint.portId);
      return port ? { point: port.position, port } : undefined;
    }
    if (endpoint.symbolId) {
      const symbol = symbolsById.get(endpoint.symbolId);
      return symbol ? { point: symbol.position, symbol } : undefined;
    }
    if (endpoint.componentId) {
      const component = componentsById.get(endpoint.componentId);
      const position = componentPosition(endpoint.componentId);
      if (!component || !position) return undefined;
      const pin = endpoint.pin
        ? component.pins?.find((item) => item.name === endpoint.pin)
        : undefined;
      if (pin) {
        return {
          component,
          point: {
            x: position.x + (pin.side === "left" ? 0 : (component.width ?? 190)),
            y: position.y + pin.offset,
          },
        };
      }
      return {
        component,
        point: {
          x: position.x + (component.width ?? 190),
          y: position.y + (component.height ?? 92) / 2,
        },
      };
    }
    return undefined;
  }

  function targetConnectionPoint(endpoint: ResolvedEndpoint): Point {
    if (!endpoint.component) return endpoint.point;
    const position = componentPosition(endpoint.component.id)!;
    return {
      x: position.x,
      y: position.y + (endpoint.component.height ?? 92) / 2,
    };
  }

  function netPoints(net: ChipNet): Point[] {
    const source = resolveEndpoint(net.source);
    const target = resolveEndpoint(net.target);
    if (!source || !target) return [];
    const route = currentView.routes?.[net.id] ?? net.route;
    return routePoints(source.point, route, targetConnectionPoint(target));
  }

  function componentBoundaryPoint(
    component: ChipComponent,
    toward: Point,
  ): Point {
    const position = componentPosition(component.id)!;
    const width = component.width ?? 190;
    const height = component.height ?? 92;
    const center = { x: position.x + width / 2, y: position.y + height / 2 };
    const dx = toward.x - center.x;
    const dy = toward.y - center.y;
    if (dx === 0 && dy === 0) return center;
    const scale =
      component.shape === "state"
        ? 1 / Math.sqrt((dx / (width / 2)) ** 2 + (dy / (height / 2)) ** 2)
        : Math.min(
            dx !== 0 ? width / 2 / Math.abs(dx) : Infinity,
            dy !== 0 ? height / 2 / Math.abs(dy) : Infinity,
          );
    return { x: center.x + dx * scale, y: center.y + dy * scale };
  }

  function curveGeometry(net: ChipNet): NetGeometry | undefined {
    const source = resolveEndpoint(net.source);
    const target = resolveEndpoint(net.target);
    if (!source?.component || !target?.component) return undefined;
    const sourcePosition = componentPosition(source.component.id)!;
    const width = source.component.width ?? 190;
    const height = source.component.height ?? 92;
    if (source.component.id === target.component.id) {
      const start = { x: sourcePosition.x + width * 0.68, y: sourcePosition.y };
      const end = { x: sourcePosition.x + width * 0.32, y: sourcePosition.y };
      const control1 = { x: start.x + 26, y: start.y - 64 };
      const control2 = { x: end.x - 26, y: end.y - 64 };
      return {
        path: `M ${start.x} ${start.y} C ${control1.x} ${control1.y} ${control2.x} ${control2.y} ${end.x} ${end.y}`,
        labelPoint: { x: sourcePosition.x + width / 2, y: sourcePosition.y - 52 },
      };
    }
    const targetPosition = componentPosition(target.component.id)!;
    const sourceCenter = {
      x: sourcePosition.x + width / 2,
      y: sourcePosition.y + height / 2,
    };
    const targetCenter = {
      x: targetPosition.x + (target.component.width ?? 190) / 2,
      y: targetPosition.y + (target.component.height ?? 92) / 2,
    };
    const start = componentBoundaryPoint(source.component, targetCenter);
    const end = componentBoundaryPoint(target.component, sourceCenter);
    const dx = targetCenter.x - sourceCenter.x;
    const dy = targetCenter.y - sourceCenter.y;
    const length = Math.hypot(dx, dy) || 1;
    const control =
      net.route?.[0] ??
      ({
        x: (start.x + end.x) / 2 - (dy / length) * 36,
        y: (start.y + end.y) / 2 + (dx / length) * 36,
      } as Point);
    return {
      path: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`,
      labelPoint: {
        x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
        y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
      },
    };
  }

  function netGeometry(net: ChipNet): NetGeometry | undefined {
    if (net.curve) {
      const curved = curveGeometry(net);
      if (curved) return curved;
    }
    const points = netPoints(net);
    if (!points.length) return undefined;
    return { path: polylinePath(points), labelPoint: netLabelPosition(points) };
  }

  function netTouchesSelection(net: ChipNet) {
    const endpointIds = [
      net.source.componentId,
      net.source.portId,
      net.target.componentId,
      net.target.portId,
    ];
    return selectedIds.some((id) => endpointIds.includes(id));
  }

  function netLabelPosition(points: Point[]): Point {
    let bestStart = points[0] ?? { x: 0, y: 0 };
    let bestEnd = points[1] ?? bestStart;
    let bestLength = -1;
    for (let index = 0; index < points.length - 1; index += 1) {
      const start = points[index];
      const end = points[index + 1];
      const length = Math.abs(end.x - start.x);
      if (length > bestLength) {
        bestStart = start;
        bestEnd = end;
        bestLength = length;
      }
    }
    if (bestLength <= 0 && points.length > 1) {
      bestStart = points[0];
      bestEnd = points[1];
    }
    return {
      x: (bestStart.x + bestEnd.x) / 2,
      y: (bestStart.y + bestEnd.y) / 2 - 8,
    };
  }

  const viewWidth = Math.max(
    view?.viewport?.width ?? 0,
    initialLayout.width + 96,
    900,
  );
  const viewHeight = Math.max(
    view?.viewport?.height ?? 0,
    initialLayout.height + 96,
    480,
  );
  const viewBox = diagram.groups?.length
    ? `-140 0 ${viewWidth + 140} ${viewHeight}`
    : `0 0 ${viewWidth} ${viewHeight}`;

  return (
    <section
      className={`chipcanvas ${className ?? ""}`}
      aria-label="ChipCanvas 芯片架构画布"
    >
      <div className="chipcanvas__toolbar">
        <span className="chipcanvas__title">{diagram.title}</span>
        <span className="chipcanvas__hint">
          拖动组件调整位置，Shift 多选，空白处平移，滚轮缩放
        </span>
        <div className="chipcanvas__actions">
          <button
            type="button"
            disabled={selectedIds.length < 2}
            onClick={() => alignSelected("left")}
          >
            左对齐
          </button>
          <button
            type="button"
            disabled={selectedIds.length < 2}
            onClick={() => alignSelected("top")}
          >
            顶端对齐
          </button>
          <button
            type="button"
            disabled={selectedIds.length < 3}
            onClick={() => alignSelected("distribute")}
          >
            水平分布
          </button>
          <button type="button" disabled={!history.past.length} onClick={undo}>
            撤销
          </button>
          <button
            type="button"
            disabled={!history.future.length}
            onClick={redo}
          >
            重做
          </button>
          <button type="button" onClick={restoreLayout}>
            恢复初始布局
          </button>
          <button type="button" onClick={() => exportSvgFile(svgRef.current,diagram.title)}>
            导出 SVG
          </button>
          <button type="button" onClick={() => exportPngFile(svgRef.current,diagram.title)}>
            导出 PNG
          </button>
        </div>
      </div>
      <svg
        ref={svgRef}
        className="chipcanvas__svg"
        viewBox={viewBox}
        role="img"
        aria-label={`${diagram.title}结构图`}
        onPointerDown={beginPan}
        onPointerMove={movePointer}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onWheel={handleWheel}
      >
        <defs>
          <marker
            id="chipcanvas-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#364152" />
          </marker>
        </defs>
        <rect width={viewWidth} height={viewHeight} fill="#f8fafc" />
        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
          <Background diagram={diagram} />
          {nets.map((net) => {
            const geometry = netGeometry(net);
            if (!geometry) return null;
            const path = geometry.path;
            const active = activeNetId === net.id || netTouchesSelection(net);
            const arrow = net.arrow ?? currentView.kind !== "application";
            return (
              <g
                key={net.id}
                className="chipcanvas__interactive"
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveNetId(net.id);
                }}
              >
                <path
                  d={path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="14"
                />
                <path
                  d={path}
                  fill="none"
                  stroke={
                    active
                      ? "#2563eb"
                      : net.kind === "clock" || net.kind === "reset"
                        ? "#364152"
                        : "#111827"
                  }
                  strokeWidth={net.bus ? 5 : active ? 3 : 2}
                  markerEnd={
                    net.bus || !arrow ? undefined : "url(#chipcanvas-arrow)"
                  }
                />
              </g>
            );
          })}
          {(diagram.symbols ?? []).map((symbol) => (
            <SymbolView key={symbol.id} symbol={symbol} />
          ))}
          {diagram.components.map((component) => {
            const position = componentPosition(component.id) ?? { x: 0, y: 0 };
            const width = component.width ?? 190;
            const height = component.height ?? 92;
            const selected = selectedIds.includes(component.id);
            const labelLines = component.label.split("\n");
            const descriptionLines = component.description?.split("\n") ?? [];
            const labelLineHeight = 18;
            const descriptionLineHeight = 13;
            const contentHeight =
              labelLines.length * labelLineHeight +
              (descriptionLines.length
                ? descriptionLines.length * descriptionLineHeight + 6
                : 0);
            const labelStart =
              (height - contentHeight) / 2 +
              labelLineHeight -
              (component.group ? 10 : 0);
            return (
              <g
                key={component.id}
                transform={`translate(${position.x} ${position.y})`}
                className={`chipcanvas__component chipcanvas__interactive ${selected ? "chipcanvas__component--selected" : ""}`}
                role="button"
                tabIndex={0}
                aria-label={`${component.label}组件`}
                onPointerDown={(event) => beginComponentDrag(event, component)}
                onClick={(event) => selectComponent(event, component)}
              >
                {component.shape === "state" ? (
                  <>
                    <ellipse
                      cx={width / 2}
                      cy={height / 2}
                      rx={width / 2}
                      ry={height / 2}
                      style={{ fill: component.color ?? "#ffffff" }}
                    />
                    {component.initial && (
                      <ellipse
                        cx={width / 2}
                        cy={height / 2}
                        rx={width / 2 - 5}
                        ry={height / 2 - 5}
                        fill="none"
                      />
                    )}
                  </>
                ) : (
                  <rect
                    width={width}
                    height={height}
                    rx="2"
                    style={{
                      fill:
                        component.color ??
                        (component.group === "Custom logic"
                          ? "#d56584"
                          : "#df913c"),
                    }}
                  />
                )}
                {component.group && (
                  <text
                    x={width / 2}
                    y="16"
                    textAnchor="middle"
                    className="chipcanvas__group"
                  >
                    {component.group}
                  </text>
                )}
                <text
                  x={component.labelPlacement === "top" ? 0 : width / 2}
                  y={
                    component.labelPlacement === "top"
                      ? -10 - (labelLines.length - 1) * labelLineHeight
                      : labelStart
                  }
                  textAnchor={
                    component.labelPlacement === "top" ? "start" : "middle"
                  }
                  className="chipcanvas__component-label"
                >
                  {labelLines.map((line, index) => (
                    <tspan
                      key={`${component.id}-${index}`}
                      x={component.labelPlacement === "top" ? 0 : width / 2}
                      dy={index === 0 ? 0 : labelLineHeight}
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
                {(component.pins ?? []).map((pin) => (
                  <text
                    key={`${component.id}-pin-${pin.name}`}
                    x={pin.side === "left" ? 10 : width - 10}
                    y={pin.offset}
                    textAnchor={pin.side === "left" ? "start" : "end"}
                    className="chipcanvas__component-pin"
                  >
                    {pin.name}
                  </text>
                ))}
                {descriptionLines.length > 0 && (
                  <text
                    x={width / 2}
                    y={labelStart + labelLines.length * labelLineHeight + 2}
                    textAnchor="middle"
                    className="chipcanvas__description"
                  >
                    {descriptionLines.map((line, index) => (
                      <tspan
                        key={`${component.id}-description-${index}`}
                        x={width / 2}
                        dy={index === 0 ? 0 : descriptionLineHeight}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                )}
              </g>
            );
          })}
          {nets.map((net) => {
            const geometry = netGeometry(net);
            if (!net.label || !geometry) return null;
            const labelPosition = geometry.labelPoint;
            const labelWidth = Math.max(28, net.label.length * 7 + 10);
            return (
              <g key={`${net.id}-label`} pointerEvents="none">
                <rect
                  x={labelPosition.x - labelWidth / 2}
                  y={labelPosition.y - 10}
                  width={labelWidth}
                  height="16"
                  rx="3"
                  fill="#f8fafc"
                  fillOpacity="0.94"
                />
                <text
                  x={labelPosition.x}
                  y={labelPosition.y + 3}
                  className="chipcanvas__edge-label"
                >
                  {net.label}
                </text>
              </g>
            );
          })}
          {(diagram.ports ?? []).map((port) => (
            <PortView
              key={port.id}
              port={port}
              active={
                activeNetId
                  ? nets.some(
                      (net) =>
                        net.id === activeNetId &&
                        (net.source.portId === port.id ||
                          net.target.portId === port.id),
                    )
                  : false
              }
            />
          ))}
        </g>
      </svg>
    </section>
  );
}

/** 判断两个坐标表是否包含相同的位置。 */
function samePositions(
  left: Record<string, Point>,
  right: Record<string, Point>,
): boolean {
  const leftIds = Object.keys(left);
  return (
    leftIds.length === Object.keys(right).length &&
    leftIds.every(
      (id) => left[id].x === right[id]?.x && left[id].y === right[id]?.y,
    )
  );
}

export type {
  ChipBall,
  ChipBallKind,
  ChipBallMap,
  ChipBitField,
  ChipComponent,
  ChipComponentPin,
  ChipConnection,
  ChipDiagram,
  ChipGroup,
  ChipModule,
  ChipNet,
  ChipNetEndpoint,
  ChipPort,
  ChipRegister,
  ChipStack,
  ChipStackLayer,
  ChipStackTsv,
  ChipSymbol,
  ChipSymbolKind,
  ChipTiming,
  ChipTimingLevel,
  ChipTimingMarker,
  ChipTimingSignal,
  ChipTimingTransition,
  ChipView,
  ChipViewKind,
  LayoutOptions,
  Point,
} from "@chipcanvas/core";
