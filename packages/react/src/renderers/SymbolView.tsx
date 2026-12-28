import { memo } from "react";
import type { ChipSymbol } from "@chipcanvas/core";

/** 绘制应用电路的分立元件符号：电阻、电容、电感、地、端子与节点。 */
export const SymbolView = memo(function SymbolView({
  symbol,
  traced,
}: {
  symbol: ChipSymbol;
  traced?: boolean;
}) {
  const rotation = symbol.rotation ?? 0;
  const side = symbol.labelSide ?? (rotation % 180 === 0 ? "top" : "right");
  const anchor =
    side === "left" ? "end" : side === "right" ? "start" : "middle";
  const labelX = side === "left" ? -14 : side === "right" ? 14 : 0;
  const labelY = side === "top" ? -26 : side === "bottom" ? 30 : -2;
  const valueY = side === "top" ? -14 : side === "bottom" ? 42 : 12;
  return (
    <g
      data-traced={traced || undefined}
      transform={`translate(${symbol.position.x} ${symbol.position.y})`}
    >
      <g transform={`rotate(${rotation})`} className="chipcanvas__symbol">
        {symbol.kind === "resistor" && (
          <>
            <rect x={-16} y={-8} width={32} height={16} fill="#f8fafc" />
            <path d="M -24 0 H -16 M 16 0 H 24 M -16 0 L -12 -6 L -6 6 L 0 -6 L 6 6 L 12 -6 L 16 0" />
          </>
        )}
        {symbol.kind === "capacitor" && (
          <>
            <rect x={-4} y={-9} width={8} height={18} fill="#f8fafc" />
            <path d="M -24 0 H -3 M 3 0 H 24 M -3 -8 V 8 M 3 -8 V 8" />
          </>
        )}
        {symbol.kind === "inductor" && (
          <>
            <rect x={-16} y={-9} width={32} height={10} fill="#f8fafc" />
            <path d="M -24 0 H -16 M 16 0 H 24 M -16 0 A 4 4 0 0 1 -8 0 A 4 4 0 0 1 0 0 A 4 4 0 0 1 8 0 A 4 4 0 0 1 16 0" />
          </>
        )}
        {symbol.kind === "ground" && (
          <path d="M 0 -14 V 0 M -10 0 H 10 M -6 6 H 6 M -2 12 H 2" />
        )}
        {symbol.kind === "terminal" && <circle r={5} fill="#ffffff" />}
        {symbol.kind === "junction" && (
          <circle r={3.5} className="chipcanvas__junction" />
        )}
        {symbol.kind === "mux" && (
          <>
            <polygon points="-14,-20 14,-12 14,12 -14,20" fill="#f8fafc" />
            <path d="M -14 -20 L 14 -12 L 14 12 L -14 20 Z" />
          </>
        )}
        {symbol.kind === "divider" && (
          <>
            <rect x={-20} y={-14} width={40} height={28} fill="#f8fafc" />
            <path d="M -20 -14 H 20 V 14 H -20 Z" />
            <text
              x={0}
              y={5}
              textAnchor="middle"
              className="chipcanvas__symbol-value"
            >
              {symbol.value ?? "÷N"}
            </text>
          </>
        )}
      </g>
      {symbol.label && (
        <text
          x={labelX}
          y={labelY}
          textAnchor={anchor}
          className="chipcanvas__symbol-label"
        >
          {symbol.label}
        </text>
      )}
      {symbol.value && symbol.kind !== "divider" && (
        <text
          x={labelX}
          y={valueY}
          textAnchor={anchor}
          className="chipcanvas__symbol-label"
        >
          {symbol.value}
        </text>
      )}
    </g>
  );
});
