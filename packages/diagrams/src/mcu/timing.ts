import type {
  ChipTiming,
  ChipTimingSignal,
  ChipTimingTransition,
} from "@chipcanvas/core";

export function clockEdges(
  start: number,
  period: number,
  cycles: number,
  duty: number,
  high: boolean,
): ChipTimingTransition[] {
  if (
    ![start, period, cycles, duty].every(Number.isFinite) ||
    start < 0 ||
    period <= 0 ||
    !Number.isInteger(cycles) ||
    cycles < 1 ||
    cycles > 512 ||
    duty <= 0 ||
    duty >= 1
  )
    throw new Error("时钟周期或占空比无效");
  return Array.from({ length: cycles }, (_, i) => [
    { at: start + period * i, to: high ? ("low" as const) : ("high" as const) },
    {
      at: start + period * (i + (high ? 1 - duty : duty)),
      to: high ? ("high" as const) : ("low" as const),
    },
  ]).flat();
}
import { spiLimits, type SpiOptions } from "@chipcanvas/core";
export { spiLimits, type SpiOptions } from "@chipcanvas/core";
export function spiTiming(
  mode: number,
  options: Omit<SpiOptions, "mode"> = {},
): ChipTiming {
  const { bits = 8, period = 1, transfer = "duplex" } = options;
  const data = options.data?.trim() || undefined;
  if (!Number.isInteger(mode) || mode < 0 || mode > 3)
    throw new Error("SPI 模式应在 0–3 之间");
  if (
    !Number.isInteger(bits) ||
    bits < spiLimits.minBits ||
    bits > spiLimits.maxBits
  )
    throw new Error("SPI 位宽应为 1–64 位");
  if (
    !Number.isFinite(period) ||
    period < spiLimits.minPeriod ||
    period > spiLimits.maxPeriod
  )
    throw new Error("SPI 周期超出范围");
  if (
    data &&
    (!/^(0x)?[a-f0-9]{1,16}$/i.test(data) ||
      BigInt("0x" + data.replace(/^0x/i, "")) >= 1n << BigInt(bits))
  )
    throw new Error("十六进制数据超出 SPI 位宽");
  const binary = data
    ? BigInt("0x" + data.replace(/^0x/i, ""))
        .toString(2)
        .padStart(bits, "0")
    : undefined;
  const high = mode >= 2,
    phase = mode % 2;
  const time = (i: number) => Number((i * period).toPrecision(12));
  function bus(
    label: string,
    prefix: string,
    enabled: boolean,
    values?: string,
  ): ChipTimingSignal {
    return {
      id: label,
      label,
      initial: "z",
      transitions: enabled
        ? [
            ...Array.from({ length: bits }, (_, i) => ({
              at: time(1 + phase * 0.5 + i),
              to: "data" as const,
              label: values?.[i] ?? prefix + (bits - 1 - i),
            })),
            { at: time(bits + 1 + phase * 0.5), to: "z" },
          ]
        : [],
    };
  }
  return {
    id: "spi-" + mode,
    position: { x: 40, y: 82 },
    spi: { mode, bits, period: options.period, data, transfer },
    unit: options.period === undefined ? "tCK" : "µs",
    duration: time(bits + 3),
    scale: 69 / period,
    signals: [
      {
        id: "CS",
        label: "CS_N",
        initial: "high",
        transitions: [
          { at: time(0.5), to: "low" },
          { at: time(bits + 2), to: "high" },
        ],
      },
      {
        id: "SCLK",
        label: "SCLK",
        initial: high ? "high" : "low",
        transitions: clockEdges(1.5, 1, bits, 0.5, high).map((e) => ({
          ...e,
          at: time(e.at),
        })),
      },
      bus(
        "MOSI",
        "D",
        transfer !== "read",
        transfer !== "read" ? binary : undefined,
      ),
      bus(
        "MISO",
        "Q",
        transfer !== "write",
        transfer === "read" ? binary : undefined,
      ),
    ],
    markers: Array.from({ length: bits }, (_, i) => ({
      at: time(1.5 + phase * 0.5 + i),
      label: i ? "" : "Sample",
    })),
  };
}
export function i2cTiming(): ChipTiming {
  return {
    id: "i2c",
    position: { x: 40, y: 115 },
    duration: 12,
    unit: "µs",
    scale: 64,
    signals: [
      {
        id: "SDA",
        label: "SDA",
        initial: "high",
        transitions: [
          { at: 0.65, to: "low" },
          ...Array.from({ length: 8 }, (_, i) => ({
            at: 1.25 + i,
            to: "data" as const,
            label: i === 7 ? "R/W" : "A" + (6 - i),
          })),
          { at: 9.25, to: "low", label: "ACK" },
          { at: 11.25, to: "high" },
        ],
      },
      {
        id: "SCL",
        label: "SCL",
        initial: "high",
        transitions: [...clockEdges(1, 1, 10, 0.5, true)],
      },
    ],
    markers: [
      { at: 0.65, label: "START" },
      { at: 1.25, end: 8.25, label: "7-bit address" },
      { at: 9.25, end: 10.25, label: "ACK" },
      { at: 11.25, label: "STOP" },
    ],
  };
}
