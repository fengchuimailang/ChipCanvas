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
  const orderedGroups = useMemo(() => {
    const groups = diagram.groups ?? [];
    return [...groups].sort(
      (left, right) => groupDepth(left, groups) - groupDepth(right, groups),
    );
  }, [diagram.groups]);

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

  function exportMarkup(): { markup: string; width: number; height: number } | undefined {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const parts = (svg.getAttribute("viewBox") ?? "0 0 900 480")
      .split(/\s+/)
      .map(Number);
    const width = parts[2] || 900;
    const height = parts[3] || 480;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    inlineExportStyles(svg, clone);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
    clone.removeAttribute("class");
    const background = clone.querySelector("rect");
    if (background) {
      background.setAttribute("x", String(parts[0] || 0));
      background.setAttribute("y", String(parts[1] || 0));
      background.setAttribute("width", String(width));
      background.setAttribute("height", String(height));
    }
    return {
      markup: new XMLSerializer().serializeToString(clone),
      width,
      height,
    };
  }

  function exportSvgFile() {
    const exported = exportMarkup();
    if (!exported) return;
    downloadBlob(
      new Blob([exported.markup], { type: "image/svg+xml" }),
      `${diagram.title.replace(/\s+/g, "-")}.svg`,
    );
  }

  function exportPngFile() {
    const exported = exportMarkup();
    if (!exported) return;
    const url = URL.createObjectURL(
      new Blob([exported.markup], { type: "image/svg+xml" }),
    );
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = exported.width * 2;
      canvas.height = exported.height * 2;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = "#f8fafc";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) downloadBlob(blob, `${diagram.title.replace(/\s+/g, "-")}.png`);
        });
      }
      URL.revokeObjectURL(url);
    };
    image.src = url;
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
          <button type="button" onClick={exportSvgFile}>
            导出 SVG
          </button>
          <button type="button" onClick={exportPngFile}>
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
          {orderedGroups.map((group) => {
            const labelSize = group.labelSize ?? 25;
            const labelLines = group.label.split("\n");
            return (
              <g key={group.id} className="chipcanvas__group-container">
                <rect
                  x={group.position.x}
                  y={group.position.y}
                  width={group.width}
                  height={group.height}
                  rx="2"
                  fill={group.color ?? "#e9eef5"}
                  stroke="#263247"
                  strokeWidth="2"
                />
                <text
                  x={group.position.x + 14}
                  y={group.position.y + labelSize + 9}
                  className="chipcanvas__group-title"
                  style={{ fontSize: labelSize }}
                >
                  {labelLines.map((line, index) => (
                    <tspan
                      key={`${group.id}-label-${index}`}
                      x={group.position.x + 14}
                      dy={index === 0 ? 0 : labelSize + 4}
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
          {(diagram.registers ?? []).map((register) => (
            <RegisterView key={register.id} register={register} />
          ))}
          {(diagram.ballMaps ?? []).map((map) => (
            <BallMapView key={map.id} map={map} />
          ))}
          {diagram.timing && <TimingView timing={diagram.timing} />}
          {(diagram.stacks ?? []).map((stack) => (
            <StackView key={stack.id} stack={stack} />
          ))}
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

const exportStyleProperties = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
  "letter-spacing",
  "text-transform",
  "paint-order",
  "opacity",
];

/** 把画布 CSS 计算样式内联到导出副本，使独立 SVG 文件脱离样式表仍正确渲染。 */
function inlineExportStyles(source: SVGSVGElement, clone: SVGSVGElement) {
  const sourceElements = [source, ...source.querySelectorAll("*")];
  const cloneElements = [clone, ...clone.querySelectorAll("*")];
  sourceElements.forEach((element, index) => {
    const computed = window.getComputedStyle(element);
    const target = cloneElements[index];
    if (!(target instanceof SVGElement)) return;
    for (const property of exportStyleProperties) {
      const value = computed.getPropertyValue(property);
      if (value) target.style.setProperty(property, value);
    }
  });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 计算分区在 parentId 链上的嵌套深度，父分区先绘制。 */
function groupDepth(group: ChipGroup, groups: ChipGroup[]): number {
  let depth = 0;
  let current = group;
  while (current.parentId) {
    const parent = groups.find((item) => item.id === current.parentId);
    if (!parent) break;
    depth += 1;
    current = parent;
  }
  return depth;
}

/** 绘制寄存器位域行：位编号在单元格上方，字段名居中。 */
function RegisterView({ register }: { register: ChipRegister }) {
  const { width } = registerSize(register);
  const { x, y } = register.position;
  const totalBits = Math.max(...register.bits.map((field) => field.from), 0) + 1;
  const bitWidth = width / totalBits;
  return (
    <g className="chipcanvas__register">
      <text x={x} y={y - 26} className="chipcanvas__register-label">
        {register.label}
        {register.address ? ` @ ${register.address}` : ""}
      </text>
      {register.bits.map((field) => {
        const left = x + (totalBits - 1 - field.from) * bitWidth;
        const cellWidth = (field.from - field.to + 1) * bitWidth;
        const centerX = left + cellWidth / 2;
        const vertical = cellWidth < field.name.length * 7 + 8;
        return (
          <g key={`${register.id}-${field.name}`}>
            <rect
              x={left}
              y={y}
              width={cellWidth}
              height={40}
              fill={field.color ?? "#eef2f7"}
            />
            <text
              x={centerX}
              y={vertical ? y + 20 : y + 24}
              textAnchor="middle"
              transform={
                vertical ? `rotate(-90 ${centerX} ${y + 20})` : undefined
              }
              className="chipcanvas__register-field"
            >
              {field.name}
            </text>
            {field.from === field.to ? (
              <text
                x={left + cellWidth / 2}
                y={y - 6}
                textAnchor="middle"
                className="chipcanvas__register-bit"
              >
                {field.from}
              </text>
            ) : (
              <>
                <text
                  x={left + 3}
                  y={y - 6}
                  className="chipcanvas__register-bit"
                >
                  {field.from}
                </text>
                <text
                  x={left + cellWidth - 3}
                  y={y - 6}
                  textAnchor="end"
                  className="chipcanvas__register-bit"
                >
                  {field.to}
                </text>
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}

const ballFills: Record<ChipBallKind, string> = {
  signal: "#cdd7e3",
  power: "#e3b23c",
  ground: "#8a94a6",
  nc: "#f1f5f9",
};

/** 绘制 BGA 球栅阵列：行列编号、按网络类型着色的焊球与 pin1 标记。 */
function BallMapView({ map }: { map: ChipBallMap }) {
  const pitch = map.pitch ?? 44;
  const { x, y } = map.position;
  const gridX = x + 40;
  const gridY = y + 40;
  const gridWidth = map.columns.length * pitch;
  const gridHeight = map.rows.length * pitch;
  const radius = pitch * 0.32;
  const ballsByKey = new Map(
    map.balls.map((ball) => [`${ball.row}:${ball.col}`, ball]),
  );
  return (
    <g className="chipcanvas__ballmap">
      {map.label && (
        <text x={gridX} y={y + 16} className="chipcanvas__ballmap-title">
          {map.label}
        </text>
      )}
      <rect
        x={gridX}
        y={gridY}
        width={gridWidth}
        height={gridHeight}
        rx="6"
        fill="#e7efe3"
        stroke="#263247"
        strokeWidth="2"
      />
      {map.columns.map((col, index) => (
        <text
          key={`${map.id}-col-${col}`}
          x={gridX + (index + 0.5) * pitch}
          y={gridY - 10}
          textAnchor="middle"
          className="chipcanvas__ballmap-axis"
        >
          {col}
        </text>
      ))}
      {map.rows.map((row, index) => (
        <text
          key={`${map.id}-row-${row}`}
          x={gridX - 14}
          y={gridY + (index + 0.5) * pitch + 4}
          textAnchor="middle"
          className="chipcanvas__ballmap-axis"
        >
          {row}
        </text>
      ))}
      {map.rows.map((row, rowIndex) =>
        map.columns.map((col, colIndex) => {
          const ball = ballsByKey.get(`${row}:${col}`);
          const kind = ball?.kind ?? "nc";
          const cx = gridX + (colIndex + 0.5) * pitch;
          const cy = gridY + (rowIndex + 0.5) * pitch;
          const label = ball?.label ?? (kind === "nc" ? "NC" : "");
          return (
            <g key={`${map.id}-${row}${col}`}>
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill={ballFills[kind]}
                stroke={kind === "nc" ? "#94a3b8" : "#3d4a5c"}
                strokeWidth="1.5"
                strokeDasharray={kind === "nc" ? "3 2" : undefined}
              />
              {label && (
                <text
                  x={cx}
                  y={cy + 3}
                  textAnchor="middle"
                  className="chipcanvas__ball-label"
                >
                  {label}
                </text>
              )}
            </g>
          );
        }),
      )}
      <path
        d={`M ${gridX + 7} ${gridY + 18} V ${gridY + 7} H ${gridX + 18}`}
        fill="none"
        stroke="#263247"
        strokeWidth="2.5"
      />
    </g>
  );
}

/** 绘制时序波形：信号 lane、电平段、数据交叉、标记与时间轴。 */
function TimingView({ timing }: { timing: ChipTiming }) {
  const scale = timing.scale ?? 60;
  const origin = timing.position ?? { x: 24, y: 24 };
  const laneHeight = 64;
  const waveStart = origin.x + 120;
  const timeX = (time: number) => waveStart + time * scale;
  const axisY = origin.y + timing.signals.length * laneHeight + 12;
  const rawStep = timing.duration / 8;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep || 1));
  const normalized = rawStep / magnitude;
  const step =
    (normalized < 1.5 ? 1 : normalized < 3.5 ? 2 : normalized < 7.5 ? 5 : 10) *
    magnitude;
  const ticks: number[] = [];
  for (let time = 0; time <= timing.duration + 1e-9; time += step) {
    ticks.push(Number(time.toFixed(6)));
  }
  return (
    <g className="chipcanvas__timing">
      {timing.signals.map((signal, index) => {
        const yTop = origin.y + index * laneHeight + 12;
        const yBottom = yTop + 34;
        const yMid = (yTop + yBottom) / 2;
        const levelY: Record<Exclude<ChipTimingLevel, "data">, number> = {
          high: yTop,
          low: yBottom,
          z: yMid,
        };
        const transitions = [...(signal.transitions ?? [])].sort(
          (left, right) => left.at - right.at,
        );
        const segments: {
          from: number;
          to: number;
          level: ChipTimingLevel;
          label?: string;
        }[] = [];
        let cursor = 0;
        let level = signal.initial;
        let label: string | undefined;
        for (const transition of transitions) {
          segments.push({ from: cursor, to: transition.at, level, label });
          cursor = transition.at;
          level = transition.to;
          label = transition.label;
        }
        segments.push({
          from: cursor,
          to: timing.duration,
          level,
          label,
        });
        return (
          <g key={signal.id}>
            <text
              x={origin.x}
              y={yMid + 4}
              className="chipcanvas__timing-label"
            >
              {signal.label}
            </text>
            {segments.map((segment, segmentIndex) => {
              const startX = timeX(segment.from);
              const endX = timeX(segment.to);
              return (
                <g key={`${signal.id}-seg-${segmentIndex}`}>
                  {segment.level === "data" ? (
                    <>
                      <rect
                        x={startX}
                        y={yTop}
                        width={Math.max(0, endX - startX)}
                        height={yBottom - yTop}
                        fill="#dbeafe"
                        fillOpacity="0.5"
                      />
                      <path
                        d={`M ${startX} ${yTop} H ${endX} M ${startX} ${yBottom} H ${endX}`}
                        className="chipcanvas__timing-wave"
                      />
                    </>
                  ) : (
                    <path
                      d={`M ${startX} ${levelY[segment.level]} H ${endX}`}
                      className="chipcanvas__timing-wave"
                      strokeDasharray={
                        segment.level === "z" ? "5 4" : undefined
                      }
                    />
                  )}
                  {segment.label && (
                    <text
                      x={(startX + endX) / 2}
                      y={yMid + 4}
                      textAnchor="middle"
                      className="chipcanvas__timing-value"
                    >
                      {segment.label}
                    </text>
                  )}
                </g>
              );
            })}
            {transitions.map((transition, transitionIndex) => {
              const previous =
                transitionIndex === 0
                  ? signal.initial
                  : transitions[transitionIndex - 1].to;
              if (previous === transition.to && previous !== "data")
                return null;
              const boundaryX = timeX(transition.at);
              const fromYs =
                previous === "data" ? [yTop, yBottom] : [levelY[previous]];
              const toYs =
                transition.to === "data"
                  ? [yTop, yBottom]
                  : [levelY[transition.to]];
              return (
                <g key={`${signal.id}-tr-${transitionIndex}`}>
                  {fromYs.map((fromY) =>
                    toYs.map((toY) => (
                      <path
                        key={`${fromY}-${toY}`}
                        d={`M ${boundaryX - 4} ${fromY} L ${boundaryX + 4} ${toY}`}
                        className="chipcanvas__timing-wave"
                      />
                    )),
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
      {(timing.markers ?? []).map((marker, index) => (
        <g key={`${timing.id}-marker-${index}`}>
          <path
            d={`M ${timeX(marker.at)} ${origin.y} V ${axisY}`}
            className="chipcanvas__timing-marker"
          />
          {marker.label && (
            <text
              x={timeX(marker.at)}
              y={origin.y - 6}
              textAnchor="middle"
              className="chipcanvas__timing-value"
            >
              {marker.label}
            </text>
          )}
        </g>
      ))}
      <path
        d={`M ${waveStart} ${axisY} H ${timeX(timing.duration)}`}
        className="chipcanvas__timing-axis"
      />
      {ticks.map((tick) => (
        <g key={`${timing.id}-tick-${tick}`}>
          <path
            d={`M ${timeX(tick)} ${axisY} V ${axisY + 6}`}
            className="chipcanvas__timing-axis"
          />
          <text
            x={timeX(tick)}
            y={axisY + 20}
            textAnchor="middle"
            className="chipcanvas__timing-tick"
          >
            {tick}
          </text>
        </g>
      ))}
      <text
        x={timeX(timing.duration) + 10}
        y={axisY + 4}
        className="chipcanvas__timing-tick"
      >
        {timing.unit ?? ""}
      </text>
    </g>
  );
}

/** 绘制 2.5D/3D 堆叠的 2D 侧视图：平行四边形层叠与 TSV 互连。 */
function StackView({ stack }: { stack: ChipStack }) {
  const depth = stack.depth ?? 26;
  const gap = stack.layerGap ?? 34;
  const maxWidth = Math.max(
    ...stack.layers.map((layer) => layer.width ?? 260),
    0,
  );
  const placements = new Map<
    string,
    { x: number; y: number; width: number; height: number }
  >();
  let cursorY = stack.position.y + 24 + depth;
  for (let index = stack.layers.length - 1; index >= 0; index -= 1) {
    const layer = stack.layers[index];
    const width = layer.width ?? 260;
    const height = layer.height ?? 30;
    placements.set(layer.id, {
      x: stack.position.x + (maxWidth - width) / 2,
      y: cursorY,
      width,
      height,
    });
    cursorY += height + gap;
  }
  return (
    <g className="chipcanvas__stack">
      {stack.label && (
        <text
          x={stack.position.x}
          y={stack.position.y + 12}
          className="chipcanvas__stack-title"
        >
          {stack.label}
        </text>
      )}
      {stack.layers.map((layer) => {
        const placement = placements.get(layer.id)!;
        const { x, y, width, height } = placement;
        const color = layer.color ?? "#d9e2ec";
        return (
          <g key={layer.id}>
            <polygon
              points={`${x + width},${y} ${x + width + depth},${y - depth} ${x + width + depth},${y - depth + height} ${x + width},${y + height}`}
              fill={color}
              fillOpacity="0.72"
              stroke="#263247"
              strokeWidth="1.5"
            />
            <polygon
              points={`${x},${y} ${x + depth},${y - depth} ${x + width + depth},${y - depth} ${x + width},${y}`}
              fill={color}
              stroke="#263247"
              strokeWidth="1.5"
            />
            <polygon
              points={`${x},${y} ${x + depth},${y - depth} ${x + width + depth},${y - depth} ${x + width},${y}`}
              fill="#ffffff"
              fillOpacity="0.35"
            />
            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              fill={color}
              stroke="#263247"
              strokeWidth="1.5"
            />
            <text
              x={x + width / 2}
              y={y + height / 2 + 4}
              textAnchor="middle"
              className="chipcanvas__stack-label"
            >
              {layer.label}
            </text>
            {layer.description && (
              <text
                x={x + width + depth + 10}
                y={y + height / 2 + 4}
                className="chipcanvas__stack-description"
              >
                {layer.description}
              </text>
            )}
          </g>
        );
      })}
      {(stack.tsvs ?? []).map((tsv, index) => {
        const from = placements.get(tsv.from);
        const to = placements.get(tsv.to);
        if (!from || !to) return null;
        const x = stack.position.x + tsv.x;
        return (
          <g key={`${stack.id}-tsv-${index}`}>
            <path
              d={`M ${x} ${from.y} V ${to.y + to.height}`}
              className="chipcanvas__stack-tsv"
            />
            {tsv.label && (
              <text
                x={x + 6}
                y={(from.y + to.y + to.height) / 2}
                className="chipcanvas__stack-description"
              >
                {tsv.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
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

/** 绘制应用电路的分立元件符号：电阻、电容、电感、地、端子与节点。 */
function SymbolView({ symbol }: { symbol: ChipSymbol }) {
  const rotation = symbol.rotation ?? 0;
  const side =
    symbol.labelSide ?? (rotation % 180 === 0 ? "top" : "right");
  const anchor =
    side === "left" ? "end" : side === "right" ? "start" : "middle";
  const labelX = side === "left" ? -14 : side === "right" ? 14 : 0;
  const labelY = side === "top" ? -26 : side === "bottom" ? 30 : -2;
  const valueY = side === "top" ? -14 : side === "bottom" ? 42 : 12;
  return (
    <g transform={`translate(${symbol.position.x} ${symbol.position.y})`}>
      <g transform={`rotate(${rotation})`} className="chipcanvas__symbol">
        {symbol.kind === "resistor" && (
          <>
            <rect x={-16} y={-8} width={32} height={16} fill="#f8fafc" />
            <path d="M -24 0 H -16 M 16 0 H 24 M -16 0 L -12 -6 L -6 6 L 0 -6 L 6 6 L 12 -6 L 16 0" />
          </>
        )}
        {symbol.kind === "capacitor" && (
          <>
            <rect x={-4} y={-9} width={8} height={18} fill="#f8fafc" />
            <path d="M -24 0 H -3 M 3 0 H 24 M -3 -8 V 8 M 3 -8 V 8" />
          </>
        )}
        {symbol.kind === "inductor" && (
          <>
            <rect x={-16} y={-9} width={32} height={10} fill="#f8fafc" />
            <path d="M -24 0 H -16 M 16 0 H 24 M -16 0 A 4 4 0 0 1 -8 0 A 4 4 0 0 1 0 0 A 4 4 0 0 1 8 0 A 4 4 0 0 1 16 0" />
          </>
        )}
        {symbol.kind === "ground" && (
          <path d="M 0 -14 V 0 M -10 0 H 10 M -6 6 H 6 M -2 12 H 2" />
        )}
        {symbol.kind === "terminal" && <circle r={5} fill="#ffffff" />}
        {symbol.kind === "junction" && (
          <circle r={3.5} className="chipcanvas__junction" />
        )}
        {symbol.kind === "mux" && (
          <>
            <polygon
              points="-14,-20 14,-12 14,12 -14,20"
              fill="#f8fafc"
            />
            <path d="M -14 -20 L 14 -12 L 14 12 L -14 20 Z" />
          </>
        )}
        {symbol.kind === "divider" && (
          <>
            <rect x={-20} y={-14} width={40} height={28} fill="#f8fafc" />
            <path d="M -20 -14 H 20 V 14 H -20 Z" />
            <text
              x={0}
              y={5}
              textAnchor="middle"
              className="chipcanvas__symbol-value"
            >
              {symbol.value ?? "÷N"}
            </text>
          </>
        )}
      </g>
      {symbol.label && (
        <text
          x={labelX}
          y={labelY}
          textAnchor={anchor}
          className="chipcanvas__symbol-label"
        >
          {symbol.label}
        </text>
      )}
      {symbol.value && symbol.kind !== "divider" && (
        <text
          x={labelX}
          y={valueY}
          textAnchor={anchor}
          className="chipcanvas__symbol-label"
        >
          {symbol.value}
        </text>
      )}
    </g>
  );
}

/** 绘制画布边缘的芯片引脚，并标记当前高亮网络。 */
function PortView({ port, active }: { port: ChipPort; active: boolean }) {
  const left = port.side === "left";
  const right = port.side === "right";
  const top = port.side === "top";
  const bottom = port.side === "bottom";
  const y = port.position.y;
  const x = port.position.x;
  if (port.pin !== undefined) {
    const horizontal = left || right;
    const width = horizontal ? 24 : 18;
    const height = horizontal ? 18 : 24;
    const rectX = left ? x : right ? x - width : x - width / 2;
    const rectY = top ? y : bottom ? y - height : y - height / 2;
    const numberX = left ? x + width / 2 : right ? x - width / 2 : x;
    const numberY = top
      ? y + height / 2 + 4
      : bottom
        ? y - height / 2 + 4
        : y + 4;
    const labelX = left ? x - 10 : right ? x + 10 : x;
    const labelY = top ? y - 10 : bottom ? y + 16 : y + 4;
    return (
      <g
        className={`chipcanvas__pin ${active ? "chipcanvas__port--active" : ""}`}
      >
        <rect
          x={rectX}
          y={rectY}
          width={width}
          height={height}
          rx="5"
          fill="#ffffff"
          stroke={port.color ?? "#111827"}
          strokeWidth={active ? 4 : 2}
        />
        <text
          x={numberX}
          y={numberY}
          textAnchor="middle"
          className="chipcanvas__pin-number"
        >
          {port.pin}
        </text>
        <text
          x={labelX}
          y={labelY}
          textAnchor={left ? "end" : right ? "start" : "middle"}
          className="chipcanvas__port-label"
        >
          {port.label}
        </text>
      </g>
    );
  }
  if (top || bottom) {
    return (
      <g className={active ? "chipcanvas__port--active" : ""}>
        <line
          x1={x}
          y1={top ? y - 25 : y}
          x2={x}
          y2={bottom ? y + 25 : y}
          stroke={port.color ?? "#111827"}
          strokeWidth={active ? 4 : 2}
        />
      </g>
    );
  }
  const lineStart = left ? x - 82 : right ? x : x - 16;
  const lineEnd = left ? x : right ? x + 82 : x + 16;
  return (
    <g className={active ? "chipcanvas__port--active" : ""}>
      <line
        x1={lineStart}
        y1={y}
        x2={lineEnd}
        y2={y}
        stroke={port.color ?? "#111827"}
        strokeWidth={active ? 4 : 2}
      />
      <text
        x={left ? lineStart - 8 : lineEnd + 8}
        y={y + 4}
        textAnchor={left ? "end" : "start"}
        className="chipcanvas__port-label"
      >
        {port.label}
      </text>
    </g>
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
