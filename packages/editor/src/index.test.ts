import { describe, expect, it } from "vitest";
import { createProject, type ChipRegister } from "@chipcanvas/core";
import { editProject, EditHistory } from "./index.js";

const project = createProject({
  title: "MCU",
  components: [{ id: "cpu", layer: 0, label: "CPU" }],
  registers: [
    {
      id: "CTRL",
      label: "CTRL",
      size: 8,
      position: { x: 0, y: 0 },
      bits: [
        { name: "Reserved", reserved: true, from: 7, to: 5 },
        { name: "MODE", from: 4, to: 4 },
        { name: "Reserved", reserved: true, from: 3, to: 1 },
        { name: "EN", from: 0, to: 0 },
      ],
    },
  ],
});
const field = { op: "update_field", id: "CTRL", fieldId: "MODE" } as const;
function ranges(r: ChipRegister) {
  return r.bits.map((b) => [b.name, b.from, b.to]);
}
describe("shared project commands", () => {
  it("preserves field identity after rename, splitting and coalescing padding", () => {
    const a = editProject(project, [{ ...field, name: "MUX", msb: 6, lsb: 2 }]);
    const b = editProject(a, [{ ...field, msb: 5, lsb: 3 }]);
    expect(ranges(b.diagram.registers![0])).toEqual([
      ["Reserved", 7, 6],
      ["MUX", 5, 3],
      ["Reserved", 2, 1],
      ["EN", 0, 0],
    ]);
    expect(b.sources).toBe(project.sources);
    expect(project.diagram.registers![0].bits[1].name).toBe("MODE");
  });
  it("always covers the register exactly once, including disjoint moves", () => {
    for (let msb = 1; msb <= 7; msb++)
      for (let lsb = 1; lsb <= msb; lsb++) {
        const r = editProject(project, [{ ...field, msb, lsb }]).diagram
          .registers![0];
        expect(
          r.bits.flatMap((b) =>
            Array.from({ length: b.from - b.to + 1 }, (_, i) => b.from - i),
          ),
        ).toEqual([7, 6, 5, 4, 3, 2, 1, 0]);
      }
  });
  it("rejects collisions and rolls back the entire batch", () => {
    expect(() =>
      editProject(project, [
        { op: "rename", title: "Changed" },
        { ...field, lsb: 0 },
      ]),
    ).toThrow(/重叠/);
    expect(project.diagram.title).toBe("MCU");
    expect(() => editProject(project, [{ ...field, name: "EN" }])).toThrow(
      /重复/,
    );
    expect(() =>
      editProject(project, [{ op: "update_document", widthMm: 0 }]),
    ).toThrow();
  });
  it("moves a block in the requested view and respects locks", () => {
    const multi = {
      ...project,
      views: [...project.views, { ...project.views[0], id: "other" }],
    };
    const move = { op: "move", id: "cpu", position: { x: 15, y: 30 } } as const;
    const next = editProject(multi, [move], "other");
    expect(next.views[0].placements).toEqual({});
    expect(next.views[1].placements.cpu).toEqual(move.position);
    next.views[1].placements.cpu.locked = true;
    expect(() => editProject(next, [move], "other")).toThrow(/锁定/);
  });
  it("drops the redo branch when a new edit follows undo", () => {
    const h = new EditHistory<number>(2);
    h.record(0);
    h.record(1);
    h.record(2);
    expect(h.peek("undo")).toBe(2);
    h.record(3, "undo");
    expect(h.peek("redo")).toBe(3);
    h.record(2);
    expect(h.canRedo).toBe(false);
    h.record(4, "undo");
    h.record(2, "undo");
    expect(h.canUndo).toBe(false);
  });
});
