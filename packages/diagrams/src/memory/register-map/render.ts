import type { Data, DrawingContext } from "../layout.js";
import { accessLabel } from "@chipcanvas/core";
export function registerMap(ctx: DrawingContext, { groups }: Data) {
  const { narrow, zh, view, table } = ctx;
  const rows = [...(groups.get(view.targetId!) ?? [])].sort((a, b) =>
    BigInt(a.offset!) < BigInt(b.offset!)
      ? -1
      : BigInt(a.offset!) > BigInt(b.offset!)
        ? 1
        : 0,
  );
  if (!rows.length) throw new Error("未找到外设 " + view.targetId);
  table(
    zh
      ? ["偏移 / 地址", "寄存器", "访问", "复位值", "说明"]
      : [
          narrow ? "Offset /\nAddress" : "Offset / Address",
          "Register",
          "Access",
          "Reset",
          narrow ? "Notes" : "Description",
        ],
    narrow ? [0.27, 0.21, 0.18, 0.17, 0.17] : [0.215, 0.18, 0.11, 0.165, 0.33],
    rows.map((r) => [
      r.offset + "\n" + r.address,
      r.label.startsWith(r.peripheral + ".")
        ? r.label.slice(r.peripheral!.length + 1)
        : r.label,
      accessLabel(r.access),
      r.resetValue ?? "—",
      r.description ?? "—",
    ]),
    rows.map((r) => ({ kind: "register", registerId: r.id })),
  );
}
