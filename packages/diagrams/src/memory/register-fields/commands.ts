import type { ChipRegister, ChipBitField } from "@chipcanvas/core";

export type FieldEdit = {
  fieldId: string;
  msb?: number;
  lsb?: number;
  name?: string;
  description?: string;
};

export function fieldLimits(register: ChipRegister, field: ChipBitField) {
  const others = register.bits.filter((b) => b !== field && !b.reserved);
  return {
    max:
      Math.min(
        register.size!,
        ...others.filter((b) => b.to > field.from).map((b) => b.to),
      ) - 1,
    min:
      Math.max(
        -1,
        ...others.filter((b) => b.from < field.to).map((b) => b.from),
      ) + 1,
  };
}

/** Edit one field without changing any other named field. Only gaps can be consumed. */
export function editField(
  register: ChipRegister,
  edit: FieldEdit,
): ChipRegister {
  const bit = register.bits.find(
    (b) => !b.reserved && (b.id ?? b.name) === edit.fieldId,
  );
  if (!bit || !register.size) throw new Error("未知位域 " + edit.fieldId);
  const from = edit.msb ?? bit.from,
    to = edit.lsb ?? bit.to;
  const { min, max } = fieldLimits(register, bit);
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < to ||
    to < min ||
    from > max
  )
    throw new Error("位域越界或与相邻字段重叠");
  const name = edit.name?.trim() ?? bit.name;
  if (
    !name ||
    register.bits.some((b) => b !== bit && !b.reserved && b.name === name)
  )
    throw new Error("位域名称为空或重复");
  const updated = {
    ...bit,
    id: edit.fieldId,
    name,
    from,
    to,
    description: edit.description ?? bit.description,
  };
  const bits: ChipBitField[] = [];
  for (const other of register.bits) {
    if (other === bit) {
      bits.push(updated);
      continue;
    }
    if (!other.reserved || other.from < to || other.to > from) bits.push(other);
    else {
      if (other.from > from) bits.push({ ...other, to: from + 1 });
      if (other.to < to) bits.push({ ...other, from: to - 1 });
    }
  }
  if (from < bit.from)
    bits.push({
      name: "Reserved",
      reserved: true,
      from: bit.from,
      to: Math.max(bit.to, from + 1),
    });
  if (to > bit.to)
    bits.push({
      name: "Reserved",
      reserved: true,
      from: Math.min(to - 1, bit.from),
      to: bit.to,
    });
  const ordered: ChipBitField[] = [];
  for (const item of bits.sort((a, b) => b.from - a.from)) {
    const last = ordered.at(-1);
    if (
      last?.reserved &&
      item.reserved &&
      last.name === "Reserved" &&
      item.name === "Reserved" &&
      Object.keys(item).every((key) =>
        ["name", "from", "to", "reserved"].includes(key),
      ) &&
      Object.keys(last).every((key) =>
        ["name", "from", "to", "reserved"].includes(key),
      ) &&
      last.to === item.from + 1
    )
      ordered[ordered.length - 1] = { ...last, to: item.to };
    else ordered.push(item);
  }
  return { ...register, bits: ordered };
}
