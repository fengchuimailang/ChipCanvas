import {
  bindLegendItem,
  normalizeNets,
  parseProject,
  updateFigure,
  type ChipNet,
  type ChipProject,
  type ChipRegister,
} from "@chipcanvas/core";
import { autoLayout, placementsFromPositions } from "@chipcanvas/layout";
import { nodeDefaults, spiTiming, editField } from "@chipcanvas/diagrams";
import type { EditCommand } from "./schema.js";
export type { EditCommand } from "./schema.js";
export { EditHistory } from "./history.js";

function editRegister(
  registers: ChipRegister[],
  item: Extract<EditCommand, { op: "update_register" | "update_field" }>,
) {
  const i = registers.findIndex((r) => r.id === item.id);
  if (i < 0) throw new Error("未知寄存器 " + item.id);
  const next = registers.slice();
  next[i] =
    item.op === "update_field"
      ? editField(next[i], item)
      : { ...next[i], description: item.description };
  return next;
}
function checked(project: ChipProject) {
  return parseProject(JSON.stringify(project));
}

export function editProject(
  project: ChipProject,
  batch: readonly EditCommand[],
  viewId = project.views[0].id,
) {
  if (!batch.length) return project;
  for (const item of batch) {
    if (
      item.op === "update_document" &&
      item.widthMm !== undefined &&
      (!Number.isFinite(item.widthMm) ||
        item.widthMm < 71 ||
        item.widthMm > 529)
    )
      throw new Error("印刷宽度应为 71–529 mm");
    if (
      item.op === "update_figure" &&
      item.chapter !== undefined &&
      (!Number.isSafeInteger(item.chapter) || item.chapter < 1)
    )
      throw new Error("无效的章节编号");
    if (
      (item.op === "update_region" || item.op === "add_region") &&
      !item.label.trim()
    )
      throw new Error("区间名称不能为空");
  }
  // Text input and handle drags should never clone the XML baseline or unrelated registers.
  const single = batch[0];
  if (batch.length === 1 && viewId === project.views[0].id) {
    if (single.op === "update_register" || single.op === "update_field") {
      return {
        ...project,
        diagram: {
          ...project.diagram,
          registers: editRegister(project.diagram.registers ?? [], single),
        },
      };
    }
    if (single.op === "update_figure")
      return updateFigure(project, single.id, single);
    if (single.op === "update_document") {
      const { op, ...changes } = single;
      return { ...project, document: { ...project.document, ...changes } };
    }
  }
  let next = structuredClone(project);
  const viewIndex = project.views.findIndex((v) => v.id === viewId);
  if (viewIndex < 0) throw new Error("未知视图 " + viewId);
  const d = next.diagram;
  const view = () => next.views[viewIndex];
  function wires(): ChipNet[] {
    return (d.nets ??= []);
  }
  function removeWires(ids: Set<string>) {
    if (d.nets) d.nets = d.nets.filter((n) => !ids.has(n.id));
    for (const v of next.views)
      if (v.routes) for (const key of ids) delete v.routes[key];
  }
  for (const item of batch) {
    switch (item.op) {
      case "set_spi":
        d.timing = spiTiming(item.spi.mode ?? 0, item.spi);
        break;
      case "set_timing":
        d.timing = structuredClone(item.timing);
        break;
      case "set_frame":
        d.frame = structuredClone(item.frame);
        break;
      case "rename":
        next.title = d.title = item.title;
        break;
      case "update_document": {
        const { op, ...changes } = item;
        Object.assign(next.document, changes);
        break;
      }
      case "update_figure":
        next = updateFigure(next, item.id, item);
        break;
      case "update_region":
      case "remove_region": {
        const region = d.regions?.find((r) => r.id === item.id);
        if (!region) throw new Error("未知地址区间 " + item.id);
        if (item.op === "update_region") region.label = item.label;
        else {
          if (region.origin !== "manual") throw new Error("仅可移除手工区间");
          d.regions = d.regions?.filter((r) => r !== region);
        }
        break;
      }
      case "add_region": {
        const { op, ...region } = item;
        if (d.regions?.some((r) => r.id === region.id))
          throw new Error("地址区间 ID 重复 " + region.id);
        (d.regions ??= []).push({ ...region, origin: "manual" });
        break;
      }
      case "update_register":
      case "update_field":
        d.registers = editRegister(d.registers ?? [], item);
        break;
      case "add_component": {
        const { op, ...component } = item;
        if (d.components.some((c) => c.id === item.id))
          throw new Error("组件 ID 重复 " + item.id);
        const shape = component.shape;
        const defaults =
          shape && shape !== "rect" ? nodeDefaults(shape, d) : {};
        d.components.push({ ...defaults, ...component });
        break;
      }
      case "update_component":
      case "move":
      case "remove_component": {
        const component = d.components.find((c) => c.id === item.id);
        if (!component) throw new Error("组件不存在 " + item.id);
        if (item.op === "update_component") {
          if (item.changes.initial)
            for (const c of d.components)
              if (c.shape === "state") c.initial = false;
          const { domain, color } = item.changes;
          if (
            domain &&
            !color &&
            (!component.color ||
              ["#cdf1e9", "#dceaff"].includes(component.color))
          )
            component.color = domain.alwaysOn ? "#cdf1e9" : "#dceaff";
          Object.assign(component, item.changes);
        } else if (item.op === "move") {
          const placements = view().placements;
          if (placements[item.id]?.locked)
            throw new Error("组件已锁定 " + item.id);
          next.views[viewIndex] = placementsFromPositions(
            { [item.id]: item.position },
            view(),
          );
        } else {
          const adjacent = normalizeNets(d).filter(
            (n) =>
              n.source.componentId === item.id ||
              n.target.componentId === item.id,
          );
          removeWires(new Set(adjacent.map((n) => n.id)));
          d.components = d.components.filter((c) => c !== component);
          for (const v of next.views) {
            delete v.placements[item.id];
            if (v.legends) v.legends = bindLegendItem(v.legends, item.id);
          }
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
          if (item.changes.route && view()?.routes)
            delete view().routes![item.id];
        }
        break;
      }
      case "layout": {
        const positions = autoLayout(d, item, view());
        next.views[viewIndex] = placementsFromPositions(positions, view());
        break;
      }
    }
  }
  return checked(next);
}
