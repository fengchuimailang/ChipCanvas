import { symbolPin } from "@chipcanvas/symbols";
import type {
  ChipDiagram,
  ChipView,
  ChipNet,
  ChipComponent,
  ChipNetEndpoint,
  Point,
} from "@chipcanvas/core";
import { viewComponents } from "./layout.js";
import { graphPolicy, normalizeNets } from "@chipcanvas/core";
import { routePoints, polylinePath } from "./routing.js";
import { validEndpointShape } from "@chipcanvas/core";
import { createObstacleRouter } from "./obstacles.js";

type Geometry = { path: string; labelPoint: Point };
export type NetGeometry = Geometry & { net: ChipNet };
type ResolvedEndpoint = {
  point: Point;
  position: Point;
  component?: ChipComponent;
  side?: ChipNetEndpoint["side"];
  portSide?: ChipNetEndpoint["side"];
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
  const ports = new Map(diagram.ports?.map((p) => [p.id, p]));
  const symbols = new Map(diagram.symbols?.map((s) => [s.id, s]));

  function resolve(
    endpoint: ChipNetEndpoint,
    positions: Record<string, Point>,
    side: "left" | "right",
  ): ResolvedEndpoint | undefined {
    if (!validEndpointShape(endpoint)) return;
    if (endpoint.componentId === undefined) {
      if (endpoint.portId !== undefined) {
        const port = ports.get(endpoint.portId);
        return (
          port && {
            point: port.position,
            position: port.position,
            portSide: port.side,
          }
        );
      }
      const symbol = symbols.get(endpoint.symbolId!);
      if (!symbol) return;
      const point =
        endpoint.pin !== undefined
          ? symbolPin(symbol, endpoint.pin)
          : symbol.position;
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
      const inset =
        component.shape === "mux"
          ? h * 0.07
          : component.shape === "tri-state"
            ? h * 0.25
            : 0;
      return {
        component,
        position,
        side: endpoint.side,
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
              ? inset
              : endpoint.side === "bottom"
                ? h - inset
                : h / 2),
        },
      };
    }
    return {
      component,
      position,
      side: pin?.side,
      point: {
        x:
          position.x +
          ((pin?.side ?? side) === "left" ? 0 : (component.width ?? 190)),
        y: position.y + (pin?.offset ?? (component.height ?? 92) / 2),
      },
    };
  }

  const nets = normalizeNets(diagram);
  const router =
    graphPolicy(view).avoidObstacles && nets.length
      ? createObstacleRouter(components)
      : undefined;
  const cached: (NetGeometry | undefined)[] = new Array(nets.length);
  let previous: Record<string, Point> | undefined;
  return (positions: Record<string, Point>): NetGeometry[] => {
    const result: NetGeometry[] = [];
    router?.update(positions, previous);
    for (let i = 0; i < nets.length; i++) {
      const net = nets[i];
      const a = net.source.componentId,
        b = net.target.componentId;
      if (
        previous &&
        (a === undefined || previous[a] === positions[a]) &&
        (b === undefined || previous[b] === positions[b]) &&
        !router?.dirty(i)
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
        let points = router
          ? architecturePoints(source, target, route)
          : routePoints(source.point, route, target.point);
        if (router && !route?.length && points.length > 1)
          points = router.route(i, points, net);
        geometry = {
          net,
          path: polylinePath(points),
          labelPoint: netLabelPosition(points),
        };
      }
      // A nearby block can move without actually changing the path.
      const existing = cached[i];
      if (existing?.path === geometry.path) geometry = existing;
      cached[i] = geometry;
      result.push(geometry);
    }
    previous = positions;
    return result;
  };
}

type Side = NonNullable<ChipNetEndpoint["side"]>;

function bounds({ component, position: { x, y } }: ResolvedEndpoint) {
  return {
    left: x,
    top: y,
    right: x + (component ? (component.width ?? 190) : 0),
    bottom: y + (component ? (component.height ?? 92) : 0),
  };
}

function vertical(side?: Side) {
  return side === "top" || side === "bottom";
}

// Measure free space between rectangles, rather than the distance between
// centers. This keeps stacked blocks connected through their top/bottom edges.
function facing(
  box: ReturnType<typeof bounds>,
  other: ReturnType<typeof bounds>,
): Side {
  const dx = Math.max(other.left - box.right, box.left - other.right);
  const dy = Math.max(other.top - box.bottom, box.top - other.bottom);
  if (dy > dx) return other.top >= box.bottom ? "bottom" : "top";
  return other.left >= box.right ? "right" : "left";
}

function anchor(
  end: ResolvedEndpoint,
  other: ResolvedEndpoint,
  waypoint?: Point,
) {
  if (!end.component || end.side) return end;
  const box = bounds(end);
  const next = bounds(other);
  const side = facing(
    box,
    waypoint
      ? {
          left: waypoint.x,
          right: waypoint.x,
          top: waypoint.y,
          bottom: waypoint.y,
        }
      : next,
  );
  // Fan out from long blocks at the center of each smaller neighbor.
  const contains = vertical(side)
    ? next.left >= box.left && next.right <= box.right
    : next.top >= box.top && next.bottom <= box.bottom;
  const toward =
    waypoint ??
    (contains
      ? other.side
        ? other.point
        : { x: (next.left + next.right) / 2, y: (next.top + next.bottom) / 2 }
      : undefined);
  // A port or a bend aligned with the face can connect straight to it.
  const x =
    toward && toward.x >= box.left && toward.x <= box.right
      ? toward.x
      : (box.left + box.right) / 2;
  const y =
    toward && toward.y >= box.top && toward.y <= box.bottom
      ? toward.y
      : (box.top + box.bottom) / 2;
  const point = vertical(side) ? { x, y: box[side] } : { x: box[side], y };
  return { ...end, side, point };
}

function outside(p: Point, side: Side) {
  const step = side === "left" || side === "top" ? -18 : 18;
  return vertical(side) ? { x: p.x, y: p.y + step } : { x: p.x + step, y: p.y };
}

function facesPoint({ point, side }: ResolvedEndpoint, next: Point) {
  switch (side) {
    case "left":
      return next.x < point.x;
    case "right":
      return next.x > point.x;
    case "top":
      return next.y < point.y;
    case "bottom":
      return next.y > point.y;
    default:
      return true;
  }
}

// A fixed pin may face away from the other block after a drag. Run a
// short lead out from each face and join them around the two rectangles.
function detour(a: ResolvedEndpoint, b: ResolvedEndpoint) {
  const start = a.side ? outside(a.point, a.side) : a.point;
  const end = b.side ? outside(b.point, b.side) : b.point;
  const first = bounds(a),
    last = bounds(b);
  const left = Math.min(first.left, last.left) - 18;
  const right = Math.max(first.right, last.right) + 18;
  const top = Math.min(first.top, last.top) - 18;
  const bottom = Math.max(first.bottom, last.bottom) + 18;
  const x = start.x + end.x < left + right ? left : right;
  const y = start.y + end.y < top + bottom ? top : bottom;
  const fromY = vertical(a.side ?? b.side),
    toY = vertical(b.side ?? a.side);
  const bends = [start, fromY ? { x, y: start.y } : { x: start.x, y }];
  if (fromY !== toY) bends.push({ x, y });
  bends.push(toY ? { x, y: end.y } : { x: end.x, y }, end);
  return routePoints(a.point, bends, b.point);
}

function architecturePoints(
  source: ResolvedEndpoint,
  target: ResolvedEndpoint,
  route?: Point[],
) {
  const a = anchor(source, target, route?.[0]);
  const b = anchor(target, source, route?.at(-1));
  const start = a.point,
    end = b.point;
  const fromY = vertical(a.side ?? b.side),
    toY = vertical(b.side ?? a.side);
  if (route?.length) {
    const first = route[0],
      last = route[route.length - 1];
    // Keep every control point, but make the final leg normal to the face.
    const bends = [...route];
    if (fromY) bends.unshift({ x: start.x, y: first.y });
    if (!toY) bends.push({ x: last.x, y: end.y });
    return routePoints(start, bends, end);
  }
  if (start.x === end.x && start.y === end.y) {
    if (
      source.component &&
      source.component === target.component &&
      !source.side &&
      !target.side
    ) {
      const box = bounds(source);
      return routePoints(
        { x: box.right, y: start.y },
        [
          { x: box.right + 20, y: box.top - 20 },
          { x: (box.left + box.right) / 2, y: box.top - 20 },
        ],
        { x: (box.left + box.right) / 2, y: box.top },
      );
    }
    // A port placed flush against a component has only its external lead
    // available for drawing the arrow.
    if (source.portSide && target.component)
      return [outside(start, source.portSide), end];
    if (target.portSide && source.component)
      return [start, outside(end, target.portSide)];
  }
  if (
    (source.side && !facesPoint(a, end)) ||
    (target.side && !facesPoint(b, start))
  )
    return detour(a, b);
  if (fromY !== toY) {
    const elbow = fromY ? { x: start.x, y: end.y } : { x: end.x, y: start.y };
    return routePoints(start, [elbow], end);
  }
  if (!source.side && !target.side && (start.x === end.x || start.y === end.y))
    return [start, end];
  if (fromY) {
    if (start.x === end.x) return [start, end];
    const y = (start.y + end.y) / 2;
    return routePoints(
      start,
      [
        { x: start.x, y },
        { x: end.x, y },
      ],
      end,
    );
  }
  return routePoints(start, undefined, end);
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
    const start = source.side
      ? source.point
      : { x: sourcePosition.x + width * 0.68, y: sourcePosition.y };
    const end = target.side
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
  const start = source.side
    ? source.point
    : componentBoundaryPoint(sourcePosition, source.component, targetCenter);
  const end = target.side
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
