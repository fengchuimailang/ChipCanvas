import { viewComponents } from "./layout.js";
import { normalizeNets } from "@chipcanvas/core";
import type {
  ChipDiagram,
  ChipView,
  LayoutOptions,
  Point,
} from "@chipcanvas/core";

/** Repack movable blocks by connectivity. Explicitly opt in to replace manual coordinates. */
export function autoLayout(
  diagram: ChipDiagram,
  options: LayoutOptions = {},
  view?: ChipView,
): Record<string, Point> {
  const components = viewComponents(diagram, view);
  const nodes = components.map((component) => ({
    component,
    rank: 0,
    indegree: 0,
    out: new Set<string>(),
    parents: new Set<string>(),
    done: false,
  }));
  const index = new Map(nodes.map((node) => [node.component.id, node]));
  for (const net of normalizeNets(diagram)) {
    const from = net.source.componentId,
      to = net.target.componentId;
    if (from === undefined || to === undefined || from === to) continue;
    const a = index.get(from),
      b = index.get(to);
    if (!a || !b || a.out.has(to)) continue;
    a.out.add(to);
    b.parents.add(from);
    b.indegree++;
  }
  // Break feedback loops in input order when the ready queue is exhausted.
  const queue = nodes.filter((node) => !node.indegree);
  const levels = new Map<number, typeof nodes>();
  let start = 0;
  for (let i = 0; i < nodes.length; i++) {
    if (i === queue.length) {
      while (nodes[start].done) start++;
      queue.push(nodes[start]);
    }
    const node = queue[i];
    node.done = true;
    const level = levels.get(node.rank) ?? [];
    level.push(node);
    levels.set(node.rank, level);
    for (const id of node.out) {
      const child = index.get(id)!;
      if (child.done) continue;
      child.rank = Math.max(child.rank, node.rank + 1);
      if (!--child.indegree) queue.push(child);
    }
  }
  const down = options.direction === "down";
  const padding = options.padding ?? 48;
  const gap = options.componentGap ?? 42;
  const rect = (node: (typeof nodes)[number]) => ({
    width: node.component.width ?? 190,
    height: node.component.height ?? 92,
  });
  const positions: Record<string, Point> = {};
  const fixed = nodes
    .flatMap((node) => {
      const id = node.component.id;
      const p = view?.placements[id];
      if (!p?.locked) return [];
      positions[id] = { x: p.x, y: p.y };
      return [{ ...positions[id], ...rect(node) }];
    })
    .sort((a, b) => (down ? a.x - b.x : a.y - b.y));
  let main = padding;
  for (const [, level] of [...levels].sort(([a], [b]) => a - b)) {
    // Order each level by the average cross-axis position of already placed parents.
    const ordered = level
      .map((node) => {
        let sum = 0,
          count = 0;
        for (const parent of node.parents) {
          const point = positions[parent];
          if (point) {
            sum += down ? point.x : point.y;
            count++;
          }
        }
        return { node, key: count ? sum / count : 0 };
      })
      .sort(
        (a, b) =>
          a.key - b.key ||
          (a.node.component.order ?? 0) - (b.node.component.order ?? 0),
      );
    let cross = padding,
      maxSize = 0;
    for (const { node } of ordered) {
      const id = node.component.id;
      const { width, height } = rect(node);
      maxSize = Math.max(maxSize, down ? height : width);
      if (view?.placements[id]?.locked) continue;
      for (const obstacle of fixed) {
        const x = down ? cross : main,
          y = down ? main : cross;
        if (
          x < obstacle.x + obstacle.width + gap &&
          x + width + gap > obstacle.x &&
          y < obstacle.y + obstacle.height + gap &&
          y + height + gap > obstacle.y
        )
          cross =
            (down
              ? obstacle.x + obstacle.width
              : obstacle.y + obstacle.height) + gap;
      }
      positions[id] = down ? { x: cross, y: main } : { x: main, y: cross };
      cross += (down ? width : height) + gap;
    }
    main += maxSize + (options.layerGap ?? 110);
  }
  return positions;
}
