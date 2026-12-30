import {
  createProject,
  type ChipDiagram,
  type ChipView,
} from "../packages/core/src/index";
export function projectFile({
  diagram,
  view,
}: {
  diagram: unknown;
  view?: unknown;
}) {
  return JSON.stringify(
    createProject(diagram as ChipDiagram, view as ChipView | undefined),
  );
}
