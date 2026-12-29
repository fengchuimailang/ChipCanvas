# @chipcanvas/react

Interactive SVG chip diagrams, project editor and PPA dashboards for React.

To use the workspace source, run `pnpm install --frozen-lockfile` and `pnpm build` in the repository root. Add `"@chipcanvas/react": "workspace:*"` to the consuming app's dependencies and run `pnpm install`.

```tsx
import { DiagramEditor } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

const diagram = { title: "SoC", components: [], connections: [] };
export function App() {
  return <DiagramEditor diagram={diagram} autoSave storageKey="demo:soc" />;
}
```

Use React 18 or 19. Import the stylesheet once. With autoSave, use a unique storage key for each document. Drafts are stored in the browser. Export a file to move a drawing between devices.

[Quick start](https://fengchuimailang.github.io/ChipCanvas/#/start) · [API reference](https://fengchuimailang.github.io/ChipCanvas/#/api) · [Source](https://github.com/fengchuimailang/ChipCanvas/tree/main/packages/react)

MIT
