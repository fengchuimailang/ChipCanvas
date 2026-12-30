import { registerPpa } from "./ppa.js";
import { jsonResult, errorResult } from "./results.js";
import { EditorBridge } from "./bridge.js";
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { DesignStore } from "./store.js";
import { registerCommands } from "./commands.js";
import { registerInspection } from "./inspect.js";
import { registerRendering } from "./render.js";
export function createServer(store = new DesignStore()) {
  const server = new McpServer(
    {
      name: "chipcanvas",
      version: JSON.parse(
        readFileSync(new URL("../package.json", import.meta.url), "utf8"),
      ).version,
    },
    { capabilities: { tools: {}, resources: {} } },
  );

  const bridge = new EditorBridge(store);
  registerPpa(server, store.root, bridge);
  server.server.onclose = () => bridge.close();
  server.registerTool(
    "chipcanvas_open_editor",
    {
      title: "Open a linked ChipCanvas web editor",
      description:
        "Start an on-demand loopback web editor. Give the returned private URL to the user on the same machine. It lasts only for this server session.",
      inputSchema: z.object({ designId: z.string() }),
    },
    async ({ designId }) => {
      try {
        return jsonResult(await bridge.open(store.get(designId)));
      } catch (e) {
        return errorResult(e);
      }
    },
  );
  registerCommands(server, store);
  registerInspection(server, store);
  registerRendering(server, store);
  return server;
}
