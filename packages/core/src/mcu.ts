import type { ChipDiagram } from "./model.js";

export const nodeShapes = [
  "rect",
  "state",
  "mux",
  "tri-state",
  "pad",
  "decision",
  "terminal",
  "process",
  "domain",
  "irq",
  "address",
  "clock",
] as const;
export type McuNode = {
  shape?: (typeof nodeShapes)[number];
  initial?: boolean;
  selectPin?: string;
  clock?: { sourceMHz?: number; multiply: number; divide: number };
  domain?: { alwaysOn: boolean; members: string[] };
  irq?: { channel: number; priority: number; masked: boolean };
  address?: { start: string; stride: number; count: number };
};
export type FrameField = {
  id: string;
  name: string;
  bits: number;
  group?: string;
  color?: string;
  value?: string;
};
export type ChipFrame = {
  id: string;
  fields: FrameField[];
  bitTimeUs?: number;
};

export function addressAt(
  transfer: NonNullable<McuNode["address"]>,
  index: number,
) {
  return BigInt(transfer.start) + BigInt(transfer.stride) * BigInt(index);
}

export function validateMcu(d: ChipDiagram) {
  const channels = new Set<number>();
  for (const c of d.components) {
    const pins = c.pins ?? [];
    if (new Set(pins.map((p) => p.name)).size !== pins.length)
      throw new Error("端口名称重复 " + c.id);
    if (
      c.selectPin !== undefined &&
      !pins.some((p) => p.side === "left" && p.name === c.selectPin)
    )
      throw new Error("选中的输入端口不存在 " + c.id);
    if (c.irq) {
      if (channels.has(c.irq.channel))
        throw new Error("中断通道重复 " + c.irq.channel);
      channels.add(c.irq.channel);
    }
    if (c.address && addressAt(c.address, c.address.count - 1) < 0n)
      throw new Error("传输地址不能为负数");
  }
  if (d.components.filter((c) => c.shape === "state" && c.initial).length > 1)
    throw new Error("只能指定一个初始状态");
  if (d.frame) {
    if (d.timing) throw new Error("协议帧和时序图需要分别创建");
    if (
      !d.frame.fields.length ||
      new Set(d.frame.fields.map((f) => f.id)).size !== d.frame.fields.length
    )
      throw new Error("帧字段缺失或 ID 重复");
  }
  const t = d.timing;
  if (!t) return;
  if (!Number.isFinite(t.duration * (t.scale ?? 60)))
    throw new Error("时间轴长度无效");
  if (new Set(t.signals.map((s) => s.id)).size !== t.signals.length)
    throw new Error("信号 ID 重复");
  for (const signal of t.signals) {
    let previous = -1;
    for (const event of signal.transitions ?? []) {
      if (event.at <= previous || event.at < 0 || event.at > t.duration)
        throw new Error("边沿必须按时间递增并位于时间轴内 " + signal.label);
      previous = event.at;
    }
  }
  for (const mark of t.markers ?? [])
    if (
      mark.at < 0 ||
      mark.at > t.duration ||
      (mark.end !== undefined && (mark.end <= mark.at || mark.end > t.duration))
    )
      throw new Error("标注时间超出范围");
}

export type SpiOptions = {
  mode?: number;
  bits?: number;
  period?: number;
  transfer?: "duplex" | "read" | "write";
  data?: string;
};
export const spiLimits = {
  minBits: 1,
  maxBits: 64,
  minPeriod: 0.01,
  maxPeriod: 10000,
};
