import type {
  ChipComponent,
  ChipDiagram,
  ChipNet,
  ChipView,
  Point,
} from "@chipcanvas/core";
import { normalizeNets } from "@chipcanvas/core";
import { orderGroups } from "@chipcanvas/core";
import { viewComponents } from "./layout.js";

export type FoldState = {
  modules: ReadonlySet<string>;
  groups: ReadonlySet<string>;
};

/** Project the visible graph without editing saved positions, pin references or routes. */
export function projectHierarchy(
  diagram: ChipDiagram,
  positions: Record<string, Point>,
  view: ChipView | undefined,
  folds: FoldState,
) {
  if (!folds.modules.size && !folds.groups.size)
    return { diagram, positions, view };
  const modules = new Map(diagram.modules?.map((m) => [m.id, m]));
  const owners = new Map<string, string | undefined>();
  function owner(id?: string) {
    if (id === undefined) return;
    if (owners.has(id)) return owners.get(id);
    const seen = new Set<string>();
    let current = modules.get(id),
      result: string | undefined;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      if (folds.modules.has(current.id)) result = current.id;
      current =
        current.parentId === undefined
          ? undefined
          : modules.get(current.parentId);
    }
    owners.set(id, result);
    return result;
  }
  const hiddenGroups = new Set<string>();
  const groups = orderGroups(diagram.groups ?? []).filter((g) => {
    const hide =
      owner(g.moduleId) !== undefined ||
      (g.parentId !== undefined &&
        (folds.groups.has(g.parentId) || hiddenGroups.has(g.parentId)));
    if (hide) hiddenGroups.add(g.id);
    return !hide;
  });
  if (!folds.modules.size)
    return { diagram: { ...diagram, groups }, positions, view };

  const members = new Map<string, ChipComponent[]>(),
    components: ChipComponent[] = [];
  for (const component of viewComponents(diagram, view)) {
    const id = owner(component.moduleId);
    if (id === undefined) {
      components.push(component);
      continue;
    }
    const list = members.get(id) ?? [];
    list.push(component);
    members.set(id, list);
  }
  const next = { ...positions };
  const placements = { ...view?.placements };
  const routes = { ...view?.routes };
  const replacements = new Map<string, string>();
  for (const [moduleId, items] of members) {
    let id = "@module/" + moduleId;
    while (Object.hasOwn(next, id)) id = "@" + id;
    const first = items[0];
    const label = modules.get(moduleId)!.label;
    const position = positions[first.id] ?? first.position ?? { x: 0, y: 0 };
    components.push({
      id,
      label,
      layer: first.layer,
      description: items.length + " 个组件",
      color: "#cce5ff",
      width: Math.max(154, label.length * 10 + 24),
      height: 72,
    });
    next[id] = position;
    placements[id] = { ...position, locked: true };
    for (const item of items) {
      replacements.set(item.id, id);
      delete next[item.id];
    }
  }
  const nets: ChipNet[] = [];
  for (const net of normalizeNets(diagram)) {
    const from =
      net.source.componentId === undefined
        ? undefined
        : replacements.get(net.source.componentId);
    const to =
      net.target.componentId === undefined
        ? undefined
        : replacements.get(net.target.componentId);
    if (from === undefined && to === undefined) {
      nets.push(net);
      continue;
    }
    if (from === to) continue;
    delete routes[net.id];
    nets.push({
      ...net,
      source: from ? { componentId: from } : net.source,
      target: to ? { componentId: to } : net.target,
      route: undefined,
    });
  }
  const projected: ChipView = {
    id: view?.id ?? "default",
    kind: view?.kind ?? "architecture",
    ...view,
    placements,
    routes,
  };
  return {
    diagram: { ...diagram, components, groups, nets, connections: [] },
    positions: next,
    view: projected,
  };
}
