import type { ChipProject } from "@chipcanvas/core";
import { isSheetView } from "@chipcanvas/diagrams";
import { DiagramEditor } from "./DiagramEditor.js";
import { RegisterEditor } from "./RegisterEditor.js";

export type ProjectEditorProps = {
  project: ChipProject;
  onChange?: (project: ChipProject) => void;
  initialFigureId?: string;
  draftKey?: string;
  storageKey?: string;
};
/** Select the surface from the view, independently of the import format. */
export function ProjectEditor({
  project,
  onChange,
  initialFigureId,
  draftKey,
  storageKey,
}: ProjectEditorProps) {
  const view = project.views[0];
  if (isSheetView(view))
    return (
      <RegisterEditor
        key={project.id}
        project={project}
        onChange={onChange}
        initialFigureId={initialFigureId}
        draftKey={draftKey}
      />
    );
  return (
    <DiagramEditor
      key={project.id}
      diagram={project.diagram}
      view={view}
      storageKey={storageKey ?? draftKey}
      autoSave={!!draftKey}
      onSceneChange={(next) =>
        onChange?.({
          ...project,
          diagram: next.diagram,
          views: [next.view ?? view, ...project.views.slice(1)],
        })
      }
    />
  );
}
