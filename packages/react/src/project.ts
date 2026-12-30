import {
  createProject,
  parseProject,
  type ChipDiagram,
  type ChipView,
} from "@chipcanvas/core";

// The free-form canvas keeps just its active scene in the undo stack.
export type Scene = { diagram: ChipDiagram; view?: ChipView };
export const serializeScene = ({ diagram, view }: Scene) =>
  JSON.stringify(createProject(diagram, view));
export function parseScene(source: string): Scene {
  const project = parseProject(source);
  if (
    project.sources.length ||
    project.views.length !== 1 ||
    project.document.figures.length !== 1
  )
    throw new Error("请在插图工作区打开多图项目");
  return { diagram: project.diagram, view: project.views[0] };
}
