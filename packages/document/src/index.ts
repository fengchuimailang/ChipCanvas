import { regionWarnings, type ChipProject } from "@chipcanvas/core";
import { xml } from "@chipcanvas/exporters";
import { strToU8, zipSync } from "fflate";
import { publication, type Sheet } from "./render.js";
export { publication, figureIndex, type Sheet } from "./render.js";

export function documentWarnings(project: ChipProject) {
  const result = new Set([
    ...project.sources.flatMap((s) => s.warnings),
    ...regionWarnings(project.diagram.regions ?? []),
  ]);
  const book = publication(project);
  for (const f of book.index)
    for (const warning of book.render(f.id).warnings) result.add(warning);
  return [...result];
}

function markdown(s: string) {
  return xml(s)
    .replace(/([\\`*_{}[\]()#+!|~])/g, "\\$1")
    .replace(/[\r\n]+/g, " ");
}

/** Render one figure at a time so only the selected PNG raster is in memory. */
export async function exportDocument(
  project: ChipProject,
  rasterize?: (page: Sheet) => Promise<Uint8Array>,
) {
  const book = publication(project);
  const files: Record<string, Uint8Array> = {};
  const put = (name: string, text: string) => {
    files[name] = strToU8(text);
  };
  const warnings = new Set([
    ...project.sources.flatMap((s) => s.warnings),
    ...regionWarnings(project.diagram.regions ?? []),
  ]);
  const toc = ["# " + markdown(project.title), ""],
    body: string[] = [];
  const manifest = [];
  for (const entry of book.index) {
    const { pages, warnings: issues } = book.render(entry.id);
    for (const issue of issues) warnings.add(issue);
    const names: string[] = [];
    const title = markdown(entry.number + " · " + entry.name);
    toc.push("- [" + title + "](#" + entry.anchor + ")");
    body.push('<a id="' + entry.anchor + '"></a>', "", "## " + title, "");
    for (const [index, page] of pages.entries()) {
      const path =
        "figures/" + entry.anchor + (index ? "-p" + (index + 1) : "");
      if (files[path + ".svg"]) throw new Error("插图文件名重复 " + path);
      put(path + ".svg", page.markup);
      names.push(path + ".svg");
      if (rasterize) {
        files[path + ".png"] = await rasterize(page);
        names.push(path + ".png");
      }
      body.push("![" + title + "](" + path + ".svg)", "");
    }
    if (entry.caption) body.push(markdown(entry.caption), "");
    manifest.push({ ...entry, files: names });
  }
  put("figures.md", [...toc, "", ...body].join("\n"));
  put("manifest.json", JSON.stringify(manifest, null, 2));
  put(
    "validation-report.json",
    JSON.stringify({ warnings: [...warnings] }, null, 2),
  );
  put("project.chipcanvas.json", JSON.stringify(project));
  return zipSync(files, { level: 4, mtime: new Date(2000, 0, 1) });
}
