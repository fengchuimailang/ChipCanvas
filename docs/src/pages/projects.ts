import * as tms570 from "../../../examples/playground/src/tms570";
import type { ChipDiagram, ChipView, EditorProject } from "@chipcanvas/react";
import * as clock from "../samples/clock-tree";
import * as mesh from "../samples/noc-mesh";
import * as axi from "../samples/axi";

const initialDiagram: ChipDiagram = {
  title: "RV32 SoC",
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
    {
      id: "cpu-memory",
      source: "cpu",
      target: "memory",
      kind: "data",
      bus: true,
    },
    {
      id: "memory-peripheral",
      source: "memory",
      target: "peripheral",
      kind: "data",
    },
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

export const templates = {
  blank: {
    name: "空白画布",
    hint: "从第一个组件开始",
    diagram: { title: "", components: [], connections: [] },
    view: { id: "blank", kind: "architecture", placements: {} },
  },
  soc: {
    name: "RV32 SoC",
    hint: "CPU、SRAM 和外设",
    diagram: initialDiagram,
    view: initialView,
  },
  tms570: { name: "TMS570 安全 MCU", hint: "电源域图例和密集端口", ...tms570 },
  clock: {
    name: "时钟树",
    hint: "PLL、分频和时钟域",
    diagram: clock.diagram,
    view: clock.view,
  },
  mesh: {
    name: "Mesh 片上网络",
    hint: "3 × 4 路由器阵列",
    diagram: mesh.diagram,
    view: mesh.view,
  },
  axi: {
    name: "AXI 互连",
    hint: "CPU、DMA 和双目标总线",
    diagram: axi.diagram,
    view: axi.view,
  },
} satisfies Record<string, EditorProject & { name: string; hint: string }>;
export type Template = keyof typeof templates;
export type Project = { id: string; name: string; template: Template };
export type Library = { active: string; projects: Project[] };
const libraryKey = "chipcanvas:library:v1";
export const projectKey = (id: string) =>
  id === "demo" ? "chipcanvas:docs-editor" : "chipcanvas:workspace:" + id;
const defaults: Library = {
  active: "demo",
  projects: [{ id: "demo", name: "RV32 SoC", template: "soc" }],
};
export function loadLibrary(): Library {
  const stored = localStorage.getItem(libraryKey);
  if (!stored) return defaults;
  const data: Library = JSON.parse(stored);
  if (
    !Array.isArray(data?.projects) ||
    !data.projects.length ||
    !data.projects.every(
      (p) =>
        typeof p?.name === "string" &&
        p.name.trim() &&
        typeof p.id === "string" &&
        /^[a-z0-9-]+$/.test(p.id) &&
        Object.hasOwn(templates, p.template),
    ) ||
    !data.projects.some((p) => p.id === data.active) ||
    new Set(data.projects.map((p) => p.id)).size !== data.projects.length
  )
    throw new Error("项目列表无法读取");
  return data;
}

export function loadWorkspace() {
  try {
    return { library: loadLibrary(), error: "" };
  } catch {
    return {
      library: defaults,
      error: "无法读取本地项目列表。请检查浏览器存储，修改后可导出文件。",
    };
  }
}

export function storeLibrary(next: Library, initial?: EditorProject) {
  const key = projectKey(next.active);
  if (initial) localStorage.setItem(key, JSON.stringify(initial));
  try {
    localStorage.setItem(libraryKey, JSON.stringify(next));
  } catch (e) {
    if (initial) localStorage.removeItem(key);
    throw e;
  }
}

export function createDocument(project: Project): EditorProject {
  const { diagram, view } = templates[project.template];
  return { diagram: { ...diagram, title: project.name }, view };
}
