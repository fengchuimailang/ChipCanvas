import { useState } from "react";
import {
  DiagramEditor,
  type ChipDiagram,
  type ChipView,
} from "@chipcanvas/react";

const initialDiagram: ChipDiagram = {
  title: "Editor MVP",
  components: [
    {
      id: "cpu",
      label: "CPU Core",
      description: "RV32 controller",
      layer: 0,
      position: { x: 80, y: 150 },
      width: 150,
      height: 90,
      color: "#cfe5fd",
      icon: "cpu",
    },
    {
      id: "memory",
      label: "Memory",
      description: "On-chip SRAM",
      layer: 1,
      position: { x: 390, y: 150 },
      width: 150,
      height: 90,
      color: "#cdeae5",
      icon: "sram",
    },
    {
      id: "peripheral",
      label: "Peripheral",
      description: "User logic",
      layer: 2,
      position: { x: 700, y: 150 },
      width: 150,
      height: 90,
      color: "#e3dafa",
      icon: "gpio",
    },
  ],
  connections: [
    { id: "cpu-memory", source: "cpu", target: "memory", kind: "data", bus: true },
    { id: "memory-peripheral", source: "memory", target: "peripheral", kind: "data" },
  ],
};

const initialView: ChipView = {
  id: "editor-demo",
  kind: "architecture",
  placements: {
    cpu: { x: 80, y: 150 },
    memory: { x: 390, y: 150 },
    peripheral: { x: 700, y: 150 },
  },
};

export function EditorPage() {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [view, setView] = useState(initialView);

  return (
    <article className="doc">
      <h1>编辑器 MVP</h1>
      <p>
        在画布中选择组件，使用右侧属性面板修改标签、描述、颜色和图标。选择“连线”后依次点击源组件和目标组件即可建立新的数据连线。
      </p>
      <DiagramEditor
        autoSave
        diagram={diagram}
        view={view}
        storageKey="chipcanvas:docs-editor"
        onDiagramChange={setDiagram}
        onViewChange={setView}
      />
      <p>
        草稿自动保存在当前浏览器中。“保存本地”可另存一个恢复点。应用接入时可以在 <code>onDiagramChange</code> 和 <code>onViewChange</code> 中写入后端或本地存储。
      </p>
    </article>
  );
}
