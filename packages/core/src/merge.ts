import type { ChipProject } from "./project.js";
import type { ChipRegister, ChipMemoryRegion } from "./model.js";

export type MergeChoice = "local" | "incoming";
export type MergeOptions = {
  choices?: Record<string, MergeChoice>;
  /** Confirm a proposed old register ID -> new register ID match. */
  renames?: Record<string, string>;
};
export type MergeConflict = {
  key: string;
  id: string;
  property: string;
  local: unknown;
  incoming: unknown;
};
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const index = <T extends { id: string }>(items: T[]) =>
  new Map(items.map((item) => [item.id, item]));

/** Pure preview. Callers must resolve all conflicts before accepting the result. */
export function mergeSvd(
  current: ChipProject,
  incoming: ChipProject,
  options: MergeOptions = {},
) {
  const previous = current.sources[0],
    source = incoming.sources[0];
  if (
    !source ||
    !previous ||
    source.device !== previous.device ||
    source.peripheralName !== previous.peripheralName
  )
    throw new Error("设备或外设选择与上次导入不一致");
  const project = structuredClone(current);
  const added: string[] = [],
    removed: string[] = [],
    updated: string[] = [];
  const conflicts: MergeConflict[] = [];
  const candidates: { from: string; to: string }[] = [];
  const renames = new Map(Object.entries(options.renames ?? {}));
  const oldRegs = index(previous.baseline.registers),
    newRegs = index(source.baseline.registers);
  const addresses = new Map<string, string[]>();
  for (const r of newRegs.values())
    if (!oldRegs.has(r.id) && r.address) {
      const key = r.peripheral + ":" + r.address;
      addresses.set(key, [...(addresses.get(key) ?? []), r.id]);
    }
  for (const r of oldRegs.values())
    if (!newRegs.has(r.id)) {
      for (const to of addresses.get(r.peripheral + ":" + r.address) ?? [])
        candidates.push({ from: r.id, to });
    }
  if (
    new Set(renames.values()).size !== renames.size ||
    [...renames].some(
      ([from, to]) => !candidates.some((c) => c.from === from && c.to === to),
    )
  )
    throw new Error("无效的寄存器重命名匹配");
  function choose(
    id: string,
    property: string,
    local: unknown,
    value: unknown,
  ) {
    const key = JSON.stringify([id, property]);
    const choice = options.choices?.[key];
    if (!choice) conflicts.push({ key, id, property, local, incoming: value });
    return choice === "incoming" ? value : local;
  }
  function merge<T extends ChipRegister | ChipMemoryRegion>(
    base: T[],
    local: T[],
    fresh: T[],
  ): T[] {
    const before = index(base),
      next = index(fresh);
    const rows: T[] = [];
    for (const row of local) {
      const original = before.get(row.id);
      const id = renames.get(row.id) ?? row.id;
      const other = next.get(id);
      next.delete(id);
      if (!original) {
        rows.push(
          other && !same(other, row)
            ? (choose(id, "add", row, other) as T)
            : row,
        );
      } else if (!other) {
        removed.push(row.id);
        if (choose(row.id, "delete", row, null)) rows.push(row);
      } else {
        if (!same(original, other)) updated.push(id);
        for (const key of new Set([
          ...Object.keys(original),
          ...Object.keys(other),
        ]) as Set<keyof T>) {
          if (same(original[key], other[key])) continue;
          const value =
            same(original[key], row[key]) || same(row[key], other[key])
              ? other[key]
              : choose(id, String(key), row[key], other[key]);
          if (value === undefined) delete row[key];
          else row[key] = structuredClone(value) as T[keyof T];
        }
        rows.push(row);
      }
    }
    for (const row of next.values()) {
      if (before.has(row.id)) {
        if (
          !same(before.get(row.id), row) &&
          choose(row.id, "restore", null, row)
        )
          rows.push(structuredClone(row));
      } else {
        rows.push(structuredClone(row));
        added.push(row.id);
      }
    }
    return rows;
  }
  const regs = (project.diagram.registers = merge(
    previous.baseline.registers,
    project.diagram.registers ?? [],
    source.baseline.registers,
  ));
  project.diagram.regions = merge(
    previous.baseline.regions,
    project.diagram.regions ?? [],
    source.baseline.regions,
  );
  const ids = index(regs);
  const peripherals = new Set(regs.map((r) => r.peripheral));
  const figures = project.document.figures;
  const incomingViews = index(incoming.views);
  const incomingFigures = index(incoming.document.figures);
  const covered = new Set<string>();
  project.views = project.views.filter((v) => {
    if (v.kind === "register-fields" && v.targetId) {
      const renamed = renames.get(v.targetId);
      if (renamed) {
        const title = incomingFigures.get("register-fields." + renamed)?.title;
        for (const f of figures)
          if (f.viewId === v.id && title) {
            if (f.title.en === v.targetId + " Register") f.title.en = title.en;
            if (f.title.zh === v.targetId + " 寄存器位域")
              f.title.zh = title.zh;
          }
        v.targetId = renamed;
      }
      if (!ids.has(v.targetId)) return false;
    }
    if (v.kind === "register-map" && !peripherals.has(v.targetId)) return false;
    covered.add(JSON.stringify([v.kind, v.targetId]));
    return true;
  });
  const kept = index(project.views);
  project.document.figures = figures.filter((f) => kept.has(f.viewId));
  const figureIds = index(project.document.figures);
  for (const v of incomingViews.values()) {
    if (covered.has(JSON.stringify([v.kind, v.targetId]))) continue;
    if (v.kind === "register-fields" && !ids.has(v.targetId!)) continue;
    if (v.kind === "register-map" && !peripherals.has(v.targetId)) continue;
    let id = v.id;
    while (kept.has(id) || figureIds.has(id)) id += "-new";
    const view = { ...structuredClone(v), id };
    const figure = {
      ...structuredClone(incomingFigures.get(v.id)!),
      id,
      viewId: id,
    };
    project.views.push(view);
    project.document.figures.push(figure);
    kept.set(id, view);
    figureIds.set(id, figure);
  }
  project.sources = [structuredClone(source)];
  return { project, added, removed, updated, conflicts, candidates };
}
