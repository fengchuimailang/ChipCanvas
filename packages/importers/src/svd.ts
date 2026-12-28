import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { ChipRegister, ChipBitField } from "@chipcanvas/core";
import type { ImportResult } from "./index.js";

type Field = {
  name: string;
  description?: string;
  lsb?: string;
  msb?: string;
  bitRange?: string;
  bitOffset?: string;
  bitWidth?: string;
};
type Block = {
  name: string;
  size?: string;
  addressOffset?: string;
  dim?: string;
  dimIncrement?: string;
  dimIndex?: string;
  derivedFrom?: string;
  fields?: { field?: Field[] };
  register?: Block[];
  cluster?: Block[];
};
type Peripheral = Block & { baseAddress: string; registers?: Block };
type Device = {
  name: string;
  size?: string;
  width?: string;
  peripherals?: { peripheral?: Peripheral[] };
};

function integer(text: string | undefined) {
  if (
    !text ||
    !/^(0x[0-9a-f]+|\d+)$/i.test(text) ||
    !Number.isSafeInteger(Number(text))
  )
    throw new Error(`SVD 数值无效：${text ?? "缺失"}`);
  return Number(text);
}

function fields(block: Block, size: number): ChipBitField[] {
  if (size < 1 || size > 1024) throw new Error(`${block.name} 位宽无效`);
  const bits = (block.fields?.field ?? [])
    .map((field) => {
      const range = field.bitRange?.match(/^\[(\d+):(\d+)\]$/);
      const to = integer(range?.[2] ?? field.lsb ?? field.bitOffset);
      const from =
        range || field.msb !== undefined
          ? integer(range?.[1] ?? field.msb)
          : to + integer(field.bitWidth ?? "1") - 1;
      if (!field.name || to > from || from >= size)
        throw new Error(`${block.name}.${field.name} 位域越界`);
      return {
        name: field.name,
        description: field.description,
        from,
        to,
        color: "#dbeafe",
      };
    })
    .sort((a, b) => b.from - a.from);
  const result: ChipBitField[] = [];
  let high = size - 1;
  for (const field of bits) {
    if (field.from > high)
      throw new Error(`${block.name}.${field.name} 位域重叠`);
    if (field.from < high)
      result.push({ name: "Reserved", from: high, to: field.from + 1 });
    result.push(field);
    high = field.to - 1;
  }
  if (high >= 0)
    result.push({
      name: bits.length ? "Reserved" : block.name,
      from: high,
      to: 0,
    });
  return result;
}

export function importSvd(xml: string, peripheralName?: string): ImportResult {
  const check = XMLValidator.validate(xml);
  if (check !== true)
    throw new Error(`SVD XML 第 ${check.err.line} 行：${check.err.msg}`);
  const parser = new XMLParser({
    parseTagValue: false,
    ignoreAttributes: false,
    attributeNamePrefix: "",
    removeNSPrefix: true,
    processEntities: false,
    isArray: (name) =>
      ["peripheral", "register", "cluster", "field"].includes(name),
  });
  const device: Device = parser.parse(xml).device;
  const peripherals = device?.peripherals?.peripheral ?? [];
  const warnings: string[] = [],
    registers: ChipRegister[] = [];
  const byName = new Map(peripherals.map((p) => [p.name, p]));
  if (peripheralName && !byName.has(peripheralName))
    throw new Error(`未知外设：${peripheralName}`);
  let remaining = 50000;
  function visit(
    parent: Block,
    prefix: string,
    base: number,
    inheritedSize: string,
  ) {
    for (const item of [
      ...(parent.register ?? []),
      ...(parent.cluster ?? []),
    ]) {
      if (item.derivedFrom)
        warnings.push(`${prefix}.${item.name} 未展开寄存器或簇继承`);
      const count = integer(item.dim ?? "1");
      const step = count > 1 ? integer(item.dimIncrement) : 0;
      const indices = item.dimIndex?.split(",");
      const first = Number(item.dimIndex?.match(/^(\d+)-/)?.[1] ?? 0);
      if (!count || !item.name)
        throw new Error(`${prefix} 的名称或数组长度无效`);
      const size = item.size ?? inheritedSize;
      for (let i = 0; i < count; i++) {
        if (--remaining < 0) throw new Error("请按外设分别导入 SVD");
        const suffix =
          indices?.length === count ? indices[i] : String(first + i);
        const label =
          prefix +
          "." +
          item.name.replace("%s", suffix) +
          (count > 1 && !item.name.includes("%s") ? "[" + suffix + "]" : "");
        const address = base + integer(item.addressOffset) + i * step;
        if (!Number.isSafeInteger(address))
          throw new Error(`${label} 地址超出范围`);
        if (item.register || item.cluster) visit(item, label, address, size);
        else
          registers.push({
            id: label,
            label,
            address: "0x" + address.toString(16).toUpperCase().padStart(8, "0"),
            bits: fields(item, integer(size)),
            width: Math.max(680, integer(size) * 24),
            position: { x: 50, y: 70 + registers.length * 106 },
          });
      }
    }
  }
  for (const p of peripherals) {
    if (peripheralName && p.name !== peripheralName) continue;
    let source: Peripheral | undefined = p;
    const seen = new Set<string>();
    while (
      source &&
      !source.registers &&
      source.derivedFrom &&
      !seen.has(source.name)
    ) {
      seen.add(source.name);
      source = byName.get(source.derivedFrom);
    }
    if (!source?.registers) {
      warnings.push(`${p.name} 没有可展开的寄存器`);
      continue;
    }
    visit(
      source.registers,
      p.name,
      integer(p.baseAddress),
      p.size ?? source.size ?? device.size ?? device.width ?? "32",
    );
  }
  if (!registers.length) throw new Error("未找到 SVD 寄存器");
  const title = [device.name, peripheralName, "Registers"]
    .filter(Boolean)
    .join(" · ");
  return {
    diagram: { title, components: [], connections: [], registers },
    view: { id: "svd", kind: "memory-map", placements: {} },
    warnings,
  };
}
