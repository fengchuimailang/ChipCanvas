import type { ChipStack } from "@chipcanvas/core";

/** 绘制 2.5D/3D 堆叠的 2D 侧视图：平行四边形层叠与 TSV 互连。 */
export function StackView({ stack }: { stack: ChipStack }) {
  const depth = stack.depth ?? 26;
  const gap = stack.layerGap ?? 34;
  const maxWidth = Math.max(
    ...stack.layers.map((layer) => layer.width ?? 260),
    0,
  );
  const placements = new Map<
    string,
    { x: number; y: number; width: number; height: number }
  >();
  let cursorY = stack.position.y + 24 + depth;
  for (let index = stack.layers.length - 1; index >= 0; index -= 1) {
    const layer = stack.layers[index];
    const width = layer.width ?? 260;
    const height = layer.height ?? 30;
    placements.set(layer.id, {
      x: stack.position.x + (maxWidth - width) / 2,
      y: cursorY,
      width,
      height,
    });
    cursorY += height + gap;
  }
  return (
    <g className="chipcanvas__stack">
      {stack.label && (
        <text
          x={stack.position.x}
          y={stack.position.y + 12}
          className="chipcanvas__stack-title"
        >
          {stack.label}
        </text>
      )}
      {stack.layers.map((layer) => {
        const placement = placements.get(layer.id)!;
        const { x, y, width, height } = placement;
        const color = layer.color ?? "#d9e2ec";
        return (
          <g key={layer.id}>
            <polygon
              points={`${x + width},${y} ${x + width + depth},${y - depth} ${x + width + depth},${y - depth + height} ${x + width},${y + height}`}
              fill={color}
              fillOpacity="0.72"
              stroke="#263247"
              strokeWidth="1.5"
            />
            <polygon
              points={`${x},${y} ${x + depth},${y - depth} ${x + width + depth},${y - depth} ${x + width},${y}`}
              fill={color}
              stroke="#263247"
              strokeWidth="1.5"
            />
            <polygon
              points={`${x},${y} ${x + depth},${y - depth} ${x + width + depth},${y - depth} ${x + width},${y}`}
              fill="#ffffff"
              fillOpacity="0.35"
            />
            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              fill={color}
              stroke="#263247"
              strokeWidth="1.5"
            />
            <text
              x={x + width / 2}
              y={y + height / 2 + 4}
              textAnchor="middle"
              className="chipcanvas__stack-label"
            >
              {layer.label}
            </text>
            {layer.description && (
              <text
                x={x + width + depth + 10}
                y={y + height / 2 + 4}
                className="chipcanvas__stack-description"
              >
                {layer.description}
              </text>
            )}
          </g>
        );
      })}
      {(stack.tsvs ?? []).map((tsv, index) => {
        const from = placements.get(tsv.from);
        const to = placements.get(tsv.to);
        if (!from || !to) return null;
        const x = stack.position.x + tsv.x;
        return (
          <g key={`${stack.id}-tsv-${index}`}>
            <path
              d={`M ${x} ${from.y} V ${to.y + to.height}`}
              className="chipcanvas__stack-tsv"
            />
            {tsv.label && (
              <text
                x={x + 6}
                y={(from.y + to.y + to.height) / 2}
                className="chipcanvas__stack-description"
              >
                {tsv.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
