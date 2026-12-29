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
  const { diagram } = importSvd(xml);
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
  const { diagram } = importSvd(xml, "TIM2");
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
  const { diagram, warnings } = importSvd(input);
  expect(warnings).toEqual([]);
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
