type Pin = readonly [number, number];
export type SymbolDefinition = {
  path: string;
  pins: Record<string, Pin>;
  mark?: string;
};
const two = { a: [-24, 0], b: [24, 0] } as const;
const binary = { a: [-32, -9], b: [-32, 9], y: [32, 0] } as const;
const unary = { a: [-32, 0], y: [32, 0] } as const;
function gate(
  type: "and" | "or" | "xor" | "buffer",
  invert = false,
): SymbolDefinition {
  const shape =
    type === "and"
      ? "M-18 -18H0A18 18 0 0 1 0 18H-18Z M-32 -9H-18M-32 9H-18"
      : type === "buffer"
        ? "M-18 -18L18 0L-18 18Z M-32 0H-18"
        : "M-18 -18Q-5 0 -18 18Q6 18 18 0Q6 -18 -18 -18Z M-32 -9H-13M-32 9H-13" +
          (type === "xor" ? "M-24 -18Q-11 0 -24 18" : "");
  return {
    path:
      shape +
      (invert ? "M18 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M26 0H32" : "M18 0H32"),
    pins: type === "buffer" ? unary : binary,
  };
}
const block = "M-20 -20H20V20H-20ZM-32 -9H-20M-32 9H-20M20 -9H32";
const flop = { d: [-32, -9], clk: [-32, 9], q: [32, -9] } as const;
const clocked = block + "M-20 3L-13 9L-20 15";
const arithmetic =
  "M-17 0A17 17 0 1 1 17 0A17 17 0 1 1-17 0M-32 -9H-14M-32 9H-14M17 0H32";
const fet = "M-4 -14V14M2 -16V16M2 -12H12V-26M2 12H12V26";
const mosPins = { g: [-26, 0], d: [12, -26], s: [12, 26] } as const;
export const symbols = {
  resistor: {
    path: "M -24 0 H -16 M 16 0 H 24 M -16 0 L -12 -6 L -6 6 L 0 -6 L 6 6 L 12 -6 L 16 0",
    pins: two,
  },
  capacitor: {
    path: "M -24 0 H -3 M 3 0 H 24 M -3 -8 V 8 M 3 -8 V 8",
    pins: two,
  },
  inductor: {
    path: "M -24 0 H -16 M 16 0 H 24 M -16 0 A 4 4 0 0 1 -8 0 A 4 4 0 0 1 0 0 A 4 4 0 0 1 8 0 A 4 4 0 0 1 16 0",
    pins: two,
  },
  ground: {
    path: "M 0 -14 V 0 M -10 0 H 10 M -6 6 H 6 M -2 12 H 2",
    pins: { gnd: [0, -14] },
  },
  terminal: { path: "M-5 0A5 5 0 1 1 5 0A5 5 0 1 1-5 0", pins: { io: [0, 0] } },
  junction: {
    path: "M-3.5 0a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1-7 0",
    pins: { io: [0, 0] },
  },
  mux: {
    path: "M -14 -20 L 14 -12 L 14 12 L -14 20 Z",
    pins: { a: [-14, -9], b: [-14, 9], s: [0, 16], y: [14, 0] },
  },
  divider: {
    path: "M -20 -14 H 20 V 14 H -20 Z",
    pins: { clk: [-20, 0], y: [20, 0] },
  },
  and: gate("and"),
  nand: gate("and", true),
  or: gate("or"),
  nor: gate("or", true),
  xor: gate("xor"),
  xnor: gate("xor", true),
  not: gate("buffer", true),
  buffer: gate("buffer"),
  dff: { path: clocked, pins: flop, mark: "D" },
  register: { path: clocked, pins: flop, mark: "REG" },
  latch: {
    path: block,
    pins: { d: flop.d, en: flop.clk, q: flop.q },
    mark: "LAT",
  },
  add: { path: arithmetic + "M-9 0H9M0 -9V9", pins: binary },
  multiply: { path: arithmetic + "M-7 -7L7 7M7 -7L-7 7", pins: binary },
  diode: {
    path: "M-24 0H-10V-12L10 0L-10 12V0M10 -12V12M10 0H24",
    pins: { a: [-24, 0], k: [24, 0] },
  },
  opamp: {
    path: "M-18 -22L22 0L-18 22ZM-32 -9H-18M-32 9H-18M22 0H32M-14 -9H-6M-14 9H-6M-10 5V13",
    pins: { minus: binary.a, plus: binary.b, out: binary.y },
  },
  nmos: { path: fet + "M-26 0H-4", pins: mosPins },
  pmos: {
    path: fet + "M-26 0H-12a4 4 0 1 1 8 0a4 4 0 1 1-8 0",
    pins: { ...mosPins, d: mosPins.s, s: mosPins.d },
  },
} satisfies Record<string, SymbolDefinition>;
export type SymbolKind = keyof typeof symbols;
type Instance = {
  kind: SymbolKind;
  position: { x: number; y: number };
  rotation?: 0 | 90 | 180 | 270;
  mirror?: "horizontal" | "vertical";
};
/** Reflect in local coordinates, then rotate clockwise in SVG space. */
export function symbolPin(instance: Instance, name: string) {
  const pins: SymbolDefinition["pins"] = symbols[instance.kind].pins;
  if (!Object.hasOwn(pins, name)) return;
  let [x, y] = pins[name];
  if (instance.mirror === "horizontal") x = -x;
  if (instance.mirror === "vertical") y = -y;
  for (let r = instance.rotation ?? 0; r > 0; r -= 90) [x, y] = [-y, x];
  return { x: instance.position.x + x, y: instance.position.y + y };
}
