# @chipcanvas/mcp

ChipCanvas runs as a local stdio service. Ask your Agent to draw and edit chip diagrams, inspect netlists or explore measured PPA data. [中文接入指南](https://fengchuimailang.github.io/ChipCanvas/#/mcp)

## Connect

Use Node.js 22 or later. Merge the following entry into an MCP client that supports local stdio. The GitHub Release standalone tarball includes the server, dependencies and browser UI.

```json
{
  "mcpServers": {
    "chipcanvas": {
      "command": "npx",
      "args": [
        "-y",
        "--package=https://github.com/fengchuimailang/ChipCanvas/releases/download/v1.4.0/chipcanvas-mcp-standalone-1.4.0.tgz",
        "chipcanvas-mcp"
      ]
    }
  }
}
```

For offline use, download the standalone archive and verify it against SHA256SUMS in the release. Extract with `tar -xzf chipcanvas-mcp-standalone-1.4.0.tgz` into a new directory. Set the command to `node` and the sole argument to the absolute path to `package/dist/index.js`. Keep the extracted folder intact.

Reconnect the client and ask your Agent to list the 15 ChipCanvas tools. Try “用 ChipCanvas MCP 画一个包含 CPU、SRAM 和 UART 的 SoC，自动布局并给我可编辑的链接。”

## Design tools

Use the returned `designId` for subsequent requests in the same process.

| Tool | Purpose |
| --- | --- |
| `chipcanvas_create` | Create a design with a title and optional operations. |
| `chipcanvas_import` | Load ChipCanvas JSON, pin CSV, CMSIS-SVD, Yosys JSON, Verilog or structural SPICE from sources. |
| `chipcanvas_inspect` | Read the summary or a page of objects. |
| `chipcanvas_find` | Search the design by text and object type. |
| `chipcanvas_trace` | Trace structural connectivity upstream or downstream. |
| `chipcanvas_check` | Check diagram structure and references. |
| `chipcanvas_layout_preview` | Preview automatic placement without changing the design. |
| `chipcanvas_edit` | Preview or apply a batch of up to 500 operations atomically. |
| `chipcanvas_history` | Preview or apply an undo or redo step. |
| `chipcanvas_open_editor` | Return a private loopback editor link for the current design. |
| `chipcanvas_render` | Render SVG for inspection. |
| `chipcanvas_export` | Return ChipCanvas JSON or SVG for the client to save. |

Example arguments for `chipcanvas_create`

```json
{
  "title": "RV32",
  "operations": [
    {"op":"add_component","id":"cpu","label":"CPU","layer":0},
    {"op":"add_component","id":"ram","label":"SRAM","layer":1},
    {"op":"connect","id":"bus","source":{"componentId":"cpu"},"target":{"componentId":"ram"},"bus":true},
    {"op":"layout","direction":"right"}
  ]
}
```

For edits and history, supply the latest `revision`. Preview first (the default), then repeat the request with `apply: true` to commit. Each commit advances the revision, including undo and redo. On a stale revision, inspect the design again and review changes before retrying. In the browser, use **同步到 Agent** to commit local edits. Review incoming changes before replacing your draft.

## PPA tools

- `chipcanvas_ppa_import` accepts a CSV or JSON array via `path` or `content` and returns a `reportId`. Download sample data on the [PPA page](https://fengchuimailang.github.io/ChipCanvas/#/ppa).
- `chipcanvas_ppa_explore` filters by `constraints` (maxPowerMw, minFmaxMHz, maxAreaMm2 and string-valued parameters) before computing a Pareto frontier. Choose `ppa` (default), `power-frequency`, `area-frequency` or `area-power` for `objectives`. Use `onlyFront` to restrict results and `limit` and `offset` to page through them.
- `chipcanvas_ppa_compare` takes a baseline version name and a list of versions, with two to four distinct versions including the baseline. Differences use candidate minus baseline. Check module coverage warnings before comparing totals.

Pass the reportId and `openInBrowser: true` to explore or compare for a local interactive chart with matching settings.

## Scope and lifetime

Paths must resolve within `CHIPCANVAS_MCP_ROOT`, which defaults to the server working directory. Use an absolute project path in the client's environment if needed. The service keeps up to eight designs and eight reports in memory. Save exports before closing the process or opening more designs. Private editor and report links work on the same computer while the session is available. Anyone who has access to the local service and the full link can access the linked data. The editor link also allows changes. Keep these links private.

Verilog import uses Yosys (`CHIPCANVAS_YOSYS`, default `yosys`) to produce structural JSON. Optional `spiceValidate` invokes ngspice (`CHIPCANVAS_NGSPICE`, default `ngspice`) on a filtered structural deck. Use trusted inputs for external tools. The server does not simulate circuits or perform electrical-rule checks.

## Build from the repository root

```sh
pnpm install --frozen-lockfile
pnpm --filter @chipcanvas/mcp... build
node packages/mcp/pack-standalone.mjs artifacts
node packages/mcp/dist/index.js
```
