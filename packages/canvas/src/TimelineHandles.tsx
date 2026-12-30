import { useState, type PointerEvent } from "react";
import type { ChipDiagram } from "@chipcanvas/core";
import { frameLayout } from "@chipcanvas/diagrams";

export type TimelineTarget = {
  kind: "field" | "signal" | "marker";
  index: number;
  edge?: number;
};
export type TimelineTools = {
  selected?: TimelineTarget;
  select: (target: TimelineTarget) => void;
  move: (target: TimelineTarget, delta: number) => void;
};
export function TimelineHandles({
  diagram,
  tools,
}: {
  diagram: ChipDiagram;
  tools: TimelineTools;
}) {
  const [drag, setDrag] = useState<{
    x: number;
    delta: number;
    id: number;
    key: string;
  }>();
  function handle(
    target: TimelineTarget,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    unit = 0,
  ) {
    const key = JSON.stringify(target);
    const selected =
      tools.selected?.kind === target.kind &&
      tools.selected?.index === target.index &&
      tools.selected.edge === target.edge;
    function localX(e: PointerEvent<SVGRectElement>) {
      return new DOMPoint(e.clientX, e.clientY).matrixTransform(
        e.currentTarget.getScreenCTM()!.inverse(),
      ).x;
    }
    const snap =
      target.kind === "field" ? 1 : 0.05 * (diagram.timing?.spi?.period ?? 1);
    const delta = (e: PointerEvent<SVGRectElement>) =>
      Math.round((localX(e) - drag!.x) / unit / snap) * snap;
    return (
      <g key={key}>
        <rect
          className="chipcanvas__interactive cc-hit"
          role="button"
          tabIndex={0}
          aria-label={label}
          aria-pressed={selected}
          x={x}
          y={y}
          width={w}
          height={h}
          style={{ cursor: unit ? "ew-resize" : "pointer" }}
          fill={selected ? "#2563eb18" : "transparent"}
          stroke={selected ? "#2563eb" : "none"}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.button !== 0 || drag) return;
            tools.select(target);
            if (unit) {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag({ x: localX(e), delta: 0, key, id: e.pointerId });
            }
          }}
          onPointerMove={(e) => {
            if (drag && drag.id === e.pointerId && drag.key === key)
              setDrag({ ...drag, delta: delta(e) });
          }}
          onPointerUp={(e) => {
            if (drag && drag.id === e.pointerId && drag.key === key) {
              const dx = delta(e);
              setDrag(undefined);
              if (dx) tools.move(target, dx);
            }
          }}
          onLostPointerCapture={() => setDrag(undefined)}
          onPointerCancel={() => setDrag(undefined)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              tools.select(target);
            }
            if (unit && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              tools.select(target);
              tools.move(target, e.key === "ArrowLeft" ? -snap : snap);
            }
          }}
        />
        {drag?.key === key && (
          <path
            d={`M${x + w / 2 + drag.delta * unit} ${y - 7}v${h + 14}`}
            stroke="#255bc8"
            strokeWidth={2}
            pointerEvents="none"
          />
        )}
      </g>
    );
  }
  const t = diagram.timing,
    f = diagram.frame ? frameLayout(diagram.frame) : undefined;
  const pos = t?.position ?? { x: 24, y: 24 },
    scale = t?.scale ?? 60;
  return (
    <g data-editor-only="">
      {f?.fields.map((item, index) => (
        <g key={item.id}>
          {handle(
            { kind: "field", index },
            "字段 " + item.name,
            item.x + 4,
            157,
            item.width - 8,
            94,
          )}
          {handle(
            { kind: "field", index, edge: 1 },
            "调整位宽 " + item.name,
            item.x + item.width - 4,
            157,
            8,
            94,
            f.unit,
          )}
        </g>
      ))}
      {t?.signals.map((s, index) => {
        const y = pos.y + index * 64 + 8;
        return (
          <g key={s.id}>
            {handle(
              { kind: "signal", index },
              "信号 " + s.label,
              pos.x,
              y,
              t.duration * scale + 120,
              44,
            )}
            {s.transitions?.map((tr, edge) =>
              handle(
                { kind: "signal", index, edge },
                s.label + " 边沿 " + tr.at,
                pos.x + 120 + tr.at * scale - 5,
                y,
                10,
                44,
                scale,
              ),
            )}
          </g>
        );
      })}
      {t?.markers?.map((m, index) =>
        handle(
          { kind: "marker", index },
          "时间标注 " + (m.label || index + 1),
          pos.x + 120 + m.at * scale - 7,
          pos.y - 24,
          14,
          28,
          scale,
        ),
      )}
    </g>
  );
}
