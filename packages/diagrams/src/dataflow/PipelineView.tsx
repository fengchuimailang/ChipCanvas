import { useState } from "react";
import { type ChipPipeline } from "@chipcanvas/core";
import { pipelineSize } from "@chipcanvas/layout";
const colors = new Map(
  Object.entries({
    IF: "#cce7ff",
    ID: "#dcd6ff",
    EX: "#abe8d8",
    MEM: "#bfdbfe",
    WB: "#d9f3b8",
    STALL: "#fed7aa",
    FLUSH: "#fecdd3",
  }),
);

export function PipelineView({ pipeline }: { pipeline: ChipPipeline }) {
  const { columns, left, width, height } = pipelineSize(pipeline);
  const { x, y } = pipeline.position ?? { x: 48, y: 48 };
  const [cycle, select] = useState(pipeline.activeCycle ?? 1);
  return (
    <g
      transform={`translate(${x} ${y})`}
      fill="#1e3552"
      fontSize={13}
      fontWeight={600}
    >
      <rect
        width={width + 8}
        height={height}
        fill="white"
        stroke="#dae4ef"
        rx={10}
      />
      <text x={16} y={27}>
        INSTRUCTION
      </text>
      {pipeline.rows.map(({ instruction }, i) => (
        <text key={i} x={16} y={66 + 45 * i} fontFamily="monospace">
          {instruction}
        </text>
      ))}
      {Array.from({ length: columns }, (_, i) => {
        const active = cycle === i + 1;
        return (
          <g
            key={i}
            transform={`translate(${left + 58 * i} 0)`}
            role="button"
            aria-label={`周期 ${i + 1}`}
            aria-pressed={active}
            tabIndex={0}
            className="chipcanvas__interactive"
            onClick={() => select(i + 1)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                select(i + 1);
              }
            }}
          >
            <rect
              x={-1}
              y={6}
              width={56}
              height={height - 12}
              rx={6}
              fill={active ? "#eff6ff" : "transparent"}
              stroke={active ? "#2563eb" : "none"}
              strokeWidth={2}
            />
            <text
              x={27}
              y={27}
              textAnchor="middle"
              fill={active ? "#1d4ed8" : "#526882"}
            >
              C{i + 1}
            </text>
            {pipeline.rows.map((row, j) => {
              const cell = row.cycles[i];
              return (
                <g key={j} transform={`translate(2 ${45 + j * 45})`}>
                  <title>
                    {`${row.instruction} · C${i + 1} · ${cell ?? "Idle"}`}
                  </title>
                  <rect
                    width={50}
                    height={34}
                    rx={5}
                    fill={cell ? (colors.get(cell) ?? "#e2e8f0") : "#f5f8fc"}
                  />
                  <text
                    textAnchor="middle"
                    x={25}
                    y={22}
                    fontSize={12}
                    textLength={cell && cell.length > 5 ? 44 : undefined}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {cell}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
