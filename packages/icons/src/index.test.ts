import { test, expect } from "vitest";
import { icons, categories, findIcon } from "./index.js";
test("the registry has unique paths in every family", () => {
  const items = Object.values(icons);
  expect(items.length).toBeGreaterThanOrEqual(100);
  expect(new Set(items.map((x) => x.path)).size).toBe(items.length);
  expect(new Set(items.map((x) => x.category))).toEqual(
    new Set(Object.keys(categories)),
  );
  expect(findIcon("__proto__")).toBeUndefined();
});
