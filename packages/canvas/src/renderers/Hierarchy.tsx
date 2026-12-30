import type { ChipDiagram } from "@chipcanvas/core";
import type { FoldState } from "@chipcanvas/layout";
export function Hierarchy({
  diagram,
  folds,
  onChange,
}: {
  diagram: ChipDiagram;
  folds: FoldState;
  onChange: (next: FoldState) => void;
}) {
  const parents = new Set(diagram.groups?.map((g) => g.parentId));
  const groups = diagram.groups?.filter((g) => parents.has(g.id)) ?? [];
  if (!diagram.modules?.length && !groups.length) return null;
  function choices(
    kind: keyof FoldState,
    items: { id: string; label: string; parentId?: string }[],
  ) {
    const labels = new Map(items.map((item) => [item.id, item.label]));
    return items.map((item) => {
      const collapsed = folds[kind].has(item.id);
      return (
        <button
          type="button"
          key={kind + item.id}
          aria-expanded={!collapsed}
          onClick={() => {
            const next = new Set(folds[kind]);
            if (collapsed) next.delete(item.id);
            else next.add(item.id);
            onChange({ ...folds, [kind]: next });
          }}
        >
          {collapsed ? "展开" : "折叠"}{" "}
          {item.parentId && labels.has(item.parentId)
            ? labels.get(item.parentId) + " / "
            : ""}
          {item.label || item.id}
        </button>
      );
    });
  }
  return (
    <details className="chipcanvas__hierarchy">
      <summary>
        层级
        {folds.modules.size + folds.groups.size > 0
          ? " · " + (folds.modules.size + folds.groups.size)
          : ""}
      </summary>
      <div>
        {choices("modules", diagram.modules ?? [])}
        {choices("groups", groups)}
        <button
          type="button"
          onClick={() => onChange({ modules: new Set(), groups: new Set() })}
        >
          全部展开
        </button>
      </div>
    </details>
  );
}
