import type { Data, DrawingContext } from "../layout.js";
import { hex, accessLabel } from "@chipcanvas/core";
import { lines } from "@chipcanvas/primitives";
export function memoryMap(ctx: DrawingContext, { diagram }: Data) {
  const {
    w,
    narrow,
    zh,
    ink,
    muted,
    shade,
    accent,
    view,
    rect,
    label,
    paragraph,
    space,
    hit,
  } = ctx;
  const regions = [...(diagram.regions ?? [])].sort((a, b) =>
    BigInt(a.end) > BigInt(b.end) ? -1 : 1,
  );
  const sizes = regions.map((r) => BigInt(r.end) - BigInt(r.start) + 1n);
  const largest = sizes.reduce((n, s) => (s > n ? s : n), 1n);
  const proportional = view.scale === "proportional";
  paragraph(
    zh
      ? "高地址 → 低地址    /    空白区间已压缩"
      : "High to low addresses    /    Gaps compressed",
    8,
    false,
    muted,
  );
  ctx.y += 9;
  let boundary: bigint | undefined;
  const left = w * (narrow ? 0.39 : 0.32);
  regions.forEach((r, i) => {
    const gap = boundary !== undefined ? boundary - BigInt(r.end) - 1n : 0n;
    const name = lines(r.label, w - left - 16, 9);
    const meta = lines(
      hex(sizes[i]) +
        " B   ·   " +
        accessLabel(r.access) +
        "   ·   " +
        (r.origin === "inferred"
          ? zh
            ? "推断"
            : "Inferred"
          : r.origin === "manual"
            ? zh
              ? "手工"
              : "Manual"
            : zh
              ? "声明"
              : "Declared"),
      w - left - 16,
      7.5,
    );
    const addresses = [r.end, r.start].map((a) => lines(a, left - 6, 8));
    const h = Math.max(
      38,
      14 + name.length * 12 + meta.length * 10,
      10 + addresses.flat().length * 10,
      proportional ? Number((sizes[i] * 220n) / largest) : 0,
    );
    space(h + 24);
    if (gap > 0n) {
      label(left + 6, ctx.y + 12, "//   " + hex(gap) + " B", 8, false, muted);
      ctx.y += 18;
    }
    boundary =
      boundary === undefined || BigInt(r.start) < boundary
        ? BigInt(r.start)
        : boundary;
    addresses[0].forEach((s, j) => label(0, ctx.y + 10 + j * 10, s, 8));
    addresses[1].forEach((s, j) =>
      label(0, ctx.y + h - 5 - (addresses[1].length - 1 - j) * 10, s, 8),
    );
    hit(
      "region:" + r.id,
      { kind: "region", regionId: r.id },
      left,
      ctx.y,
      w - left,
      h,
    );
    rect(left, ctx.y, w - left, h, i % 2 ? "white" : shade, ink);
    if (proportional)
      rect(left, ctx.y, 3, Number((sizes[i] * 220n) / largest), accent);
    const top = ctx.y + (h - name.length * 12 - meta.length * 10) / 2;
    name.forEach((s, j) => label(left + 8, top + 10 + j * 12, s, 9, true));
    meta.forEach((s, j) =>
      label(
        left + 8,
        top + name.length * 12 + 9 + j * 10,
        s,
        7.5,
        false,
        muted,
      ),
    );
    ctx.y += h;
  });
  if (proportional)
    paragraph(
      zh ? "左侧竖条表示相对容量" : "Left bars show relative capacity",
      8,
    );
}
