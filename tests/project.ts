import type { ChipDiagram, ChipView } from "../packages/core/src/model";
import { createProject } from "../packages/core/src/project";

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
