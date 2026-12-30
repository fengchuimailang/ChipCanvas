import { TimelineInspector, moveEvent } from "./TimelineInspector.js";
import type { TimelineTarget } from "@chipcanvas/canvas";
import { nodeDefaults, shapes } from "@chipcanvas/diagrams";
import { useEffect, useMemo, useRef, useState } from "react";
import { editProject, EditHistory, type EditCommand } from "@chipcanvas/editor";
import { ToolbarIcon, PropertyPanel } from "./BlockInspector.js";
import { LegendPanel } from "./LegendPanel.js";
import {
  bindLegendItem,
  graphPolicy,
  normalizeNets,
  type ChipLegend,
  createProject,
} from "@chipcanvas/core";
import type {
  ChipComponent,
  ChipDiagram,
  ChipNet,
  ChipView,
  Point,
} from "@chipcanvas/core";
import { ChipCanvas, type ChipCanvasProps } from "@chipcanvas/canvas";

import {
  parseScene,
  serializeScene,
  type Scene as EditorSnapshot,
} from "./project.js";
import { ProjectBoundary } from "./ProjectBoundary.js";
import { ProjectDraft, readDraft } from "./ProjectDraft.js";

export type EditorTool = "select" | "connect";

export type DiagramEditorProps = Omit<ChipCanvasProps, "diagram" | "view"> & {
  diagram: ChipDiagram;
  view?: ChipView;
  onSceneChange?: (scene: EditorSnapshot) => void;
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

function session(snapshot: EditorSnapshot) {
  return { current: snapshot, entries: new EditHistory<EditorSnapshot>(100) };
}

export function DiagramEditor(props: DiagramEditorProps) {
  return <EditorSession key={props.storageKey} {...props} />;
}

function EditorSession({
  diagram: initialDiagram,
  view: initialView,
  onSceneChange,
  onDiagramChange,
  onViewChange,
  storageKey,
  autoSave = false,
  ...canvasProps
}: DiagramEditorProps) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [view, setView] = useState(initialView);
  const input = useRef({ diagram: initialDiagram, view: initialView });
  const internalDiagram = useRef(initialDiagram);
  const internalView = useRef(initialView);
  const history = useRef(
    session({ diagram: initialDiagram, view: initialView }),
  );
  const [saved, setSaved] = useState<EditorSnapshot>();
  const [historyVersion, setHistoryVersion] = useState(0);
  const [projectMessage, setProjectMessage] = useState("");
  const projectInput = useRef<HTMLInputElement>(null);
  const [tool, setTool] = useState<EditorTool>("select");
  const [timelineTarget, setTimelineTarget] = useState<TimelineTarget>();
  function selectEvent(target: TimelineTarget) {
    setConnectionSource(undefined);
    setTool("select");
    setTimelineTarget(target);
    setSelectedId(undefined);
    setSelectedNetId(undefined);
    setEditingLegends(false);
  }
  const [editingLegends, setEditingLegends] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [selectedNetId, setSelectedNetId] = useState<string>();
  const [connectionSource, setConnectionSource] = useState<string>();

  useEffect(() => {
    // A repeated mount effect must not replace the draft restored by openProject.
    const diagramChanged =
      initialDiagram !== input.current.diagram &&
      initialDiagram !== internalDiagram.current;
    const viewChanged =
      initialView !== input.current.view &&
      initialView !== internalView.current;
    input.current = { diagram: initialDiagram, view: initialView };
    if (diagramChanged) {
      setDiagram(initialDiagram);
      internalDiagram.current = initialDiagram;
      setSelectedId(undefined);
      setSelectedNetId(undefined);
      setConnectionSource(undefined);
      history.current = session({ diagram: initialDiagram, view: initialView });
      setHistoryVersion((value) => value + 1);
    }
    if (viewChanged) {
      setView(initialView);
      internalView.current = initialView;
      history.current = session({
        diagram: internalDiagram.current,
        view: initialView,
      });
      setHistoryVersion((value) => value + 1);
    }
  }, [initialDiagram, initialView]);

  function recordSnapshot(next: EditorSnapshot) {
    const state = history.current;
    if (
      state.current.diagram === next.diagram &&
      state.current.view === next.view
    )
      return;
    setProjectMessage("");
    state.entries.record(state.current);
    state.current = next;
    setHistoryVersion((v) => v + 1);
  }

  function dispatch(command: EditCommand) {
    try {
      const next = editProject(createProject(diagram, view), [command]);
      const updatesView = [
        "remove_component",
        "disconnect",
        "update_net",
      ].includes(command.op);
      const snapshot = {
        diagram: next.diagram,
        view: view && updatesView ? next.views[0] : view,
      };
      recordSnapshot(snapshot);
      applySnapshot(snapshot);
      return true;
    } catch (e) {
      setProjectMessage(e instanceof Error ? e.message : String(e));
      return false;
    }
  }

  function changeView(next: ChipView) {
    recordSnapshot({ diagram, view: next });
    internalView.current = next;
    setView(next);
    onViewChange?.(next);
    onSceneChange?.({ diagram, view: next });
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
    const policy = graphPolicy(view);
    const transition = policy.transitions || component.shape === "state";
    if (
      (connectionSource !== component.id || transition) &&
      !normalizeNets(diagram).some(
        (n) =>
          n.source.componentId === connectionSource &&
          n.target.componentId === component.id,
      )
    )
      dispatch({
        op: "connect",
        id: "link-" + connectionSource + "-" + component.id,
        source: { componentId: connectionSource },
        target: { componentId: component.id },
        arrow: true,
        curve: transition || undefined,
        kind: policy.clock ? "clock" : undefined,
      });
    setConnectionSource(undefined);
  }

  function clickNet(net: ChipNet) {
    setEditingLegends(false);
    setSelectedId(undefined);
    setSelectedNetId(net.id);
    canvasProps.onNetClick?.(net);
  }

  function addBlock(shape?: keyof typeof shapes) {
    setEditingLegends(false);
    const id = nextComponentId(diagram);
    const position: Point = {
      x: 80 + (diagram.components.length % 4) * 220,
      y:
        (diagram.frame
          ? 420
          : diagram.timing
            ? (diagram.timing.position?.y ?? 24) +
              diagram.timing.signals.length * 64 +
              72
            : 100) +
        Math.floor(diagram.components.length / 4) * 130,
    };
    const component = {
      id,
      layer: diagram.components.length,
      position,
      ...(shape
        ? { shape, label: nodeDefaults(shape, diagram).label }
        : {
            label: "新组件",
            description: "点击右侧属性面板编辑",
            icon: "cpu",
            color: "#dbeafe",
          }),
    };
    if (!dispatch({ op: "add_component", ...component })) return;
    setSelectedNetId(undefined);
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
    onSceneChange?.(snapshot);
    onDiagramChange?.(snapshot.diagram);
    if (snapshot.view) onViewChange?.(snapshot.view);
  }

  function restore(action: "undo" | "redo") {
    const { entries, current } = history.current;
    const snapshot = entries.peek(action);
    if (!snapshot) return;
    setProjectMessage("");
    entries.record(current, action);
    applySnapshot(snapshot);
    setHistoryVersion((v) => v + 1);
  }
  const undo = () => restore("undo");
  const redo = () => restore("redo");

  const defaultKey = useRef(`chipcanvas:v2:project:${initialDiagram.title}`);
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
      history.current = session(next);
      setHistoryVersion((n) => n + 1);
    } else recordSnapshot(next);
    setSelectedId(undefined);
    setSelectedNetId(undefined);
    setConnectionSource(undefined);
    setTool("select");
    applySnapshot(next);
    setEditingLegends(false);
    setTimelineTarget(undefined);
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
          parseScene(source),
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
      localStorage.setItem(projectKey, serializeScene({ diagram, view }));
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
      const project = parseScene(source);
      const selection = selectedId;
      setSaved(openProject(project, "已恢复本地项目"));
      if (project.diagram.components.some((c) => c.id === selection))
        setSelectedId(selection);
    } catch {
      setProjectMessage("本地项目格式无效，当前图纸已保留");
    }
  }

  function exportProject() {
    const blob = new Blob([serializeScene({ diagram, view })], {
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
      const project = parseScene(await file.text());
      if (ticket !== request.current) return;
      if (before !== history.current.current) {
        setProjectMessage("读取期间项目已修改，请重新导入");
        return;
      }
      openProject(project, "项目文件已导入");
    } catch (error) {
      if (ticket === request.current)
        setProjectMessage(
          "项目文件格式无效，当前图纸已保留。" +
            (error instanceof Error ? error.message : ""),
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
            onClick={() => addBlock()}
          >
            <ToolbarIcon name="plus" />
            <span>添加组件</span>
          </button>
          <select
            className="cc-add-shape"
            aria-label="添加专业图元"
            value=""
            onChange={(e) => addBlock(e.target.value as keyof typeof shapes)}
          >
            <option value="" disabled>
              专业图元
            </option>
            {Object.entries(shapes).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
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
            disabled={!history.current.entries.canUndo}
            title="撤销 · Ctrl/⌘ Z"
          >
            撤销
          </button>
          <button
            type="button"
            className="chipcanvas-editor__secondary"
            onClick={redo}
            disabled={!history.current.entries.canRedo}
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
                  : diagram.frame
                    ? "选择字段或拖动字段右边界"
                    : diagram.timing
                      ? "选择信号或拖动波形边沿"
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
              timelineTools={
                diagram.frame || diagram.timing
                  ? {
                      selected:
                        selected || selectedNet || editingLegends
                          ? undefined
                          : timelineTarget,
                      select: selectEvent,
                      move: (target, delta) => {
                        const command = moveEvent(diagram, target, delta);
                        if (command) dispatch(command);
                      },
                    }
                  : undefined
              }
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
          ) : (diagram.frame || diagram.timing) && !selected && !selectedNet ? (
            <TimelineInspector
              diagram={diagram}
              selected={timelineTarget}
              select={selectEvent}
              dispatch={dispatch}
            />
          ) : (
            <PropertyPanel
              diagram={diagram}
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
                  dispatch({
                    op: "update_component",
                    id: selected.id,
                    changes: update,
                  });
              }}
              onConnectionChange={(update) => {
                if (selectedNet)
                  dispatch({
                    op: "update_net",
                    id: selectedNet.id,
                    changes: update,
                  });
              }}
              onDelete={() => {
                if (!selected) return;
                if (!dispatch({ op: "remove_component", id: selected.id }))
                  return;
                setSelectedId(undefined);
              }}
              onDeleteConnection={() => {
                if (selectedNet)
                  dispatch({ op: "disconnect", id: selectedNet.id });
              }}
            />
          )}
        </div>
      </ProjectBoundary>
    </section>
  );
}
