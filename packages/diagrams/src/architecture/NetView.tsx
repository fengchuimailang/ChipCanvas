import type { ChipTheme } from "@chipcanvas/themes";
import { memo } from "react";
import { displaysWidth, type graphPolicy } from "@chipcanvas/core";
import type { NetGeometry } from "@chipcanvas/layout";

const tones = ["data", "control", "active"] as const;
function lineColor(tone: (typeof tones)[number], theme?: ChipTheme) {
  if (tone === "active") return theme?.accent ?? "#2563eb";
  return theme?.line ?? (tone === "control" ? "#364152" : "#111827");
}

// A marker in user units stays the same size on thick buses and traced nets.
export function ArchitectureMarkers({
  id,
  theme,
}: {
  id: string;
  theme?: ChipTheme;
}) {
  return (
    <>
      {tones.map((tone) => (
        <marker
          key={tone}
          id={id + "-" + tone}
          markerUnits="userSpaceOnUse"
          markerWidth={12}
          markerHeight={12}
          viewBox="0 0 12 12"
          refX={12}
          refY={6}
          orient="auto-start-reverse"
        >
          <path d="M0 0L12 6L0 12Z" fill={lineColor(tone, theme)} />
        </marker>
      ))}
    </>
  );
}

export const NetView = memo(function NetView({
  geometry: { net, path },
  inactive,
  conducting,
  active,
  arrowId,
  arrows,
  theme,
  onSelect,
}: {
  geometry: NetGeometry;
  inactive?: boolean;
  conducting?: boolean;
  active: boolean;
  arrowId: string;
  arrows: ReturnType<typeof graphPolicy>["arrows"];
  theme?: ChipTheme;
  onSelect: (id: string) => void;
}) {
  const architecture = arrows === "all";
  const arrow = net.arrow ?? (arrows !== "none" && (architecture || !net.bus));
  const tone = active
    ? "active"
    : net.kind === "clock" || net.kind === "reset"
      ? "control"
      : "data";
  const marker = architecture ? arrowId + "-" + tone : arrowId;
  return (
    <g
      data-net-id={net.id}
      className="chipcanvas__interactive"
      role="button"
      tabIndex={0}
      aria-label={`连线 ${net.id}`}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(net.id);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(net.id);
        }
      }}
    >
      <path d={path} fill="none" stroke="transparent" strokeWidth="14" />
      <path
        d={path}
        fill="none"
        stroke={conducting && !active ? "#057968" : lineColor(tone, theme)}
        opacity={inactive && !active ? 0.38 : 1}
        strokeDasharray={inactive ? "6 4" : undefined}
        strokeWidth={net.bus ? 5 : active ? 3 : 2}
        markerStart={net.arrow === "both" ? `url(#${marker})` : undefined}
        markerEnd={arrow ? `url(#${marker})` : undefined}
      />
    </g>
  );
});

export const NetLabel = memo(function NetLabel({
  geometry: { net, labelPoint: labelPosition },
}: {
  geometry: NetGeometry;
}) {
  const label = [net.label, displaysWidth(net) ? "/ " + net.width + "b" : ""]
    .filter(Boolean)
    .join("  ");
  if (!label) return null;
  const labelWidth = Math.max(28, label.length * 7 + 10);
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
        {label}
      </text>
    </g>
  );
});
