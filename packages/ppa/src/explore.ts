import type { PpaVersion } from "./index.js";
import { changePercent } from "./charts.js";

export type PpaMetric = "powerMw" | "fmaxMHz" | "areaMm2";
export type PpaObjectives =
  | "power-frequency"
  | "area-frequency"
  | "area-power"
  | "ppa";

export type PpaConstraints = {
  maxPowerMw?: number;
  minFmaxMHz?: number;
  maxAreaMm2?: number;
  parameters?: Record<string, string>;
};

// Ignore accumulation noise such as 0.1 + 0.2 vs 0.3. Keep raw measurements for display.
function canonical(n: number) {
  return Number(n.toPrecision(14));
}

export function filterDesigns(
  runs: readonly PpaVersion[],
  constraints: PpaConstraints = {},
) {
  const { maxPowerMw, maxAreaMm2, minFmaxMHz } = constraints;
  for (const bound of [maxPowerMw, maxAreaMm2, minFmaxMHz]) {
    if (bound !== undefined && (!Number.isFinite(bound) || bound < 0))
      throw new Error("设计约束必须是非负有限值");
  }
  const filters = Object.entries(constraints.parameters ?? {});
  return runs.filter(
    (run) =>
      (maxPowerMw === undefined ||
        canonical(run.powerMw) <= canonical(maxPowerMw)) &&
      (maxAreaMm2 === undefined ||
        canonical(run.areaMm2) <= canonical(maxAreaMm2)) &&
      (minFmaxMHz === undefined ||
        canonical(run.fmaxMHz) >= canonical(minFmaxMHz)) &&
      filters.every(([key, value]) => run.parameters?.[key] === value),
  );
}

/**
 * Minimize power and area, maximize Fmax. A dominating point must improve
 * at least one active objective. Keep all tied optima in original input order.
 */
export function paretoFront(
  runs: readonly PpaVersion[],
  objectives: PpaObjectives = "ppa",
) {
  // Sort by cost, converting maximization to minimization. An inactive
  // coordinate is constant and cannot break ties.
  const points = runs
    .map((run, index) => ({
      index,
      x: objectives === "area-frequency" ? 0 : canonical(run.powerMw),
      y: objectives === "power-frequency" ? 0 : canonical(run.areaMm2),
      z: objectives === "area-power" ? 0 : -canonical(run.fmaxMHz),
    }))
    .sort((a, b) => a.x - b.x || a.y - b.y || a.z - b.z);
  // Prefix-min Fenwick tree over compressed area ranks. All previously
  // processed points have x <= current x. Query all y <= current y in O(log n).
  const ranks = new Map(
    [...new Set(points.map((p) => p.y))]
      .sort((a, b) => a - b)
      .map((y, i) => [y, i + 1]),
  );
  const best = new Float64Array(ranks.size + 1).fill(Infinity);
  const frontier = new Set<number>();
  for (let start = 0; start < points.length; ) {
    const { x, y, z } = points[start];
    const rank = ranks.get(y)!;
    let minZ = Infinity;
    for (let j = rank; j > 0; j -= j & -j) minZ = Math.min(minZ, best[j]);
    // Query before inserting the whole tie group so exact peers never dominate.
    do {
      if (minZ > z) frontier.add(points[start].index);
      start++;
    } while (
      start < points.length &&
      points[start].x === x &&
      points[start].y === y &&
      points[start].z === z
    );
    for (let j = rank; j < best.length; j += j & -j)
      best[j] = Math.min(best[j], z);
  }
  return runs.filter((_, i) => frontier.has(i));
}

export function compareDesigns(
  runs: readonly PpaVersion[],
  baseline: PpaVersion,
) {
  return runs.map((run) => {
    function compare(key: PpaMetric | "dynamicMw" | "leakageMw") {
      const value = run[key],
        reference = baseline[key];
      const delta =
        canonical(value) === canonical(reference) ? 0 : value - reference;
      return {
        value,
        delta,
        percent: changePercent(delta === 0 ? reference : value, reference),
        improved:
          delta === 0 ? undefined : key === "fmaxMHz" ? delta > 0 : delta < 0,
      };
    }
    return {
      run,
      powerMw: compare("powerMw"),
      areaMm2: compare("areaMm2"),
      fmaxMHz: compare("fmaxMHz"),
      dynamicMw: compare("dynamicMw"),
      leakageMw: compare("leakageMw"),
    };
  });
}

/** Compare names, not just counts. Distinct designs can legitimately partition a module differently. */
export function compareModuleCoverage(runs: readonly PpaVersion[]) {
  const [reference, ...others] = runs;
  if (!reference) return [];
  const names = new Set(reference.modules.map((m) => m.module));
  return others.flatMap((run) => {
    const current = new Set(run.modules.map((m) => m.module));
    const missing = [...names].filter((name) => !current.has(name));
    const added = [...current].filter((name) => !names.has(name));
    return missing.length || added.length
      ? [{ version: run.version, reference: reference.version, missing, added }]
      : [];
  });
}
