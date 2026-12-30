import type { ChipNet, ChipNetEndpoint } from "./model.js";

export type TraceDirection = "upstream" | "downstream";
export type SignalTrace = {
  components: Set<string>;
  ports: Set<string>;
  symbols: Set<string>;
  nets: Set<string>;
};

function endpointKey(endpoint: ChipNetEndpoint) {
  if (endpoint.componentId !== undefined)
    return "component:" + endpoint.componentId;
  if (endpoint.portId !== undefined) return "port:" + endpoint.portId;
  if (endpoint.symbolId !== undefined) return "symbol:" + endpoint.symbolId;
}

/** Structural reachability. A component connects its inputs to its outputs, irrespective of logic. */
export function traceSignals(
  nets: readonly ChipNet[],
  seeds: readonly ChipNetEndpoint[],
  direction: TraceDirection,
): SignalTrace {
  const result: SignalTrace = {
    components: new Set(),
    ports: new Set(),
    symbols: new Set(),
    nets: new Set(),
  };
  const from = direction === "upstream" ? "target" : "source";
  const to = direction === "upstream" ? "source" : "target";
  const adjacency = new Map<string, ChipNet[]>();
  for (const net of nets) {
    const key = endpointKey(net[from]);
    if (!key || !endpointKey(net[to])) continue;
    const list = adjacency.get(key) ?? [];
    list.push(net);
    adjacency.set(key, list);
    if (net.arrow === "both") {
      const reverseKey = endpointKey(net[to])!;
      const reverse = adjacency.get(reverseKey) ?? [];
      reverse.push({ ...net, source: net.target, target: net.source });
      adjacency.set(reverseKey, reverse);
    }
  }
  const queue = [...seeds],
    seen = new Set<string>();
  for (const point of queue) {
    const key = endpointKey(point);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (point.componentId !== undefined)
      result.components.add(point.componentId);
    else if (point.portId !== undefined) result.ports.add(point.portId);
    else if (point.symbolId !== undefined) result.symbols.add(point.symbolId);
    for (const net of adjacency.get(key) ?? []) {
      result.nets.add(net.id);
      queue.push(net[to]);
    }
  }
  return result;
}
