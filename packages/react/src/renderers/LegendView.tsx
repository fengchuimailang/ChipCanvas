import { useId, useRef, useState, type PointerEvent } from "react";
import {
  legendSize,
  type ChipLegend,
  type ChipLegendItem,
  type Point,
} from "@chipcanvas/core";

function Swatch({
  type,
  item,
}: {
  type: ChipLegend["type"];
  item: ChipLegendItem;
}) {
  const { color, line, symbol } = item;
  if (type === "line")
    return (
      <g fill={color}>
        <path
          d="M0 0H30"
          stroke={color}
          strokeWidth={line === "bus" ? 5 : 2}
          strokeDasharray={line === "dashed" ? "5 3" : undefined}
        />
        {(line === "arrow" || line === "both") && <path d="M30 0L22 -5V5Z" />}
        {line === "both" && <path d="M0 0L8 -5V5Z" />}
      </g>
    );
  if (type === "symbol") {
    if (symbol === "diamond")
      return <path fill={color} d="M15 -8L23 0L15 8L7 0Z" />;
    if (symbol === "cross")
      return <path stroke={color} strokeWidth={2} d="M9 -6L21 6M21 -6L9 6" />;
    return (
      <circle
        cx={15}
        r={6}
        stroke={color}
        strokeWidth={2}
        fill={symbol === "ring" ? "none" : color}
      />
    );
  }
  return (
    <rect
      width={30}
      height={14}
      y={-7}
      rx={2}
      fill={color}
      stroke="#475569"
      strokeOpacity={0.65}
    />
  );
}

type Props = {
  legend: ChipLegend;
  active?: ChipLegendItem;
  onHighlight: (item?: ChipLegendItem) => void;
  onMove?: (position: Point) => void;
};

export function LegendView({ legend, active, onHighlight, onMove }: Props) {
  const id = "cc-gradient-" + useId().replace(/:/g, "");
  const { width, height, header, columns, offsets, cellWidths } =
    legendSize(legend);
  const [preview, setPreview] = useState<Point>();
  const drag = useRef<
    { id: number; start: DOMPoint; inverse: DOMMatrix } | undefined
  >(undefined);
  const position = preview ?? legend.position;
  const { items } = legend;
  const inset = Math.max(...cellWidths) / 2;
  const ratio = (i: number) =>
    items.length === 1 ? 0.5 : i / (items.length - 1);

  function move(event: PointerEvent<SVGGElement>) {
    const state = drag.current;
    if (!state || event.pointerId !== state.id) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      state.inverse,
    );
    return {
      x: Math.round(legend.position.x + p.x - state.start.x),
      y: Math.round(legend.position.y + p.y - state.start.y),
    };
  }

  return (
    <g
      data-legend-id={legend.id}
      role="group"
      aria-label={legend.title || "图例"}
      transform={`translate(${position.x} ${position.y})`}
      fontFamily="Arial, sans-serif"
      fontSize={13}
      fill="#172a46"
    >
      <g
        className="chipcanvas__interactive"
        style={{ cursor: onMove ? "move" : "default" }}
        onPointerDown={(event) => {
          if (!onMove || drag.current || event.button !== 0) return;
          const inverse = event.currentTarget.getScreenCTM()?.inverse();
          if (!inverse) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            id: event.pointerId,
            inverse,
            start: new DOMPoint(event.clientX, event.clientY).matrixTransform(
              inverse,
            ),
          };
        }}
        onPointerMove={(event) => setPreview(move(event))}
        onPointerUp={(event) => {
          const next = move(event);
          if (
            next &&
            (next.x !== legend.position.x || next.y !== legend.position.y)
          )
            onMove?.(next);
        }}
        onLostPointerCapture={() => {
          drag.current = undefined;
          setPreview(undefined);
        }}
      >
        <rect
          width={width}
          height={height}
          rx={6}
          fill="white"
          stroke="#94a3b8"
        />
        {legend.title && (
          <text x={14} y={24} fontSize={14} fontWeight={700}>
            {legend.title}
          </text>
        )}
      </g>
      {legend.type === "gradient" ? (
        <g transform={`translate(0 ${header})`} pointerEvents="none">
          <defs>
            <linearGradient id={id}>
              {items.map((item, i) => (
                <stop key={i} offset={ratio(i)} stopColor={item.color} />
              ))}
            </linearGradient>
          </defs>
          <rect
            x={14}
            width={width - 28}
            height={14}
            rx={2}
            fill={`url(#${id})`}
          />
          {items.map((item, i) => (
            <text
              key={i}
              textAnchor="middle"
              x={inset + (width - 2 * inset) * ratio(i)}
              y={34}
            >
              {item.label}
            </text>
          ))}
        </g>
      ) : (
        items.map((item, i) => {
          const col = i % columns;
          const interactive =
            legend.type === "categorical" && !!item.componentIds?.length;
          const toggle = () => onHighlight(active === item ? undefined : item);
          return (
            <g
              key={i}
              transform={`translate(${offsets[col]} ${header + 11 + Math.floor(i / columns) * 24})`}
              pointerEvents={interactive ? "auto" : "none"}
              {...(interactive
                ? {
                    className: "chipcanvas__interactive",
                    role: "button",
                    tabIndex: 0,
                    "aria-pressed": active === item,
                    "aria-label": "高亮 " + item.label,
                    onClick: toggle,
                    onKeyDown: (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggle();
                      }
                    },
                  }
                : {})}
            >
              <rect
                x={-5}
                y={-11}
                width={cellWidths[col] - 4}
                height={22}
                rx={4}
                fill={active === item ? "#dbeafe" : "transparent"}
              />
              <Swatch type={legend.type} item={item} />
              <text x={38} y={4}>
                {item.label}
              </text>
            </g>
          );
        })
      )}
    </g>
  );
}
