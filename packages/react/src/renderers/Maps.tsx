import { useMemo, useState, type ReactNode, type KeyboardEvent } from "react";
import {
  heatScale,
  waferStats,
  mapOrigin,
  type Point,
  type ChipHeatmap,
  type ChipWafer,
} from "@chipcanvas/core";

function Frame({
  position = mapOrigin,
  children,
}: {
  position?: Point;
  children: ReactNode;
}) {
  return (
    <g
      transform={`translate(${position.x} ${position.y})`}
      fill="#193655"
      fontSize={14}
      fontWeight={550}
    >
      {children}
    </g>
  );
}
function Probe({
  x,
  y,
  label,
  value,
}: {
  x: number;
  y: number;
  label: string;
  value: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`} data-probe="">
      <rect width={207} height={72} rx={9} fill="#e8eff7" />
      <text x={14} y={24} fill="#49627c" fontSize={12}>
        {label}
      </text>
      <text x={14} y={53} fontSize={19} fontWeight={700}>
        {value}
      </text>
    </g>
  );
}
// One keyboard stop per plot. Arrow keys walk samples in row-major order.
function keys(
  event: KeyboardEvent,
  index: number,
  length: number,
  set: (i: number) => void,
) {
  if (!length) return;
  const next =
    event.key === "ArrowRight"
      ? index + 1
      : event.key === "ArrowLeft"
        ? index - 1
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? length - 1
            : undefined;
  if (next !== undefined) {
    event.preventDefault();
    set(Math.max(0, Math.min(next, length - 1)));
  }
}
export function WaferView({ data }: { data: ChipWafer }) {
  const stats = useMemo(() => waferStats(data), [data]);
  const [index, set] = useState(0);
  const die = data.dies[index];
  const step = 346 / data.diameter;
  const cells = useMemo(
    () =>
      data.dies.map(({ x, y, bin }, i) => (
        <rect
          key={i}
          data-die={i}
          x={180 + (x - 0.5) * step}
          y={180 + (y - 0.5) * step}
          width={step}
          height={step}
          fill={data.bins[bin].color}
          stroke="white"
          strokeWidth={step * 0.09}
          onPointerEnter={() => set(i)}
          onClick={() => set(i)}
        >
          <title>
            {x}, {y} · {data.bins[bin].label}
          </title>
        </rect>
      )),
    [data, step],
  );
  return (
    <Frame position={data.position}>
      <g
        tabIndex={0}
        role="group"
        className="chipcanvas__interactive"
        aria-label="Wafer dies"
        onKeyDown={(e) => keys(e, index, data.dies.length, set)}
      >
        <circle
          cx={180}
          cy={180}
          r={180}
          fill="#e2eaf4"
          stroke="#758ca6"
          strokeWidth={2}
        />
        <circle cx={180} cy={180} r={174} fill="#fff" />
        {cells}
        {die && (
          <rect
            x={180 + (die.x - 0.5) * step}
            y={180 + (die.y - 0.5) * step}
            width={step}
            height={step}
            fill="none"
            stroke="#142e4a"
            strokeWidth={1.8}
            pointerEvents="none"
          />
        )}
        <path d="M173 359L180 352L187 359" fill="#f8fafc" stroke="#758ca6" />
      </g>
      <g transform="translate(423 0)">
        <text y={22} fontSize={12} letterSpacing={2}>
          WAFER YIELD
        </text>
        <text y={73} fontSize={46} fontWeight={750}>
          {stats.yield === null ? "—" : (stats.yield * 100).toFixed(1) + "%"}
        </text>
        <text y={100} fill="#62758d">
          {stats.passed} passed / {stats.tested} tested
        </text>
        {Array.from(stats.counts, ([key, n], i) => (
          <g key={key} transform={`translate(0 ${132 + i * 29})`}>
            <rect
              y={-11}
              width={13}
              height={13}
              rx={3}
              fill={data.bins[key].color}
            />
            <text x={24}>{data.bins[key].label}</text>
            <text x={204} textAnchor="end">
              {n}
            </text>
          </g>
        ))}
        {die && (
          <Probe
            x={0}
            y={Math.max(282, 154 + stats.counts.size * 29)}
            label={`DIE   X ${die.x}   Y ${die.y}`}
            value={data.bins[die.bin].label}
          />
        )}
      </g>
    </Frame>
  );
}
export function HeatmapView({ data }: { data: ChipHeatmap }) {
  const scale = useMemo(() => heatScale(data), [data]);
  const { columns, rows, peak, palette } = scale;
  const [selected, set] = useState<number>();
  const index =
    selected !== undefined && selected < columns * rows
      ? selected
      : peak
        ? peak.y * columns + peak.x
        : 0;
  const col = index % columns,
    row = Math.floor(index / columns);
  const dx = 510 / columns,
    dy = 320 / rows;
  const cells = useMemo(
    () =>
      data.values.map((line, y) =>
        line.map((value, x) => {
          const i = y * columns + x;
          return (
            <rect
              key={i}
              data-cell={i}
              x={x * dx}
              y={y * dy}
              width={dx}
              height={dy}
              fill={scale.color(value)}
              stroke="#fff"
              strokeWidth={Math.min(0.9, dx * 0.09, dy * 0.09)}
              onPointerEnter={() => set(i)}
              onClick={() => set(i)}
            >
              <title>
                {x}, {y} ·{" "}
                {value === null ? "No data" : value + " " + data.unit}
              </title>
            </rect>
          );
        }),
      ),
    [data, scale, columns, dx, dy],
  );
  const value = data.values[row][col];
  return (
    <Frame position={data.position}>
      <g
        tabIndex={0}
        role="group"
        className="chipcanvas__interactive"
        aria-label={data.label}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const next = index + (e.key === "ArrowUp" ? -columns : columns);
            if (next >= 0 && next < rows * columns) set(next);
          } else keys(e, index, rows * columns, set);
        }}
      >
        {cells}
        <rect
          x={col * dx}
          y={row * dy}
          width={dx}
          height={dy}
          fill="none"
          stroke="#142a45"
          strokeWidth={2.5}
          pointerEvents="none"
        />
        <g fontSize={12} fill="#4e657e">
          {Array.from(
            { length: columns },
            (_, i) =>
              i % Math.ceil(columns / 12) === 0 && (
                <text key={i} textAnchor="middle" x={(i + 0.5) * dx} y={342}>
                  {i}
                </text>
              ),
          )}
          {data.values.map(
            (_, i) =>
              i % Math.ceil(rows / 10) === 0 && (
                <text key={i} x={-10} y={(i + 0.5) * dy + 4} textAnchor="end">
                  {i}
                </text>
              ),
          )}
        </g>
      </g>
      <g transform="translate(548 0)">
        <text y={22} fontWeight={700} fontSize={20}>
          {data.label}
        </text>
        <text y={46} fill="#536a81">
          {columns} × {rows} · {data.unit}
        </text>
        {palette.map((fill, i) => (
          <rect
            key={i}
            x={(i * 204) / palette.length}
            y={77}
            width={204 / palette.length + 0.1}
            height={18}
            fill={fill}
          />
        ))}
        <text y={116}>{scale.low}</text>
        <text x={204} y={116} textAnchor="end">
          {scale.high}
        </text>
        <text y={172} fill="#536a81">
          PEAK
        </text>
        <text y={203} fontSize={24} fontWeight={700}>
          {peak ? data.values[peak.y][peak.x] + " " + data.unit : "—"}
        </text>
        <Probe
          x={0}
          y={248}
          label={`CELL   X ${col}   Y ${row}`}
          value={value === null ? "No data" : value + " " + data.unit}
        />
      </g>
    </Frame>
  );
}
