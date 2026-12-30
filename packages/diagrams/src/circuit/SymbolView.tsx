import { symbols, type SymbolDefinition } from "@chipcanvas/symbols";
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
  const definition: SymbolDefinition = symbols[symbol.kind];
  const extended = ![
    "divider",
    "mux",
    "terminal",
    "junction",
    "ground",
    "resistor",
    "capacitor",
    "inductor",
  ].includes(symbol.kind);
  const rotation = symbol.rotation ?? 0;
  const side = symbol.labelSide ?? (rotation % 180 === 0 ? "top" : "right");
  const anchor =
    side === "left" ? "end" : side === "right" ? "start" : "middle";
  const labelX = side === "left" ? -14 : side === "right" ? 14 : 0;
  const labelY = side === "top" ? -26 : side === "bottom" ? 30 : -2;
  const valueY = side === "top" ? -14 : side === "bottom" ? 42 : 12;
  return (
    <g
      data-symbol-id={symbol.id}
      data-traced={traced || undefined}
      transform={`translate(${symbol.position.x} ${symbol.position.y})`}
    >
      <g
        transform={`rotate(${rotation}) scale(${symbol.mirror === "horizontal" ? -1 : 1} ${symbol.mirror === "vertical" ? -1 : 1})`}
        className="chipcanvas__symbol"
      >
        {extended && <path d={definition.path} />}
        {symbol.kind === "resistor" && (
          <>
            <rect x={-16} y={-8} width={32} height={16} fill="#f8fafc" />
            <path d={definition.path} />
          </>
        )}
        {symbol.kind === "capacitor" && (
          <>
            <rect x={-4} y={-9} width={8} height={18} fill="#f8fafc" />
            <path d={definition.path} />
          </>
        )}
        {symbol.kind === "inductor" && (
          <>
            <rect x={-16} y={-9} width={32} height={10} fill="#f8fafc" />
            <path d={definition.path} />
          </>
        )}
        {symbol.kind === "ground" && <path d={definition.path} />}
        {symbol.kind === "terminal" && <circle r={5} fill="#ffffff" />}
        {symbol.kind === "junction" && (
          <circle r={3.5} className="chipcanvas__junction" />
        )}
        {symbol.kind === "mux" && (
          <>
            <polygon points="-14,-20 14,-12 14,12 -14,20" fill="#f8fafc" />
            <path d={definition.path} />
          </>
        )}
        {symbol.kind === "divider" && (
          <>
            <rect x={-20} y={-14} width={40} height={28} fill="#f8fafc" />
            <path d={definition.path} />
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
      {definition.mark && (
        <text y="4" fontSize="11" fontWeight="700" textAnchor="middle">
          {definition.mark}
        </text>
      )}
      {symbol.label && (
        <text
          x={extended ? labelX * 2.7 : labelX}
          y={extended ? labelY * 1.4 : labelY}
          textAnchor={anchor}
          className="chipcanvas__symbol-label"
        >
          {symbol.label}
        </text>
      )}
      {symbol.value && symbol.kind !== "divider" && (
        <text
          x={extended ? labelX * 2.7 : labelX}
          y={extended ? valueY * 1.65 : valueY}
          textAnchor={anchor}
          className="chipcanvas__symbol-label"
        >
          {symbol.value}
        </text>
      )}
    </g>
  );
});
