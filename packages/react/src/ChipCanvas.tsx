import { themes, type ThemeName, type ChipTheme } from "@chipcanvas/themes";
import type { RenderMode } from "@chipcanvas/core";
import { useMemo, useState, useId, type KeyboardEvent } from "react";
import {
  autoLayout,
  legendBindings,
  type ChipLegendItem,
  traceSignals,
  projectHierarchy,
  type FoldState,
  layoutDiagram,
  createNetGeometryResolver,
  placementsFromPositions,
  viewComponents,
  type ChipDiagram,
  type ChipComponent,
  type ChipNet,
  type ChipView,
  type LayoutOptions,
  type Point,
} from "@chipcanvas/core";
import { useHandler } from "./hooks/useHandler.js";
import { useLayoutHistory } from "./hooks/useLayoutHistory.js";
import { useCanvasPointer } from "./hooks/useCanvasPointer.js";
import { useSelection } from "./hooks/useSelection.js";
import { exportSvgFile, exportPngFile } from "./export.js";
import type { ExportOptions } from "./export.js";
import { MiniMap } from "./renderers/MiniMap.js";
import { ComponentSearch } from "./renderers/ComponentSearch.js";
import { PortSearch } from "./renderers/PortSearch.js";
import { Hierarchy } from "./renderers/Hierarchy.js";
import { Background } from "./renderers/Background.js";
import { SymbolView } from "./renderers/SymbolView.js";
import { PortView } from "./renderers/PortView.js";
import { NetView, NetLabel, ArchitectureMarkers } from "./renderers/NetView.js";
import { LegendView } from "./renderers/LegendView.js";
import { ComponentView } from "./renderers/ComponentView.js";

export type ChipCanvasProps = {
  diagram: ChipDiagram;
  layoutOptions?: LayoutOptions;
  view?: ChipView;
  theme?: ThemeName | ChipTheme;
  renderMode?: RenderMode;
  className?: string;
  onComponentClick?: (component: ChipComponent) => void;
  onNetClick?: (net: ChipNet) => void;
  onPositionsChange?: (positions: Record<string, Point>) => void;
  onViewChange?: (view: ChipView) => void;
  historyMode?: "internal" | "external";
  exportOptions?: ExportOptions;
};

const defaultView: ChipView = {
  id: "default",
  kind: "architecture",
  placements: {},
};

export function ChipCanvas(props: ChipCanvasProps) {
  const { diagram, view } = props;
  return (
    <Canvas
      key={JSON.stringify([diagram.title, view?.kind, view?.id])}
      {...props}
    />
  );
}

/** 提供可缩放、平移、选择、对齐和撤销重做的芯片架构画布。 */
function Canvas({
  diagram,
  layoutOptions,
  view,
  className,
  theme,
  renderMode,
  onComponentClick,
  onNetClick,
  onPositionsChange,
  onViewChange,
  historyMode = "internal",
  exportOptions,
}: ChipCanvasProps) {
  const palette = typeof theme === "string" ? themes[theme] : theme;
  const initialLayout = useMemo(
    () => layoutDiagram(diagram, layoutOptions, view),
    [diagram, layoutOptions, view],
  );

  const arrowId = "chipcanvas-arrow-" + useId().replace(/:/g, "");
  const [showMap, setShowMap] = useState(false);
  const [showLegends, setShowLegends] = useState(true);
  const [highlight, setHighlight] = useState<ChipLegendItem>();
  const bindings = useMemo(
    () => legendBindings(view?.legends),
    [view?.legends],
  );
  const legends = useMemo(
    () => view?.legends?.filter((l) => l.visible !== false) ?? [],
    [view?.legends],
  );
  const activeItem =
    highlight && showLegends && legends.some((l) => l.items.includes(highlight))
      ? highlight
      : undefined;
  const contentId = arrowId + "-scene";
  const layout = useLayoutHistory(initialLayout.positions, (next) => {
    onPositionsChange?.(next);
    onViewChange?.(placementsFromPositions(next, view ?? defaultView));
  });
  const [folds, setFolds] = useState<FoldState>({
    modules: new Set(),
    groups: new Set(),
  });
  const scene = useMemo(
    () => projectHierarchy(diagram, layout.positions, view, folds),
    [diagram, layout.positions, view, folds],
  );
  const selection = useSelection(scene.view);
  const components = useMemo(
    () => viewComponents(scene.diagram, scene.view),
    [scene.diagram, scene.view],
  );
  const pointer = useCanvasPointer(layout, selection, components);
  const { svgRef, pan, zoom, beginPan, movePointer, endPointer } = pointer;
  const { positions, undo, redo, canUndo, canRedo } = layout;
  const resolve = useMemo(
    () => createNetGeometryResolver(scene.diagram, scene.view),
    [scene.diagram, scene.view],
  );
  const geometries = useMemo(
    () => resolve(scene.positions),
    [resolve, scene.positions],
  );
  const activeNet =
    selection.netId === undefined
      ? undefined
      : geometries.find(({ net }) => net.id === selection.netId)?.net;

  const trace = useMemo(() => {
    const { direction } = selection;
    if (!direction) return;
    const seeds = activeNet
      ? [direction === "upstream" ? activeNet.source : activeNet.target]
      : Array.from(selection.ids, (componentId) => ({ componentId }));
    const result = traceSignals(
      geometries.map((g) => g.net),
      seeds,
      direction,
    );
    if (activeNet) result.nets.add(activeNet.id);
    return result;
  }, [selection.direction, selection.ids, activeNet, geometries]);

  const startDrag = useHandler(pointer.beginComponentDrag);
  const selectNet = useHandler((id: string) => {
    setHighlight(undefined);
    selection.selectNet(id);
    const net = geometries.find((geometry) => geometry.net.id === id)?.net;
    if (net) onNetClick?.(net);
  });
  const selectComponent = useHandler(
    (item: ChipComponent, additive: boolean, keyboard?: boolean) => {
      if (
        !keyboard &&
        pointer.didDrag() &&
        !scene.view?.placements[item.id]?.locked
      )
        return;
      setHighlight(undefined);
      selection.select(item, additive);
      onComponentClick?.(item);
    },
  );
  const { ids: selected, netId: selectedNet } = selection;
  // Pan, zoom, marquee previews and toolbar state only change the surrounding viewport.
  const artwork = useMemo(
    () => (
      <g id={contentId} data-scene="">
        <Background diagram={scene.diagram} />
        {geometries.map((geometry) => {
          const { net } = geometry;
          const active = trace
            ? trace.nets.has(net.id)
            : net.id === selectedNet ||
              (!!net.busId && net.busId === activeNet?.busId) ||
              (net.source.componentId !== undefined &&
                selected.has(net.source.componentId)) ||
              (net.target.componentId !== undefined &&
                selected.has(net.target.componentId));
          return (
            <NetView
              theme={palette}
              key={net.id}
              geometry={geometry}
              active={active}
              arrowId={arrowId}
              kind={scene.view?.kind ?? "architecture"}
              onSelect={selectNet}
            />
          );
        })}
        {(scene.diagram.symbols ?? []).map((symbol) => (
          <SymbolView
            key={symbol.id}
            symbol={symbol}
            traced={trace?.symbols.has(symbol.id)}
          />
        ))}

        {components.map((component) => (
          <ComponentView
            mode={renderMode}
            key={component.id}
            component={component}
            position={
              scene.positions[component.id] ??
              initialLayout.positions[component.id]
            }
            legendColor={bindings.get(component.id)?.color}
            traced={
              trace?.components.has(component.id) ||
              (!!activeItem && bindings.get(component.id) === activeItem)
            }
            selected={selected.has(component.id)}
            locked={!!scene.view?.placements[component.id]?.locked}
            onDrag={startDrag}
            onSelect={selectComponent}
          />
        ))}
        {geometries.map(
          (geometry) =>
            geometry.net.label && (
              <NetLabel key={geometry.net.id} geometry={geometry} />
            ),
        )}
        {scene.diagram.ports?.map((port) => (
          <PortView
            key={port.id}
            port={port}
            active={
              trace?.ports.has(port.id) ||
              activeNet?.source.portId === port.id ||
              activeNet?.target.portId === port.id
            }
          />
        ))}
        {showLegends &&
          legends.map((legend) => (
            <LegendView
              key={legend.id}
              legend={legend}
              active={activeItem}
              onHighlight={(item) => {
                selection.selectNet();
                setHighlight(item);
              }}
              onMove={
                onViewChange && view
                  ? (position) =>
                      onViewChange({
                        ...view,
                        legends: view.legends?.map((l) =>
                          l === legend ? { ...l, position } : l,
                        ),
                      })
                  : undefined
              }
            />
          ))}
      </g>
    ),
    [
      bindings,
      legends,
      showLegends,
      activeItem,
      onViewChange,
      view,
      palette,
      renderMode,
      contentId,
      arrowId,
      scene,
      geometries,
      trace,
      selected,
      selectedNet,
      selectNet,
      components,
      initialLayout,
      startDrag,
      selectComponent,
      activeNet,
    ],
  );

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (historyMode === "external") return;
    if (
      event.defaultPrevented ||
      pointer.isDragging() ||
      !(event.ctrlKey || event.metaKey) ||
      event.altKey
    )
      return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea, select, [contenteditable]")
    )
      return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    const forward = key === "y" || event.shiftKey;
    if (forward ? !canRedo : !canUndo) return;
    event.preventDefault();
    if (forward) redo();
    else undo();
  }

  function alignSelected(mode: "left" | "top" | "distribute") {
    layout.commit(positions, selection.align(mode, positions));
  }

  function restoreLayout() {
    setFolds({ modules: new Set(), groups: new Set() });
    layout.reset();
    pointer.resetViewport();
    setHighlight(undefined);
    setShowLegends(true);
    selection.selectNet();
  }

  const viewWidth = Math.max(
    view?.viewport?.width ?? 0,
    initialLayout.width + 96,
    900,
  );
  const viewHeight = Math.max(
    view?.viewport?.height ?? 0,
    initialLayout.height + (view?.kind === "application" ? 48 : 96),
    480,
  );
  // Architecture ports extend beyond their anchor by a lead and an external label.
  let left = diagram.groups?.length ? -140 : 0;
  let right = viewWidth;
  let top = 0;
  let bottom = viewHeight;
  for (const { position } of legends) {
    left = Math.min(left, position.x - 12);
    top = Math.min(top, position.y - 12);
  }
  for (const port of diagram.ports ?? []) {
    if (!port.compact) continue;
    const margin = 18 + port.label.length * 9;
    const { x, y } = port.position;
    if (port.side === "top") top = Math.min(top, y - margin);
    if (port.side === "bottom") bottom = Math.max(bottom, y + margin);
    if (port.side === "left") left = Math.min(left, x - margin);
    if (port.side === "right") right = Math.max(right, x + margin);
  }
  if ((view?.kind ?? "architecture") === "architecture") {
    for (const port of diagram.ports ?? []) {
      if (port.compact) continue;
      const margin =
        (port.pin === undefined ? 100 : 20) + port.label.length * 9;
      if (port.side === "left") left = Math.min(left, port.position.x - margin);
      if (port.side === "right")
        right = Math.max(right, port.position.x + margin);
    }
  }
  const viewBox = `${left} ${top} ${right - left} ${bottom - top}`;

  return (
    <section
      className={`chipcanvas ${className ?? ""}`}
      onKeyDown={handleKeyDown}
      aria-label="ChipCanvas 芯片架构画布"
    >
      <div className="chipcanvas__toolbar">
        <span className="chipcanvas__title">{diagram.title}</span>
        <span className="chipcanvas__hint">
          Shift 点击多选或拖动框选，空白处平移，滚轮缩放
        </span>
        {components.length > 0 && (
          <ComponentSearch
            components={components}
            locate={(item) => {
              const p = scene.positions[item.id];
              const width = item.width ?? 190,
                height = item.height ?? 92;
              const box = svgRef.current?.viewBox.baseVal;
              if (!p || !box) return;
              const scale = Math.min(
                box.width / (width * 3),
                box.height / (height * 3),
              );
              pointer.center(
                { x: p.x + width / 2, y: p.y + height / 2 },
                scale,
              );
              selection.select(item, false);
            }}
          />
        )}
        {(scene.diagram.ports?.length ?? 0) > 0 && (
          <PortSearch
            ports={scene.diagram.ports ?? []}
            locate={(port) => pointer.center(port.position, 1.8)}
          />
        )}
        <div className="chipcanvas__actions">
          {geometries.length > 0 && (
            <>
              {(["upstream", "downstream"] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  disabled={!selection.ids.size && !activeNet}
                  aria-pressed={selection.direction === dir}
                  onClick={() =>
                    selection.setDirection(
                      selection.direction === dir ? undefined : dir,
                    )
                  }
                >
                  {dir === "upstream" ? "追踪上游" : "追踪下游"}
                </button>
              ))}
              {trace && (
                <span role="status" className="chipcanvas__trace-count">
                  {trace.components.size} 个组件 · {trace.nets.size} 条连线
                </span>
              )}
            </>
          )}
          <Hierarchy
            diagram={diagram}
            folds={folds}
            onChange={(next) => {
              setFolds(next);
              selection.selectNet();
            }}
          />
          {components.length > 0 && (
            <button
              type="button"
              aria-pressed={pointer.snap}
              title="拖动时对齐 10 单位网格，按 Alt 暂停"
              onClick={() => pointer.setSnap(!pointer.snap)}
            >
              网格吸附
            </button>
          )}
          {!folds.modules.size && components.length > 1 && (
            <button
              type="button"
              onClick={() => {
                layout.commit(
                  positions,
                  autoLayout(diagram, layoutOptions, view),
                );
                requestAnimationFrame(pointer.fit);
              }}
            >
              自动布局
            </button>
          )}
          {legends.length > 0 && (
            <button
              type="button"
              aria-pressed={showLegends}
              onClick={() => {
                setShowLegends(!showLegends);
                setHighlight(undefined);
              }}
            >
              图例
            </button>
          )}
          <button type="button" onClick={pointer.fit}>
            适应画布
          </button>
          <button
            type="button"
            aria-pressed={showMap}
            onClick={() => setShowMap(!showMap)}
          >
            小地图
          </button>
          <button
            type="button"
            disabled={selection.movableCount < 2}
            onClick={() => alignSelected("left")}
          >
            左对齐
          </button>
          <button
            type="button"
            disabled={selection.movableCount < 2}
            onClick={() => alignSelected("top")}
          >
            顶端对齐
          </button>
          <button
            type="button"
            disabled={selection.movableCount < 3}
            onClick={() => alignSelected("distribute")}
          >
            水平分布
          </button>
          {historyMode === "internal" && (
            <>
              <button type="button" disabled={!canUndo} onClick={undo}>
                撤销
              </button>
              <button type="button" disabled={!canRedo} onClick={redo}>
                重做
              </button>
            </>
          )}
          <button type="button" onClick={restoreLayout}>
            恢复初始布局
          </button>
          <button
            type="button"
            onClick={() =>
              exportSvgFile(svgRef.current, diagram.title, exportOptions)
            }
          >
            导出 SVG
          </button>
          <button
            type="button"
            onClick={() =>
              exportPngFile(svgRef.current, diagram.title, exportOptions)
            }
          >
            导出 PNG
          </button>
        </div>
      </div>
      <svg
        ref={svgRef}
        className="chipcanvas__svg"
        data-themed={palette ? true : undefined}
        style={
          palette
            ? {
                background: palette.paper,
                ...Object.fromEntries(
                  Object.entries(palette).map(([k, v]) => ["--cc-" + k, v]),
                ),
              }
            : undefined
        }
        viewBox={viewBox}
        tabIndex={0}
        role="group"
        aria-label={`${diagram.title}结构图`}
        onPointerDown={beginPan}
        onPointerMove={movePointer}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onLostPointerCapture={endPointer}
      >
        <defs>
          {(scene.view?.kind ?? "architecture") === "architecture" ? (
            <ArchitectureMarkers id={arrowId} theme={palette} />
          ) : (
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path
                d="M 0 0 L 10 5 L 0 10 z"
                fill={palette?.line ?? "#364152"}
              />
            </marker>
          )}
        </defs>
        <rect
          x={left}
          y={top}
          width={right - left}
          height={bottom - top}
          fill={palette?.paper ?? "#f8fafc"}
        />
        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
          {artwork}
        </g>
        {pointer.box && (
          <rect
            {...pointer.box}
            fill="#2563eb20"
            stroke="#2563eb"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        )}
      </svg>
      {showMap && svgRef.current && (
        <MiniMap
          svg={svgRef.current}
          contentId={contentId}
          center={pointer.center}
          zoom={zoom}
          pan={pan}
        />
      )}
    </section>
  );
}
