import { test, expect } from "vitest";
import { traceSignals, type ChipNet } from "./index";

const a = { componentId: "a" },
  b = { componentId: "b" },
  p = { portId: "a" },
  s = { symbolId: "a" };
const nets: ChipNet[] = [
  { id: "in", source: p, target: a },
  { id: "ab", source: a, target: b },
  { id: "bs", source: b, target: s },
  { id: "sb", source: s, target: b },
  { id: "out", source: b, target: { portId: "z" } },
];
test("downstream traversal preserves distinct endpoint namespaces and terminates on feedback", () => {
  const result = traceSignals(nets, [a], "downstream");
  expect([...result.nets]).toEqual(["ab", "bs", "out", "sb"]);
  expect([...result.ports]).toEqual(["z"]);
  expect([...result.symbols]).toEqual(["a"]);
});
test("upstream traversal visits shared drivers once", () => {
  const result = traceSignals(nets, [b, s], "upstream");
  expect(result.nets).toEqual(new Set(["in", "ab", "bs", "sb"]));
  expect(result.ports).toEqual(new Set(["a"]));
});
