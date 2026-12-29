# @chipcanvas/themes

Color palettes for ChipCanvas diagrams.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/themes": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```ts
import { themes } from "@chipcanvas/themes";
console.log(themes.blueprint.paper, themes.jade.ink);
```

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/themes)

MIT
