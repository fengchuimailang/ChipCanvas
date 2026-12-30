import {
  createTemplate,
  examples,
  isSheetView,
  templateProject,
  type ExampleId,
} from "@chipcanvas/diagrams";
import {
  createProject,
  parseProject,
  type ChipDiagram,
  type ChipView,
  type ChipProject,
} from "@chipcanvas/core";
export type Template = "blank" | ExampleId;
export type Project = { id: string; name: string; template: Template };
export type Library = { active: string; projects: Project[] };
const libraryKey = "chipcanvas:library:v2";
export const projectKey = (id: string) => "chipcanvas:v2:workspace:" + id;
const defaults: Library = {
  active: "demo",
  projects: [{ id: "demo", name: "RV32 SoC", template: "soc" }],
};
export function loadLibrary(): Library {
  const stored = localStorage.getItem(libraryKey);
  if (!stored) return defaults;
  const data: Library = JSON.parse(stored);
  if (Array.isArray(data?.projects))
    for (const item of data.projects) {
      if (String(item?.template) === "mesh") item.template = "noc-mesh";
      if (String(item?.template) === "clock") item.template = "clock-tree";
    }
  if (
    !Array.isArray(data?.projects) ||
    !data.projects.length ||
    !data.projects.every(
      (p) =>
        typeof p?.name === "string" &&
        p.name.trim() &&
        typeof p.id === "string" &&
        /^[a-z0-9-]+$/.test(p.id) &&
        (p.template === "blank" || Object.hasOwn(examples, p.template)),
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

export function storeLibrary(next: Library, initial?: Scene) {
  const key = projectKey(next.active);
  if (initial)
    localStorage.setItem(
      key,
      JSON.stringify(
        initial.sheet ??
          createProject(initial.diagram, initial.view, next.active),
      ),
    );
  try {
    localStorage.setItem(libraryKey, JSON.stringify(next));
  } catch (e) {
    if (initial) localStorage.removeItem(key);
    throw e;
  }
}

export function createDocument(project: Project): Scene {
  if (project.template === "blank")
    return {
      diagram: { title: project.name, components: [], connections: [] },
      view: { id: "blank", kind: "architecture", placements: {} },
    };
  const scene = createTemplate(project.template);
  scene.diagram.title = project.name;
  const initial = templateProject(scene, project.id);
  if (!isSheetView(initial.views[0])) return scene;
  const saved = localStorage.getItem(projectKey(project.id));
  const sheet = saved ? parseProject(saved) : initial;
  sheet.diagram.title = project.name;
  return { diagram: sheet.diagram, view: sheet.views[0], sheet };
}
export type Scene = {
  diagram: ChipDiagram;
  view?: ChipView;
  sheet?: ChipProject;
};
