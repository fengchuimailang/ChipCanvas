import type { ChipDocument, ChipProject, Localized } from "@chipcanvas/core";
import { createDiagramRenderer } from "@chipcanvas/diagrams";
import { sceneSvg } from "@chipcanvas/exporters";
export function figureIndex(document: ChipDocument) {
  const counts = new Map<number, number>();
  const zh = document.language === "zh";
  const local = (t: Localized) => t[document.language] || (zh ? t.en : t.zh);
  return document.figures.map((f) => {
    const n = (counts.get(f.chapter) ?? 0) + 1;
    counts.set(f.chapter, n);
    const number = (zh ? "图 " : "Figure ") + f.chapter + "-" + n;
    const name = local(f.title) || f.id;
    const anchor =
      "fig-" +
      encodeURIComponent(f.id)
        .replace(/[!'()*~]/g, (c) => "%" + c.charCodeAt(0).toString(16))
        .replaceAll("%", "~");
    return {
      id: f.id,
      viewId: f.viewId,
      number,
      name,
      caption: local(f.caption),
      anchor,
    };
  });
}
export type Sheet = { markup: string; width: number; height: number };
export function publication(project: ChipProject) {
  const index = figureIndex(project.document);
  const views = new Map(project.views.map((v) => [v.id, v]));
  const draw = createDiagramRenderer(project.diagram);
  const entries = new Map(
    index.map((f, i) => [f.id, { ...f, figure: project.document.figures[i] }]),
  );
  function render(id: string) {
    const entry = entries.get(id);
    if (!entry) throw new Error("未知插图 " + id);
    const view = views.get(entry.viewId);
    if (!view) throw new Error("插图缺少视图 " + entry.viewId);
    const { language, theme, widthMm } = project.document;
    const { pages, warnings } = draw(view, {
      language,
      theme,
      widthMm,
      ...entry,
    });
    if (
      !entry.figure.title[language] ||
      (!entry.figure.caption[language] && entry.caption)
    )
      warnings.push(id + " 缺少当前语言的标题或图注");
    return { pages: pages.map(sceneSvg), warnings };
  }
  return { index, render };
}
