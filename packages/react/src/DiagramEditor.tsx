import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ChipComponent,
  ChipConnection,
  ChipDiagram,
  ChipNet,
  ChipView,
  Point,
} from "@chipcanvas/core";
import { ChipCanvas, type ChipCanvasProps } from "./ChipCanvas.js";

export type EditorTool = "select" | "connect";

export type DiagramEditorProps = Omit<ChipCanvasProps, "diagram" | "view"> & {
  diagram: ChipDiagram;
  view?: ChipView;
  onDiagramChange?: (diagram: ChipDiagram) => void;
};

function nextComponentId(diagram: ChipDiagram) {
  let index = diagram.components.length + 1;
  while (diagram.components.some((component) => component.id === `block-${index}`))
    index += 1;
  return `block-${index}`;
}

function updateComponent(
  diagram: ChipDiagram,
  id: string,
  update: Partial<ChipComponent>,
): ChipDiagram {
  return {
    ...diagram,
    components: diagram.components.map((component) =>
      component.id === id ? { ...component, ...update } : component,
    ),
  };
}

function addConnection(diagram: ChipDiagram, source: string, target: string) {
  const id = `link-${source}-${target}`;
  const existing = (diagram.nets ?? []).some(
    (net) =>
      net.source.componentId === source && net.target.componentId === target,
  );
  const legacyExisting = diagram.connections.some(
    (connection) => connection.source === source && connection.target === target,
  );
  if (existing || legacyExisting) return diagram;

  if (diagram.nets) {
    const net: ChipNet = {
      id,
      source: { componentId: source },
      target: { componentId: target },
      arrow: true,
    };
    return { ...diagram, nets: [...diagram.nets, net] };
  }
  const connection: ChipConnection = {
    id,
    source,
    target,
    kind: "data",
    arrow: true,
  };
  return { ...diagram, connections: [...diagram.connections, connection] };
}

function removeComponent(diagram: ChipDiagram, id: string): ChipDiagram {
  return {
    ...diagram,
    components: diagram.components.filter((component) => component.id !== id),
    connections: diagram.connections.filter(
      (connection) => connection.source !== id && connection.target !== id,
    ),
    nets: diagram.nets?.filter(
      (net) =>
        net.source.componentId !== id && net.target.componentId !== id,
    ),
  };
}

function ToolbarIcon({ name }: { name: "cursor" | "plus" | "link" }) {
  if (name === "cursor")
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="chipcanvas-editor__icon">
        <path d="M4 2.8 15.7 10l-5.1 1.2 2.6 4.2-1.8 1.1-2.6-4.2-3.7 3.7L4 2.8Z" />
      </svg>
    );
  if (name === "plus")
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="chipcanvas-editor__icon">
        <path d="M10 3.5v13M3.5 10h13" />
      </svg>
    );
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="chipcanvas-editor__icon">
      <path d="m7.3 12.7 5.4-5.4M6.1 6.3l1.2-1.2a3.1 3.1 0 0 1 4.4 4.4l-1.2 1.2M13.9 13.7l-1.2 1.2a3.1 3.1 0 0 1-4.4-4.4l1.2-1.2" />
    </svg>
  );
}

function PropertyPanel({
  component,
  onChange,
  onDelete,
}: {
  component?: ChipComponent;
  onChange: (update: Partial<ChipComponent>) => void;
  onDelete: () => void;
}) {
  if (!component)
    return (
      <aside className="chipcanvas-editor__panel" aria-label="属性面板">
        <h2>属性</h2>
        <p>选择一个组件后可以编辑它的标签、描述和颜色。</p>
      </aside>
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
      <label>
        描述
        <textarea
          aria-label="组件描述"
          rows={3}
          value={component.description ?? ""}
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </label>
      <label>
        颜色
        <input
          aria-label="组件颜色"
          type="color"
          value={component.color ?? "#df913c"}
          onChange={(event) => onChange({ color: event.target.value })}
        />
      </label>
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
      <button type="button" className="chipcanvas-editor__delete" onClick={onDelete}>
        删除组件
      </button>
    </aside>
  );
}

/** A small diagram editor built on top of ChipCanvas. It keeps diagram edits controlled. */
export function DiagramEditor({
  diagram: initialDiagram,
  view: initialView,
  onDiagramChange,
  onViewChange,
  ...canvasProps
}: DiagramEditorProps) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [view, setView] = useState(initialView);
  const internalDiagram = useRef(initialDiagram);
  const internalView = useRef(initialView);
  const [tool, setTool] = useState<EditorTool>("select");
  const [selectedId, setSelectedId] = useState<string>();
  const [connectionSource, setConnectionSource] = useState<string>();

  useEffect(() => {
    const diagramChanged = initialDiagram !== internalDiagram.current;
    const viewChanged = initialView !== internalView.current;
    if (diagramChanged) {
      setDiagram(initialDiagram);
      internalDiagram.current = initialDiagram;
      setSelectedId(undefined);
      setConnectionSource(undefined);
    }
    if (viewChanged) {
      setView(initialView);
      internalView.current = initialView;
    }
  }, [initialDiagram, initialView]);

  function commit(next: ChipDiagram) {
    internalDiagram.current = next;
    setDiagram(next);
    onDiagramChange?.(next);
  }

  function clickComponent(component: ChipComponent) {
    setSelectedId(component.id);
    canvasProps.onComponentClick?.(component);
    if (tool !== "connect") return;
    if (!connectionSource) {
      setConnectionSource(component.id);
      return;
    }
    if (connectionSource !== component.id)
      commit(addConnection(diagram, connectionSource, component.id));
    setConnectionSource(undefined);
  }

  function addBlock() {
    const id = nextComponentId(diagram);
    const position: Point = {
      x: 80 + (diagram.components.length % 4) * 220,
      y: 100 + Math.floor(diagram.components.length / 4) * 130,
    };
    const component: ChipComponent = {
      id,
      label: "新组件",
      description: "点击右侧属性面板编辑",
      layer: diagram.components.length,
      position,
      icon: "cpu",
      color: "#dbeafe",
    };
    commit({ ...diagram, components: [...diagram.components, component] });
    setSelectedId(id);
    setTool("select");
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.isContentEditable ||
        target?.matches("input, textarea, select")
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "v") {
        event.preventDefault();
        setTool("select");
        setConnectionSource(undefined);
      } else if (key === "l") {
        event.preventDefault();
        setTool("connect");
        setConnectionSource(undefined);
      } else if (key === "a") {
        event.preventDefault();
        addBlock();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [diagram]);

  const selected = useMemo(
    () => diagram.components.find((component) => component.id === selectedId),
    [diagram.components, selectedId],
  );

  return (
    <section className="chipcanvas-editor" aria-label="ChipCanvas 编辑器">
      <div className="chipcanvas-editor__toolbar" role="toolbar" aria-label="编辑工具">
        <div className="chipcanvas-editor__toolbar-left">
          <div className="chipcanvas-editor__tool-group" role="group" aria-label="编辑模式">
            <button
              type="button"
              aria-label="选择"
              aria-pressed={tool === "select"}
              aria-keyshortcuts="V"
              title="选择工具 · V"
              className={`chipcanvas-editor__tool ${tool === "select" ? "active" : ""}`}
              onClick={() => {
                setTool("select");
                setConnectionSource(undefined);
              }}
            >
              <ToolbarIcon name="cursor" />
              <span>选择</span>
              <kbd>V</kbd>
            </button>
            <button
              type="button"
              aria-label="连线"
              aria-pressed={tool === "connect"}
              aria-keyshortcuts="L"
              title="连线工具 · L"
              className={`chipcanvas-editor__tool ${tool === "connect" ? "active" : ""}`}
              onClick={() => {
                setTool(tool === "connect" ? "select" : "connect");
                setConnectionSource(undefined);
              }}
            >
              <ToolbarIcon name="link" />
              <span>连线</span>
              <kbd>L</kbd>
            </button>
          </div>
          <span className="chipcanvas-editor__toolbar-divider" aria-hidden="true" />
          <button
            type="button"
            className="chipcanvas-editor__add"
            title="添加组件 · A"
            aria-keyshortcuts="A"
            onClick={addBlock}
          >
            <ToolbarIcon name="plus" />
            <span>添加组件</span>
          </button>
        </div>
        <div className="chipcanvas-editor__toolbar-right">
          <span
            className={`chipcanvas-editor__status-dot ${tool === "connect" ? "is-connect" : ""}`}
            aria-hidden="true"
          />
          <span className="chipcanvas-editor__status" role="status">
            {tool === "connect"
              ? connectionSource
                ? `已选择 ${connectionSource}，请选择目标组件`
                : "依次点击源组件和目标组件"
              : selected
                ? `已选择 ${selected.label}`
                : "选择一个组件开始编辑"}
          </span>
        </div>
      </div>
      <div className="chipcanvas-editor__body">
        <div className="chipcanvas-editor__canvas">
          <ChipCanvas
            {...canvasProps}
            diagram={diagram}
            view={view}
            onComponentClick={clickComponent}
            onViewChange={(next) => {
              internalView.current = next;
              setView(next);
              onViewChange?.(next);
            }}
          />
        </div>
        <PropertyPanel
          component={selected}
          onChange={(update) => {
            if (selected) commit(updateComponent(diagram, selected.id, update));
          }}
          onDelete={() => {
            if (selected) commit(removeComponent(diagram, selected.id));
            setSelectedId(undefined);
          }}
        />
      </div>
    </section>
  );
}
