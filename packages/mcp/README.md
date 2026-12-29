# @chipcanvas/mcp

Local stdio MCP server for ChipCanvas. It imports ChipCanvas JSON, pin CSV,
CMSIS-SVD, Yosys JSON, Verilog and SPICE designs, then exposes inspection,
validation, tracing, layout preview, standalone SVG rendering and export tools.

```sh
pnpm install --frozen-lockfile
pnpm --filter @chipcanvas/mcp... build
node packages/mcp/dist/index.js
```

The server keeps designs in memory for the lifetime of the process and addresses
them with `designId`. It never writes source files. Verilog import invokes the
user-configured Yosys executable (`CHIPCANVAS_YOSYS`, default `yosys`) to produce
structural JSON. SPICE import is a structural parser and does not simulate or
perform electrical-rule checks. Setting `spiceValidate` asks the configured
ngspice executable (`CHIPCANVAS_NGSPICE`, default `ngspice`) to parse a filtered
structural deck with simulation directives removed. A source path must remain below
`CHIPCANVAS_MCP_ROOT` (default the server working directory).

For an MCP client configuration in this repository, point the command at the
locally built entry point.

```json
{
  "mcpServers": {
    "chipcanvas": {
      "command": "node",
      "args": ["/absolute/path/to/ChipCanvas/packages/mcp/dist/index.js"]
    }
  }
}
```
