import { analyzeMcu } from "@chipcanvas/diagrams";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import type { DesignStore } from "./store.js";
import { summaryOf } from "./types.js";
import { jsonResult, errorResult, page } from "./results.js";
import {
  normalizeNets,
  traceSignals,
  validateDiagram,
  type ChipNetEndpoint,
} from "@chipcanvas/core";
import { autoLayout } from "@chipcanvas/layout";
import { documentWarnings, publication } from "@chipcanvas/document";
import type { DesignSession as Session } from "./types.js";
export function warnings(session: Session) {
  return session.project.sources.length
    ? documentWarnings(session.project)
    : session.warnings;
}
function filterById<T extends { id?: string }>(items: T[], id?: string) {
  return id ? items.filter((item) => item.id === id) : items;
}

function objectLists(session: ReturnType<DesignStore["get"]>) {
  const nets = normalizeNets(session.diagram);
  const analysis = analyzeMcu(session.diagram);
  return {
    components: session.diagram.components.map((item) => ({
      type: "component",
      id: item.id,
      label: item.label,
      description: item.description,
      layer: item.layer,
      outputMHz: analysis.rates.get(item.id),
      active: item.irq ? analysis.winner === item.id : undefined,
      shape: item.shape,
      initial: item.initial,
      pins: item.pins,
      clock: item.clock,
      selectPin: item.selectPin,
      irq: item.irq,
      domain: item.domain,
      address: item.address,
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
      enabled: analysis.inactive.has(item.id)
        ? false
        : analysis.selected.has(item.id)
          ? true
          : undefined,
      width: item.width,
      showWidth: item.showWidth,
      bus: item.bus,
      route: item.route,
      curve: item.curve,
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

export function registerInspection(server: McpServer, store: DesignStore) {
  server.registerTool(
    "chipcanvas_inspect",
    {
      title: "Inspect a ChipCanvas design",
      description:
        "Inspect summary, components, ports, nets, hierarchy or registers.",
      inputSchema: z.object({
        designId: z.string(),
        scope: z.enum([
          "timing",
          "frame",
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
          "figures",
          "regions",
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
        if (scope === "frame" || scope === "timing")
          return jsonResult(session.diagram[scope] ?? null);
        if (scope === "view")
          return jsonResult(
            id
              ? (session.project.views.find((v) => v.id === id) ?? null)
              : session.view,
          );
        if (scope === "figures")
          return jsonResult(
            page(
              filterById(publication(session.project).index, id),
              offset,
              limit,
            ),
          );
        if (scope === "regions")
          return jsonResult(
            page(filterById(session.diagram.regions ?? [], id), offset, limit),
          );
        if (scope === "registers" && id)
          return jsonResult(
            page(
              filterById(session.diagram.registers ?? [], id),
              offset,
              limit,
            ),
          );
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
          warnings: warnings(session),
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
}
