import { test, expect } from "vitest";
import { importPinCsv } from "./index";
test("CSV handles BOM, quotes, numeric ordering and package sides", () => {
  const { diagram, view } = importPinCsv(
    '\uFEFFpin,name,side\r\n2,"A,B",right\r\n1,GND,left',
  );
  expect(view.kind).toBe("package-2d");
  expect(diagram.ports?.map((p) => [p.label, p.side])).toEqual([
    ["GND", "left"],
    ["A,B", "right"],
  ]);
});
test("BGA rows keep file order, columns sort numerically", () => {
  const { diagram, view } = importPinCsv(
    "row,col,label,kind\nB,10,GND,ground\nA,2,SCK,signal",
  );
  expect(view.kind).toBe("ball-map");
  expect(diagram.ballMaps![0]).toMatchObject({
    rows: ["B", "A"],
    columns: [2, 10],
  });
});
test.each([
  "pin,label\n1,X\n1,Y",
  "pin,label,side\n1,V,up",
  "row,col,label\nA,0,X",
  "",
  "pin,label\n1,",
])("rejects invalid package data %s", (s) =>
  expect(() => importPinCsv(s)).toThrow(),
);
