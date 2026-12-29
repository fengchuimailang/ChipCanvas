import type { Point, ChipDiagram, ChipNet, ChipNetEndpoint } from "./model.js";

/** 将旧版连接对象转换为带端点引用的网络对象，保持数据格式向后兼容。 */
export function normalizeNets(diagram: ChipDiagram): ChipNet[] {
  if (diagram.nets?.length) return diagram.nets;
  const ports = new Set(diagram.ports?.map((p) => p.id));
  const symbols = new Set(diagram.symbols?.map((s) => s.id));
  function endpointReference(id: string): ChipNetEndpoint {
    if (ports.has(id)) return { portId: id };
    if (symbols.has(id)) return { symbolId: id };
    return { componentId: id };
  }
  return diagram.connections.map((connection) => ({
    id: connection.id,
    source: endpointReference(connection.source),
    target: endpointReference(connection.target),
    label: connection.label,
    kind: connection.kind,
    bus: connection.bus,
    arrow: connection.arrow,
  }));
}

/** 依次直角连接源端点、route 全部折点与目标端点；route 为空时用中点肘形走线。 */
export function routePoints(
  source: Point,
  route: Point[] | undefined,
  target: Point,
): Point[] {
  const middleX = (source.x + target.x) / 2;
  const waypoints = route?.length
    ? route
    : [
        { x: middleX, y: source.y },
        { x: middleX, y: target.y },
      ];
  const points: Point[] = [source];
  for (const point of waypoints) appendOrthogonalPoint(points, point);
  appendOrthogonalPoint(points, target);
  return points;
}

function appendOrthogonalPoint(points: Point[], target: Point) {
  const current = points.at(-1)!;
  if (current.x !== target.x && current.y !== target.y) {
    points.push({ x: target.x, y: current.y });
  }
  if (current.x !== target.x || current.y !== target.y) points.push(target);
}

/** 将折点列表转换为 SVG polyline 路径。 */
export function polylinePath(points: Point[]): string {
  return points.length
    ? points
        .map(
          (point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`,
        )
        .join(" ")
    : "";
}

/** 将连线端点转换为带直角拐点的 SVG 路径。 */
export function connectionPath(
  source: Point,
  sourceWidth: number,
  target: Point,
  targetHeight: number,
  direction: "right" | "down" = "right",
): string {
  if (direction === "right") {
    const startX = source.x + sourceWidth;
    const startY = source.y;
    const endX = target.x;
    const endY = target.y;
    const middleX = (startX + endX) / 2;
    return `M ${startX} ${startY} H ${middleX} V ${endY} H ${endX}`;
  }

  const startX = source.x;
  const startY = source.y + targetHeight;
  const endX = target.x;
  const endY = target.y;
  const middleY = (startY + endY) / 2;
  return `M ${startX} ${startY} V ${middleY} H ${endX} V ${endY}`;
}
