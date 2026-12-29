# @chipcanvas/ppa

Chip power, frequency and area aggregation, Pareto analysis and design comparisons.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/ppa": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```ts
import { importPpaCsv, filterDesigns, paretoFront, compareModuleCoverage } from "@chipcanvas/ppa";
export function analyze(csv: string) {
  const { versions } = importPpaCsv(csv);
  const changes = compareModuleCoverage(versions);
  return { changes, frontier: paretoFront(filterDesigns(versions, { minFmaxMHz: 1200 })) };
}
```

Use one disjoint module per version per row, with matching test conditions. Check changes in module coverage before comparing versions. Power uses mW, area uses mm² and frequency uses MHz.

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/ppa)

MIT
