import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import type { DesignStore } from "./store.js";
import { summaryOf } from "./types.js";
import { jsonResult, errorResult } from "./results.js";
import { ResourceTemplate } from "@modelcontextprotocol/server";
import { renderSvgMarkup } from "@chipcanvas/react/server";
import { validateDiagram } from "@chipcanvas/core";
import { exportDocument, publication } from "@chipcanvas/document";
import { warnings } from "./inspect.js";
const figureOptions = {
  figureId: z.string().optional(),
  page: z.number().int().positive().optional(),
};
type Session = ReturnType<DesignStore["get"]>;
function sheet(session: Session, figureId?: string, page = 1) {
  const book = publication(session.project);
  const id = figureId ?? book.index[0].id;
  const { pages } = book.render(id);
  if (!pages[page - 1]) throw new Error("页码超出范围");
  return {
    ...pages[page - 1],
    pages: pages.length,
    name:
      "figure-" + Buffer.from(id).toString("base64url") + "." + page + ".svg",
  };
}

export function registerRendering(server: McpServer, store: DesignStore) {
  server.registerTool(
    "chipcanvas_render",
    {
      title: "Render a ChipCanvas design as SVG",
      description: "Render the complete design as a standalone SVG resource.",
      inputSchema: z.object({
        designId: z.string(),
        ...figureOptions,
        theme: z.enum(["blueprint", "jade", "graphite"]).optional(),
        renderMode: z
          .enum(["text", "icon", "icon-text", "detailed"])
          .optional(),
      }),
    },
    async ({ designId, theme, renderMode, figureId, page }) => {
      try {
        const session = store.get(designId);
        const figure = session.project.sources.length
          ? sheet(session, figureId, page)
          : undefined;
        const rendered =
          figure ??
          renderSvgMarkup({
            diagram: session.diagram,
            view: session.view,
            theme,
            renderMode,
          });
        const name =
          figure?.name ??
          `render-${theme ?? "default"}-${renderMode ?? "default"}.svg`;
        const uri = `chipcanvas://design/${designId}/${name}`;
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                designId,
                uri,
                pages: figure?.pages,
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
      description:
        "Export project JSON, a selected SVG or a publication ZIP for SVD documents.",
      inputSchema: z.object({
        designId: z.string(),
        format: z.enum(["chipcanvas-json", "svg", "zip"]),
        ...figureOptions,
      }),
    },
    async ({ designId, format, figureId, page }) => {
      try {
        const session = store.get(designId);
        if (format === "chipcanvas-json") return jsonResult(session.project);
        if (format === "zip") {
          if (!session.project.sources.length)
            throw new Error("仅支持寄存器插图项目");
          return {
            content: [
              {
                type: "resource" as const,
                resource: {
                  uri: "chipcanvas://design/" + designId + "/figures.zip",
                  mimeType: "application/zip",
                  blob: Buffer.from(
                    await exportDocument(session.project),
                  ).toString("base64"),
                },
              },
            ],
          };
        }
        const figure = session.project.sources.length
          ? sheet(session, figureId, page)
          : undefined;
        const rendered =
          figure ??
          renderSvgMarkup({
            diagram: session.diagram,
            view: session.view,
          });
        const uri = `chipcanvas://design/${designId}/${figure?.name ?? "export.svg"}`;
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
      if (kind === "figures.zip" && session.project.sources.length)
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/zip",
              blob: Buffer.from(await exportDocument(session.project)).toString(
                "base64",
              ),
            },
          ],
        };
      const target = /^figure-([A-Za-z0-9_-]+)\.(\d+)\.svg$/.exec(kind);
      const svg =
        /^render-(default|blueprint|jade|graphite)-(default|text|icon|icon-text|detailed)\.svg$/.exec(
          kind,
        );
      if (target || svg || kind === "export.svg" || kind === "render.svg") {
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
              text: session.project.sources.length
                ? sheet(
                    session,
                    target
                      ? Buffer.from(target[1], "base64url").toString()
                      : undefined,
                    target ? Number(target[2]) : 1,
                  ).markup
                : renderSvgMarkup(options).markup,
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
                warnings: warnings(session),
                issues: validateDiagram(session.diagram),
              }
            : session.project;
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
}
