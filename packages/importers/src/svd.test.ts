import { mergeSvd, parseProject, updateFigure } from "@chipcanvas/core";
import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
import { importSvd } from "./index";
const xml = `<device><name>Demo</name><size>16</size><peripherals>
<peripheral><name>TIM</name><baseAddress>0x40000000</baseAddress><registers>
<register><name>CTRL</name><addressOffset>4</addressOffset><fields>
<field><name>EN</name><bitOffset>0</bitOffset><bitWidth>1</bitWidth></field>
<field><name>MODE</name><bitRange>[5:4]</bitRange></field>
<field><name>CLK</name><msb>9</msb><lsb>8</lsb></field>
</fields></register>
<cluster><name>CH%s</name><dim>2</dim><dimIncrement>8</dimIncrement><addressOffset>0x10</addressOffset>
<register><name>CNT</name><addressOffset>2</addressOffset></register></cluster>
</registers></peripheral>
<peripheral derivedFrom="TIM"><name>TIM2</name><baseAddress>0x40001000</baseAddress></peripheral>
</peripherals></device>`;
test("SVD converts three field encodings and preserves unused bits", () => {
  const {
    project: { diagram },
  } = importSvd(xml);
  expect(diagram.registers).toHaveLength(6);
  expect(diagram.registers![0].bits.map((b) => [b.from, b.to])).toEqual([
    [15, 10],
    [9, 8],
    [7, 6],
    [5, 4],
    [3, 1],
    [0, 0],
  ]);
});
test("SVD filters peripheral aliases and expands cluster arrays", () => {
  const {
    project: { diagram },
  } = importSvd(xml, { peripheralName: "TIM2" });
  expect(diagram.registers![2]).toMatchObject({
    label: "TIM2.CH1.CNT",
    address: "0x4000101A",
  });
});
test("SVD expands register and cluster inheritance and keeps access metadata", () => {
  const input = `<device><name>Derived</name><peripherals>
    <peripheral><name>GPIO</name><baseAddress>0x40000000</baseAddress><registers>
      <register access="read-write"><name>CTRL</name><addressOffset>0</addressOffset><fields>
        <field access="read-only"><name>READY</name><bitOffset>0</bitOffset><bitWidth>1</bitWidth></field>
      </fields></register>
      <register derivedFrom="CTRL"><name>CTRL2</name><addressOffset>4</addressOffset></register>
      <cluster><name>PORT%s</name><dim>1</dim><addressOffset>0x20</addressOffset>
        <register><name>DATA</name><addressOffset>0</addressOffset></register>
      </cluster>
      <cluster derivedFrom="PORT%s"><name>PORTB</name><addressOffset>0x40</addressOffset></cluster>
    </registers></peripheral></peripherals></device>`;
  const {
    project: { diagram },
    warnings,
  } = importSvd(input);
  expect(warnings[0]).toContain("推断");
  expect(diagram.registers).toMatchObject([
    { label: "GPIO.CTRL", access: "read-write" },
    { label: "GPIO.CTRL2", access: "read-write" },
    { label: "GPIO.PORT0.DATA" },
    { label: "GPIO.PORTB.DATA" },
  ]);
  expect(diagram.registers?.[1].bits.at(-1)).toMatchObject({
    name: "READY",
    access: "read-only",
  });
});
test.each([
  "<x>",
  "<device/>",
  xml.replace("[5:4]", "[6:0]"),
  xml.replace("[5:4]", "[32:4]"),
])("invalid SVD raises a diagnostic", (input) =>
  expect(() => importSvd(input)).toThrow(),
);

const sample = (suffix = "") =>
  readFileSync(
    new URL("../../../examples/svd/atlas" + suffix + ".svd", import.meta.url),
    "utf8",
  );

test("a versioned SVD project round-trips and maps explicit and inferred ranges", () => {
  const { project } = importSvd(sample());
  expect(project.document.figures.length).toBe(11);
  expect(project.diagram.regions![0]).toMatchObject({
    label: "GPIO",
    start: "0x40000000",
    end: "0x400003FF",
    origin: "declared",
  });
  expect(
    project.diagram.registers![0].bits.find((b) => b.name === "MODE")
      ?.values?.[1],
  ).toMatchObject({ name: "Output", value: "1" });
  expect(project.diagram.registers!.at(-1)?.resetMask).toBe(
    "0xFFFFFFFFFFFFFFFF",
  );
  const parsed = parseProject(JSON.stringify(project));
  expect(parsed).toEqual(project);
  expect(mergeSvd(parsed, project)).toMatchObject({
    conflicts: [],
    added: [],
    removed: [],
    updated: [],
  });
  expect(importSvd(xml).project.diagram.regions![0]).toMatchObject({
    start: "0x40000004",
    end: "0x4000001B",
    origin: "inferred",
  });
  expect(() =>
    parseProject(JSON.stringify({ diagram: project.diagram })),
  ).toThrow("版本");
  parsed.document.figures[0].viewId = "absent";
  expect(() => parseProject(JSON.stringify(parsed))).toThrow("标识");
});

test("canonical hex preserves 64-bit addresses and array increments", () => {
  const { project, warnings } = importSvd(
    sample()
      .replace("0x40010000", "0xFFFFFFFF00000001")
      .replace("0x40004000", "0x40000001"),
  );
  expect(warnings.some((w) => w.includes("地址重叠"))).toBe(true);
  expect(project.diagram.registers!.at(-1)?.address).toBe("0xFFFFFFFF00000009");
});

test("three-way merge preserves presentation, supports renames and resolves property and deletion conflicts", () => {
  const local = updateFigure(
    importSvd(sample()).project,
    "register-fields.GPIO.DATA",
    { caption: { zh: "我的注释" }, view: { bitsPerRow: 8 }, index: 0 },
  );
  local.diagram.registers![0].description = "local";
  const next = importSvd(sample("-b")).project;
  const preview = mergeSvd(local, next);
  expect(preview.updated).toContain("GPIO.CTRL");
  expect(preview.removed).toContain("UART.TX");
  expect(preview.candidates).toEqual([
    { from: "GPIO.DATA", to: "GPIO.OUTPUT" },
  ]);
  expect(preview.added).toContain("TIMER.CMP2");
  const choices = Object.fromEntries<"local" | "incoming">(
    preview.conflicts.map((c) => [
      c.key,
      c.property === "delete" ? "incoming" : "local",
    ]),
  );
  const result = mergeSvd(local, next, {
    choices,
    renames: { "GPIO.DATA": "GPIO.OUTPUT" },
  });
  expect(result.conflicts).toEqual([]);
  const project = parseProject(JSON.stringify(result.project));
  expect(project.document.figures[0]).toMatchObject({
    id: "register-fields.GPIO.DATA",
    caption: { zh: "我的注释" },
  });
  expect(
    project.views.find((v) => v.id === "register-fields.GPIO.DATA"),
  ).toMatchObject({ targetId: "GPIO.OUTPUT", bitsPerRow: 8 });
  expect(project.diagram.registers![0].description).toBe("local");
  expect(project.diagram.registers?.some((r) => r.id === "UART.TX")).toBe(
    false,
  );
  expect(local.diagram.registers?.some((r) => r.id === "UART.TX")).toBe(true);
  expect(mergeSvd(project, next)).toMatchObject({
    added: [],
    removed: [],
    updated: [],
    conflicts: [],
  });
  expect(() => mergeSvd(local, importSvd(xml).project)).toThrow("不一致");
});

test("large peripherals use one shared register collection", () => {
  const { project } = importSvd(sample().replace("<dim>2", "<dim>1000"), {
    peripheralName: "TIMER",
  });
  expect(project.diagram.registers).toHaveLength(1000);
  expect(project.views).toHaveLength(1002);
  expect(parseProject(JSON.stringify(project)).document.figures).toHaveLength(
    1002,
  );
});

test("narrow registers inherit the low mask bits and XML text is decoded once", () => {
  const narrow = sample()
    .replace("<name>RX</name>", "<name>RX</name><size>8</size>")
    .replace("Receive data", "RX &amp; data");
  expect(
    importSvd(narrow, { peripheralName: "UART" }).project.diagram.registers![0],
  ).toMatchObject({
    size: 8,
    resetMask: "0xFF",
    description: "RX & data",
    resetValue: "0x00",
  });
});
