# ChipCanvas

An open-source visualization library for chip design.

Draw an SoC in the [editor](https://fengchuimailang.github.io/ChipCanvas/#/editor), inspect 42 examples in the [gallery](https://fengchuimailang.github.io/ChipCanvas/#/gallery), or explore measured power, frequency and area in a Pareto plot. ChipCanvas combines framework-independent TypeScript packages with React components and an interactive SVG canvas.

For this checkout, run `pnpm install --frozen-lockfile` and `pnpm dev:docs`. Open the printed URL and choose **编辑器** for local projects or **PPA 分析** for data exploration. The site uses local browser storage for editor drafts. Export a project file before clearing site data or moving to another device.

## Use with an Agent

[Connect ChipCanvas MCP](https://fengchuimailang.github.io/ChipCanvas/#/mcp) with Node.js 22 or later. The [standalone server](https://github.com/fengchuimailang/ChipCanvas/releases/download/v1.4.0/chipcanvas-mcp-standalone-1.4.0.tgz) includes the browser editor and PPA explorer.

> 用 ChipCanvas MCP 画一个包含 CPU、SRAM 和 UART 的 SoC，自动布局并给我可编辑的链接。

## Development

The tested development environment uses Node.js 22 and pnpm 10.28.2.

```sh
pnpm install
pnpm dev
pnpm dev:studio # standalone editor
```

The playground is available at `http://localhost:5173`. All three development servers load the workspace sources directly, so they work before the first build. If multiple servers run together, use the URL printed by Vite.

```sh
pnpm dev:docs
```

The documentation site (quick start, API reference, and a live gallery of renderable diagram kinds) runs at `http://localhost:5173` and deploys to GitHub Pages at https://fengchuimailang.github.io/ChipCanvas/ on every push to `main`.

It includes a complex SoC architecture example with CPU and peripheral interconnects, memory interfaces, multiple controller families, dense external ports, color-coded functional domains, and explicit multi-segment routes. The PicoSoC example remains available from the example switcher.

```sh
pnpm test
pnpm typecheck
pnpm test:pack
pnpm exec playwright install chromium
pnpm test:e2e
pnpm exec playwright install firefox webkit
pnpm test:compat
```

`pnpm test` runs unit tests for Core, PPA, importers, icons, symbols and MCP. `pnpm typecheck` builds all packages and apps once before checking types, including the tests. Use `pnpm build` for a production build alone. Run `pnpm test:pack` after building to check all package tarballs in a temporary consumer project.

The Playwright suite starts the dev servers on ports 4181, 4182 and 4183. It checks interaction, downloads and all 42 Gallery screenshots in Chromium. After an intentional rendering change, review the visual differences before updating the affected baseline with `pnpm exec playwright test gallery -g tps62840 --update-snapshots=all` (replace the sample ID as needed).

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

For React 18 or 19, download the [v1.4.0 package bundle](https://github.com/fengchuimailang/ChipCanvas/releases/download/v1.4.0/ChipCanvas-1.4.0.zip) from [GitHub Releases](https://github.com/fengchuimailang/ChipCanvas/releases/tag/v1.4.0). Extract it into your app directory and install the local packages together. Keep the tarballs alongside your lockfile when sharing the project.

```sh
npm install ./ChipCanvas-1.4.0/packages/*.tgz
```

The current checkout contains the 2.0 development packages. Build them with `pnpm build`. In a workspace app's package.json add `"@chipcanvas/react": "workspace:*"` to dependencies and run `pnpm install` at the repository root. Use React 18 or 19. The CSS import is required. For a standalone project, package the libraries and install the local tarballs together.

```sh
# From the repository root, after building
mkdir -p artifacts
for name in core primitives layout diagrams canvas editor exporters document icons importers ppa react symbols themes; do
  pnpm --dir "packages/$name" pack --pack-destination "$PWD/artifacts"
done
# In a separate React project, point to the directory above
npm install /path/to/ChipCanvas/artifacts/chipcanvas-*-2.0.0-alpha.0.tgz
```

## PPA dashboard

Run `pnpm dev:docs` and open `/#/ppa`. The demo has seven synthetic design
revisions. Select a revision or click a trend point to see totals, changes
from the previous revision, and module shares. Select an area tile or a power
bar to inspect that module's dynamic and leakage power. The three summary
cards always refer to the whole design.

```tsx
import { importPpaCsv } from "@chipcanvas/ppa";
import { PpaDashboard } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

export function Analysis({ csv }: { csv: string }) {
  return <PpaDashboard report={importPpaCsv(csv)} />;
}
```

Download a CSV or JSON example from the dashboard. Use a CSV header or a JSON
array of objects with the same fields. Each row represents one disjoint module
in one revision. Exclude subtotal rows and keep coverage consistent across
revisions. The dashboard sums supplied module values and uses reported Fmax
as its performance metric. It does not simulate hardware.

```csv
design,process,pvt,stage,workload,targetMHz,version,fmaxMHz,module,dynamicMw,leakageMw,areaMm2
Orion,28 nm,TT/0.9V/25C,route,benchmark,1200,v1,1230,CPU,43,10,0.29
Orion,28 nm,TT/0.9V/25C,route,benchmark,1200,v2,1280,CPU,38,9,0.28
```

Use `createPpaReport(rows)`, `importPpaJson(text)` or `importPpaCsv(text)`.
The first six fields must match across rows, and each revision needs a single
Fmax. The first occurrence of each version determines the trend order. Alternate
field names `targetGHz`, `fmaxGHz`, `dynamicUw`, `leakageUw` and `areaUm2`
convert to MHz, mW and mm². Omit the corresponding default field when using
an alternate. Files are parsed locally. A failed import keeps the current chart.

### Design space exploration

Open `/#/ppa/explore` or render `<PpaExplorer report={report} />` from
`@chipcanvas/react` with the same stylesheet as the dashboard. Each distinct
`version` is one measured candidate. To filter by design choices, add flat
CSV columns or JSON keys such as `param.Pipeline` and `param.Cache`. Repeat the
same choices on every module row of a version. Values are stored as trimmed
strings. The original format still works without parameters.

```ts
import { filterDesigns, paretoFront, compareDesigns } from "@chipcanvas/ppa";

const feasible = filterDesigns(report.versions, {
  maxPowerMw: 95, minFmaxMHz: 1200, maxAreaMm2: 1.2,
  parameters: { Pipeline: "4" },
});
const frontier = paretoFront(feasible, "ppa");
const comparisons = compareDesigns(frontier, report.versions[0]);
```

The explorer starts with power versus frequency. Select `power-frequency`,
`area-frequency` or `area-power` to evaluate only the plotted metrics.
Joint mode (`ppa`, the API default) minimizes power and area and maximizes
Fmax together. It marks the frontier without drawing a line because points
can overlap or appear dominated in projection. A candidate leaves the
frontier only if another feasible design matches or improves every active
metric and improves at least one. Tied optima remain visible in the table.

Pin up to four designs and select a baseline. Deltas are candidate minus
baseline. Percentages are unavailable for a zero baseline. Changing filters
recomputes the frontier and flags pinned designs outside the constraints.
Use `onInspect` to open a selected run in `PpaDashboard` with its
`defaultVersion` set to `run.version`.

## Workspace

- `packages/ppa` validates PPA data, aggregates revisions and computes treemap geometry.
- `apps/studio`, `apps/playground` and `apps/docs` host the standalone editor, demos and site.
- `packages/core` owns design data, validation and project merging.
- `packages/layout` computes placement, geometry and wire routing.
- `packages/primitives` defines marks, selectable objects and bounds.
- `packages/diagrams` registers view types and their renderers by family.
- `packages/canvas` handles SVG interaction, selection and viewport transforms.
- `packages/editor` shares editing commands and history between React and MCP.
- `packages/exporters` writes SVG and browser raster output.
- `packages/document` adds optional figure numbering and archive export.
- `packages/icons` provides 100 chip icon paths and optional React components.
- `packages/symbols` provides circuit glyphs and named pin geometry.
- `packages/themes` exports the blueprint, jade and graphite palettes.
- `packages/importers` converts local CSV, SVD and Yosys JSON data to diagrams.
- `packages/react` provides an interactive SVG canvas for React applications.
- `packages/mcp` provides a local stdio MCP server for importing and inspecting
  designs from AI clients without writing source files.
- `apps/playground` is the executable architecture diagram example.
- `docs` is the documentation site: quick start, API reference, and the live sample gallery.

### Icons, themes and symbols

Open `#/icons` in the docs to search the 12 icon families, download an SVG, or assign an icon to a block. Playground also offers these controls. Appearance previews are local to the current design. To keep them, store `icon` in the component data and pass the desired theme and display mode to the canvas.

```tsx
import { Cpu } from "@chipcanvas/icons/react";
import { ChipCanvas, type ChipDiagram } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

const diagram: ChipDiagram = {
  title: "Control",
  components: [{ id: "core", label: "CPU", layer: 0, icon: "cpu", iconPosition: "left" }],
  connections: [],
};

export function Preview() {
  return <>
    <Cpu size={24} color="#2563eb" />
    <ChipCanvas diagram={diagram} theme="jade" renderMode="icon-text" />
  </>;
}
```

The four modes are `text`, `icon`, `icon-text` and `detailed`. A component can override the canvas mode. Unknown names fall back to text. Custom icons accept an object containing a single SVG `path` string in a 24 × 24 coordinate system. Use `iconPosition: "top"` for stacked content. The theme controls the paper, block fill, strokes, text and accents. Data palettes and group colors remain independent. Toolbar exports use the current SVG dimensions. Pass `exportOptions={{ scale: 3, background: "#101827" }}` to change PNG resolution and the paper color, or use `background: null` for a transparent PNG.

Circuit symbols carry electrical connection points. For instance, a gate-level wire can use `source: { symbolId: "and0", pin: "y" }` and `target: { symbolId: "reg0", pin: "d" }`. Inspect the local pins via `symbols.and.pins` from `@chipcanvas/symbols`, or call `symbolPin(instance, name)` to resolve a position after local reflection and clockwise rotation. Omitting the pin preserves the center connection. Component endpoints also support a `side` in place of a pin.

### Editing a view

Wheel zoom follows the cursor. Click a component or use Enter or Space while it has focus. Hold Shift to toggle individual items. Click the background to clear the selection. Undo and redo shortcuts apply to the focused canvas, with up to 100 edits per history. Reset restores the original layout and clears history, including when the host feeds `onViewChange` back into `view`.

Shift-drag the background to select intersecting blocks. Drag any selected block to move the selection together. Enable grid snapping for 10-unit increments on the dragged block, or hold Alt to bypass the grid. Fit View centers rendered content with padding. The optional minimap supports clicking and dragging to navigate.

The Auto Layout button calls `autoLayout(diagram, options?, view?)` and applies the returned positions as one undoable edit. It infers layers from directed component connections, breaks feedback loops in input order, and avoids locked blocks. It leaves groups, symbols, external ports and explicit route points in place. For a mixed diagram with handcrafted wiring, review the result before saving.

A placement can override `width` and `height`. Set `locked: true` to keep a component selectable while excluding it from dragging and alignment. Set `visible: false` to omit it from layout and hide its incident wires. Saving a view preserves these flags.

The initial layout uses explicit semantic layers and ordering. Restoring layout is an explicit user action. A `ChipView` can persist component placements and explicit net routes independently from the design model. The React canvas also exposes component selection, net highlighting, alignment, and undo/redo for layout edits.

### Optional legends

Any view can carry multiple legends. In the editor, open **图例设置** to add one or choose **按组件颜色生成** to group unassigned components by explicit fill. Edit the labels, drag the title to reposition the legend, or select a component and use **关联图例** to change its category. Try the [TMS570 example](packages/diagrams/src/templates/tms570.ts) in the Gallery or create a project from the TMS570 template.

```ts
import type { ChipView } from "@chipcanvas/react";

const view: ChipView = {
  id: "power",
  kind: "architecture",
  placements: {},
  legends: [{
    id: "domains",
    type: "categorical",
    title: "Power domains",
    position: { x: 48, y: 300 },
    columns: 2,
    items: [
      { label: "Core", color: "#ffed44", componentIds: ["cpu"] },
      { label: "I/O", color: "#3cbbea", componentIds: ["uart"] },
    ],
  }],
};
```

Each component can belong to one categorical swatch per view. Its color follows the swatch across theme changes. Click a bound item or press Enter to highlight its components. Set `visible: false` on a legend to hide it while keeping the color assignments. The toolbar's **图例** button temporarily hides all legends. Visible legends are included in SVG and PNG exports. In a controlled canvas, persist the updated view from `onViewChange` to enable dragging.

| Legend type | Item options in addition to label and color |
| --- | --- |
| `categorical` | Optional `componentIds` bind the swatch to components |
| `line` | `line` accepts `solid`, `dashed`, `bus`, `arrow` or `both` |
| `symbol` | `symbol` accepts `dot`, `ring`, `diamond` or `cross` |
| `gradient` | Ordered items form equally spaced color stops |

### Editing a diagram

`DiagramEditor` adds an editor toolbar and a property panel on top of `ChipCanvas`.
Select a component to edit its label, description, color or icon. Select the link
tool and click two components to create a directed connection. Clicking a wire
opens its properties so its label, type, bus style and arrow can be changed or
the wire can be deleted. Component, wire and layout edits share the editor undo
stack with Ctrl or Command plus Z and the matching redo shortcut.

```tsx
import { DiagramEditor, type ChipDiagram } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

export function Editor({ diagram }: { diagram: ChipDiagram }) {
  return (
    <DiagramEditor
      diagram={diagram}
      storageKey="my-chip-project"
      autoSave
    />
  );
}
```

The editor toolbar can save and restore a project in local storage and export or
import a `.chipcanvas.json` project file. Applications that need server
persistence can store the `onDiagramChange` and `onViewChange` values in their
own project service.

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

The legacy `connections` format remains supported. New designs can use `nets` with explicit component or port endpoint references and optional route points. A `route` lists intermediate waypoints. Even a single point works. Orthogonal wires visit each waypoint in order before reaching the target.

Architecture links attach to facing block edges. Explicit pins and sides take precedence. A directed bus uses the same arrowhead size as a signal, including when selected. Set `arrow: false` to hide arrowheads, or `arrow: "both"` for bidirectional arrows and tracing.

For dense interfaces, `portBank(componentId, side, start, pitch, signals)` from `@chipcanvas/core` returns compact ports and matching nets. Each signal provides an ID, label and direction (`in`, `out` or `inout`). Place the start point outside the block. Top and bottom labels rotate vertically. The helper `busBranches(busId, source, trunk, taps)` returns nets that share the trunk waypoints and highlight together. Each tap specifies its own `id`, `target` endpoint and branch point `at`.

In the default and `architecture` views, automatic orthogonal wires keep their original path when it is clear. When the path crosses a visible component, the router tries to go around its bounding rectangle. Moving a block can reroute nearby wires even when neither endpoint moves. Explicit waypoints and curves retain their existing behavior. If space or the search budget runs out, the original path is kept. Wires can still cross other wires and labels. See the [OpenTitan routing comparison](docs/real-data-validation.md#架构图).

Pinout (pin configuration) diagrams use the `package-2d` view kind: a group draws the package body and ports with a `pin` number render as numbered pin stubs on the body edge, with signal names outside.

```ts
const port = { id: "vos", label: "VOS", side: "left", pin: 8, position: { x: 270, y: 160 } };
```

Typical application circuits use the `application` view kind: `symbols` render resistor, capacitor, inductor, ground, terminal, and junction glyphs (with rotation), IC blocks print pin names inside their edges via `pins`, and net endpoints accept `{ componentId, pin }` or `{ symbolId }`.

### Validating and inspecting wires

```ts
import { validateDiagram } from "@chipcanvas/core";
import { layoutDiagram, netGeometries } from "@chipcanvas/layout";

const issues = validateDiagram(diagram);
const { positions } = layoutDiagram(diagram, {}, view);
const wires = netGeometries(diagram, positions, view);
```

`validateDiagram` reports duplicate IDs within collections, missing parents, cycles in groups or modules, invalid endpoints and unknown pin names. Each issue has a `code`, `path` and `id`. Validation is optional. Rendering skips wires with invalid endpoints, including misspelled pins. Named pins work on both ends. `netGeometries` returns each visible wire's `net`, SVG `path` and `labelPoint`.

## Navigating large diagrams

- Search visible components by ID or label. Press Enter repeatedly to cycle through matches. The viewport centers and selects each match without moving it.
- In the hierarchy menu, collapse a module to replace its visible members with a locked summary block. Internal wires disappear and external wires connect to the summary. Expanding restores the original coordinates, pins and routes. Nested floorplan groups can hide their child groups. Folding is local to the canvas. Reset expands all groups.
- Select a component, a set of components, or a wire and toggle upstream or downstream tracing. The trace follows the directed edges of the visible graph, including feedback loops. This is structural reachability at component level. It cannot determine which inputs drive a particular output inside an opaque component.
- In Core, use `traceSignals(nets, seeds, direction)` with endpoint objects as seeds and `"upstream"` or `"downstream"` as direction. `projectHierarchy(diagram, positions, view, { modules, groups })` accepts sets of IDs and returns a projected diagram, positions and view.

### Measuring performance

Run `pnpm benchmark` for synthetic diagrams with 100, 1,000 and 10,000 blocks. It measures median layout geometry time over 11 samples after two warmups, moving one component per sample. It excludes React and browser painting. The Chromium tests separately exercise a 1,000-block, 3,000-wire SVG. The SVG renderer still mounts the full scene, so browser capacity depends on the drawing and device.

For repeated updates, create a resolver with `createNetGeometryResolver(diagram, view)`, then call it with each new position table. Keep the diagram, view and point objects immutable. Replace only moved points. Create a new resolver when the diagram or view changes. The canvas coalesces drag previews to animation frames and records only edited coordinates in history.

## SVD illustration projects (2.0 preview)

Build the workspace and run `pnpm dev:docs`. In the editor, choose **SVD 示例** for a synthetic GPIO, UART and timer device. Use **打开 SVD / 插图项目** to open an SVD or exported project. The Playground also accepts an optional peripheral name.

1. Browse the memory map, peripheral register tables and individual bit fields. Inferred address ranges cover only known registers. A compressed gap makes no claim about the hardware in that interval.
2. Choose English or Chinese titles and captions, print width, color and access key. Update the register description or reorder figures. The browser keeps the latest edited illustration draft in IndexedDB.
3. Reimport [atlas-b.svd](examples/svd/atlas-b.svd) over [atlas.svd](examples/svd/atlas.svd) to preview changes. Confirm the GPIO.DATA rename, choose how to handle UART.TX and apply the merge as one undoable edit.
4. Export the ZIP for SVG sheets, optional PNGs, a Markdown index, a manifest, validation diagnostics and editable JSON. The JSON includes the original XML and the last import baseline. Review it before sharing.

```tsx
import { importSvd } from "@chipcanvas/importers";
import { ProjectEditor } from "@chipcanvas/react";
import { publication, exportDocument } from "@chipcanvas/document";

const { project } = importSvd(xmlText);
const book = publication(project);
const { pages } = book.render(book.index[0].id);
const zip = await exportDocument(project);
const editor = <ProjectEditor project={project} draftKey="atlas" />;
```

## Importing design data

In the Playground, choose a local file. An optional module or peripheral name restricts a JSON or SVD import. Parsing stays in the browser. CSV and Yosys importers return `{ diagram, view, warnings }`. Pass both `diagram` and `view` to the canvas and display warnings to the user. Invalid files throw an error.

```ts
import { importPinCsv, importSvd, importYosys } from "@chipcanvas/importers";

const pins = importPinCsv("pin,label,side,kind,direction,functions\n1,VIN,left,power,inout,VIN;ADC\n2,VOUT,right,signal,out,UART_TX");
const bga = importPinCsv("row,col,label,kind\nA,1,GND,ground\nA,2,D0,signal");
const { project, warnings } = importSvd(xmlText, { peripheralName: "TIM1" });
const architecture = importYosys(jsonText, "top");
```

- **CSV** accepts UTF-8 with a header. Use positive pin numbers and optional left, bottom, right or top sides. Package rows also accept `kind` (`signal`, `power`, `ground` or `nc`), `direction` (`in`, `out` or `inout`) and `functions`, separated by semicolons or pipes. Without sides the pins run down the left and up the right. BGA rows follow file order, columns sort numerically and kinds are signal, power, ground or nc. Include all row and column labels that should appear.
- **CMSIS-SVD** supports peripheral aliases, numeric register and cluster arrays, absolute addresses, and fields using bitRange, lsb/msb or bitOffset/bitWidth. Register and cluster `derivedFrom` definitions are expanded, and access plus modified-write metadata is retained on the register and field model. Unused bits are filled with Reserved. For large devices select a peripheral.
- **Yosys JSON** accepts `write_json` text or a parsed object. The selected module defaults to the top attribute or first module. The default view keeps instances as blocks. Pass `"rtl"` or `"gate-level"` as the third argument to `importYosys` to substitute recognized gates, arithmetic operators, multiplexers and positive-edge flip-flops. Unsupported instances keep their original pins. Shared bit IDs establish fan-out, endpoints group bus bits, and constants appear as sources. Unknown directions and undriven bits produce warnings. This view does not simulate logic or expand nested instances.

### MCP server

Run `pnpm test:mcp` to build and exercise the local MCP server. A client can
start it with `node packages/mcp/dist/index.js`. See the [MCP setup guide](packages/mcp/README.md). The server keeps up to eight designs in
memory per process. Use the 17 tools for creation, revisioned edits, undo/redo,
browser sync, PPA exploration and comparison, import, inspection, search, structural trace,
validation, layout preview, SVG rendering and JSON/SVG export tools. Supported
inputs are ChipCanvas JSON, pin CSV, CMSIS-SVD, Yosys JSON, Verilog and SPICE.
Verilog uses the local `CHIPCANVAS_YOSYS` executable and SPICE can optionally
request a structural-only `CHIPCANVAS_NGSPICE` syntax check. The MCP server does
not simulate, synthesize, run timing analysis or perform electrical-rule checks.
Source paths are restricted to `CHIPCANVAS_MCP_ROOT`.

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
| `memory-map` | Address ranges | `regions` with inclusive start and end addresses |
| `register-map` | Offset-sorted register table | `registers` selected by peripheral |
| `register-fields` | Register bit-field rows | `registers` with `bits` (`from`/`to` MSB/LSB) |
| `timing` | Waveform diagrams | `timing` with `signals`/`transitions`, `markers`, time axis |
| `fsm` | State machines with labeled arcs | `components` (`shape: "state"`, `initial`), `nets` (`curve: true`, self-loops) |
| `stack-3d` | 2.5D/3D stack side views | `stacks` with `layers` and `tsvs` |
| `application` | Typical application circuits | `symbols`, component `pins`, pin-level net endpoints |
| `rtl`, `gate-level` | Data paths and logic gates | `symbols` and named pin endpoints |
| `pipeline` | Cycle-by-cycle CPU schedule | `pipeline.rows` with instruction and cycles, including null, STALL and FLUSH |
| `interconnect` | Mesh, ring, crossbar and AXI channels | `createNoC`, `createAxiFabric` |
| `ai-dataflow` | Systolic processing elements and wavefront | `createSystolicArray` |
| `wafer` | Die bins, counts and tested yield | `wafer`, `waferDies`, `waferStats` |
| `heatmap` | Temperature, power density or routing usage | `heatmap.values`, `range`, `palette`, `heatScale` |
| `chiplet` | Die-to-die links on an interposer | `createChiplet` |
| `package-section`, `bonding` | Package cross sections and wire bonds | `packageSection.rows`, `wires`, `sectionGeometry` |

All diagram generators are available from `@chipcanvas/core`. The [gallery sources](packages/diagrams/src/templates) contain complete examples. Use the arrow keys to inspect maps, or click a pipeline column to highlight it. Die positions use a centered coordinate system, with half-integer centers for even diameters. Yield excludes untested dies. Heat maps treat null as missing and preserve zero. Each section row describes the material above its joint. Row indices start at zero.

The examples use synthetic data and schematic geometry. The library visualizes supplied designs and schedules. It does not simulate hardware or verify timing, protocol compliance, thermal behavior or manufacturing rules.

## Version 2 project files

- Use `createProject(diagram, view)` and `parseProject(text)` from `@chipcanvas/core`. A project stores one design, a list of views, an ordered figure document and its sources. Version 1 files are rejected. Browser storage uses separate keys.
- For embedded editors, `autoSave` defaults to false. Enable it with a separate stable `storageKey` per document. Manual saves use that key. Drafts use the same key with a `:draft` suffix. The editor loads the draft first and falls back to a manual save if the draft is absent. Changing the key starts a new editing session. Use a new key for version 2 documents.
- Project names and active project selection are local to the browser. Avoid editing the same project in multiple tabs. A file import replaces the current drawing, so duplicate it first to retain both. Export a file if storage is unavailable.
- Existing PPA data still works. Call `compareModuleCoverage(report.versions)` from `@chipcanvas/ppa` to find module names missing or added relative to the first design. Both analysis views flag differences and show the original totals. Confirm matching coverage before comparing scores. Renaming or splitting a module can also trigger this warning.
