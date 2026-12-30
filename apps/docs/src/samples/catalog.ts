import { diagramCatalog } from "@chipcanvas/diagrams";
import { samples } from "./index";

export type Example = (typeof samples)[number];
export const catalog = samples;
export const categories = [
  "全部",
  ...new Set(diagramCatalog.map((d) => d.category)),
];
export const scenarios = [...new Set(samples.flatMap((s) => s.tags))].sort(
  (a, b) => a.localeCompare(b, "zh-CN"),
);
const normalize = (value: string) => value.toLowerCase().replaceAll("²", "2");
export function matches(sample: Example, search: string) {
  const text = normalize(
    [
      sample.id,
      sample.name,
      sample.kind,
      sample.typeName,
      sample.category,
      sample.label,
      sample.templateName,
      sample.diagram.title,
      sample.description,
      ...sample.tags,
    ].join(" "),
  );
  return normalize(search.trim())
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export function groupExamples(items: Example[]) {
  return diagramCatalog.flatMap((type) => {
    const entries = items.filter((item) => item.kind === type.kind);
    if (!entries.length) return [];
    const templates = [...new Set(entries.map((s) => s.template))];
    return [{ type, entries, templates, cover: entries[0] }];
  });
}
