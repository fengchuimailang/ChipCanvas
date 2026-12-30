import { symbolPin } from "@chipcanvas/symbols";
import type { ChipDiagram, ChipGroup, ChipNetEndpoint } from "./model.js";
import { normalizeNets } from "./nets.js";

type Node = { id: string; parentId?: string };
export type DiagramIssue = {
  code:
    | "duplicate-id"
    | "missing-parent"
    | "cycle"
    | "invalid-endpoint"
    | "unknown-pin";
  path: string;
  id: string;
};

// Walk each parent chain once. Break cycles even when validation is not requested.
function depths(nodes: Node[], issues?: DiagramIssue[], path = "groups") {
  const index = new Map(nodes.map((node) => [node.id, node]));
  const result = new Map<string, number>();
  for (const node of nodes) {
    const chain: string[] = [];
    const seen = new Set<string>();
    let current: Node | undefined = node;
    while (current && !result.has(current.id)) {
      if (seen.has(current.id)) {
        issues?.push({ code: "cycle", path, id: current.id });
        break;
      }
      seen.add(current.id);
      chain.push(current.id);
      const parent: string | undefined = current.parentId;
      current = parent === undefined ? undefined : index.get(parent);
      if (parent !== undefined && !current)
        issues?.push({ code: "missing-parent", path, id: parent });
    }
    let depth = current ? (result.get(current.id) ?? -1) + 1 : 0;
    for (const id of chain.reverse()) result.set(id, depth++);
  }
  return result;
}

export function orderGroups(groups: ChipGroup[]): ChipGroup[] {
  const levels = depths(groups);
  return [...groups].sort((a, b) => levels.get(a.id)! - levels.get(b.id)!);
}

export function validEndpointShape(endpoint: ChipNetEndpoint) {
  return (
    [endpoint.componentId, endpoint.portId, endpoint.symbolId].filter(
      (id) => id !== undefined,
    ).length === 1 &&
    (endpoint.side === undefined ||
      (endpoint.componentId !== undefined && endpoint.pin === undefined)) &&
    (endpoint.pin === undefined || endpoint.portId === undefined)
  );
}

/** Check references in the design model independently of view visibility. */
export function validateDiagram(diagram: ChipDiagram): DiagramIssue[] {
  const issues: DiagramIssue[] = [];
  const nets = normalizeNets(diagram);
  const collections = {
    components: diagram.components,
    ports: diagram.ports,
    symbols: diagram.symbols,
    groups: diagram.groups,
    modules: diagram.modules,
    nets,
    registers: diagram.registers,
    ballMaps: diagram.ballMaps,
    stacks: diagram.stacks,
    regions: diagram.regions,
  };
  for (const [path, items] of Object.entries(collections)) {
    const seen = new Set<string>();
    for (const { id } of items ?? []) {
      if (seen.has(id)) issues.push({ code: "duplicate-id", path, id });
      seen.add(id);
    }
  }
  depths(diagram.groups ?? [], issues);
  depths(diagram.modules ?? [], issues, "modules");
  const components = new Map(diagram.components.map((c) => [c.id, c]));
  const ports = new Set(diagram.ports?.map((p) => p.id));
  const symbols = new Map(diagram.symbols?.map((s) => [s.id, s]));
  for (const net of nets) {
    for (const side of ["source", "target"] as const) {
      const endpoint = net[side];
      const { componentId, portId, symbolId, pin } = endpoint;
      const path = `nets.${net.id}.${side}`;
      const id = componentId ?? portId ?? symbolId ?? "";
      if (
        !validEndpointShape(endpoint) ||
        (componentId !== undefined && !components.has(componentId)) ||
        (portId !== undefined && !ports.has(portId)) ||
        (symbolId !== undefined && !symbols.has(symbolId))
      ) {
        issues.push({ code: "invalid-endpoint", path, id });
      } else if (
        pin !== undefined &&
        (symbolId !== undefined
          ? !symbolPin(symbols.get(id)!, pin)
          : !components.get(id)?.pins?.some((p) => p.name === pin))
      ) {
        issues.push({ code: "unknown-pin", path, id: pin });
      }
    }
  }
  return issues;
}
