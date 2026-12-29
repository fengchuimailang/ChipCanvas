# @chipcanvas/symbols

Circuit symbols with SVG paths and named electrical pins.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/symbols": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```ts
import { symbols } from "@chipcanvas/symbols";
console.log(symbols.and.path, symbols.and.pins.a);
```

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/symbols)

MIT
