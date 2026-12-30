import { registerSize } from "@chipcanvas/layout";
import type { ChipRegister } from "@chipcanvas/core";

/** 绘制寄存器位域行：位编号在单元格上方，字段名居中。 */
export function RegisterView({ register }: { register: ChipRegister }) {
  const { width } = registerSize(register);
  const { x, y } = register.position;
  const totalBits =
    Math.max(...register.bits.map((field) => field.from), 0) + 1;
  const bitWidth = width / totalBits;
  const fillFor = (access?: string) =>
    access === "read-only"
      ? "#dbeafe"
      : access === "write-only"
        ? "#fee2e2"
        : access === "read-write" || access === "read-writeOnce"
          ? "#dcfce7"
          : "#dbeafe";
  return (
    <g className="chipcanvas__register">
      <text x={x} y={y - 26} className="chipcanvas__register-label">
        {register.label}
        {register.address ? ` @ ${register.address}` : ""}
        {register.access ? ` · ${register.access}` : ""}
      </text>
      {register.bits.map((field) => {
        const left = x + (totalBits - 1 - field.from) * bitWidth;
        const cellWidth = (field.from - field.to + 1) * bitWidth;
        const centerX = left + cellWidth / 2;
        const vertical = cellWidth < field.name.length * 7 + 8;
        return (
          <g key={`${register.id}-${field.name}-${field.from}`}>
            <rect
              x={left}
              y={y}
              width={cellWidth}
              height={40}
              fill={field.color ?? fillFor(field.access)}
            />
            <text
              x={centerX}
              y={vertical ? y + 20 : y + 24}
              textAnchor="middle"
              transform={
                vertical ? `rotate(-90 ${centerX} ${y + 20})` : undefined
              }
              className="chipcanvas__register-field"
            >
              {field.name}
            </text>
            <title>
              {[field.name, field.access, field.modifiedWriteValues]
                .filter(Boolean)
                .join(" · ")}
            </title>
            {field.from === field.to ? (
              <text
                x={left + cellWidth / 2}
                y={y - 6}
                textAnchor="middle"
                className="chipcanvas__register-bit"
              >
                {field.from}
              </text>
            ) : (
              <>
                <text
                  x={left + 3}
                  y={y - 6}
                  className="chipcanvas__register-bit"
                >
                  {field.from}
                </text>
                <text
                  x={left + cellWidth - 3}
                  y={y - 6}
                  textAnchor="end"
                  className="chipcanvas__register-bit"
                >
                  {field.to}
                </text>
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}
