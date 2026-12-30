import type { Data, DrawingContext } from "../layout.js";
import { accessLabel } from "@chipcanvas/core";
import { lines, bitBounds } from "@chipcanvas/primitives";
export function registerFields(ctx: DrawingContext, { registers }: Data) {
  const {
    w,
    narrow,
    zh,
    color,
    ink,
    muted,
    shade,
    view,
    rect,
    label,
    paragraph,
    space,
    table,
    hit,
  } = ctx;
  const r = registers.get(view.targetId!);
  if (!r?.size) throw new Error("未找到寄存器 " + view.targetId);
  paragraph(
    [
      r.address,
      r.size + " bit",
      accessLabel(r.access),
      (zh ? "复位 " : "Reset ") + (r.resetValue ?? "—"),
      (zh ? "掩码 " : "Mask ") + (r.resetMask ?? "—"),
    ].join("    ·    "),
    8,
    false,
    muted,
  );
  if (r.description) paragraph(r.description);
  const n = Math.min(
    r.size,
    view.bitsPerRow ?? (narrow ? 8 : 16),
    narrow ? 16 : 32,
  );
  const bits = [...r.bits].sort((a, b) => b.from - a.from);
  const access = (bit: (typeof bits)[number]) =>
    bit.modifiedWriteValues === "oneToClear"
      ? "W1C"
      : accessLabel(bit.access ?? r.access);
  const reset = r.resetValue !== undefined ? BigInt(r.resetValue) : undefined;
  const mask = r.resetMask !== undefined ? BigInt(r.resetMask) : -1n;
  const active = bits.filter((b) => !b.reserved);
  const numbers = new Map(active.map((bit, i) => [bit, String(i + 1)]));
  for (let low = Math.floor((r.size - 1) / n) * n; low >= 0; low -= n) {
    space(70);
    ctx.y += 19;
    const high = Math.min(low + n, r.size) - 1;
    const unit = w / n;
    for (let i = high; i >= low; i--) {
      const x = (high - i) * unit;
      label(x + unit / 2, ctx.y - 4, String(i), 7, false, muted, true);
      const shift = BigInt(i);
      const val =
        reset === undefined || !((mask >> shift) & 1n)
          ? "x"
          : String((reset >> shift) & 1n);
      rect(x, ctx.y + 31, unit, 13, "white", muted);
      label(x + unit / 2, ctx.y + 40, val, 7, false, ink, true);
    }
    for (const bit of bits) {
      const from = Math.min(bit.from, high),
        to = Math.max(bit.to, low);
      if (from < to) continue;
      const { x, width: wide } = bitBounds(high, from, to, unit, ctx.y, 31);
      if (!bit.reserved) {
        const fieldId = bit.id ?? bit.name;
        hit(
          JSON.stringify([r.id, fieldId, low]),
          {
            kind: "field",
            registerId: r.id,
            fieldId,
            unit,
            msb: from === bit.from,
            lsb: to === bit.to,
          },
          x,
          ctx.y,
          wide,
          31,
        );
      }
      rect(
        x,
        ctx.y,
        wide,
        31,
        bit.reserved ? "#e5e5e5" : color ? shade : "white",
        ink,
      );
      const raw = bit.reserved ? (zh ? "保留" : "Reserved") : bit.name;
      const name =
        lines(raw, wide - 2, 7).length > 1
          ? bit.reserved
            ? "—"
            : numbers.get(bit)!
          : raw;
      label(
        x + wide / 2,
        ctx.y + 13,
        name,
        lines(name, wide - 2, 8).length > 1 ? 7 : 8,
        true,
        ink,
        true,
      );
      const a = access(bit);
      if (!bit.reserved && lines(a, wide - 2, 7).length === 1)
        label(x + wide / 2, ctx.y + 25, a, 7, false, muted, true);
    }
    ctx.y += 48;
  }
  ctx.y += 5;
  table(
    zh
      ? ["序号", "位", "字段", "访问", "说明"]
      : ["#", "Bits", "Field", "Access", "Description"],
    [0.08, 0.14, 0.24, 0.16, 0.38],
    active.map((b, i) => [
      String(i + 1),
      b.from === b.to ? String(b.to) : b.from + ":" + b.to,
      b.name,
      access(b),
      [
        b.description,
        b.modifiedWriteValues,
        ...(b.values ?? []).map((v) =>
          [v.value, v.name, v.description].filter(Boolean).join(" · "),
        ),
      ]
        .filter(Boolean)
        .join("\n") || "—",
    ]),
  );
}
