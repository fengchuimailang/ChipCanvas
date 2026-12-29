# @chipcanvas/core

Framework-independent chip diagram models, layout and SVG geometry.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/core": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```ts
import { layoutDiagram, validateDiagram } from "@chipcanvas/core";
const diagram = { title: "SoC", components: [{ id: "cpu", label: "CPU", layer: 0 }], connections: [] };
console.log(validateDiagram(diagram), layoutDiagram(diagram).positions.cpu);
```

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/core)

MIT
