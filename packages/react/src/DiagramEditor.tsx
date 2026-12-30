import { useEffect, useMemo, useRef, useState } from "react";
import { LegendPanel } from "./LegendPanel.js";
import {
  bindLegendItem,
  normalizeNets,
  type ChipLegend,
  type ChipLegendItem,
} from "@chipcanvas/core";
import type {
  ChipComponent,
  ChipConnection,
  ChipDiagram,
  ChipNet,
  ChipView,
  Point,
} from "@chipcanvas/core";
import { ChipCanvas, type ChipCanvasProps } from "./ChipCanvas.js";

import {
  parseEditorProject,
  type EditorProject as EditorSnapshot,
} from "./project.js";
import { ProjectBoundary } from "./ProjectBoundary.js";
import { ProjectDraft, readDraft } from "./ProjectDraft.js";

export type EditorTool = "select" | "connect";

export type DiagramEditorProps = Omit<ChipCanvasProps, "diagram" | "view"> & {
  diagram: ChipDiagram;
  view?: ChipView;
  onDiagramChange?: (diagram: ChipDiagram) => void;
  storageKey?: string;
  /** Opt into browser drafts. Use a distinct, stable storageKey per project. */
  autoSave?: boolean;
};

function nextComponentId(diagram: ChipDiagram) {
  let index = diagram.components.length + 1;
  while (
    diagram.components.some((component) => component.id === `block-${index}`)
  )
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
    (connection) =>
      connection.source === source && connection.target === target,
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
    views: diagram.views?.map((v) =>
      v.legends ? { ...v, legends: bindLegendItem(v.legends, id) } : v,
    ),
    ports: diagram.ports?.map((port) =>
      port.componentId === id ? { ...port, componentId: undefined } : port,
    ),
    connections: diagram.connections.filter(
      (connection) => connection.source !== id && connection.target !== id,
    ),
    nets: diagram.nets?.filter(
      (net) => net.source.componentId !== id && net.target.componentId !== id,
    ),
  };
}

type ConnectionUpdate = Pick<ChipNet, "label" | "kind" | "bus" | "arrow">;

function updateConnection(
  diagram: ChipDiagram,
  id: string,
  update: ConnectionUpdate,
): ChipDiagram {
  if (diagram.nets?.length)
    return {
      ...diagram,
      nets: diagram.nets.map((net) =>
        net.id === id ? { ...net, ...update } : net,
      ),
    };
  return {
    ...diagram,
    connections: diagram.connections.map((connection) =>
      connection.id === id ? { ...connection, ...update } : connection,
    ),
  };
}

function removeConnection(diagram: ChipDiagram, id: string): ChipDiagram {
  return {
    ...diagram,
    connections: diagram.connections.filter(
      (connection) => connection.id !== id,
    ),
    nets: diagram.nets?.filter((net) => net.id !== id),
  };
}

type HistoryEntry = {
  before: EditorSnapshot;
  after: EditorSnapshot;
  kind: "diagram" | "view" | "legend";
};

function ToolbarIcon({ name }: { name: "cursor" | "plus" | "link" }) {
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

function PropertyPanel({
  component,
  legends,
  onBind,
  net,
  onChange,
  onConnectionChange,
  onDelete,
  onDeleteConnection,
}: {
  component?: ChipComponent;
  legends: ChipLegend[];
  onBind: (item?: ChipLegendItem) => void;
  net?: ChipNet;
  onChange: (update: Partial<ChipComponent>) => void;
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
      <label>
        描述
        <textarea
          aria-label="组件描述"
          rows={3}
          value={component.description ?? ""}
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </label>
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

/** A small diagram editor built on top of ChipCanvas. It keeps diagram edits controlled. */
export function DiagramEditor(props: DiagramEditorProps) {
  return <EditorSession key={props.storageKey} {...props} />;
}

function EditorSession({
  diagram: initialDiagram,
  view: initialView,
  onDiagramChange,
  onViewChange,
  storageKey,
  autoSave = false,
  ...canvasProps
}: DiagramEditorProps) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [view, setView] = useState(initialView);
  const internalDiagram = useRef(initialDiagram);
  const internalView = useRef(initialView);
  const history = useRef<{
    current: EditorSnapshot;
    past: HistoryEntry[];
    future: HistoryEntry[];
  }>({
    current: { diagram: initialDiagram, view: initialView },
    past: [],
    future: [],
  });
  const [saved, setSaved] = useState<EditorSnapshot>();
  const [historyVersion, setHistoryVersion] = useState(0);
  const [projectMessage, setProjectMessage] = useState("");
  const projectInput = useRef<HTMLInputElement>(null);
  const [tool, setTool] = useState<EditorTool>("select");
  const [editingLegends, setEditingLegends] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [selectedNetId, setSelectedNetId] = useState<string>();
  const [connectionSource, setConnectionSource] = useState<string>();

  useEffect(() => {
    const diagramChanged = initialDiagram !== internalDiagram.current;
    const viewChanged = initialView !== internalView.current;
    if (diagramChanged) {
      setDiagram(initialDiagram);
      internalDiagram.current = initialDiagram;
      setSelectedId(undefined);
      setSelectedNetId(undefined);
      setConnectionSource(undefined);
      history.current = {
        current: { diagram: initialDiagram, view: initialView },
        past: [],
        future: [],
      };
      setHistoryVersion((value) => value + 1);
    }
    if (viewChanged) {
      setView(initialView);
      internalView.current = initialView;
      history.current = {
        current: { diagram: internalDiagram.current, view: initialView },
        past: [],
        future: [],
      };
      setHistoryVersion((value) => value + 1);
    }
  }, [initialDiagram, initialView]);

  function recordSnapshot(
    next: EditorSnapshot,
    kind: HistoryEntry["kind"],
    coalesce = false,
  ) {
    const state = history.current;
    if (
      state.current.diagram === next.diagram &&
      state.current.view === next.view
    )
      return;
    setProjectMessage("");
    const last = state.past.at(-1);
    if (
      coalesce &&
      last?.kind === "view" &&
      last.after.diagram === state.current.diagram
    ) {
      last.after = next;
      state.future = [];
    } else {
      state.past = [
        ...state.past,
        { before: state.current, after: next, kind },
      ].slice(-100);
      state.future = [];
    }
    state.current = next;
    setHistoryVersion((value) => value + 1);
  }

  function commit(next: ChipDiagram) {
    if (next === diagram) return;
    recordSnapshot({ diagram: next, view }, "diagram");
    internalDiagram.current = next;
    setDiagram(next);
    onDiagramChange?.(next);
  }

  function changeView(next: ChipView) {
    const legendEdit = next.legends !== view?.legends;
    recordSnapshot(
      { diagram, view: next },
      legendEdit ? "legend" : "view",
      !legendEdit,
    );
    internalView.current = next;
    setView(next);
    onViewChange?.(next);
  }

  function changeLegends(legends: ChipLegend[]) {
    changeView({
      ...(view ?? { id: "default", kind: "architecture", placements: {} }),
      legends,
    });
  }

  function clickComponent(component: ChipComponent) {
    setEditingLegends(false);
    setSelectedId(component.id);
    setSelectedNetId(undefined);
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

  function clickNet(net: ChipNet) {
    setEditingLegends(false);
    setSelectedId(undefined);
    setSelectedNetId(net.id);
    canvasProps.onNetClick?.(net);
  }

  function addBlock() {
    setEditingLegends(false);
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

  const selected = useMemo(
    () => diagram.components.find((component) => component.id === selectedId),
    [diagram.components, selectedId],
  );
  const selectedNet = useMemo(
    () => normalizeNets(diagram).find((net) => net.id === selectedNetId),
    [diagram, selectedNetId],
  );

  function applySnapshot(snapshot: EditorSnapshot) {
    history.current.current = snapshot;
    internalDiagram.current = snapshot.diagram;
    internalView.current = snapshot.view;
    setDiagram(snapshot.diagram);
    setView(snapshot.view);
    onDiagramChange?.(snapshot.diagram);
    if (snapshot.view) onViewChange?.(snapshot.view);
  }

  function undo() {
    setProjectMessage("");
    const entry = history.current.past.at(-1);
    if (!entry) return;
    history.current.past = history.current.past.slice(0, -1);
    history.current.future = [entry, ...history.current.future];
    applySnapshot(entry.before);
    setHistoryVersion((value) => value + 1);
  }

  function redo() {
    setProjectMessage("");
    const entry = history.current.future[0];
    if (!entry) return;
    history.current.future = history.current.future.slice(1);
    history.current.past = [...history.current.past, entry];
    applySnapshot(entry.after);
    setHistoryVersion((value) => value + 1);
  }

  const defaultKey = useRef(`chipcanvas:project:${initialDiagram.title}`);
  const projectKey = storageKey ?? defaultKey.current;
  const draftKey = autoSave ? projectKey + ":draft" : undefined;
  const loaded = useRef(false);
  const request = useRef(0);

  function openProject(
    project: EditorSnapshot,
    message: string,
    fresh = false,
  ) {
    const next =
      project.view || !initialView
        ? project
        : {
            diagram: project.diagram,
            view: {
              id: "default",
              kind: "architecture" as const,
              placements: {},
            },
          };
    if (fresh) {
      history.current = { current: next, past: [], future: [] };
      setHistoryVersion((n) => n + 1);
    } else recordSnapshot(next, "diagram");
    setSelectedId(undefined);
    setSelectedNetId(undefined);
    setConnectionSource(undefined);
    setTool("select");
    applySnapshot(next);
    setEditingLegends(false);
    setProjectMessage(message);
    return next;
  }

  useEffect(() => {
    if (!draftKey || loaded.current) return;
    loaded.current = true;
    try {
      const draft = readDraft(draftKey);
      const source = draft ?? localStorage.getItem(projectKey);
      if (source) {
        const next = openProject(
          parseEditorProject(source),
          draft ? "已恢复草稿" : "已打开本地项目",
          true,
        );
        if (localStorage.getItem(projectKey) === source) setSaved(next);
      }
    } catch {
      setProjectMessage("无法读取草稿，请检查本地存储或恢复手动存档");
    }
  }, [draftKey]);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  function saveProject() {
    try {
      localStorage.setItem(projectKey, JSON.stringify({ diagram, view }));
      setSaved(history.current.current);
      setProjectMessage("已保存到本地");
    } catch {
      setProjectMessage("本地保存失败，请导出文件");
    }
  }

  function restoreProject() {
    try {
      const source = localStorage.getItem(projectKey);
      if (!source) {
        setProjectMessage("没有找到本地项目");
        return;
      }
      const project = parseEditorProject(source);
      const selection = selectedId;
      setSaved(openProject(project, "已恢复本地项目"));
      if (project.diagram.components.some((c) => c.id === selection))
        setSelectedId(selection);
    } catch {
      setProjectMessage("本地项目格式无效，当前图纸已保留");
    }
  }

  function exportProject() {
    const blob = new Blob([JSON.stringify({ diagram, view }, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${diagram.title || "chipcanvas-project"}.chipcanvas.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    setProjectMessage("项目文件已导出");
  }

  async function importProject(file: File) {
    const ticket = ++request.current;
    const before = history.current.current;
    try {
      const project = parseEditorProject(await file.text());
      if (ticket !== request.current) return;
      if (before !== history.current.current) {
        setProjectMessage("读取期间项目已修改，请重新导入");
        return;
      }
      openProject(project, "项目文件已导入");
    } catch {
      if (ticket === request.current)
        setProjectMessage(
          "项目文件格式无效，请检查组件、连线和布局。当前图纸已保留",
        );
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("dialog")) return;
      if (
        target?.isContentEditable ||
        target?.matches("input, textarea, select")
      )
        return;
      if ((event.metaKey || event.ctrlKey) && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === "z" || key === "y") {
          event.preventDefault();
          if (key === "y" || event.shiftKey) redo();
          else undo();
        }
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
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
  }, [diagram, historyVersion]);

  return (
    <section className="chipcanvas-editor" aria-label="ChipCanvas 编辑器">
      <div
        className="chipcanvas-editor__toolbar"
        role="toolbar"
        aria-label="编辑工具"
      >
        <div className="chipcanvas-editor__toolbar-left">
          <div
            className="chipcanvas-editor__tool-group"
            role="group"
            aria-label="编辑模式"
          >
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
          <span
            className="chipcanvas-editor__toolbar-divider"
            aria-hidden="true"
          />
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
          <button
            type="button"
            className="chipcanvas-editor__secondary"
            aria-pressed={editingLegends}
            onClick={() => {
              setTool("select");
              setConnectionSource(undefined);
              setEditingLegends(!editingLegends);
            }}
          >
            图例设置
          </button>
          <span
            className="chipcanvas-editor__toolbar-divider"
            aria-hidden="true"
          />
          <button
            type="button"
            className="chipcanvas-editor__secondary"
            onClick={undo}
            disabled={!history.current.past.length}
            title="撤销 · Ctrl/⌘ Z"
          >
            撤销
          </button>
          <button
            type="button"
            className="chipcanvas-editor__secondary"
            onClick={redo}
            disabled={!history.current.future.length}
            title="重做 · Ctrl/⌘ Shift Z"
          >
            重做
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
                : selectedNet
                  ? `已选择连线 ${selectedNet.id}`
                  : "选择一个组件开始编辑"}
          </span>
        </div>
      </div>
      <ProjectBoundary
        project={history.current.current}
        onRecover={(previous) =>
          openProject(previous, "已恢复上一份图纸", true)
        }
      >
        <div
          className="chipcanvas-editor__projectbar"
          aria-label="项目文件操作"
        >
          <ProjectDraft
            project={history.current.current}
            draftKey={draftKey}
            saved={saved?.diagram === diagram && saved.view === view}
          />
          <button type="button" onClick={saveProject}>
            保存本地
          </button>
          <button type="button" onClick={restoreProject}>
            恢复本地
          </button>
          <button type="button" onClick={exportProject}>
            导出文件
          </button>
          <button type="button" onClick={() => projectInput.current?.click()}>
            导入文件
          </button>
          <input
            ref={projectInput}
            type="file"
            accept="application/json,.json,.chipcanvas"
            aria-label="导入项目文件"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importProject(file);
              event.target.value = "";
            }}
          />
          {projectMessage && <span role="status">{projectMessage}</span>}
        </div>
        <div className="chipcanvas-editor__body">
          <div className="chipcanvas-editor__canvas">
            <ChipCanvas
              {...canvasProps}
              diagram={diagram}
              view={view}
              historyMode="external"
              onComponentClick={clickComponent}
              onNetClick={clickNet}
              onViewChange={changeView}
            />
          </div>
          {editingLegends ? (
            <LegendPanel
              diagram={diagram}
              view={view}
              onChange={changeLegends}
              onClose={() => setEditingLegends(false)}
            />
          ) : (
            <PropertyPanel
              legends={view?.legends ?? []}
              onBind={(item) => {
                if (selected)
                  changeLegends(
                    bindLegendItem(view?.legends ?? [], selected.id, item),
                  );
              }}
              component={selected}
              net={selectedNet}
              onChange={(update) => {
                if (selected)
                  commit(updateComponent(diagram, selected.id, update));
              }}
              onConnectionChange={(update) => {
                if (selectedNet)
                  commit(updateConnection(diagram, selectedNet.id, update));
              }}
              onDelete={() => {
                if (!selected) return;
                const next = removeComponent(diagram, selected.id);
                if (view?.legends?.length) {
                  const snapshot = {
                    diagram: next,
                    view: {
                      ...view,
                      legends: bindLegendItem(view.legends, selected.id),
                    },
                  };
                  recordSnapshot(snapshot, "diagram");
                  applySnapshot(snapshot);
                } else commit(next);
                setSelectedId(undefined);
              }}
              onDeleteConnection={() => {
                if (selectedNet)
                  commit(removeConnection(diagram, selectedNet.id));
              }}
            />
          )}
        </div>
      </ProjectBoundary>
    </section>
  );
}
