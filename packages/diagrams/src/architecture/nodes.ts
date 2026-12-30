import type { ChipComponent, ChipDiagram } from "@chipcanvas/core";
type Update = Partial<Omit<ChipComponent, "icon">> & {
  label: string;
  icon?: string;
};
export const shapes = {
  process: "处理步骤",
  decision: "条件判断",
  terminal: "开始 / 结束",
  state: "状态",
  mux: "多路选择器",
  "tri-state": "三态缓冲器",
  pad: "焊盘",
  clock: "时钟节点",
  domain: "电源域",
  irq: "中断源",
  address: "地址序列",
};
export function nodeDefaults(
  shape: keyof typeof shapes,
  diagram: ChipDiagram,
): Update {
  const base: Update = {
    shape,
    label: shapes[shape],
    width: 150,
    height: 84,
    color: "#dceaff",
    icon: undefined,
    description: undefined,
  };
  switch (shape) {
    case "mux":
      return {
        ...base,
        label: "MUX",
        height: 150,
        selectPin: "0",
        pins: [
          { name: "0", offset: 32, side: "left" },
          { name: "1", offset: 118, side: "left" },
        ],
      };
    case "pad":
      return { ...base, label: "PAD", width: 80, height: 80 };
    case "decision":
      return { ...base, height: 118, width: 172, color: "#ffeac1" };
    case "tri-state":
      return { ...base, label: "OE", color: "#ffeac1" };
    case "clock":
      return { ...base, clock: { multiply: 1, divide: 1 } };
    case "irq": {
      const used = new Set(diagram.components.map((c) => c.irq?.channel));
      let channel = 0;
      while (used.has(channel)) channel++;
      return { ...base, irq: { channel, priority: channel, masked: false } };
    }
    case "domain":
      return {
        ...base,
        domain: { members: ["CPU"], alwaysOn: false },
        height: 152,
        width: 180,
      };
    case "address":
      return {
        ...base,
        address: { start: "0x00000000", stride: 4, count: 8 },
        height: 234,
        width: 220,
      };
    case "state":
      return { ...base, initial: !diagram.components.some((c) => c.initial) };
    default:
      return base;
  }
}
