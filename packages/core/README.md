# @chipcanvas/core

Chip diagram models, validation, signal tracing and project data.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/core": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```ts
import { validateDiagram } from "@chipcanvas/core";
const diagram = { title: "SoC", components: [{ id: "cpu", label: "CPU", layer: 0 }], connections: [] };
console.log(validateDiagram(diagram));
```

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/core)

MIT
