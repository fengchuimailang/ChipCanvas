import { XMLParser, XMLValidator } from "fast-xml-parser";
import type {
  ChipAccess,
  ChipBitField,
  ChipModifiedWriteValues,
  ChipRegister,
} from "@chipcanvas/core";
import type { ImportResult } from "./index.js";

type Field = {
  name: string;
  description?: string;
  lsb?: string;
  msb?: string;
  bitRange?: string;
  bitOffset?: string;
  bitWidth?: string;
  derivedFrom?: string;
  access?: ChipAccess;
  modifiedWriteValues?: ChipModifiedWriteValues;
};
type Block = {
  name: string;
  size?: string;
  addressOffset?: string;
  dim?: string;
  dimIncrement?: string;
  dimIndex?: string;
  derivedFrom?: string;
  access?: ChipAccess;
  modifiedWriteValues?: ChipModifiedWriteValues;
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
        access: field.access ?? block.access,
        modifiedWriteValues:
          field.modifiedWriteValues ?? block.modifiedWriteValues,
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
  const globalBlocks = new Map<string, Block>();
  const blockParents = new WeakMap<Block, Block | undefined>();
  const blockPaths = new WeakMap<Block, string>();
  const childNames = new WeakMap<Block, Map<string, Block>>();
  function indexBlocks(parent: Block, path: string) {
    const children = [...(parent.register ?? []), ...(parent.cluster ?? [])];
    const names = new Map<string, Block>();
    childNames.set(parent, names);
    for (const child of children) {
      names.set(child.name, child);
      const childPath = `${path}.${child.name}`;
      globalBlocks.set(childPath, child);
      blockParents.set(child, parent);
      blockPaths.set(child, childPath);
      indexBlocks(child, childPath);
    }
  }
  for (const peripheral of peripherals) {
    if (peripheral.registers) indexBlocks(peripheral.registers, peripheral.name);
  }
  const warnedDerived = new Set<string>();
  function warnDerived(path: string, reference: string) {
    const key = `${path}:${reference}`;
    if (warnedDerived.has(key)) return;
    warnedDerived.add(key);
    warnings.push(`${path} 无法展开 derivedFrom=${reference}`);
  }
  function mergeFields(base: Field[], own: Field[]) {
    const byName = new Map(base.map((field) => [field.name, field]));
    const merged = base.map((field) => ({ ...field }));
    for (const field of own) {
      const reference = field.derivedFrom?.split(".").pop();
      const inherited = reference ? byName.get(reference) : undefined;
      const result = inherited ? { ...inherited, ...field } : field;
      delete result.derivedFrom;
      const index = merged.findIndex((candidate) => candidate.name === field.name);
      if (index >= 0) merged[index] = result;
      else merged.push(result);
    }
    return merged;
  }
  function mergeBlocks(base: Block, own: Block): Block {
    const merged: Block = { ...base, ...own };
    delete merged.derivedFrom;
    const baseRegisters = base.register ?? [];
    const ownRegisters = own.register ?? [];
    if (baseRegisters.length || ownRegisters.length) {
      const byName = new Map(baseRegisters.map((item) => [item.name, item]));
      merged.register = ownRegisters.map((item) => {
        const inherited = byName.get(item.name);
        return inherited ? mergeBlocks(inherited, item) : item;
      });
      for (const item of baseRegisters)
        if (!ownRegisters.some((candidate) => candidate.name === item.name))
          merged.register.push(item);
    }
    const baseClusters = base.cluster ?? [];
    const ownClusters = own.cluster ?? [];
    if (baseClusters.length || ownClusters.length) {
      const byName = new Map(baseClusters.map((item) => [item.name, item]));
      merged.cluster = ownClusters.map((item) => {
        const inherited = byName.get(item.name);
        return inherited ? mergeBlocks(inherited, item) : item;
      });
      for (const item of baseClusters)
        if (!ownClusters.some((candidate) => candidate.name === item.name))
          merged.cluster.push(item);
    }
    const baseFields = base.fields?.field ?? [];
    const ownFields = own.fields?.field ?? [];
    if (baseFields.length || ownFields.length)
      merged.fields = { field: mergeFields(baseFields, ownFields) };
    return merged;
  }
  function resolveBlock(
    item: Block,
    parent: Block,
    path: string,
    seen = new Set<Block>(),
  ): Block {
    if (!item.derivedFrom || seen.has(item)) return item;
    seen.add(item);
    const reference = item.derivedFrom;
    const local = childNames.get(parent)?.get(reference);
    const base =
      local ??
      globalBlocks.get(reference) ??
      globalBlocks.get(`${path}.${reference}`) ??
      globalBlocks.get(`${path.split(".")[0]}.${reference}`);
    if (!base) {
      warnDerived(path + "." + item.name, reference);
      return item;
    }
    const baseParent = blockParents.get(base);
    const basePath = blockPaths.get(base) ?? path;
    return mergeBlocks(
      resolveBlock(base, baseParent ?? parent, basePath, seen),
      item,
    );
  }
  function visit(
    parent: Block,
    prefix: string,
    base: number,
    inheritedSize: string,
  ) {
    for (const original of [
      ...(parent.register ?? []),
      ...(parent.cluster ?? []),
    ]) {
      const item = resolveBlock(original, parent, prefix);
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
            access: item.access,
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
