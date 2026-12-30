import {
  parseProject,
  projectChanges,
  type ChipProject,
} from "@chipcanvas/core";
import { EditHistory } from "@chipcanvas/editor";
export { editProject } from "@chipcanvas/editor";
export { operations } from "@chipcanvas/editor/schema";
import type { DesignSession } from "./types.js";
type History = EditHistory<ChipProject>;
const histories = new WeakMap<DesignSession, History>();
function history(session: DesignSession) {
  let entries = histories.get(session);
  if (!entries) {
    entries = new EditHistory();
    histories.set(session, entries);
  }
  return entries;
}
function snapshot(session: DesignSession): ChipProject {
  return session.project;
}
export function checkRevision(session: DesignSession, revision: number) {
  if (revision !== session.revision)
    throw new Error("版本已变化，请重新查看设计。当前版本 " + session.revision);
}

export function revise(
  session: DesignSession,
  revision: number,
  project: ChipProject,
  apply: boolean,
  action: "edit" | "undo" | "redo" = "edit",
) {
  checkRevision(session, revision);
  const next = parseProject(JSON.stringify(project));
  const current = snapshot(session);
  const changes = projectChanges(current, next);
  const entries = history(session);
  const modified = JSON.stringify(current) !== JSON.stringify(next);
  if (apply && modified) {
    entries.record(current, action);
    session.project = next;
    if (next.sources.length) session.warnings = next.sources[0].warnings;
    session.revision++;
  }
  return {
    designId: session.id,
    revision: session.revision,
    applied: apply && modified,
    changes,
    canUndo: entries.canUndo,
    canRedo: entries.canRedo,
  };
}
export function undoRedo(
  session: DesignSession,
  revision: number,
  action: "undo" | "redo",
  apply: boolean,
) {
  checkRevision(session, revision);
  const entries = history(session);
  const next = entries.peek(action);
  if (!next)
    throw new Error(
      action === "undo" ? "没有可撤销的修改" : "没有可重做的修改",
    );
  return revise(session, revision, next, apply, action);
}

export function historyStatus(session: DesignSession) {
  const entries = history(session);
  return {
    canUndo: entries.canUndo,
    canRedo: entries.canRedo,
  };
}
