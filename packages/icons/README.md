# @chipcanvas/icons

Chip design SVG icon paths with optional React components.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/icons": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```ts
import { findIcon } from "@chipcanvas/icons";
console.log(findIcon("cpu")?.path);
```

The React entry point is `@chipcanvas/icons/react`. SVG paths use a 24 × 24 view box.

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/icons)

MIT
