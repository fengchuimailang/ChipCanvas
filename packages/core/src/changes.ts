import type { ChipDiagram, ChipView } from "./model.js";
import { normalizeNets } from "./routing.js";

type Project = { diagram: ChipDiagram; view?: ChipView };
function changed(previous: unknown, next: unknown) {
  return JSON.stringify(previous) !== JSON.stringify(next);
}
function differences<T extends { id: string }>(before: T[], after: T[]) {
  const a = new Map(before.map((item) => [item.id, item]));
  const b = new Map(after.map((item) => [item.id, item]));
  return {
    added: [...b.keys()].filter((id) => !a.has(id)),
    removed: [...a.keys()].filter((id) => !b.has(id)),
    updated: [...b.keys()].filter(
      (id) => a.has(id) && changed(a.get(id), b.get(id)),
    ),
  };
}

/** Summarize changes without echoing the full design to a client. */
export function projectChanges(before: Project, after: Project) {
  const a = before.diagram,
    b = after.diagram;
  const placements = (v?: ChipView) =>
    Object.entries(v?.placements ?? {}).map(([id, value]) => ({ id, value }));
  const attributes = (d: ChipDiagram) => {
    const { components, connections, nets, ...rest } = d;
    return rest;
  };
  return {
    components: differences(a.components, b.components),
    nets: differences(normalizeNets(a), normalizeNets(b)),
    placements: differences(placements(before.view), placements(after.view)),
    attributesChanged: changed(attributes(a), attributes(b)),
    viewChanged: changed(before.view, after.view),
  };
}
