import { XMLParser, XMLValidator } from "fast-xml-parser";
import type {
  ChipAccess,
  ChipBitField,
  ChipModifiedWriteValues,
  ChipRegister,
} from "@chipcanvas/core";
import {
  createProject,
  figureFor,
  hex,
  regionWarnings,
  type ChipMemoryRegion,
  type ChipProject,
  type ChipView,
} from "@chipcanvas/core";

type Defaults = {
  size?: string;
  access?: ChipAccess;
  resetValue?: string;
  resetMask?: string;
};
type ArraySpec = { dim?: string; dimIncrement?: string; dimIndex?: string };
function quantity(text?: string) {
  const raw = text?.replace(/^#/, "0b").replace(/(?:u?l+|u)$/i, "");
  if (!raw || !/^(0x[0-9a-f]+|0b[01]+|[0-9]+)$/i.test(raw) || raw.length > 1026)
    throw new Error("SVD 数值无效：" + text);
  return BigInt(raw);
}
function suffix(spec: ArraySpec, name: string, i: number, count: number) {
  const range = spec.dimIndex?.match(/^([A-Za-z]|\d+)-([A-Za-z]|\d+)$/);
  const index = range
    ? /^\d/.test(range[1])
      ? String(Number(range[1]) + i)
      : String.fromCharCode(range[1].charCodeAt(0) + i)
    : (spec.dimIndex?.split(",")[i]?.trim() ?? String(i));
  return name.includes("%s")
    ? name.replace("%s", index)
    : count > 1
      ? name + "[" + index + "]"
      : name;
}

type Field = ArraySpec & {
  enumeratedValues?: {
    enumeratedValue?: { name: string; value?: string; description?: string }[];
  }[];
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
type Block = Defaults &
  ArraySpec & {
    description?: string;
    name: string;
    size?: string;
    addressOffset?: string;
    derivedFrom?: string;
    access?: ChipAccess;
    modifiedWriteValues?: ChipModifiedWriteValues;
    fields?: { field?: Field[] };
    register?: Block[];
    cluster?: Block[];
  };
type Peripheral = Block & {
  baseAddress: string;
  registers?: Block;
  addressBlock?: { offset: string; size: string; usage?: string }[];
};
type Device = Defaults & {
  addressUnitBits?: string;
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
  const all = block.fields?.field ?? [];
  const index = new Map(all.map((f) => [f.name, f]));
  const bits = all
    .flatMap((original) => {
      let field = original;
      const seen = new Set<Field>();
      while (field.derivedFrom) {
        const base = index.get(field.derivedFrom.split(".").at(-1)!);
        if (!base || seen.has(base))
          throw new Error(block.name + " 位域继承无效 " + field.derivedFrom);
        seen.add(base);
        field = { ...base, ...field, derivedFrom: base.derivedFrom };
      }
      const range = field.bitRange?.match(/^\[(\d+):(\d+)\]$/);
      const to = integer(range?.[2] ?? field.lsb ?? field.bitOffset);
      const from =
        range || field.msb !== undefined
          ? integer(range?.[1] ?? field.msb)
          : to + integer(field.bitWidth ?? "1") - 1;
      if (!field.name || to > from || from >= size)
        throw new Error(`${block.name}.${field.name} 位域越界`);
      const count = integer(field.dim ?? "1");
      const step = count > 1 ? integer(field.dimIncrement) : 0;
      if (!count || count > size || from + (count - 1) * step >= size)
        throw new Error(field.name + " 位域数组越界");
      return Array.from({ length: count }, (_, i) => ({
        id: suffix(field, field.name, i, count),
        name: suffix(field, field.name, i, count),
        reserved: /^reserved(?:_?\d+)?$/i.test(field.name),
        values: field.enumeratedValues?.flatMap((e) => e.enumeratedValue ?? []),
        description: field.description,
        from: from + i * step,
        to: to + i * step,
        access: field.access ?? block.access,
        modifiedWriteValues:
          field.modifiedWriteValues ?? block.modifiedWriteValues,
      }));
    })
    .sort((a, b) => b.from - a.from);
  const result: ChipBitField[] = [];
  let high = size - 1;
  for (const field of bits) {
    if (field.from > high)
      throw new Error(`${block.name}.${field.name} 位域重叠`);
    if (field.from < high)
      result.push({
        name: "Reserved",
        reserved: true,
        from: high,
        to: field.from + 1,
      });
    result.push(field);
    high = field.to - 1;
  }
  if (high >= 0)
    result.push({
      name: bits.length ? "Reserved" : block.name,
      reserved: !!bits.length,
      from: high,
      to: 0,
    });
  return result;
}

export type SvdOptions = { peripheralName?: string };
export type SvdResult = { project: ChipProject; warnings: string[] };
export function importSvd(
  xml: string,
  { peripheralName }: SvdOptions = {},
): SvdResult {
  if (/<!DOCTYPE/i.test(xml)) throw new Error("SVD 不支持自定义 DTD");
  const check = XMLValidator.validate(xml);
  if (check !== true)
    throw new Error(`SVD XML 第 ${check.err.line} 行：${check.err.msg}`);
  const parser = new XMLParser({
    parseTagValue: false,
    ignoreAttributes: false,
    attributeNamePrefix: "",
    removeNSPrefix: true,
    processEntities: true,
    isArray: (name) =>
      [
        "peripheral",
        "register",
        "cluster",
        "field",
        "addressBlock",
        "enumeratedValues",
        "enumeratedValue",
      ].includes(name),
  });
  const device: Device = parser.parse(xml).device;
  const peripherals = device?.peripherals?.peripheral ?? [];
  const warnings: string[] = [],
    registers: ChipRegister[] = [];
  const byName = new Map(peripherals.map((p) => [p.name, p]));
  if (byName.size !== peripherals.length) throw new Error("外设名称重复");
  if (device?.addressUnitBits && integer(device.addressUnitBits) !== 8)
    throw new Error("目前仅支持按字节寻址的 SVD");
  const regions: ChipMemoryRegion[] = [];
  const views: ChipView[] = [];
  const project = createProject({
    title: device?.name || "SVD",
    components: [],
    connections: [],
    registers,
    regions,
  });
  const figures: ChipProject["document"]["figures"] = [];
  project.document.figures = figures;
  project.views = views;
  function add(kind: ChipView["kind"], name: string, en: string, zh: string) {
    const view: ChipView = {
      id: kind + (name ? "." + name : ""),
      kind,
      targetId: name || undefined,
      placements: {},
    };
    views.push(view);
    figures.push(figureFor(view, { en, zh }));
  }
  add("memory-map", "", "Device Memory Map", "设备地址映射");
  const ids = new Set<string>();
  let remaining = 50000;
  const globalBlocks = new Map<string, Block>();
  const blockParents = new WeakMap<Block, Block | undefined>();
  const blockPaths = new WeakMap<Block, string>();
  const childNames = new WeakMap<Block, Map<string, Block>>();
  function indexBlocks(parent: Block, path: string, depth = 0) {
    if (depth > 64) throw new Error("SVD cluster 嵌套过深");
    const children = [...(parent.register ?? []), ...(parent.cluster ?? [])];
    const names = new Map<string, Block>();
    childNames.set(parent, names);
    for (const child of children) {
      names.set(child.name, child);
      const childPath = `${path}.${child.name}`;
      globalBlocks.set(childPath, child);
      blockParents.set(child, parent);
      blockPaths.set(child, childPath);
      indexBlocks(child, childPath, depth + 1);
    }
  }
  for (const peripheral of peripherals) {
    if (peripheral.registers)
      indexBlocks(peripheral.registers, peripheral.name);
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
      const result = inherited
        ? { ...inherited, ...field, derivedFrom: inherited.derivedFrom }
        : field;
      const index = merged.findIndex(
        (candidate) => candidate.name === field.name,
      );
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
    if (seen.size > 64) throw new Error("SVD 寄存器继承过深");
    if (seen.has(item)) throw new Error("寄存器循环继承 " + item.name);
    if (!item.derivedFrom) return item;
    seen.add(item);
    const reference = item.derivedFrom;
    const local =
      childNames.get(parent)?.get(reference) ??
      [...(parent.register ?? []), ...(parent.cluster ?? [])].find(
        (b) => b.name === reference,
      );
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
    offset: bigint,
    defaults: Defaults,
    peripheral: string,
    base: bigint,
    depth = 0,
  ) {
    if (depth > 64) throw new Error("SVD cluster 嵌套过深");
    for (const original of [
      ...(parent.register ?? []),
      ...(parent.cluster ?? []),
    ]) {
      const item = resolveBlock(original, parent, prefix);
      const count = integer(item.dim ?? "1");
      const step = count > 1 ? quantity(item.dimIncrement) : 0n;
      if (!count || !item.name) throw new Error(prefix + " 名称或数组长度无效");
      const inherited = { ...defaults, ...item };
      for (let i = 0; i < count; i++) {
        if (--remaining < 0) throw new Error("请按外设分别导入 SVD");
        const label = prefix + "." + suffix(item, item.name, i, count);
        const relative =
          offset + quantity(item.addressOffset) + BigInt(i) * step;
        if (item.register || item.cluster) {
          visit(item, label, relative, inherited, peripheral, base, depth + 1);
          continue;
        }
        if (ids.has(label)) throw new Error("重复寄存器 " + label);
        ids.add(label);
        const size = integer(inherited.size);
        if (!size || size > 1024) throw new Error(label + " 位宽无效");
        function word(raw?: string, inheritedMask = false) {
          if (raw === undefined) return;
          const value = quantity(raw);
          if (value >= 1n << BigInt(size)) {
            if (inheritedMask)
              return hex(BigInt.asUintN(size, value), Math.ceil(size / 4));
            throw new Error(label + " 复位值或掩码超出位宽");
          }
          return hex(value, Math.ceil(size / 4));
        }
        registers.push({
          id: label,
          label,
          peripheral,
          size,
          description: item.description,
          offset: hex(relative, 2),
          address: hex(base + relative, 8),
          resetValue: word(inherited.resetValue),
          resetMask: word(inherited.resetMask, item.resetMask === undefined),
          bits: fields({ ...item, access: inherited.access }, size),
          position: { x: 0, y: 0 },
          access: inherited.access,
        });
      }
    }
  }
  function resolve(p: Peripheral, seen = new Set<Peripheral>()): Peripheral {
    if (seen.size > 64) throw new Error("SVD 外设继承过深");
    if (seen.has(p)) throw new Error("外设循环继承 " + p.name);
    if (!p.derivedFrom) return p;
    const base = byName.get(p.derivedFrom);
    if (!base) {
      warnDerived(p.name, p.derivedFrom);
      return p;
    }
    seen.add(p);
    const parent = resolve(base, seen);
    return {
      ...parent,
      ...p,
      registers: mergeBlocks(
        parent.registers ?? ({} as Block),
        p.registers ?? ({} as Block),
      ),
    };
  }
  const names = new Set<string>();
  for (const original of peripherals) {
    const p = resolve(original);
    const count = integer(p.dim ?? "1");
    if (!p.name || count > 50000 || !count)
      throw new Error("外设名称或数量无效");
    for (let i = 0; i < count; i++) {
      const name = suffix(p, p.name, i, count);
      if (peripheralName && peripheralName !== name) continue;
      if (names.has(name)) throw new Error("重复外设 " + name);
      names.add(name);
      const base =
        quantity(p.baseAddress) +
        (i ? BigInt(i) * quantity(p.dimIncrement) : 0n);
      const start = registers.length;
      if (p.registers)
        visit(
          p.registers,
          name,
          0n,
          {
            size: p.size ?? device.size ?? device.width ?? "32",
            access: p.access ?? device.access,
            resetMask: p.resetMask ?? device.resetMask,
            resetValue: p.resetValue ?? device.resetValue,
          },
          name,
          base,
        );
      const rows = registers
        .slice(start)
        .sort((a, b) =>
          BigInt(a.offset!) < BigInt(b.offset!)
            ? -1
            : BigInt(a.offset!) > BigInt(b.offset!)
              ? 1
              : 0,
        );
      if (!rows.length) warnings.push(name + " 没有可展开的寄存器");
      else {
        add("register-map", name, name + " Register Map", name + " 寄存器总表");
        for (const r of rows)
          add(
            "register-fields",
            r.id,
            r.id + " Register",
            r.id + " 寄存器位域",
          );
      }
      if (p.addressBlock?.length) {
        const blocks = p.addressBlock.map((b) => ({
          start: quantity(b.offset),
          end: quantity(b.offset) + quantity(b.size),
        }));
        for (const r of rows) {
          const offset = quantity(r.offset);
          if (
            !blocks.some(
              (b) =>
                offset >= b.start &&
                offset + BigInt(Math.ceil(r.size! / 8)) <= b.end,
            )
          )
            warnings.push(r.id + " 超出已声明的 addressBlock");
        }
        for (const block of p.addressBlock) {
          const offset = quantity(block.offset);
          const length = quantity(block.size);
          if (!length) throw new Error(name + " 地址块大小无效");
          regions.push({
            id: name + "@" + hex(offset),
            label:
              name +
              (p.addressBlock.length > 1
                ? " " + (block.usage ?? hex(offset))
                : ""),
            start: hex(base + offset, 8),
            end: hex(base + offset + length - 1n, 8),
            access: p.access ?? device.access,
            origin: "declared",
          });
        }
      } else if (rows.length) {
        const end = rows.reduce((max, r) => {
          const last = BigInt(r.address!) + BigInt(Math.ceil(r.size! / 8)) - 1n;
          return max > last ? max : last;
        }, base);
        regions.push({
          id: name + "@inferred",
          label: name,
          start: rows[0].address!,
          end: hex(end, 8),
          access: p.access ?? device.access,
          origin: "inferred",
        });
        warnings.push(name + " 缺少 addressBlock，范围按已知寄存器推断");
      }
    }
  }
  if (peripheralName && !names.size)
    throw new Error("未知外设：" + peripheralName);
  if (!regions.length) throw new Error("未找到 SVD 寄存器或地址块");
  if (new Set(regions.map((r) => r.id)).size !== regions.length)
    throw new Error("地址块标识重复");
  warnings.push(...regionWarnings(regions));
  project.sources = [
    {
      kind: "svd",
      device: project.title,
      peripheralName,
      xml,
      warnings,
      baseline: structuredClone({ registers, regions }),
    },
  ];
  return { project, warnings };
}
