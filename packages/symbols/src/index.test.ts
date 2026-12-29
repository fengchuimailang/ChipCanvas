import { test, expect } from "vitest";
import { symbolPin, symbols } from "./index.js";
test("reflect before rotating pins", () => {
  const instance = { kind: "register", position: { x: 100, y: 80 } } as const;
  expect(
    symbolPin({ ...instance, rotation: 90, mirror: "horizontal" }, "d"),
  ).toEqual({ x: 109, y: 112 });
  expect(
    symbolPin({ ...instance, rotation: 270, mirror: "vertical" }, "d"),
  ).toEqual({ x: 109, y: 112 });
  expect(symbolPin(instance, "constructor")).toBeUndefined();
  for (const definition of Object.values(symbols))
    expect(Object.keys(definition.pins).length).toBeGreaterThan(0);
});
