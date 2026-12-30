import {
  normalizeNets,
  type ChipDiagram,
  type ChipFrame,
} from "@chipcanvas/core";

// Only connected, selected clock inputs contribute to the frequency.
export function analyzeMcu(d: ChipDiagram) {
  const rates = new Map<string, number | null>(),
    inactive = new Set<string>(),
    selected = new Set<string>();
  const nodes = new Map(d.components.map((c) => [c.id, c]));
  const feeds = new Map<string, string[]>();
  const irq = d.components
    .filter((c) => c.irq && !c.irq.masked)
    .sort(
      (a, b) =>
        a.irq!.priority - b.irq!.priority || a.irq!.channel - b.irq!.channel,
    )[0];
  for (const net of normalizeNets(d)) {
    const src = nodes.get(net.source.componentId ?? ""),
      dst = nodes.get(net.target.componentId ?? "");
    if (src?.irq?.masked) {
      inactive.add(net.id);
      continue;
    }
    if (src?.irq && src === irq) selected.add(net.id);
    if (!dst || !src || net.kind === "control") continue;
    if (dst.selectPin && net.target.pin !== undefined) {
      if (dst.selectPin !== net.target.pin) {
        inactive.add(net.id);
        continue;
      }
      selected.add(net.id);
    }
    if (net.kind === "clock" || src.clock || src.shape === "mux") {
      if (!feeds.has(dst.id)) feeds.set(dst.id, []);
      feeds.get(dst.id)!.push(src.id);
    }
  }
  function rate(id: string): number | null {
    if (rates.has(id)) return rates.get(id)!;
    rates.set(id, null);
    const clock = nodes.get(id)?.clock,
      inputs = feeds.get(id);
    const source =
      clock?.sourceMHz ?? (inputs?.length === 1 ? rate(inputs[0]) : null);
    const value =
      source === null
        ? null
        : (source * (clock?.multiply ?? 1)) / (clock?.divide ?? 1);
    if (value !== null && Number.isFinite(value)) rates.set(id, value);
    return rates.get(id)!;
  }
  for (const c of d.components) if (c.clock) rate(c.id);
  return { rates, inactive, selected, winner: irq?.id };
}
export function frameLayout(frame: ChipFrame) {
  const total = frame.fields.reduce((n, f) => n + f.bits, 0);
  const width = Math.max(820, frame.fields.length * 86 + 20);
  // Reserve enough space for one-bit fields to retain a readable name.
  let available = width,
    bits = total,
    start = 0,
    x = 55;
  for (const field of [...frame.fields].sort((a, b) => a.bits - b.bits)) {
    if ((field.bits * available) / bits >= 76) break;
    available -= 76;
    bits -= field.bits;
  }
  const unit = available / bits;
  const fields = frame.fields.map((f) => {
    const size = Math.max(76, f.bits * unit);
    const cell = { ...f, start, x, width: size };
    x += size;
    start += f.bits;
    return cell;
  });
  return { fields, total, width, unit };
}
