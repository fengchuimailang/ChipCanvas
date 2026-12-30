import type { ChipComponent, ChipNet, Point } from "@chipcanvas/core";

type Box = { left: number; top: number; right: number; bottom: number };
type Block = Box & { id: string };

// Costs are in diagram units. A short detour is preferable to two extra turns.
const bendCost = 48;
const maxGridPoints = 65536;
const unbounded = {
  left: -Infinity,
  top: -Infinity,
  right: Infinity,
  bottom: Infinity,
};

function overlaps(a: Box, b: Box) {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}

function extent(points: Point[]): Box {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { left, top, right, bottom };
}

// Spread parallel detours over three tracks. Key by ID so deleting a wire
// never shifts the remaining tracks.
function clearance(id: string) {
  let lane = 0;
  for (let i = 0; i < id.length; i++) lane += id.charCodeAt(i);
  return 12 + (lane % 3) * 4;
}

// Index upper-left corners, so even a very large component occupies one bucket.
// A query reaches back by the largest component size on each axis.
export function createObstacleRouter(components: Map<string, ChipComponent>) {
  const blocks = new Map<string, Block>();
  const columns = new Map<number, Map<number, Set<Block>>>();
  const regions: Box[] = [];
  const tile = (v: number) => Math.floor(v / 256);
  let width = 0,
    height = 0;
  let changed: Box[] = [];

  function update(
    positions: Record<string, Point>,
    previous?: Record<string, Point>,
  ) {
    changed = [];
    for (const [id, component] of components) {
      const p = positions[id];
      if (previous && previous[id] === p) continue;
      const old = blocks.get(id);
      if (old) {
        const column = columns.get(tile(old.left))!;
        const cell = column.get(tile(old.top))!;
        cell.delete(old);
        if (!cell.size) column.delete(tile(old.top));
        if (!column.size) columns.delete(tile(old.left));
        blocks.delete(id);
        changed.push(old);
      }
      if (!p) continue;
      const w = component.width ?? 190,
        h = component.height ?? 92;
      width = Math.max(width, w);
      height = Math.max(height, h);
      const block = {
        id,
        left: p.x,
        top: p.y,
        right: p.x + w,
        bottom: p.y + h,
      };
      const x = tile(p.x),
        y = tile(p.y);
      const column = columns.get(x) ?? new Map<number, Set<Block>>();
      const cell = column.get(y) ?? new Set<Block>();
      cell.add(block);
      column.set(y, cell);
      columns.set(x, column);
      blocks.set(id, block);
      if (previous) changed.push(block);
    }
  }

  function nearby(area: Box) {
    const x = tile(area.left - width),
      y = tile(area.top - height);
    const right = tile(area.right),
      bottom = tile(area.bottom);
    const result: Block[] = [];
    if (
      (right - x + 1) * (bottom - y + 1) > blocks.size ||
      !Number.isSafeInteger(right) ||
      !Number.isSafeInteger(bottom)
    ) {
      for (const block of blocks.values())
        if (overlaps(block, area)) result.push(block);
    } else {
      for (let i = x; i <= right; i++) {
        const column = columns.get(i);
        if (!column) continue;
        for (let j = y; j <= bottom; j++) {
          const cell = column.get(j);
          if (cell)
            for (const block of cell)
              if (overlaps(block, area)) result.push(block);
        }
      }
    }
    return result;
  }

  function route(index: number, points: Point[], net: ChipNet) {
    const area = extent(points);
    regions[index] = area;
    if (!nearby(area).some((box) => intersects(points, box))) return points;

    const source = net.source.componentId,
      target = net.target.componentId;
    const first = source === undefined ? undefined : blocks.get(source);
    const start = points[0],
      end = points.at(-1)!;
    if (start.x === end.x && start.y === end.y) return points;
    const fromX = start.y === points[1].y;
    const toX = end.y === points.at(-2)!.y;
    const gap = clearance(net.id);

    // Search locally first. Prefer routes inside the initial viewport when
    // there is a choice, but allow negative coordinates on the second pass.
    const local = expand(area, 128);
    if (area.left >= 0) local.left = Math.max(0, local.left);
    if (area.top >= 0) local.top = Math.max(0, local.top);
    for (const window of [local, unbounded]) {
      const region = expand(window, gap);
      regions[index] = region;
      const obstacles = nearby(region);
      // A narrow gap between adjacent blocks may need shorter leads.
      for (const padding of window === local ? [gap] : [gap, 3]) {
        const a =
          source === undefined ? start : lead(start, points[1], padding);
        const b =
          target === undefined ? end : lead(end, points.at(-2)!, padding);
        if (
          obstacles.some(
            (box) =>
              (box.id !== source && crosses(start, a, box)) ||
              (box.id !== target && crosses(end, b, box)),
          )
        )
          continue;
        const quick =
          first && bypass(a, b, first, fromX, obstacles, padding, window);
        const path =
          quick ??
          findPath(
            a,
            b,
            obstacles.map((box) => expand(box, padding)),
            window,
            fromX,
            toX,
          );
        if (path) return simplify([start, ...path, end]);
      }
    }
    // Overlapping blocks or a search over budget: keep the original wire.
    return points;
  }

  return {
    update,
    route,
    // Watch the entire area considered by the search. Removing an obstacle
    // off the final path can open a shorter route. Recheck all on bulk edits.
    dirty(index: number) {
      const region = regions[index];
      return (
        region &&
        (changed.length > 32 || changed.some((box) => overlaps(region, box)))
      );
    },
  };
}

function lead(point: Point, next: Point, length: number) {
  return {
    x: point.x + Math.sign(next.x - point.x) * length,
    y: point.y + Math.sign(next.y - point.y) * length,
  };
}

function expand(r: Box, padding: number) {
  return {
    left: r.left - padding,
    top: r.top - padding,
    right: r.right + padding,
    bottom: r.bottom + padding,
  };
}

function crosses(a: Point, b: Point, box: Box, padding = 0) {
  return (
    Math.min(a.x, b.x) < box.right + padding &&
    Math.max(a.x, b.x) > box.left - padding &&
    Math.min(a.y, b.y) < box.bottom + padding &&
    Math.max(a.y, b.y) > box.top - padding
  );
}

function intersects(points: Point[], box: Box) {
  for (let i = 1; i < points.length; i++)
    if (crosses(points[i - 1], points[i], box)) return true;
  return false;
}

function simplify(points: Point[]) {
  const result: Point[] = [];
  for (const p of points) {
    const a = result.at(-2),
      b = result.at(-1);
    if (b && b.x === p.x && b.y === p.y) continue;
    if (
      a &&
      b &&
      ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))
    )
      result.pop();
    result.push(p);
  }
  return result;
}

// Common layered layouts have a free channel just above or below the
// source row (beside the source column for vertical links).
function bypass(
  a: Point,
  b: Point,
  first: Box,
  horizontal: boolean,
  boxes: Box[],
  padding: number,
  area: Box,
) {
  if (a.x !== b.x && a.y !== b.y) {
    for (const turn of [
      { x: a.x, y: b.y },
      { x: b.x, y: a.y },
    ]) {
      if (
        !boxes.some(
          (box) =>
            crosses(a, turn, box, padding) || crosses(turn, b, box, padding),
        )
      )
        return [a, turn, b];
    }
  }
  const low = (horizontal ? first.top : first.left) - padding;
  const high = (horizontal ? first.bottom : first.right) + padding;
  const start = horizontal ? a.y : a.x,
    end = horizontal ? b.y : b.x;
  for (const t of start + end <= low + high ? [low, high] : [high, low]) {
    if (
      horizontal
        ? t < area.top || t > area.bottom
        : t < area.left || t > area.right
    )
      continue;
    // For offset terminals, only take this shortcut at minimum length.
    if (start !== end && (t < Math.min(start, end) || t > Math.max(start, end)))
      continue;
    const u = horizontal ? { x: a.x, y: t } : { x: t, y: a.y };
    const v = horizontal ? { x: b.x, y: t } : { x: t, y: b.y };
    if (
      !boxes.some(
        (box) =>
          crosses(a, u, box, padding) ||
          crosses(u, v, box, padding) ||
          crosses(v, b, box, padding),
      )
    )
      return [a, u, v, b];
  }
}

function findPath(
  a: Point,
  b: Point,
  boxes: Box[],
  area: Box,
  fromX: boolean,
  toX: boolean,
) {
  // A lead ending inside an expanded block has no traversable neighbor.
  if (boxes.some((box) => crosses(a, a, box) || crosses(b, b, box))) return;
  // Only obstacle edges and the two terminals can be useful turning lines.
  const xs = new Set([a.x, b.x]),
    ys = new Set([a.y, b.y]);
  for (const box of boxes) {
    if (box.left >= area.left && box.left <= area.right) xs.add(box.left);
    if (box.right >= area.left && box.right <= area.right) xs.add(box.right);
    if (box.top >= area.top && box.top <= area.bottom) ys.add(box.top);
    if (box.bottom >= area.top && box.bottom <= area.bottom) ys.add(box.bottom);
  }
  const size = xs.size * ys.size;
  if (size > maxGridPoints) return;
  const x = [...xs].sort((l, r) => l - r),
    y = [...ys].sort((l, r) => l - r);
  const w = x.length;
  const xi = new Map(x.map((v, i) => [v, i])),
    yi = new Map(y.map((v, i) => [v, i]));
  const start = yi.get(a.y)! * w + xi.get(a.x)!;
  const end = yi.get(b.y)! * w + xi.get(b.x)!;
  const point = (i: number) => ({ x: x[i % w], y: y[Math.floor(i / w)] });

  // Mark blocked horizontal and vertical edges once, rather than testing
  // every rectangle at every search step. Boundary runs are allowed.
  const right = new Uint8Array(size),
    down = new Uint8Array(size);
  for (const box of boxes) {
    const l = xi.get(box.left) ?? -1,
      r = xi.get(box.right) ?? w;
    const t = yi.get(box.top) ?? -1,
      bottom = yi.get(box.bottom) ?? y.length;
    for (let j = Math.max(t, 0); j < bottom; j++) {
      const row = j * w;
      if (j > t) right.fill(1, row + Math.max(l, 0), row + r);
      down.fill(1, row + l + 1, row + r);
    }
  }

  // A* on the compressed grid. Distinguish arrival directions so turning
  // carries a cost, even when two paths reach the same coordinate.
  const distances = new Float64Array(size * 2).fill(Infinity);
  const parents = new Int32Array(size * 2).fill(-1);
  const queue: { state: number; cost: number; estimate: number }[] = [];
  function push(state: number, cost: number, p: Point, parent: number) {
    if (cost >= distances[state]) return;
    distances[state] = cost;
    parents[state] = parent;
    const estimate = cost + Math.abs(p.x - b.x) + Math.abs(p.y - b.y);
    let lo = 0,
      hi = queue.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (queue[mid].estimate >= estimate) lo = mid + 1;
      else hi = mid;
    }
    queue.splice(lo, 0, { state, cost, estimate });
  }
  push(start * 2 + (fromX ? 0 : 1), 0, a, -1);
  while (queue.length) {
    const { state, cost } = queue.pop()!;
    if (cost !== distances[state]) continue;
    const index = state >> 1;
    if (index === end) {
      const result: Point[] = [];
      for (let i = state; i !== -1; i = parents[i]) result.push(point(i >> 1));
      return result.reverse();
    }
    const p = point(index);
    function visit(next: number, axis: number) {
      const q = point(next);
      const length = Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
      const total =
        cost +
        length +
        ((state & 1) === axis ? 0 : bendCost) +
        (next === end && (axis === 0) !== toX ? bendCost : 0);
      push(2 * next + axis, total, q, state);
    }
    if (index % w && !right[index - 1]) visit(index - 1, 0);
    if (index % w < w - 1 && !right[index]) visit(index + 1, 0);
    if (index >= w && !down[index - w]) visit(index - w, 1);
    if (index + w < size && !down[index]) visit(index + w, 1);
  }
}
