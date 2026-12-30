import type { ChipFrame } from "@chipcanvas/core";
import { frameLayout } from "./derive.js";

export function FrameView({ frame }: { frame: ChipFrame }) {
  const { fields, total, width } = frameLayout(frame);
  const groups: { label: string; x: number; width: number }[] = [];
  for (const f of fields) {
    const last = groups.at(-1);
    if (last && last.label === (f.group ?? "")) last.width += f.width;
    else groups.push({ label: f.group ?? "", x: f.x, width: f.width });
  }
  return (
    <g fill="#152a44" fontSize={14} textAnchor="middle">
      <text x={55} y={78} textAnchor="start" fontWeight={650} fontSize={19}>
        {frame.id.toUpperCase()} · {total} bits
      </text>
      <text x={55 + width} y={78} textAnchor="end">
        {frame.bitTimeUs
          ? Number((total * frame.bitTimeUs).toPrecision(8)) + " µs"
          : ""}
      </text>
      {groups.map(
        (g) =>
          g.label && (
            <g key={g.x}>
              <path
                d={`M${g.x + 3} 148v-10h${g.width - 6}v10`}
                stroke="#456580"
                fill="none"
                strokeWidth={1.6}
              />
              <text
                x={g.x + g.width / 2}
                y={125}
                fontWeight={650}
                textLength={
                  g.label.length * 8 > g.width - 8 ? g.width - 8 : undefined
                }
                lengthAdjust="spacingAndGlyphs"
              >
                {g.label}
              </text>
            </g>
          ),
      )}
      {fields.map((f, i) => {
        const fit = (s: string) =>
          s.length * 8 > f.width - 10 ? f.width - 10 : undefined;
        return (
          <g
            key={f.id}
            data-frame-field={f.id}
            transform={`translate(${f.x} 157)`}
          >
            <rect
              width={f.width}
              height={94}
              fill={f.color ?? (i % 2 ? "#dceaff" : "#e7eef5")}
              stroke="#1f3549"
              strokeWidth={1.5}
            />
            <text
              x={f.width / 2}
              y={36}
              fontWeight={650}
              textLength={fit(f.name)}
              lengthAdjust="spacingAndGlyphs"
            >
              {f.name}
            </text>
            <text
              x={f.width / 2}
              y={65}
              fontSize={13}
              textLength={fit(f.value ?? "")}
              lengthAdjust="spacingAndGlyphs"
            >
              {f.value}
            </text>
            <text x={f.width / 2} y={120} fill="#385671">
              {f.bits} {f.bits === 1 ? "bit" : "bits"}
            </text>
            <path d="M0 134v12" stroke="#667b91" />
            <text x={0} y={166} fontSize={12}>
              {f.start}
            </text>
          </g>
        );
      })}
      <path d={`M55 297h${width}m0 -6v12`} stroke="#667b91" />
      <text x={55 + width} y={323} fontSize={12}>
        {total}
      </text>
      <text x={55} y={365} textAnchor="start" fill="#526781" fontSize={12}>
        Bit offset · narrow fields expanded for readability
      </text>
    </g>
  );
}
