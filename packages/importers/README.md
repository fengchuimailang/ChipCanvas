# @chipcanvas/importers

Convert pin CSV, CMSIS-SVD and Yosys JSON to ChipCanvas diagrams.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/importers": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```ts
import { importPinCsv } from "@chipcanvas/importers";
const { diagram, view, warnings } = importPinCsv("pin,label\n1,VIN\n2,GND");
console.log(diagram.ports, view.kind, warnings);
```

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/importers)

MIT
