# ChipCanvas

An open-source visualization library for chip design.

ChipCanvas is an early-stage, web-first project for rendering chip architecture diagrams. The first playground demonstrates a framework-independent diagram model, predictable initial placement, and an interactive SVG canvas with component dragging, pan, zoom, and layout reset.

## Development

Requirements: Node.js 20+ and pnpm 10+.

```sh
pnpm install
pnpm dev
```

The playground is available at `http://localhost:5173`.

```sh
pnpm dev:docs
```

The documentation site (quick start, API reference, and a live gallery of renderable diagram kinds) runs at `http://localhost:5173` and deploys to GitHub Pages at https://fengchuimailang.github.io/ChipCanvas/ on every push to `main`.

It includes a complex SoC architecture example with CPU and peripheral interconnects, memory interfaces, multiple controller families, dense external ports, color-coded functional domains, and explicit multi-segment routes. The PicoSoC example remains available from the example switcher.

```sh
pnpm test
pnpm typecheck
pnpm build
```

## Usage

```tsx
import { ChipCanvas, type ChipDiagram } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

const diagram: ChipDiagram = {
  title: "My Chip",
  components: [
    { id: "cpu", label: "CPU", layer: 0 },
    { id: "uart", label: "UART", layer: 1 },
  ],
  connections: [
    { id: "bus", source: "cpu", target: "uart", kind: "data", bus: true },
  ],
};

export default function App() {
  return <ChipCanvas diagram={diagram} />;
}
```

The packages are not published to npm yet; consume them through the pnpm workspace. The docs quick start covers installation, pinout diagrams, and layout persistence.

## Workspace

- `packages/core` contains the design model and layout geometry without a UI framework dependency.
- `packages/react` provides an interactive SVG canvas for React applications.
- `examples/playground` is the executable architecture diagram example.
- `docs` is the documentation site: quick start, API reference, and the live sample gallery.

The initial layout uses explicit semantic layers and ordering. Restoring layout is an explicit user action. A `ChipView` can persist component placements and explicit net routes independently from the design model. The React canvas also exposes component selection, net highlighting, alignment, and undo/redo for layout edits.

```ts
const view = {
  id: "architecture",
  kind: "architecture",
  placements: { cpu: { x: 220, y: 120 } },
  routes: {
    systemBus: [
      { x: 410, y: 166 },
      { x: 520, y: 166 },
      { x: 520, y: 90 },
    ],
  },
};
```

The legacy `connections` format remains supported. New designs can use `nets` with explicit component or port endpoint references and optional route points. A `route` is the full list of intermediate waypoints (a single point works): they are connected orthogonally in order and the path ends at the target endpoint; without a route the canvas draws a midpoint elbow.

Pinout (pin configuration) diagrams use the `package-2d` view kind: a group draws the package body and ports with a `pin` number render as numbered pin stubs on the body edge, with signal names outside.

```ts
const port = { id: "vos", label: "VOS", side: "left", pin: 8, position: { x: 270, y: 160 } };
```

Typical application circuits use the `application` view kind: `symbols` render resistor, capacitor, inductor, ground, terminal, and junction glyphs (with rotation), IC blocks print pin names inside their edges via `pins`, and net endpoints accept `{ componentId, pin }` or `{ symbolId }`.

## Diagram kinds

The gallery in `docs` ships a live sample for every supported kind:

| Kind | Renders | Key model fields |
| --- | --- | --- |
| `architecture` | Block diagrams with buses and ports | `components`, `nets`, `groups`, `ports` |
| `clock-domain` | Clock trees and colored clock domains | `nets` (`kind: "clock"`), `mux`/`divider` symbols, tinted `groups` |
| `power-domain` | Power trees and colored power domains | `nets` (`kind: "power"`), regulator blocks, `junction` symbols |
| `package-2d` | Pin configuration / pinout diagrams | `ports` with `pin` numbers |
| `ball-map` | BGA ball maps (bottom view) | `ballMaps` with `rows`/`columns`/`balls`, pin-1 marker |
| `floorplan` | Nested die floorplans with area labels | `groups` with `parentId`, multi-line `label`, `labelSize` |
| `memory-map` | Register bit-field rows | `registers` with `bits` (`from`/`to` MSB/LSB) |
| `timing` | Waveform diagrams | `timing` with `signals`/`transitions`, `markers`, time axis |
| `fsm` | State machines with labeled arcs | `components` (`shape: "state"`, `initial`), `nets` (`curve: true`, self-loops) |
| `stack-3d` | 2.5D/3D stack side views | `stacks` with `layers` and `tsvs` |
| `application` | Typical application circuits | `symbols`, component `pins`, pin-level net endpoints |

All kinds stay declarative and 2D-first: no autorouting, ERC, SPICE, or schematic editing.

## Status

This project is an early prototype. The current release direction focuses on 2D architecture visualization. Three-dimensional rendering and external layout engines remain future extensions.
