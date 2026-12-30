import type { ChipBallMap, ChipBallKind } from "@chipcanvas/core";

const ballFills: Record<ChipBallKind, string> = {
  signal: "#cdd7e3",
  power: "#e3b23c",
  ground: "#8a94a6",
  nc: "#f1f5f9",
};

/** 绘制 BGA 球栅阵列：行列编号、按网络类型着色的焊球与 pin1 标记。 */
export function BallMapView({ map }: { map: ChipBallMap }) {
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
