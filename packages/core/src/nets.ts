import type { ChipDiagram, ChipNet, ChipNetEndpoint } from "./model.js";

/** 将独立图纸中的简写连线展开为带类型的网络端点。 */
export function normalizeNets(diagram: ChipDiagram): ChipNet[] {
  if (diagram.nets?.length) return diagram.nets;
  const ports = new Set(diagram.ports?.map((p) => p.id));
  const symbols = new Set(diagram.symbols?.map((s) => s.id));
  function endpointReference(id: string): ChipNetEndpoint {
    if (ports.has(id)) return { portId: id };
    if (symbols.has(id)) return { symbolId: id };
    return { componentId: id };
  }
  return (diagram.connections ?? []).map((connection) => ({
    id: connection.id,
    source: endpointReference(connection.source),
    target: endpointReference(connection.target),
    label: connection.label,
    kind: connection.kind,
    bus: connection.bus,
    arrow: connection.arrow,
  }));
}

/** Channel widths can be implicit in a fabric label. Annotate buses and control lines by default. */
export function displaysWidth(net: ChipNet) {
  return (
    !!net.width && (net.showWidth ?? (!!net.bus || net.kind === "control"))
  );
}
