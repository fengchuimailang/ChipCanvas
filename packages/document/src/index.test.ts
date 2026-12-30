import { expect, test } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { createProject, figureFor, updateFigure } from "@chipcanvas/core";
import { exportDocument, publication } from "./index";

function example() {
  const project = createProject(
    {
      title: "Demo",
      connections: [],
      components: [],
      regions: [
        {
          id: "mm",
          label: "GPIO",
          start: "0x1000",
          end: "0x1100",
          origin: "declared",
        },
      ],
      registers: [
        {
          id: "GPIO.R",
          peripheral: "GPIO",
          size: 64,
          label: "GPIO.R",
          position: { x: 0, y: 0 },
          offset: "0x00",
          address: "0x1000",
          resetValue: "0xFFFF000000000000",
          resetMask: "0xF000000000000000",
          bits: [
            { name: "Reserved", from: 63, to: 41, reserved: true },
            {
              name: "DATA",
              from: 40,
              to: 0,
              modifiedWriteValues: "oneToClear",
            },
          ],
        },
      ],
    },
    { kind: "memory-map", id: "map", placements: {} },
  );
  const view = {
    kind: "register-fields" as const,
    id: "bits",
    targetId: "GPIO.R",
    placements: {},
  };
  project.views.push(view);
  project.document.figures.push(figureFor(view, { zh: "位域", en: "Fields" }));
  return project;
}
test("stable Markdown links and standalone SVG after reorder, title and language changes", async () => {
  const project = updateFigure(example(), "bits", {
    index: 0,
    chapter: 3,
    caption: { zh: "<script>test</script>" },
  });
  project.document.language = "zh";
  project.document.widthMm = 85;
  const book = publication(project);
  const result = book.render("bits").pages[0];
  expect(result.markup).toContain('width="85mm"');
  expect(result.markup).toContain("W1C");
  expect(result.markup).toContain(">x</text>");
  expect(result.markup).toContain("&lt;script&gt;");
  expect(result.markup).not.toContain("<script>");
  const files = unzipSync(await exportDocument(project));
  expect(strFromU8(files["figures/fig-bits.svg"])).toEqual(result.markup);
  expect(strFromU8(files["figures.md"])).toContain(
    "[图 3-1 · 位域](#fig-bits)",
  );
  expect(JSON.parse(strFromU8(files["project.chipcanvas.json"]))).toEqual(
    project,
  );
  expect(Object.keys(files)).toHaveLength(6);
});
test("multi-page register lists repeat headers and retain the final row", () => {
  const p = example();
  p.views[0] = {
    kind: "register-map",
    id: "map",
    targetId: "GPIO",
    placements: {},
  };
  const reg = p.diagram.registers![0];
  p.diagram.registers = Array.from({ length: 1000 }, (_, i) => ({
    ...reg,
    id: String(i),
    label: "R" + i,
    offset: String(i),
  }));
  const { pages } = publication(p).render("map");
  expect(pages.length).toBeGreaterThan(20);
  expect(pages.every((p) => p.markup.includes("Description"))).toBe(true);
  expect(pages.at(-1)?.markup).toContain("R999");
});
