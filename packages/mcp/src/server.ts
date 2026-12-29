import { EditorBridge } from "./bridge.js";
import { readFileSync } from "node:fs";
import {
  autoLayout,
  normalizeNets,
  traceSignals,
  validateDiagram,
} from "@chipcanvas/core";
import type { ChipNetEndpoint } from "@chipcanvas/core";
import { renderSvgMarkup } from "@chipcanvas/react/server";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import { z } from "zod";
import { DesignStore } from "./store.js";
import {
  editProject,
  operations,
  checkRevision,
  revise,
  undoRedo,
} from "./edit.js";
import { summaryOf } from "./types.js";

function jsonResult(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

function errorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

function page<T>(items: T[], offset = 0, limit = 100) {
  const safeOffset = Math.max(0, offset);
  const safeLimit = Math.min(200, Math.max(1, limit));
  return {
    items: items.slice(safeOffset, safeOffset + safeLimit),
    offset: safeOffset,
    limit: safeLimit,
    total: items.length,
  };
}

function filterById<T extends { id?: string }>(items: T[], id?: string) {
  return id ? items.filter((item) => item.id === id) : items;
}

function objectLists(session: ReturnType<DesignStore["get"]>) {
  const nets = normalizeNets(session.diagram);
  return {
    components: session.diagram.components.map((item) => ({
      type: "component",
      id: item.id,
      label: item.label,
      description: item.description,
      layer: item.layer,
    })),
    ports: (session.diagram.ports ?? []).map((item) => ({
      type: "port",
      id: item.id,
      label: item.label,
      kind: item.kind,
      functions: item.functions,
    })),
    symbols: (session.diagram.symbols ?? []).map((item) => ({
      type: "symbol",
      id: item.id,
      label: item.label,
      kind: item.kind,
    })),
    nets: nets.map((item) => ({
      type: "net",
      id: item.id,
      label: item.label,
      source: item.source,
      target: item.target,
      kind: item.kind,
    })),
    registers: (session.diagram.registers ?? []).map((item) => ({
      type: "register",
      id: item.id,
      label: item.label,
      address: item.address,
    })),
    balls: (session.diagram.ballMaps ?? []).flatMap((map) =>
      map.balls.map((ball) => ({
        type: "ball",
        id: `${map.id}:${ball.row}:${ball.col}`,
        label: ball.label,
        kind: ball.kind,
      })),
    ),
  };
}

function endpointSeed(
  session: ReturnType<DesignStore["get"]>,
  seed: {
    componentId?: string;
    portId?: string;
    symbolId?: string;
    netId?: string;
  },
  direction: "upstream" | "downstream",
): ChipNetEndpoint {
  const values = [
    seed.componentId,
    seed.portId,
    seed.symbolId,
    seed.netId,
  ].filter((value) => value !== undefined);
  if (values.length !== 1) throw new Error("seed 必须只指定一个对象");
  if (seed.netId !== undefined) {
    const net = normalizeNets(session.diagram).find(
      (item) => item.id === seed.netId,
    );
    if (!net) throw new Error(`网络不存在：${seed.netId}`);
    return direction === "upstream" ? net.source : net.target;
  }
  const { components, ports, symbols } = session.diagram;
  if (
    seed.componentId !== undefined &&
    !components.some((c) => c.id === seed.componentId)
  )
    throw new Error("组件不存在");
  if (seed.portId !== undefined && !ports?.some((c) => c.id === seed.portId))
    throw new Error("端口不存在");
  if (
    seed.symbolId !== undefined &&
    !symbols?.some((c) => c.id === seed.symbolId)
  )
    throw new Error("符号不存在");
  return {
    ...(seed.componentId ? { componentId: seed.componentId } : {}),
    ...(seed.portId ? { portId: seed.portId } : {}),
    ...(seed.symbolId ? { symbolId: seed.symbolId } : {}),
  };
}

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
  const guard = {
    designId: z.string(),
    revision: z.number().int().positive(),
    apply: z
      .boolean()
      .optional()
      .describe("Defaults to false for a preview. Set true to commit."),
  };
  server.registerTool(
    "chipcanvas_create",
    {
      title: "Create a diagram",
      description:
        "Create a new isolated design, optionally with a batch of components, nets and layout. Returns designId and revision.",
      inputSchema: z.object({
        title: z.string().trim().min(1),
        operations: operations.optional(),
      }),
    },
    async ({ title, operations: batch }) => {
      try {
        const blank = { diagram: { title, connections: [], components: [] } };
        const project = batch ? editProject(blank, batch) : blank;
        const session = await store.import({
          format: "chipcanvas-json",
          sources: [{ content: JSON.stringify(project) }],
        });
        return jsonResult(summaryOf(session));
      } catch (e) {
        return errorResult(e);
      }
    },
  );
  server.registerTool(
    "chipcanvas_edit",
    {
      title: "Preview or apply project changes",
      description:
        "Validate a batch atomically. First preview with apply=false. Repeat the same operations with the same revision and apply=true to commit. Removing a component also removes its wires.",
      inputSchema: z.object({ ...guard, operations }),
    },
    async ({ designId, revision, operations: batch, apply = false }) => {
      try {
        const session = store.get(designId);
        checkRevision(session, revision);
        const project = editProject(session, batch);
        const result = revise(session, revision, project, apply);
        return jsonResult({
          ...result,
          placements: batch.some((op) => op.op === "layout")
            ? project.view?.placements
            : undefined,
        });
      } catch (e) {
        return errorResult(e);
      }
    },
  );
  server.registerTool(
    "chipcanvas_history",
    {
      title: "Undo or redo one revision",
      description:
        "Preview a step or apply it with apply=true. Revisions always increase, including undo and redo.",
      inputSchema: z.object({ ...guard, action: z.enum(["undo", "redo"]) }),
    },
    async ({ designId, revision, action, apply = false }) => {
      try {
        return jsonResult(
          undoRedo(store.get(designId), revision, action, apply),
        );
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.registerTool(
    "chipcanvas_import",
    {
      title: "Import a ChipCanvas design",
      description:
        "Import a ChipCanvas JSON, pin CSV, CMSIS-SVD, Yosys JSON, Verilog or structural SPICE design.",
      inputSchema: z.object({
        sources: z
          .array(
            z
              .object({
                path: z.string().optional(),
                content: z.string().optional(),
                filename: z.string().optional(),
              })
              .refine(
                (source) =>
                  (source.path !== undefined) !==
                  (source.content !== undefined),
                "source 需要 path 或 content 其中一个",
              ),
          )
          .min(1),
        format: z.enum([
          "auto",
          "chipcanvas-json",
          "pin-csv",
          "svd",
          "yosys-json",
          "verilog",
          "spice",
        ]),
        topModule: z.string().optional(),
        peripheralName: z.string().optional(),
        yosysStyle: z.enum(["architecture", "rtl", "gate-level"]).optional(),
        spiceValidate: z.boolean().optional(),
      }),
    },
    async (input) => {
      try {
        const session = await store.import(input);
        return jsonResult(summaryOf(session));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "chipcanvas_inspect",
    {
      title: "Inspect a ChipCanvas design",
      description:
        "Inspect summary, components, ports, nets, hierarchy or registers.",
      inputSchema: z.object({
        designId: z.string(),
        scope: z.enum([
          "summary",
          "components",
          "ports",
          "symbols",
          "nets",
          "modules",
          "groups",
          "registers",
          "balls",
          "view",
        ]),
        id: z.string().optional(),
        offset: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(200).optional(),
      }),
    },
    async ({ designId, scope, id, offset, limit }) => {
      try {
        const session = store.get(designId);
        if (scope === "summary") return jsonResult(summaryOf(session));
        if (scope === "view") return jsonResult(session.view ?? null);
        const lists = objectLists(session);
        if (scope === "modules")
          return jsonResult(
            page(filterById(session.diagram.modules ?? [], id), offset, limit),
          );
        if (scope === "groups")
          return jsonResult(
            page(filterById(session.diagram.groups ?? [], id), offset, limit),
          );
        return jsonResult(
          page(
            filterById(
              lists[scope as keyof typeof lists] as Array<
                Record<string, unknown>
              >,
              id,
            ),
            offset,
            limit,
          ),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "chipcanvas_find",
    {
      title: "Find objects in a ChipCanvas design",
      description:
        "Find components, ports, symbols, nets, registers or balls by text.",
      inputSchema: z.object({
        designId: z.string(),
        query: z.string().min(1),
        offset: z.number().int().nonnegative().optional(),
        types: z
          .array(
            z.enum(["component", "port", "symbol", "net", "register", "ball"]),
          )
          .optional(),
        limit: z.number().int().min(1).max(200).optional(),
      }),
    },
    async ({ designId, query, types, limit, offset }) => {
      try {
        const session = store.get(designId);
        const allowed = types ? new Set(types) : undefined;
        const term = query.toLowerCase();
        const lists = objectLists(session);
        const matches = (
          Object.values(lists).flat() as Array<{
            type: string;
            [key: string]: unknown;
          }>
        )
          .flat()
          .filter((item) => !allowed || allowed.has(item.type as never))
          .filter((item) => JSON.stringify(item).toLowerCase().includes(term));
        return jsonResult(page(matches, offset, limit));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "chipcanvas_trace",
    {
      title: "Trace a ChipCanvas signal",
      description: "Trace structural upstream or downstream reachability.",
      inputSchema: z.object({
        designId: z.string(),
        seed: z.object({
          componentId: z.string().optional(),
          portId: z.string().optional(),
          symbolId: z.string().optional(),
          netId: z.string().optional(),
        }),
        direction: z.enum(["upstream", "downstream"]),
      }),
    },
    async ({ designId, seed, direction }) => {
      try {
        const session = store.get(designId);
        const result = traceSignals(
          normalizeNets(session.diagram),
          [endpointSeed(session, seed, direction)],
          direction,
        );
        if (seed.netId) {
          const selected = normalizeNets(session.diagram).find(
            (n) => n.id === seed.netId,
          )!;
          result.nets.add(seed.netId);
          const other =
            direction === "upstream" ? selected.target : selected.source;
          if (other.componentId) result.components.add(other.componentId);
          if (other.portId) result.ports.add(other.portId);
          if (other.symbolId) result.symbols.add(other.symbolId);
        }
        return jsonResult({
          components: [...result.components],
          ports: [...result.ports],
          symbols: [...result.symbols],
          nets: [...result.nets],
          structural: true,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "chipcanvas_check",
    {
      title: "Check a ChipCanvas design",
      description: "Return importer warnings and structural validation issues.",
      inputSchema: z.object({ designId: z.string() }),
    },
    async ({ designId }) => {
      try {
        const session = store.get(designId);
        return jsonResult({
          designId,
          warnings: session.warnings,
          issues: validateDiagram(session.diagram),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "chipcanvas_layout_preview",
    {
      title: "Preview automatic layout",
      description: "Compute positions without changing the in-memory design.",
      inputSchema: z.object({
        designId: z.string(),
        direction: z.enum(["right", "down"]).optional(),
        padding: z.number().optional(),
        componentGap: z.number().optional(),
        layerGap: z.number().optional(),
      }),
    },
    async ({ designId, direction, padding, componentGap, layerGap }) => {
      try {
        const session = store.get(designId);
        const options = { direction, padding, componentGap, layerGap };
        return jsonResult({
          positions: autoLayout(session.diagram, options, session.view),
          options,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "chipcanvas_render",
    {
      title: "Render a ChipCanvas design as SVG",
      description: "Render the complete design as a standalone SVG resource.",
      inputSchema: z.object({
        designId: z.string(),
        theme: z.enum(["blueprint", "jade", "graphite"]).optional(),
        renderMode: z
          .enum(["text", "icon", "icon-text", "detailed"])
          .optional(),
      }),
    },
    async ({ designId, theme, renderMode }) => {
      try {
        const session = store.get(designId);
        const rendered = renderSvgMarkup({
          diagram: session.diagram,
          view: session.view,
          theme,
          renderMode,
        });
        const name = `render-${theme ?? "default"}-${renderMode ?? "default"}.svg`;
        const uri = `chipcanvas://design/${designId}/${name}`;
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                designId,
                uri,
                width: rendered.width,
                height: rendered.height,
              }),
            },
            {
              type: "resource" as const,
              resource: {
                uri,
                mimeType: "image/svg+xml",
                text: rendered.markup,
              },
            },
          ],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "chipcanvas_export",
    {
      title: "Export a ChipCanvas design",
      description: "Export JSON or standalone SVG without writing a file.",
      inputSchema: z.object({
        designId: z.string(),
        format: z.enum(["chipcanvas-json", "svg"]),
        includeView: z.boolean().optional(),
      }),
    },
    async ({ designId, format, includeView }) => {
      try {
        const session = store.get(designId);
        if (format === "chipcanvas-json") {
          return jsonResult({
            diagram: session.diagram,
            ...(includeView === false ? {} : { view: session.view }),
            warnings: session.warnings,
          });
        }
        const rendered = renderSvgMarkup({
          diagram: session.diagram,
          view: session.view,
        });
        const uri = `chipcanvas://design/${designId}/export.svg`;
        return {
          content: [
            {
              type: "resource" as const,
              resource: {
                uri,
                mimeType: "image/svg+xml",
                text: rendered.markup,
              },
            },
          ],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  const template = new ResourceTemplate(
    "chipcanvas://design/{designId}/{kind}",
    { list: undefined },
  );
  server.registerResource(
    "chipcanvas-design-resource",
    template,
    { title: "ChipCanvas design resource" },
    async (uri, variables) => {
      const session = store.get(String(variables.designId));
      const kind = String(variables.kind);
      const svg =
        /^render-(default|blueprint|jade|graphite)-(default|text|icon|icon-text|detailed)\.svg$/.exec(
          kind,
        );
      if (svg || kind === "export.svg" || kind === "render.svg") {
        const options = {
          diagram: session.diagram,
          view: session.view,
          theme:
            svg && svg[1] !== "default"
              ? (svg[1] as "blueprint" | "jade" | "graphite")
              : undefined,
          renderMode:
            svg && svg[2] !== "default"
              ? (svg[2] as "text" | "icon" | "icon-text" | "detailed")
              : undefined,
        };
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "image/svg+xml",
              text: renderSvgMarkup(options).markup,
            },
          ],
        };
      }
      if (!["summary", "checks", "project", "diagram"].includes(kind))
        throw new Error("资源不存在");
      const value =
        kind === "summary"
          ? summaryOf(session)
          : kind === "checks"
            ? {
                warnings: session.warnings,
                issues: validateDiagram(session.diagram),
              }
            : { diagram: session.diagram, view: session.view };
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(value, null, 2),
          },
        ],
      };
    },
  );

  return server;
}
