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
});
