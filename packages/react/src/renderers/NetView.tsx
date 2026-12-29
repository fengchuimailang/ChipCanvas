import { memo } from "react";
import type { NetGeometry } from "@chipcanvas/core";

export const NetView = memo(function NetView({
  geometry: { net, path },
  active,
  arrowId,
  arrows,
  onSelect,
}: {
  geometry: NetGeometry;
  active: boolean;
  arrowId: string;
  arrows: boolean;
  onSelect: (id: string) => void;
}) {
  const arrow = net.arrow ?? arrows;
  return (
    <g
      data-net-id={net.id}
      className="chipcanvas__interactive"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(net.id);
      }}
    >
      <path d={path} fill="none" stroke="transparent" strokeWidth="14" />
      <path
        d={path}
        fill="none"
        stroke={
          active
            ? "var(--cc-accent,#2563eb)"
            : net.kind === "clock" || net.kind === "reset"
              ? "var(--cc-line,#364152)"
              : "var(--cc-line,#111827)"
        }
        strokeWidth={net.bus ? 5 : active ? 3 : 2}
        markerEnd={net.bus || !arrow ? undefined : `url(#${arrowId})`}
      />
    </g>
  );
});

export const NetLabel = memo(function NetLabel({
  geometry: { net, labelPoint: labelPosition },
}: {
  geometry: NetGeometry;
}) {
  if (!net.label) return null;
  const labelWidth = Math.max(28, net.label.length * 7 + 10);
  return (
    <g key={`${net.id}-label`} pointerEvents="none">
      <rect
        x={labelPosition.x - labelWidth / 2}
        y={labelPosition.y - 10}
        width={labelWidth}
        height="16"
        rx="3"
        fill="var(--cc-paper,#f8fafc)"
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
});
