import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import {
  layoutDiagram,
  netGeometries,
  createNetGeometryResolver,
} from "../packages/layout/dist/index.js";

function median(run) {
  const times = [];
  for (let i = 0; i < 13; i++) {
    const start = performance.now();
    run(i);
    if (i >= 2) times.push(performance.now() - start);
  }
  return times.sort((a, b) => a - b)[5].toFixed(2);
}
for (const [count, edges] of [
  [100, 200],
  [1000, 3000],
  [10000, 30000],
]) {
  const diagram = {
    title: "Synthetic graph",
    connections: [],
    components: Array.from({ length: count }, (_, i) => ({
      id: "c" + i,
      label: String(i),
      layer: i % 100,
    })),
    nets: Array.from({ length: edges }, (_, i) => ({
      id: "n" + i,
      source: { componentId: "c" + (i % count) },
      target: {
        componentId: "c" + ((i + 1 + Math.floor(i / count) * 11) % count),
      },
    })),
  };
  const { positions } = layoutDiagram(diagram);
  const frames = Array.from({ length: 13 }, (_, i) => ({
    ...positions,
    c0: { x: 100 + i, y: 40 },
  }));
  const resolve = createNetGeometryResolver(diagram);
  const before = resolve(positions);
  const moved = resolve(frames[0]);
  const changed = moved.filter((net, i) => net !== before[i]).length;
  assert.equal(changed, (2 * edges) / count);
  assert.equal(moved.length, edges);
  const full = median((i) => netGeometries(diagram, frames[i]));
  const incremental = median((i) => resolve(frames[i]));
  console.log(
    `${count} blocks / ${edges} wires   full ${full} ms   incremental ${incremental} ms   changed ${changed}`,
  );
}
