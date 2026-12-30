import {
  autoLayout,
  bindLegendItem,
  normalizeNets,
  projectChanges,
  type ChipNet,
} from "@chipcanvas/core";
import { parseEditorProject, type EditorProject } from "@chipcanvas/react";
import { z } from "zod";
import type { DesignSession } from "./types.js";

const id = z.string().trim().min(1);
const point = z.strictObject({ x: z.number(), y: z.number() });
const block = z.strictObject({
  label: z.string(),
  layer: z.number().int().nonnegative(),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
});
const endpoint = z.strictObject({
  componentId: id.optional(),
  portId: id.optional(),
  symbolId: id.optional(),
  pin: id.optional(),
  side: z.enum(["left", "right", "top", "bottom"]).optional(),
});
const wire = z.strictObject({
  source: endpoint,
  target: endpoint,
  label: z.string().optional(),
  bus: z.boolean().optional(),
  busId: id.optional(),
  arrow: z.union([z.boolean(), z.literal("both")]).optional(),
  kind: z.enum(["data", "clock", "power", "control", "reset"]).optional(),
  route: z.array(point).optional(),
});
export const operations = z
  .array(
    z.discriminatedUnion("op", [
      block.extend({
        op: z.literal("add_component"),
        id,
        position: point.optional(),
      }),
      z.strictObject({
        op: z.literal("update_component"),
        id,
        changes: block.partial(),
      }),
      z.strictObject({ op: z.literal("remove_component"), id }),
      z.strictObject({ op: z.literal("move"), id, position: point }),
      wire.extend({ op: z.literal("connect"), id }),
      z.strictObject({
        op: z.literal("update_net"),
        id,
        changes: wire.partial(),
      }),
      z.strictObject({ op: z.literal("disconnect"), id }),
      z.strictObject({
        op: z.literal("layout"),
        direction: z.enum(["right", "down"]).optional(),
        padding: z.number().nonnegative().optional(),
        componentGap: z.number().nonnegative().optional(),
        layerGap: z.number().nonnegative().optional(),
      }),
      z.strictObject({ op: z.literal("rename"), title: id }),
    ]),
  )
  .min(1)
  .max(500);

function checked(project: EditorProject) {
  return parseEditorProject(
    JSON.stringify({ diagram: project.diagram, view: project.view }),
  );
}

export function editProject(
  project: EditorProject,
  batch: z.infer<typeof operations>,
) {
  const next = structuredClone({
    diagram: project.diagram,
    view: project.view,
  });
  const d = next.diagram;
  function view() {
    return (next.view ??= {
      id: "editor",
      kind: "architecture",
      placements: {},
    });
  }
  // Convert legacy connections only on a wire edit, preserving the active graph.
  function wires(): ChipNet[] {
    d.nets = normalizeNets(d);
    d.connections = [];
    return d.nets;
  }
  function removeWires(ids: Set<string>) {
    d.connections = d.connections.filter((n) => !ids.has(n.id));
    if (d.nets) d.nets = d.nets.filter((n) => !ids.has(n.id));
    for (const key of ids) if (next.view?.routes) delete next.view.routes[key];
  }
  for (const item of batch) {
    switch (item.op) {
      case "rename":
        d.title = item.title;
        break;
      case "add_component": {
        const { op, ...component } = item;
        if (d.components.some((c) => c.id === item.id))
          throw new Error("组件 ID 重复 " + item.id);
        d.components.push(component);
        break;
      }
      case "update_component":
      case "move":
      case "remove_component": {
        const component = d.components.find((c) => c.id === item.id);
        if (!component) throw new Error("组件不存在 " + item.id);
        if (item.op === "update_component")
          Object.assign(component, item.changes);
        else if (item.op === "move") {
          const placements = view().placements;
          if (placements[item.id]?.locked)
            throw new Error("组件已锁定 " + item.id);
          view().placements = {
            ...placements,
            [item.id]: { ...placements[item.id], ...item.position },
          };
        } else {
          const adjacent = normalizeNets(d).filter(
            (n) =>
              n.source.componentId === item.id ||
              n.target.componentId === item.id,
          );
          removeWires(new Set(adjacent.map((n) => n.id)));
          d.components = d.components.filter((c) => c !== component);
          if (next.view) delete next.view.placements[item.id];
          for (const v of [next.view, ...(d.views ?? [])])
            if (v?.legends) v.legends = bindLegendItem(v.legends, item.id);
          for (const port of d.ports ?? [])
            if (port.componentId === item.id) delete port.componentId;
        }
        break;
      }
      case "connect": {
        const { op, ...net } = item;
        wires().push(net);
        break;
      }
      case "disconnect":
      case "update_net": {
        const net = wires().find((n) => n.id === item.id);
        if (!net) throw new Error("连线不存在 " + item.id);
        if (item.op === "disconnect") removeWires(new Set([item.id]));
        else {
          Object.assign(net, item.changes);
          if (item.changes.route && next.view?.routes)
            delete next.view.routes[item.id];
        }
        break;
      }
      case "layout": {
        const positions = autoLayout(d, item, view());
        const placements = view().placements;
        for (const [key, pos] of Object.entries(positions))
          placements[key] = { ...placements[key], ...pos };
        break;
      }
    }
  }
  return checked(next);
}

type History = { past: EditorProject[]; future: EditorProject[] };
const histories = new WeakMap<DesignSession, History>();
function history(session: DesignSession) {
  let entries = histories.get(session);
  if (!entries) {
    entries = { past: [], future: [] };
    histories.set(session, entries);
  }
  return entries;
}
function snapshot(session: DesignSession): EditorProject {
  return { diagram: session.diagram, view: session.view };
}
export function checkRevision(session: DesignSession, revision: number) {
  if (revision !== session.revision)
    throw new Error("版本已变化，请重新查看设计。当前版本 " + session.revision);
}

export function revise(
  session: DesignSession,
  revision: number,
  project: EditorProject,
  apply: boolean,
  action: "edit" | "undo" | "redo" = "edit",
) {
  checkRevision(session, revision);
  const next = checked(project);
  const current = snapshot(session);
  const changes = projectChanges(current, next);
  const entries = history(session);
  const modified = JSON.stringify(current) !== JSON.stringify(next);
  if (apply && modified) {
    if (action === "undo") {
      entries.future.push(current);
      entries.past.pop();
    } else {
      if (action === "redo") entries.future.pop();
      else entries.future = [];
      entries.past.push(current);
      if (entries.past.length > 30) entries.past.shift();
    }
    session.diagram = next.diagram;
    session.view = next.view;
    session.revision++;
  }
  return {
    designId: session.id,
    revision: session.revision,
    applied: apply && modified,
    changes,
    canUndo: entries.past.length > 0,
    canRedo: entries.future.length > 0,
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
  const next = (action === "undo" ? entries.past : entries.future).at(-1);
  if (!next)
    throw new Error(
      action === "undo" ? "没有可撤销的修改" : "没有可重做的修改",
    );
  return revise(session, revision, next, apply, action);
}

export function historyStatus(session: DesignSession) {
  const entries = history(session);
  return {
    canUndo: entries.past.length > 0,
    canRedo: entries.future.length > 0,
  };
}
