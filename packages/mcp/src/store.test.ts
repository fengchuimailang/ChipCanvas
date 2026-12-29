import { describe, expect, test } from "vitest";
import { DesignStore } from "./store.js";
import { importSpice, prepareSpiceValidationDeck } from "./spice.js";

describe("MCP design store", () => {
  test("imports ChipCanvas JSON into an in-memory session", async () => {
    const store = new DesignStore();
    const session = await store.import({
      format: "chipcanvas-json",
      sources: [
        {
          content: JSON.stringify({
            title: "Store test",
            components: [{ id: "a", label: "A", layer: 0 }],
            connections: [],
          }),
        },
      ],
    });
    expect(session.id).toMatch(/[0-9a-f-]{36}/);
    expect(store.get(session.id).diagram.title).toBe("Store test");
  });

  test("imports a structural SPICE deck without simulation", () => {
    const result = importSpice("R1 in out 1k\nC1 out 0 1u\n.end", "RC");
    expect(result.diagram.components.map((item) => item.id)).toEqual([
      "spice:R1",
      "spice:C1",
    ]);
    expect(result.diagram.nets).toHaveLength(4);
    expect(result.warnings).toEqual([]);
  });

  test("removes simulation directives from the optional ngspice check", () => {
    const deck = prepareSpiceValidationDeck(
      `R1 in out 1k\n.tran 1n 10n\n.control\nrun\n.endc`,
    );
    expect(deck).toContain("R1 in out 1k");
    expect(deck).not.toContain(".tran");
    expect(deck).not.toContain("run");
    expect(deck).toContain(".end");
  });

  test("keeps the structural design when optional ngspice is unavailable", async () => {
    const previous = process.env.CHIPCANVAS_NGSPICE;
    process.env.CHIPCANVAS_NGSPICE = "chipcanvas-ngspice-not-installed";
    try {
      const session = await new DesignStore().import({
        format: "spice",
        spiceValidate: true,
        sources: [
          { content: "R1 in out 1k\n.end", filename: "missing-tool.cir" },
        ],
      });
      expect(session.diagram.components).toHaveLength(1);
      expect(
        session.warnings.some((warning) => warning.includes("ngspice")),
      ).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.CHIPCANVAS_NGSPICE;
      else process.env.CHIPCANVAS_NGSPICE = previous;
    }
  });
});

test("auto-detects nested and bare ChipCanvas projects with modules", async () => {
  const store = new DesignStore();
  const diagram = {
    title: "Test",
    components: [{ id: "cpu", label: "CPU", layer: 0 }],
    modules: [{ id: "top", label: "Test" }],
    connections: [],
  };
  for (const value of [diagram, { diagram }]) {
    const session = await store.import({
      format: "auto",
      sources: [{ filename: "design.json", content: JSON.stringify(value) }],
    });
    expect(session.format).toBe("chipcanvas-json");
    expect(session.diagram).toEqual(diagram);
  }
  await expect(
    store.import({
      format: "auto",
      sources: [
        { content: JSON.stringify({ ...diagram, components: [null] }) },
      ],
    }),
  ).rejects.toThrow();
});

test("retains all instance nodes and keeps local SPICE names separate", () => {
  const result = importSpice(
    ".subckt cell a b\nR1 a b 1k\n.ends\nR1 x y 2k\nX1 x y cell\nX2 in out cell PARAMS: r=10\n.end",
  );
  for (const [id, nodes] of [
    ["X1", ["x", "y"]],
    ["X2", ["in", "out"]],
  ] as const) {
    expect(
      result.diagram.nets
        ?.filter((n) => n.target.componentId === "spice:" + id)
        .map((n) => n.label),
    ).toEqual(nodes);
  }
  expect(new Set(result.diagram.components.map((c) => c.id)).size).toBe(4);
});
