import { useState } from "react";
import { legendBindings, legendItemsFromComponents, type ChipLegend, type ChipLegendItem, type ChipDiagram, type ChipView } from "@chipcanvas/core";
import { layoutDiagram } from "@chipcanvas/layout";

const names = {
  categorical: "色块",
  line: "线型",
  symbol: "符号",
  gradient: "渐变",
};
const lines = {
  solid: "实线",
  dashed: "虚线",
  bus: "总线",
  arrow: "单向",
  both: "双向",
};
const symbols = {
  dot: "实心圆",
  ring: "空心圆",
  diamond: "菱形",
  cross: "交叉",
};

export function LegendPanel({
  diagram,
  view,
  onChange,
  onClose,
}: {
  diagram: ChipDiagram;
  view?: ChipView;
  onChange: (legends: ChipLegend[]) => void;
  onClose: () => void;
}) {
  const [id, setId] = useState<string>();
  const legends = view?.legends ?? [];
  const current = legends.find((l) => l.id === id) ?? legends[0];
  const bound = legendBindings(legends);
  const available = legendItemsFromComponents(
    diagram.components.filter((c) => !bound.has(c.id)),
  );

  function add(generate: boolean) {
    let i = 1;
    while (legends.some((l) => l.id === "legend-" + i)) i++;
    const id = "legend-" + i;
    const items = generate
      ? available
      : [
          { label: "类别 1", color: "#93c5fd" },
          { label: "类别 2", color: "#5eead4" },
        ];
    const bounds = layoutDiagram(diagram, {}, view);
    const y = Math.max(
      bounds.height,
      ...(diagram.ports ?? []).map(
        (p) =>
          p.position.y + (p.side === "bottom" ? p.label.length * 9 + 48 : 24),
      ),
    );
    onChange([
      ...legends,
      {
        id,
        title: generate ? "组件分类" : "图例 " + i,
        type: "categorical",
        columns: Math.min(3, items.length),
        position: { x: 48, y },
        items,
      },
    ]);
    setId(id);
  }

  function patch(value: Partial<ChipLegend>) {
    onChange(legends.map((l) => (l === current ? { ...l, ...value } : l)));
  }
  function edit(item: ChipLegendItem, change: Partial<ChipLegendItem>) {
    patch({
      items: current.items.map((entry) =>
        entry === item ? { ...entry, ...change } : entry,
      ),
    });
  }

  return (
    <aside
      className="chipcanvas-editor__panel cc-legend-panel"
      aria-label="图例设置"
    >
      <div className="chipcanvas-editor__panel-heading">
        <h2>图例</h2>
        <button
          type="button"
          className="chipcanvas-editor__secondary"
          onClick={onClose}
        >
          完成
        </button>
      </div>
      <button
        type="button"
        className="chipcanvas-editor__secondary"
        onClick={() => add(false)}
      >
        添加图例
      </button>
      {!!available.length && (
        <button
          type="button"
          className="chipcanvas-editor__secondary"
          onClick={() => add(true)}
        >
          按组件颜色生成
        </button>
      )}
      {current && (
        <>
          {legends.length > 1 && (
            <select
              aria-label="选择图例"
              value={current.id}
              onChange={(e) => setId(e.target.value)}
            >
              {legends.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title || l.id}
                </option>
              ))}
            </select>
          )}
          <label>
            图例标题
            <input
              value={current.title ?? ""}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <div className="cc-legend-fields">
            <label>
              图例类型
              <select
                value={current.type}
                onChange={(e) =>
                  patch({
                    type: e.target.value as ChipLegend["type"],
                    items: current.items.map((item) => ({
                      ...item,
                      componentIds: item.componentIds?.filter(
                        (componentId) =>
                          !bound.has(componentId) ||
                          bound.get(componentId) === item,
                      ),
                    })),
                  })
                }
              >
                {Object.entries(names).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            {current.type !== "gradient" && (
              <label>
                列数
                <input
                  type="number"
                  min={1}
                  max={current.items.length}
                  value={current.columns ?? 1}
                  onChange={(e) =>
                    patch({
                      columns: Math.min(
                        current.items.length,
                        Math.max(1, Math.floor(+e.target.value)),
                      ),
                    })
                  }
                />
              </label>
            )}
          </div>
          <div className="cc-legend-fields">
            {(["x", "y"] as const).map((k) => (
              <label key={k}>
                图例 {k.toUpperCase()}
                <input
                  type="number"
                  value={current.position[k]}
                  onChange={(e) =>
                    patch({
                      position: { ...current.position, [k]: +e.target.value },
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label className="chipcanvas-editor__check">
            <input
              type="checkbox"
              checked={current.visible !== false}
              onChange={(e) => patch({ visible: e.target.checked })}
            />
            显示此图例
          </label>
          <p>
            拖动标题可调整位置。
            {current.type === "categorical" && "在组件属性中关联色块。"}
          </p>
          {current.items.map((item, i) => (
            <div key={i} className="cc-legend-entry">
              <input
                aria-label={`图例颜色 ${i + 1}`}
                type="color"
                value={item.color}
                onChange={(e) => edit(item, { color: e.target.value })}
              />
              <input
                aria-label={`图例标签 ${i + 1}`}
                value={item.label}
                onChange={(e) => edit(item, { label: e.target.value })}
              />
              <button
                type="button"
                aria-label={`移除图例项 ${i + 1}`}
                className="chipcanvas-editor__secondary"
                disabled={current.items.length === 1}
                onClick={() =>
                  patch({
                    items: current.items.filter((v) => v !== item),
                    columns: Math.min(
                      current.columns ?? 1,
                      current.items.length - 1,
                    ),
                  })
                }
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                >
                  <path d="M1 6H11" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
              {(current.type === "symbol" || current.type === "line") && (
                <select
                  aria-label={`图例样式 ${i + 1}`}
                  value={
                    item[current.type] ??
                    (current.type === "line" ? "solid" : "dot")
                  }
                  onChange={(e) =>
                    edit(item, { [current.type]: e.target.value })
                  }
                >
                  {Object.entries(
                    current.type === "line" ? lines : symbols,
                  ).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
          <button
            type="button"
            className="chipcanvas-editor__secondary"
            onClick={() =>
              patch({
                items: [
                  ...current.items,
                  {
                    color: "#94a3b8",
                    label: "类别 " + (current.items.length + 1),
                  },
                ],
              })
            }
          >
            添加图例项
          </button>
          <button
            type="button"
            className="chipcanvas-editor__delete"
            onClick={() => onChange(legends.filter((l) => l !== current))}
          >
            删除图例
          </button>
        </>
      )}
    </aside>
  );
}
