import { diagramCatalog, createTemplate } from "@chipcanvas/diagrams";

// Show the actual sample module when available. Composed MCU examples are
// exported as a standalone scene so the source can be copied without helpers.
const modules = import.meta.glob(
  [
    "../../../../packages/diagrams/src/templates/*.ts",
    "!../../../../packages/diagrams/src/templates/*.test.ts",
    "!../../../../packages/diagrams/src/templates/index.ts",
    "!../../../../packages/diagrams/src/templates/examples.ts",
  ],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;
export const samples = diagramCatalog.flatMap((type) =>
  type.templates.flatMap((template) =>
    template.variants.map((entry) => {
      const scene = createTemplate(template.id, entry.id);
      return {
        ...entry,
        ...scene,
        description: entry.hint,
        category: type.category,
        label: type.label,
        typeName: type.name,
        templateName: template.name,
        get source() {
          return (
            modules[
              "../../../../packages/diagrams/src/templates/" + entry.id + ".ts"
            ] ??
            'import type { ChipDiagram, ChipView } from "@chipcanvas/core";\n\nexport const diagram: ChipDiagram = ' +
              JSON.stringify(scene.diagram, null, 2) +
              ";\n\nexport const view: ChipView = " +
              JSON.stringify(scene.view, null, 2) +
              ";\n"
          );
        },
      };
    }),
  ),
);
