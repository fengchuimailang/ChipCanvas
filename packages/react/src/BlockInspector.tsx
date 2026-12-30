import { McuInspector, WireInspector } from "./McuInspector.js";
import type {
  ChipNet,
  ChipDiagram,
  ChipComponent,
  ChipLegend,
  ChipLegendItem,
} from "@chipcanvas/core";
import type { EditCommand } from "@chipcanvas/editor";
type ConnectionUpdate = Extract<EditCommand, { op: "update_net" }>["changes"];
export function ToolbarIcon({ name }: { name: "cursor" | "plus" | "link" }) {
  if (name === "cursor")
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="chipcanvas-editor__icon"
      >
        <path d="M4 2.8 15.7 10l-5.1 1.2 2.6 4.2-1.8 1.1-2.6-4.2-3.7 3.7L4 2.8Z" />
      </svg>
    );
  if (name === "plus")
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="chipcanvas-editor__icon"
      >
        <path d="M10 3.5v13M3.5 10h13" />
      </svg>
    );
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="chipcanvas-editor__icon"
    >
      <path d="m7.3 12.7 5.4-5.4M6.1 6.3l1.2-1.2a3.1 3.1 0 0 1 4.4 4.4l-1.2 1.2M13.9 13.7l-1.2 1.2a3.1 3.1 0 0 1-4.4-4.4l1.2-1.2" />
    </svg>
  );
}

export function PropertyPanel({
  diagram,
  component,
  legends,
  onBind,
  net,
  onChange,
  onConnectionChange,
  onDelete,
  onDeleteConnection,
}: {
  diagram: ChipDiagram;
  component?: ChipComponent;
  legends: ChipLegend[];
  onBind: (item?: ChipLegendItem) => void;
  net?: ChipNet;
  onChange: (
    update: Extract<EditCommand, { op: "update_component" }>["changes"],
  ) => void;
  onConnectionChange: (update: ConnectionUpdate) => void;
  onDelete: () => void;
  onDeleteConnection: () => void;
}) {
  if (!component && !net)
    return (
      <aside className="chipcanvas-editor__panel" aria-label="属性面板">
        <h2>属性</h2>
        <p>选择一个组件后可以编辑它的标签、描述和颜色。</p>
      </aside>
    );
  if (net)
    return (
      <aside className="chipcanvas-editor__panel" aria-label="属性面板">
        <div className="chipcanvas-editor__panel-heading">
          <h2>连线属性</h2>
          <span>{net.id}</span>
        </div>
        <label>
          标签
          <input
            aria-label="连线标签"
            value={net.label ?? ""}
            onChange={(event) =>
              onConnectionChange({ label: event.target.value || undefined })
            }
          />
        </label>
        <WireInspector
          key={net.id}
          diagram={diagram}
          net={net}
          change={onConnectionChange}
        />
        <label>
          类型
          <select
            aria-label="连线类型"
            value={net.kind ?? "data"}
            onChange={(event) =>
              onConnectionChange({
                kind: event.target.value as ChipNet["kind"],
              })
            }
          >
            {(["data", "control", "clock", "reset", "power"] as const).map(
              (kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ),
            )}
          </select>
        </label>
        <label className="chipcanvas-editor__check">
          <input
            aria-label="总线连线"
            type="checkbox"
            checked={!!net.bus}
            onChange={(event) =>
              onConnectionChange({ bus: event.target.checked })
            }
          />
          <span>总线样式</span>
        </label>
        <label className="chipcanvas-editor__check">
          <input
            aria-label="显示箭头"
            type="checkbox"
            checked={net.arrow !== false}
            onChange={(event) =>
              onConnectionChange({ arrow: event.target.checked })
            }
          />
          <span>显示箭头</span>
        </label>
        <label className="chipcanvas-editor__check">
          <input
            type="checkbox"
            checked={net.arrow === "both"}
            onChange={(e) =>
              onConnectionChange({ arrow: e.target.checked ? "both" : true })
            }
          />
          双向箭头
        </label>
        <button
          type="button"
          className="chipcanvas-editor__delete"
          onClick={onDeleteConnection}
        >
          删除连线
        </button>
      </aside>
    );
  if (!component) return null;
  const choices = legends.flatMap((l) =>
    l.type === "categorical"
      ? l.items.map((item) => ({ item, title: l.title || l.id }))
      : [],
  );
  const binding = choices.findIndex((c) =>
    c.item.componentIds?.includes(component.id),
  );
  return (
    <aside className="chipcanvas-editor__panel" aria-label="属性面板">
      <div className="chipcanvas-editor__panel-heading">
        <h2>属性</h2>
        <span>{component.id}</span>
      </div>
      <label>
        标签
        <input
          aria-label="组件标签"
          value={component.label}
          onChange={(event) => onChange({ label: event.target.value })}
        />
      </label>
      <McuInspector
        key={component.id}
        component={component}
        change={onChange}
      />
      {!(
        component.clock ||
        component.domain ||
        component.irq ||
        component.address ||
        component.selectPin
      ) && (
        <label>
          描述
          <textarea
            aria-label="组件描述"
            rows={3}
            value={component.description ?? ""}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        </label>
      )}
      {!!choices.length && (
        <label>
          关联图例
          <select
            value={binding}
            onChange={(e) => onBind(choices[+e.target.value]?.item)}
          >
            <option value={-1}>使用组件颜色</option>
            {choices.map(({ item, title }, i) => (
              <option key={i} value={i}>
                {title} · {item.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {binding >= 0 ? "颜色（由图例设置）" : "颜色"}
        <input
          aria-label="组件颜色"
          type="color"
          disabled={binding >= 0}
          value={choices[binding]?.item.color ?? component.color ?? "#df913c"}
          onChange={(event) => onChange({ color: event.target.value })}
        />
      </label>
      {(!component.shape ||
        component.shape === "state" ||
        component.shape === "rect") && (
        <label>
          图标名称
          <input
            aria-label="组件图标"
            placeholder="例如 cpu"
            value={typeof component.icon === "string" ? component.icon : ""}
            onChange={(event) =>
              onChange({ icon: event.target.value || undefined })
            }
          />
        </label>
      )}
      <button
        type="button"
        className="chipcanvas-editor__delete"
        onClick={onDelete}
      >
        删除组件
      </button>
    </aside>
  );
}
