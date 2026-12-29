import {
  sectionGeometry,
  sectionOrigin,
  type PackageSection,
} from "@chipcanvas/core";
export function PackageView({ data }: { data: PackageSection }) {
  const { x, y } = data.position ?? sectionOrigin;
  const { rows, paths, headroom } = sectionGeometry(data);
  return (
    <g
      transform={`translate(${x} ${y + headroom})`}
      fontSize={14}
      fontWeight={650}
      fill="#172e4a"
    >
      {rows.map((row, i) => (
        <g key={i} transform={`translate(0 ${row.y})`}>
          {row.parts.map((part, j) => (
            <g key={j} transform={`translate(${part.x} 0)`}>
              <rect
                width={part.width}
                height={row.height}
                rx={3}
                stroke="#314767"
                strokeWidth={1.6}
                fill={part.color}
              />
              {part.vias?.map((x, k) => (
                <rect
                  key={k}
                  x={x - 3}
                  width={6}
                  height={row.height}
                  fill="#d98941"
                  stroke="#965529"
                >
                  <title>TSV</title>
                </rect>
              ))}
              <text
                textAnchor="middle"
                x={part.width / 2}
                y={row.height / 2 + 5}
                textLength={
                  part.label.length * 8 > part.width - 12
                    ? part.width - 12
                    : undefined
                }
                lengthAdjust="spacingAndGlyphs"
              >
                {part.label}
              </text>
              {row.joint === "bond" && (
                <rect
                  y={row.height}
                  width={part.width}
                  height={row.gap}
                  fill="#b66c35"
                />
              )}
            </g>
          ))}
          {row.contacts.map((cx, k) => (
            <circle
              key={k}
              cx={cx}
              cy={row.height + row.gap / 2}
              r={row.gap / 2}
              fill={row.joint === "ball" ? "#8196af" : "#edae5c"}
              stroke={row.joint === "ball" ? "#3c5573" : "#935429"}
              strokeWidth={1.5}
            >
              <title>{row.joint}</title>
            </circle>
          ))}
        </g>
      ))}
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke="#b86e1b"
          strokeWidth={3.5}
          strokeLinecap="round"
        >
          <title>Bond wire</title>
        </path>
      ))}
    </g>
  );
}
