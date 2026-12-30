import { useState, useRef, type PointerEvent } from "react";
import { sceneFont } from "@chipcanvas/primitives";
import type { Drawing, Target } from "@chipcanvas/diagrams";
import { initialViewport, svgPoint, useViewport } from "./hooks/useViewport.js";

type Field = Extract<Target, { kind: "field" }>;
type Edge = "msb" | "lsb";
type Drag = { pointerId: number; startX: number; startY: number } & (
  | { kind: "pan"; x: number; y: number }
  | { kind: "resize"; edge: Edge; target: Field; id: string }
);
type Props = {
  scene: Drawing;
  className?: string;
  selected?: Target;
  onSelect?: (target?: Target) => void;
  onResize?: (target: Field, edge: Edge, delta: number) => void;
};
function keyOf(t: Target) {
  if (t.kind === "field") return JSON.stringify([t.registerId, t.fieldId]);
  return t.kind === "region" ? t.regionId : t.registerId;
}

/** Native SVG marks plus an interaction layer. Selection never changes exported artwork. */
export function DrawingCanvas({
  scene,
  className,
  selected,
  onSelect,
  onResize,
}: Props) {
  const drag = useRef<Drag | null>(null);
  const { svgRef, pan, zoom, setViewport } = useViewport(drag, !!onSelect);
  const [steps, setSteps] = useState(0);
  function begin(
    e: PointerEvent<SVGElement>,
    handle?: { id: string; target: Field; edge: Edge },
  ) {
    if (!onSelect || e.button !== 0 || drag.current || !svgRef.current) return;
    e.stopPropagation();
    const { x: startX, y: startY } = svgPoint(svgRef.current, e);
    const start = { startX, startY, pointerId: e.pointerId };
    drag.current = handle
      ? { ...start, kind: "resize", ...handle }
      : { ...start, kind: "pan", ...pan };
    svgRef.current.setPointerCapture(e.pointerId);
  }
  function pointer(e: PointerEvent<SVGSVGElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== e.pointerId) return;
    const p = svgPoint(e.currentTarget, e);
    const dx = p.x - active.startX,
      dy = p.y - active.startY;
    const finish = e.type !== "pointermove";
    const cancel = finish && e.type !== "pointerup";
    if (finish) {
      drag.current = null;
      setSteps(0);
    }
    if (active.kind === "pan") {
      if (!cancel && finish && Math.hypot(dx, dy) < 1) onSelect?.();
      setViewport({
        zoom,
        pan: cancel
          ? { x: active.x, y: active.y }
          : { x: active.x + dx, y: active.y + dy },
      });
    } else {
      const delta = Math.round(-dx / (active.target.unit * zoom));
      if (!finish) setSteps(delta);
      else if (!cancel && delta) onResize?.(active.target, active.edge, delta);
    }
  }
  const { width, height, inset } = scene;
  return (
    <svg
      className={className}
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      role={onSelect ? "group" : "img"}
      aria-label={scene.title}
      style={{
        display: "block",
        width: "100%",
        height: "auto",
        minHeight: 0,
        touchAction: onSelect ? "none" : "auto",
        background: "#fff",
      }}
      onPointerDown={begin}
      onPointerMove={pointer}
      onPointerUp={pointer}
      onPointerCancel={pointer}
      onLostPointerCapture={pointer}
      onDoubleClick={() => setViewport(initialViewport)}
    >
      <title>{scene.title}</title>
      <g
        transform={`translate(${pan.x} ${pan.y}) scale(${zoom}) translate(${inset} ${inset})`}
        fontFamily={sceneFont}
      >
        <g pointerEvents="none">
          {scene.marks.map((m, i) =>
            m.kind === "rect" ? (
              <rect
                key={i}
                {...m.bounds}
                fill={m.fill}
                stroke={m.stroke}
                strokeWidth={0.55}
              />
            ) : (
              <text
                key={i}
                x={m.x}
                y={m.y}
                fontSize={m.size}
                fill={m.fill}
                fontWeight={m.bold ? 700 : undefined}
                textAnchor={m.center ? "middle" : undefined}
              >
                {m.value}
              </text>
            ),
          )}
        </g>
        {onSelect &&
          scene.objects.map(({ id, target, bounds }) => {
            const active =
              selected &&
              selected.kind === target.kind &&
              keyOf(selected) === keyOf(target);
            const label =
              target.kind === "field"
                ? "位域 " + target.fieldId
                : target.kind === "register"
                  ? "寄存器 " + target.registerId
                  : "地址区间 " + target.regionId;
            return (
              <g key={id} data-object-id={id}>
                <rect
                  {...bounds}
                  data-field-id={
                    target.kind === "field" ? target.fieldId : undefined
                  }
                  role="button"
                  tabIndex={0}
                  aria-label={label}
                  aria-pressed={!!active}
                  className="cc-hit"
                  fill={active ? "#226aea20" : "transparent"}
                  stroke={active ? "#226aea" : "none"}
                  strokeWidth={1}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onSelect(target)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(target);
                    }
                  }}
                />
                {active &&
                  target.kind === "field" &&
                  onResize &&
                  (["msb", "lsb"] as const).map((edge) => {
                    if (!target[edge]) return null;
                    const moving =
                      drag.current?.kind === "resize" &&
                      drag.current.id === id &&
                      drag.current.edge === edge;
                    const x =
                      bounds.x +
                      (edge === "lsb" ? bounds.width : 0) -
                      (moving ? steps * target.unit : 0);
                    return (
                      <rect
                        key={edge}
                        data-edge={edge}
                        x={x - 2.5}
                        y={bounds.y + 7}
                        width="5"
                        height="17"
                        rx="1.5"
                        stroke="#fff"
                        strokeWidth=".65"
                        fill="#2259c9"
                        style={{ cursor: "ew-resize" }}
                        onPointerDown={(e) => begin(e, { id, target, edge })}
                      />
                    );
                  })}
              </g>
            );
          })}
      </g>
    </svg>
  );
}
