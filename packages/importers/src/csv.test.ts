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
test("pin CSV preserves electrical semantics and alternate functions", () => {
  const { diagram } = importPinCsv(
    "pin,label,side,kind,direction,functions\n1,VDD,left,power,inout,ADC1;GPIO\n2,PA0,right,signal,in,UART_TX|PWM",
  );
  expect(diagram.ports).toMatchObject([
    {
      label: "VDD",
      kind: "power",
      direction: "inout",
      functions: ["ADC1", "GPIO"],
    },
    {
      label: "PA0",
      kind: "signal",
      direction: "in",
      functions: ["UART_TX", "PWM"],
    },
  ]);
});
test.each([
  "pin,label\n1,X\n1,Y",
  "pin,label,side\n1,V,up",
  "pin,label,kind\n1,V,clock",
  "pin,label,direction\n1,V,sideways",
  "row,col,label\nA,0,X",
  "",
  "pin,label\n1,",
])("rejects invalid package data %s", (s) =>
  expect(() => importPinCsv(s)).toThrow(),
);
