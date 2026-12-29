import { symbolPin } from "@chipcanvas/symbols";
import type {
  ChipDiagram,
  ChipView,
  ChipNet,
  ChipComponent,
  ChipNetEndpoint,
  Point,
} from "./model.js";
import { viewComponents } from "./layout.js";
import { normalizeNets, routePoints, polylinePath } from "./routing.js";
import { validEndpointShape } from "./validation.js";

type Geometry = { path: string; labelPoint: Point };
export type NetGeometry = Geometry & { net: ChipNet };
type ResolvedEndpoint = {
  point: Point;
  position: Point;
  component?: ChipComponent;
  pinned?: boolean;
};

/** Resolve each wire once. Invalid or hidden endpoints never fall back to another pin. */
export function netGeometries(
  diagram: ChipDiagram,
  positions: Record<string, Point>,
  view?: ChipView,
): NetGeometry[] {
  return createNetGeometryResolver(diagram, view)(positions);
}

/** Reuse wire paths while dragging. Create a new resolver when the diagram or view changes.
 * Inputs are immutable. Replace the points of moved components, keeping other point references.
 */
export function createNetGeometryResolver(
  diagram: ChipDiagram,
  view?: ChipView,
) {
  const components = new Map(
    viewComponents(diagram, view).map((c) => [c.id, c]),
  );
  const ports = new Map(diagram.ports?.map((p) => [p.id, p.position]));
  const symbols = new Map(diagram.symbols?.map((s) => [s.id, s]));

  function resolve(
    endpoint: ChipNetEndpoint,
    positions: Record<string, Point>,
    side: "left" | "right",
  ): ResolvedEndpoint | undefined {
    if (!validEndpointShape(endpoint)) return;
    if (endpoint.componentId === undefined) {
      const symbol =
        endpoint.symbolId !== undefined
          ? symbols.get(endpoint.symbolId)
          : undefined;
      const point =
        endpoint.portId !== undefined
          ? ports.get(endpoint.portId)
          : symbol && endpoint.pin !== undefined
            ? symbolPin(symbol, endpoint.pin)
            : symbol?.position;
      return point && { point, position: point };
    }
    const component = components.get(endpoint.componentId);
    const position = positions[endpoint.componentId];
    if (!component || !position) return;
    const pin =
      endpoint.pin !== undefined
        ? component.pins?.find((p) => p.name === endpoint.pin)
        : undefined;
    if (endpoint.pin !== undefined && !pin) return;
    if (endpoint.side && !pin) {
      const w = component.width ?? 190,
        h = component.height ?? 92;
      return {
        component,
        position,
        pinned: true,
        point: {
          x:
            position.x +
            (endpoint.side === "left"
              ? 0
              : endpoint.side === "right"
                ? w
                : w / 2),
          y:
            position.y +
            (endpoint.side === "top"
              ? 0
              : endpoint.side === "bottom"
                ? h
                : h / 2),
        },
      };
    }
    return {
      component,
      position,
      pinned: !!pin,
      point: {
        x:
          position.x +
          ((pin?.side ?? side) === "left" ? 0 : (component.width ?? 190)),
        y: position.y + (pin?.offset ?? (component.height ?? 92) / 2),
      },
    };
  }

  const nets = normalizeNets(diagram);
  const cached: (NetGeometry | undefined)[] = new Array(nets.length);
  let previous: Record<string, Point> | undefined;
  return (positions: Record<string, Point>): NetGeometry[] => {
    const result: NetGeometry[] = [];
    for (let i = 0; i < nets.length; i++) {
      const net = nets[i];
      const a = net.source.componentId,
        b = net.target.componentId;
      if (
        previous &&
        (a === undefined || previous[a] === positions[a]) &&
        (b === undefined || previous[b] === positions[b])
      ) {
        const geometry = cached[i];
        if (geometry) result.push(geometry);
        continue;
      }
      const source = resolve(net.source, positions, "right");
      const target = resolve(net.target, positions, "left");
      if (!source || !target) {
        cached[i] = undefined;
        continue;
      }
      const route = view?.routes?.[net.id] ?? net.route;
      let geometry: NetGeometry;
      if (net.curve && source.component && target.component) {
        geometry = {
          net,
          ...curveGeometry(
            { ...source, component: source.component },
            { ...target, component: target.component },
            route,
          ),
        };
      } else {
        const points = routePoints(source.point, route, target.point);
        geometry = {
          net,
          path: polylinePath(points),
          labelPoint: netLabelPosition(points),
        };
      }
      cached[i] = geometry;
      result.push(geometry);
    }
    previous = positions;
    return result;
  };
}

function componentBoundaryPoint(
  position: Point,
  component: ChipComponent,
  toward: Point,
): Point {
  const width = component.width ?? 190;
  const height = component.height ?? 92;
  const center = { x: position.x + width / 2, y: position.y + height / 2 };
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  if (dx === 0 && dy === 0) return center;
  const scale =
    component.shape === "state"
      ? 1 / Math.sqrt((dx / (width / 2)) ** 2 + (dy / (height / 2)) ** 2)
      : Math.min(
          dx !== 0 ? width / 2 / Math.abs(dx) : Infinity,
          dy !== 0 ? height / 2 / Math.abs(dy) : Infinity,
        );
  return { x: center.x + dx * scale, y: center.y + dy * scale };
}

function curveGeometry(
  source: ResolvedEndpoint & { component: ChipComponent },
  target: ResolvedEndpoint & { component: ChipComponent },
  route?: Point[],
): Geometry {
  const sourcePosition = source.position;
  const targetPosition = target.position;
  const width = source.component.width ?? 190;
  const height = source.component.height ?? 92;
  if (source.component.id === target.component.id) {
    const start = source.pinned
      ? source.point
      : { x: sourcePosition.x + width * 0.68, y: sourcePosition.y };
    const end = target.pinned
      ? target.point
      : { x: sourcePosition.x + width * 0.32, y: sourcePosition.y };
    const control1 = { x: start.x + 26, y: start.y - 64 };
    const control2 = { x: end.x - 26, y: end.y - 64 };
    return {
      path: `M ${start.x} ${start.y} C ${control1.x} ${control1.y} ${control2.x} ${control2.y} ${end.x} ${end.y}`,
      labelPoint: { x: sourcePosition.x + width / 2, y: sourcePosition.y - 52 },
    };
  }

  const sourceCenter = {
    x: sourcePosition.x + width / 2,
    y: sourcePosition.y + height / 2,
  };
  const targetCenter = {
    x: targetPosition.x + (target.component.width ?? 190) / 2,
    y: targetPosition.y + (target.component.height ?? 92) / 2,
  };
  const start = source.pinned
    ? source.point
    : componentBoundaryPoint(sourcePosition, source.component, targetCenter);
  const end = target.pinned
    ? target.point
    : componentBoundaryPoint(targetPosition, target.component, sourceCenter);
  const dx = targetCenter.x - sourceCenter.x;
  const dy = targetCenter.y - sourceCenter.y;
  const length = Math.hypot(dx, dy) || 1;
  const control =
    route?.[0] ??
    ({
      x: (start.x + end.x) / 2 - (dy / length) * 36,
      y: (start.y + end.y) / 2 + (dx / length) * 36,
    } as Point);
  return {
    path: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`,
    labelPoint: {
      x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
      y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
    },
  };
}

function netLabelPosition(points: Point[]): Point {
  let bestStart = points[0] ?? { x: 0, y: 0 };
  let bestEnd = points[1] ?? bestStart;
  let bestLength = -1;
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const length = Math.abs(end.x - start.x);
    if (length > bestLength) {
      bestStart = start;
      bestEnd = end;
      bestLength = length;
    }
  }
  if (bestLength <= 0 && points.length > 1) {
    bestStart = points[0];
    bestEnd = points[1];
  }
  return {
    x: (bestStart.x + bestEnd.x) / 2,
    y: (bestStart.y + bestEnd.y) / 2 - 8,
  };
}
