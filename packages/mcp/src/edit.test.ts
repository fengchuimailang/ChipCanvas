import { createProject } from "@chipcanvas/core";
import { renderSvgMarkup } from "@chipcanvas/react/server";
import { expect, test } from "vitest";
import { editProject, revise, undoRedo } from "./edit.js";
import { DesignStore } from "./store.js";

const project = createProject(
  {
    title: "Demo",
    components: ["a", "b"].map((id, layer) => ({ id, label: id, layer })),
    connections: [{ id: "link", source: "a", target: "b" }],
  },
  {
    id: "v",
    kind: "architecture" as const,
    placements: { a: { x: 30, y: 25, locked: true } },
    routes: { link: [{ x: 100, y: 40 }] },
  },
);

test("wire edits preserve the active graph and remove obsolete routes", () => {
  const next = editProject(project, [
    { op: "update_component", id: "a", changes: { label: "ALU" } },
    { op: "update_net", id: "link", changes: { bus: true, label: "data" } },
    { op: "layout", direction: "down" },
    { op: "move", id: "b", position: { x: 400, y: 200 } },
  ]);
  expect(next.diagram.nets?.[0]).toMatchObject({ label: "data", bus: true });
  expect(next.views[0]?.placements.a).toEqual(project.views[0].placements.a);
  expect(next.views[0]?.placements.b).toMatchObject({ x: 400, y: 200 });
  expect(
    editProject(next, [{ op: "disconnect", id: "link" }]).views[0]?.routes,
  ).toEqual({});
  expect(project.diagram.components[0].label).toBe("a");
  expect(() =>
    editProject(next, [{ op: "move", id: "a", position: { x: 20, y: 30 } }]),
  ).toThrow("已锁定");
  expect(() =>
    editProject(next, [
      {
        op: "connect",
        id: "bad",
        source: { componentId: "a" },
        target: { componentId: "absent" },
      },
    ]),
  ).toThrow();
});

test("undo before a new commit clears redo and rejects outdated revisions", async () => {
  const store = new DesignStore();
  const session = await store.import({
    format: "chipcanvas-json",
    sources: [{ content: JSON.stringify(project) }],
  });
  const next = editProject(project, [{ op: "rename", title: "New" }]);
  revise(session, 1, next, true);
  expect(undoRedo(session, 2, "undo", false).applied).toBe(false);
  undoRedo(session, 2, "undo", true);
  expect(session.diagram.title).toBe("Demo");
  expect(() => revise(session, 1, next, true)).toThrow("版本已变化");
  expect(revise(session, 3, next, true).canRedo).toBe(false);
  expect(() => undoRedo(session, 4, "redo", true)).toThrow("没有可重做");
});

test("static exports preserve view colors and deleting a component unlinks its legend", () => {
  const legend = {
    id: "power",
    title: "Power",
    type: "categorical" as const,
    position: { x: 1200, y: 30 },
    items: [{ label: "Core", color: "#ddaabb", componentIds: ["a", "b"] }],
  };
  const withLegend = {
    ...project,
    views: [{ ...project.views[0], legends: [legend] }],
  };
  const { markup, width } = renderSvgMarkup({
    diagram: withLegend.diagram,
    view: withLegend.views[0],
    theme: "jade",
  });
  expect(width).toBeGreaterThan(1300);
  expect(markup).toContain('data-legend-id="power"');
  expect(markup).toContain('data-legend-color="#ddaabb"');
  const next = editProject(withLegend, [{ op: "remove_component", id: "a" }]);
  expect(next.views[0]?.legends?.[0].items[0].componentIds).toEqual(["b"]);
  expect(legend.items[0].componentIds).toEqual(["a", "b"]);
});
