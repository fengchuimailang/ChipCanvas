import { addressAt, type ChipComponent } from "@chipcanvas/core";
export function McuNodeView({
  node: c,
  width: w,
  height: h,
  color,
  rate,
  winner,
}: {
  node: ChipComponent;
  width: number;
  height: number;
  color?: string;
  rate?: number | null;
  winner?: boolean;
}) {
  const a = c.address,
    q = c.irq,
    d = c.domain,
    k = c.clock;
  const fill = color ?? c.color ?? (d?.alwaysOn ? "#cdf1e9" : "#dceaff");
  const line = (
    text: string,
    y: number,
    size = 13,
    bold = false,
    x = w / 2,
  ) => (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontSize={size}
      fontWeight={bold ? 650 : 450}
      fill={bold ? "#142941" : "#354861"}
      textLength={
        text.length * size * 0.58 > w - 18 ? Math.max(1, w - 18) : undefined
      }
      lengthAdjust="spacingAndGlyphs"
    >
      {text}
    </text>
  );
  const path =
    c.shape === "mux"
      ? "M0 0L" + w + " " + h * 0.14 + "V" + h * 0.86 + "L0 " + h + "Z"
      : c.shape === "tri-state"
        ? "M0 0L" + w + " " + h / 2 + "L0 " + h + "Z"
        : c.shape === "decision"
          ? "M" +
            w / 2 +
            " 0L" +
            w +
            " " +
            h / 2 +
            "L" +
            w / 2 +
            " " +
            h +
            "L0 " +
            h / 2 +
            "Z"
          : null;
  return (
    <g data-node-shape={c.shape} opacity={q?.masked ? 0.65 : 1}>
      {path ? (
        <path
          d={path}
          fill={fill}
          stroke="var(--cc-ink,#172a46)"
          strokeWidth={2}
        />
      ) : (
        <rect
          width={w}
          height={h}
          rx={c.shape === "terminal" ? h / 2 : 4}
          style={{ fill, stroke: winner ? "#00776b" : undefined }}
        />
      )}
      {c.shape === "pad" && (
        <path d={`M0 0L${w} ${h}M0 ${h}L${w} 0`} stroke="#74809c" />
      )}

      {d ? (
        <>
          {line(c.label, 24, 15, true)}
          {line(d.alwaysOn ? "ALWAYS ON" : "SWITCHABLE", 43, 11)}
          <path stroke="#8193a4" d={`M0 55H${w}`} />
          {d.members.map((m, i) => (
            <g key={i}>
              {line(
                m,
                56 + ((i + 0.65) * (h - 58)) / d.members.length,
                Math.min(14, ((h - 58) / d.members.length) * 0.8),
              )}
            </g>
          ))}
        </>
      ) : a ? (
        <>
          {line(c.label, 28, 16, true)}
          {line(
            a.count +
              " beats   /   " +
              (a.stride ? a.stride + " B stride" : "fixed"),
            50,
          )}
          {Array.from({ length: Math.min(5, a.count) }, (_, i) => {
            const index = i === 4 ? a.count - 1 : i;
            return (
              <g key={i}>
                {line(
                  (i === 4 && a.count > 5 ? "… " : "") +
                    index +
                    "      0x" +
                    addressAt(a, index)
                      .toString(16)
                      .toUpperCase()
                      .padStart(8, "0"),
                  63 + ((i + 0.68) * (h - 71)) / Math.min(5, a.count),
                  14,
                  i === 0,
                )}
              </g>
            );
          })}
        </>
      ) : q ? (
        <>
          {line(c.label, h / 2 - 5, 15, true)}
          {line(
            "CH " +
              q.channel +
              "   ·   P" +
              q.priority +
              (q.masked ? "   MASK" : winner ? "   ACTIVE" : ""),
            h / 2 + 17,
            12,
          )}
        </>
      ) : k ? (
        <>
          {line(c.label, 21, 14, true)}
          {line("×" + k.multiply + "   ÷" + k.divide, h / 2 + 3, 12)}
          {line(
            rate == null ? "No clock" : Number(rate.toPrecision(7)) + " MHz",
            h - 14,
            14,
            true,
          )}
        </>
      ) : (
        <>
          {line(
            c.label,
            h / 2 + (c.selectPin || c.description ? -5 : 5),
            15,
            true,
            c.shape === "tri-state" ? w * 0.32 : w / 2,
          )}
          {(c.selectPin || c.description) &&
            line(
              c.selectPin ? "SEL " + c.selectPin : c.description!,
              h / 2 + 16,
              12,
            )}
        </>
      )}
      {(c.pins ?? []).map((p) => (
        <g key={p.name}>
          {p.name === c.selectPin && (
            <circle
              cx={p.side === "left" ? 0 : w}
              cy={p.offset}
              r={5}
              fill="#057868"
            />
          )}
          {line(
            p.name,
            p.offset + 4,
            11,
            false,
            p.side === "left" ? 18 : w - 18,
          )}
        </g>
      ))}
    </g>
  );
}
