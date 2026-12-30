import type { ChipPort, ChipNet, ChipNetEndpoint, Point } from "./model.js";

/** Evenly spaced external signals on one edge of a block. */
export function portBank(
  componentId: string,
  side: ChipPort["side"],
  start: Point,
  pitch: number,
  signals: {
    id: string;
    label: string;
    direction: NonNullable<ChipPort["direction"]>;
  }[],
) {
  const horizontal = side === "top" || side === "bottom";
  const ports: ChipPort[] = signals.map((signal, index) => ({
    ...signal,
    componentId,
    side,
    compact: true,
    position: {
      x: start.x + (horizontal ? pitch * index : 0),
      y: start.y + (horizontal ? 0 : pitch * index),
    },
  }));
  const nets: ChipNet[] = ports.map(({ id, direction }) => ({
    id,
    source: direction === "in" ? { portId: id } : { componentId },
    target: direction === "in" ? { componentId } : { portId: id },
    arrow: direction === "inout" ? "both" : true,
  }));
  return { ports, nets };
}

/** Expand a shared trunk into routable, independently traceable branches. */
export function busBranches(
  busId: string,
  source: ChipNetEndpoint,
  trunk: Point[],
  taps: { id: string; target: ChipNetEndpoint; at: Point }[],
): ChipNet[] {
  return taps.map(({ id, target, at }) => ({
    id,
    busId,
    source,
    target,
    bus: true,
    arrow: false,
    route: [...trunk, at],
  }));
}
