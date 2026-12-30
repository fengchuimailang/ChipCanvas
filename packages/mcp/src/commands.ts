import {
  diagramCatalog,
  createTemplate,
  variantIds,
  templateIds,
  shapes,
} from "@chipcanvas/diagrams";
import { diagramKinds, engines } from "@chipcanvas/core";
import { spiParameters } from "@chipcanvas/editor/schema";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import type { DesignStore } from "./store.js";
import { summaryOf } from "./types.js";
import { jsonResult, errorResult } from "./results.js";
import { createProject, mergeSvd } from "@chipcanvas/core";
import { importSvd } from "@chipcanvas/importers";
import { sourceText } from "./store.js";
import {
  editProject,
  operations,
  checkRevision,
  revise,
  undoRedo,
} from "./edit.js";

export function registerCommands(server: McpServer, store: DesignStore) {
  const guard = {
    designId: z.string(),
    revision: z.number().int().positive(),
    apply: z
      .boolean()
      .optional()
      .describe("Defaults to false for a preview. Set true to commit."),
  };
  server.registerTool(
    "chipcanvas_templates",
    {
      title: "Browse diagram types, templates and variants",
      description:
        "List the shared Gallery and Studio catalog. Use template and variant IDs with chipcanvas_create. Use shapes in add_component.",
      inputSchema: z.object({
        kind: z.enum(diagramKinds).optional(),
        engine: z.enum(engines).optional(),
        tag: z.string().optional(),
      }),
    },
    async ({ kind, engine, tag }) => {
      const normalize = (s: string) => s.toLowerCase().replaceAll("²", "2");
      const types = diagramCatalog
        .filter(
          (d) => (!kind || d.kind === kind) && (!engine || d.engine === engine),
        )
        .map((d) => ({
          kind: d.kind,
          engine: d.engine,
          name: d.name,
          label: d.label,
          templates: d.templates
            .map((t) => ({
              ...t,
              variants: t.variants.filter(
                (v) =>
                  !tag ||
                  v.tags.some((value) => normalize(value) === normalize(tag)),
              ),
            }))
            .filter((t) => t.variants.length),
        }))
        .filter((d) => d.templates.length);
      return jsonResult({ types, shapes });
    },
  );
  server.registerTool(
    "chipcanvas_create",
    {
      title: "Create a diagram",
      description:
        "Create a new isolated design, optionally with a batch of components, nets and layout. Returns designId and revision.",
      inputSchema: z.object({
        title: z.string().trim().min(1),
        template: z
          .enum([...new Set([...templateIds, ...variantIds])])
          .optional()
          .describe(
            "Template ID from chipcanvas_templates, or a specific example ID.",
          ),
        variant: z
          .enum(variantIds)
          .optional()
          .describe("Variant ID for the template. Omit for the default."),
        spi: spiParameters
          .optional()
          .describe("Generate a custom waveform for template spi."),
        operations: operations.optional(),
      }),
    },
    async ({ title, template, variant, spi, operations: batch }) => {
      try {
        if (!template && (variant || spi))
          throw new Error("指定变体或参数时需要选择模板");
        const sample = template
          ? createTemplate(template, variant, spi)
          : undefined;
        const blank = sample
          ? createProject({ ...sample.diagram, title }, sample.view)
          : createProject({ title, connections: [], components: [] });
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
      inputSchema: z.object({
        ...guard,
        operations,
        viewId: z.string().optional(),
      }),
    },
    async ({
      designId,
      revision,
      operations: batch,
      apply = false,
      viewId,
    }) => {
      try {
        const session = store.get(designId);
        checkRevision(session, revision);
        const project = editProject(session.project, batch, viewId);
        const result = revise(session, revision, project, apply);
        return jsonResult({
          ...result,
          placements: batch.some((op) => op.op === "layout")
            ? (viewId
                ? project.views.find((v) => v.id === viewId)
                : project.views[0]
              )?.placements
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
    "chipcanvas_reimport",
    {
      title: "Preview or merge an updated SVD",
      description:
        "Use the same device and peripheral selection. Resolve conflict keys with choices. Confirm register matches via renames (old ID to new ID). Apply only after preview.",
      inputSchema: z.object({
        ...guard,
        source: z.object({
          path: z.string().optional(),
          content: z.string().optional(),
        }),
        choices: z.record(z.string(), z.enum(["local", "incoming"])).optional(),
        renames: z.record(z.string(), z.string()).optional(),
      }),
    },
    async ({ designId, revision, source, choices, renames, apply = false }) => {
      try {
        const session = store.get(designId);
        checkRevision(session, revision);
        const xml = await sourceText(source, store.root);
        checkRevision(session, revision);
        const result = importSvd(xml, {
          peripheralName: session.project.sources[0]?.peripheralName,
        });
        const { project, ...diff } = mergeSvd(session.project, result.project, {
          choices,
          renames,
        });
        if (apply && diff.conflicts.length)
          throw new Error("请先解决全部导入冲突");
        return jsonResult({
          ...revise(session, revision, project, apply),
          ...diff,
          warnings: result.warnings,
        });
      } catch (e) {
        return errorResult(e);
      }
    },
  );
}
