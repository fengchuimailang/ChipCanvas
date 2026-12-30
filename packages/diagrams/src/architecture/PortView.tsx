import { memo } from "react";
import type { ChipPort } from "@chipcanvas/core";

/** 绘制画布边缘的芯片引脚，并标记当前高亮网络。 */
export const PortView = memo(function PortView({
  port,
  active,
}: {
  port: ChipPort;
  active: boolean;
}) {
  const kindColor =
    port.kind === "power"
      ? "#b7791f"
      : port.kind === "ground"
        ? "#4b5563"
        : port.kind === "nc"
          ? "#94a3b8"
          : "#111827";
  const color = port.color ?? kindColor;
  const description = [
    port.label,
    port.kind,
    port.direction,
    port.functions?.length ? port.functions.join(", ") : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
  const left = port.side === "left";
  const right = port.side === "right";
  const top = port.side === "top";
  const bottom = port.side === "bottom";
  const y = port.position.y;
  const x = port.position.x;
  if (port.compact) {
    const vertical = top || bottom;
    return (
      <g
        className={active ? "chipcanvas__port--active" : ""}
        data-port-id={port.id}
      >
        <text
          transform={`translate(${x} ${y}) rotate(${vertical ? -90 : 0})`}
          x={left || bottom ? -6 : 6}
          y={4}
          textAnchor={left || bottom ? "end" : "start"}
          fontSize={12}
          fontFamily="Arial, sans-serif"
          fill={active ? "#2563eb" : color}
        >
          {port.label}
        </text>
        <title>{description}</title>
      </g>
    );
  }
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
          fill={
            port.kind === "power"
              ? "#fff7df"
              : port.kind === "ground"
                ? "#eef1f5"
                : port.kind === "nc"
                  ? "#f8fafc"
                  : "#ffffff"
          }
          stroke={color}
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
        <title>{description}</title>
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
          stroke={color}
          strokeWidth={active ? 4 : 2}
        />
        <title>{description}</title>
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
        stroke={color}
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
      <title>{description}</title>
    </g>
  );
});
