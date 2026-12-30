import type {
  ChipComponent,
  ChipNet,
  ChipDiagram,
  ChipView,
  ChipViewKind,
  ChipComponentPin,
} from "@chipcanvas/core";
import { spiTiming, i2cTiming } from "./timing.js";

const blue = "#dceaff",
  teal = "#cdf1e9",
  sand = "#ffeac1",
  lilac = "#e9e2fb",
  grey = "#edf1f7";
function node(
  id: string,
  label: string,
  x: number,
  y: number,
  width = 154,
  height = 78,
  color = blue,
  extra: Partial<ChipComponent> = {},
): ChipComponent {
  return {
    id,
    label,
    position: { x, y },
    width,
    height,
    color,
    layer: Math.floor(x / 200),
    ...extra,
  };
}
function pin(
  name: string,
  offset: number,
  side: "left" | "right" = "left",
): ChipComponentPin {
  return { name, side, offset };
}
function edge(
  source: string,
  target: string,
  label?: string,
  extra: Partial<ChipNet> = {},
): ChipNet {
  return {
    id: source + "-" + target,
    source: { componentId: source },
    target: { componentId: target },
    arrow: true,
    label,
    ...extra,
  };
}
function side(
  componentId: string,
  side: NonNullable<ChipNet["source"]["side"]>,
) {
  return { componentId, side };
}
function input(componentId: string, pin: string) {
  return { componentId, pin };
}

function design(
  id: string,
  kind: ChipViewKind,
  name: string,
  hint: string,
  components: ChipComponent[],
  nets: ChipNet[],
  data: Partial<ChipDiagram> = {},
  options: Partial<ChipView> = {},
) {
  const diagram: ChipDiagram = { title: name, components, nets, ...data };
  const view: ChipView = {
    id,
    kind,
    ...(["architecture", "clock-domain"].includes(kind)
      ? { wiring: "block" as const }
      : {}),
    placements: {},
    ...options,
  };
  return { name, hint, diagram, view };
}

const spi = design(
  "spi-functional",
  "architecture",
  "SPI 功能框图",
  "发送与接收通路、移位寄存器及总线位宽",
  [
    node("cpu", "Peripheral bus", 64, 98, 155, 240, grey, {
      pins: [pin("WR", 50, "right"), pin("RD", 190, "right")],
    }),
    node("tx", "TX FIFO", 310, 110, 136, 76, blue, {
      description: "4 × 16 bits",
    }),
    node("rx", "RX FIFO", 310, 250, 136, 76, teal, {
      description: "4 × 16 bits",
    }),
    node("shift", "Shift register", 537, 110, 155, 216, lilac, {
      pins: [
        pin("IN", 38),
        pin("OUT", 178),
        pin("TX", 38, "right"),
        pin("RX", 178, "right"),
      ],
    }),
    node("out", "MOSI", 806, 120, 100, 56, blue),
    node("in", "MISO", 806, 260, 100, 56, teal),
    node("mode", "Mode control", 305, 418, 146, 72, sand, {
      description: "CPOL  /  CPHA",
    }),
    node("clk", "Baud generator", 537, 418, 155, 72, sand),
    node("sclk", "SCLK", 806, 426, 100, 56, sand),
  ],
  [
    edge("cpu", "tx", undefined, {
      source: input("cpu", "WR"),
      bus: true,
      width: 16,
    }),
    edge("rx", "cpu", undefined, {
      target: input("cpu", "RD"),
      bus: true,
      width: 16,
    }),
    edge("tx", "shift", undefined, {
      target: input("shift", "IN"),
      bus: true,
      width: 16,
    }),
    edge("shift", "rx", undefined, {
      source: input("shift", "OUT"),
      bus: true,
      width: 16,
    }),
    edge("shift", "out", "Serial", { source: input("shift", "TX") }),
    edge("in", "shift", "Serial", { target: input("shift", "RX") }),
    edge("mode", "clk", "DIV"),
    edge("clk", "shift", "Shift", { kind: "clock" }),
    edge("clk", "sclk", undefined, { kind: "clock" }),
  ],
);
const mux = design(
  "gpio-mux",
  "architecture",
  "GPIO 输出复用",
  "点击 MUX 切换有效输入，查看输出使能和引脚通路",
  [
    ...["GPIO_OUT", "SPI_MOSI", "PWM_A"].map((l, i) =>
      node("in" + i, l, 75, 108 + i * 90, 140, 48, blue),
    ),
    node("mux", "MUX", 351, 94, 124, 256, teal, {
      shape: "mux",
      selectPin: "1",
      pins: [pin("0", 38), pin("1", 128), pin("2", 218)],
    }),
    node("sel", "PINSEL [1:0]", 339, 425, 148, 54, grey),
    node("oe", "Output enable", 558, 66, 152, 52, grey),
    node("buffer", "OE", 573, 163, 122, 118, sand, { shape: "tri-state" }),
    node("pad", "PAD 7", 795, 179, 86, 86, lilac, { shape: "pad" }),
  ],
  [
    ...["0", "1", "2"].map((n, i) =>
      edge("in" + i, "mux", undefined, { target: input("mux", n) }),
    ),
    edge("sel", "mux", undefined, {
      kind: "control",
      target: side("mux", "bottom"),
      width: 2,
    }),
    edge("mux", "buffer", "Y"),
    edge("oe", "buffer", undefined, {
      kind: "control",
      target: side("buffer", "top"),
    }),
    edge("buffer", "pad"),
  ],
);
function clock(
  id: string,
  label: string,
  x: number,
  y: number,
  multiply: number,
  divide: number,
  sourceMHz?: number,
) {
  return node(id, label, x, y, 137, 84, sourceMHz ? teal : blue, {
    shape: "clock",
    clock: { multiply, divide, sourceMHz },
  });
}
const path = design(
  "clock-path",
  "clock-domain",
  "PLL 时钟路径",
  "选择时钟源，调整倍频和分频参数以计算输出频率",
  [
    clock("osc", "XTAL", 50, 76, 1, 1, 16),
    clock("pll", "PLL", 265, 76, 10, 1),
    clock("rc", "RC", 265, 256, 1, 1, 8),
    node("mux", "MUX", 504, 80, 110, 256, sand, {
      shape: "mux",
      selectPin: "0",
      pins: [pin("0", 38), pin("1", 218)],
    }),
    clock("cpu", "HCLK", 726, 166, 1, 2),
    clock("per", "PCLK", 726, 351, 1, 4),
  ],
  [
    edge("osc", "pll", "REF"),
    edge("pll", "mux", undefined, { target: input("mux", "0") }),
    edge("rc", "mux", undefined, { target: input("mux", "1") }),
    edge("mux", "cpu", "SYSCLK"),
    edge("cpu", "per"),
  ].map((n) => ({ ...n, kind: "clock" })),
);
const power = design(
  "mcu-power",
  "power-domain",
  "MCU 电源域",
  "按供电策略分区，编辑模块归属和常开状态",
  [
    node("supply", "VDD", 55, 186, 116, 80, grey),
    ...[
      ["AON", "RTC", "Wake-up", "Reset"],
      ["CORE", "CPU", "SRAM", "DMA"],
      ["IO", "GPIO", "SPI", "UART"],
    ].map(([id, ...members], i) =>
      node(
        id,
        "PD" + i + " · " + id,
        i ? 305 + 175 * (i - 1) : 437,
        i ? 267 : 56,
        i ? 154 : 240,
        140,
        i ? blue : teal,
        { shape: "domain", domain: { alwaysOn: i === 0, members } },
      ),
    ),
  ],
  [
    edge("supply", "AON", "Always on", {
      source: side("supply", "top"),
      route: [{ x: 113, y: 126 }],
    }),
    edge("supply", "CORE", undefined, {
      source: side("supply", "bottom"),
      route: [{ x: 113, y: 337 }],
    }),
    edge("supply", "IO", undefined, {
      source: side("supply", "bottom"),
      target: side("IO", "bottom"),
      route: [
        { x: 113, y: 442 },
        { x: 557, y: 442 },
      ],
    }),
    edge("AON", "IO", "EN", {
      source: side("AON", "bottom"),
      target: side("IO", "top"),
      kind: "control",
    }),
  ],
  {},
  {
    legends: [
      {
        id: "power",
        position: { x: 686, y: 116 },
        title: "Power domains",
        type: "categorical",
        items: [
          { label: "Always on", color: teal },
          { label: "Switchable", color: blue },
        ],
      },
    ],
  },
);
const irq = design(
  "irq-router",
  "architecture",
  "中断控制器",
  "分配通道和优先级，屏蔽中断源并查看仲裁结果",
  [
    ...["Timer", "UART RX", "GPIO", "ADC"].map((label, i) =>
      node("irq" + i, label, 67, 45 + i * 108, 176, 80, blue, {
        shape: "irq",
        irq: { channel: i + 1, priority: [2, 1, 0, 3][i], masked: i === 2 },
      }),
    ),
    node("arb", "Priority encoder", 399, 62, 185, 370, lilac, {
      pins: [0, 1, 2, 3].map((i) => pin("IN" + i, 23 + i * 108)),
    }),
    node("cpu", "CPU", 729, 202, 140, 90, teal, { description: "IRQ vector" }),
  ],
  [
    ...[0, 1, 2, 3].map((i) =>
      edge("irq" + i, "arb", undefined, { target: input("arb", "IN" + i) }),
    ),
    edge("arb", "cpu", "IRQ"),
  ],
);
const state = design(
  "controller-fsm",
  "fsm",
  "通信控制器状态图",
  "初始状态、带条件的转移、自环与超时恢复",
  [
    node("idle", "IDLE", 88, 200, 132, 78, teal, {
      shape: "state",
      initial: true,
    }),
    node("sync", "SYNC", 356, 104, 147, 84, blue, { shape: "state" }),
    node("run", "ACTIVE", 680, 200, 146, 78, blue, { shape: "state" }),
    node("fault", "RECOVER", 356, 360, 147, 84, sand, { shape: "state" }),
  ],
  [
    edge("idle", "sync", "start"),
    edge("sync", "run", "locked"),
    edge("run", "run", "data"),
    edge("run", "fault", "timeout"),
    edge("fault", "idle", "reset"),
    edge("sync", "fault", "lost"),
  ].map((n) => ({ ...n, curve: true })),
);
const dma = design(
  "dma-transfer",
  "architecture",
  "DMA 数据传输",
  "源地址、目的地址、传输次数和步长决定地址序列",
  [
    node("src", "Source · SRAM", 65, 140, 220, 234, blue, {
      shape: "address",
      address: { start: "0x20000000", stride: 4, count: 8 },
    }),
    node("dma", "DMA · CH0", 402, 212, 145, 90, lilac, {
      description: "Block request",
    }),
    node("dest", "Target · SPI FIFO", 665, 140, 220, 234, teal, {
      shape: "address",
      address: { start: "0x40001000", stride: 0, count: 8 },
    }),
    node("trigger", "Timer trigger", 387, 51, 175, 62, sand),
  ],
  [
    edge("src", "dma", "Read", { bus: true, width: 32 }),
    edge("dma", "dest", "Write", { bus: true, width: 32 }),
    edge("trigger", "dma", "REQ", { kind: "control" }),
  ],
);
const flow = design(
  "memory-test",
  "flowchart",
  "内存自检流程",
  "开始、处理、条件判断、异常分支与循环",
  [
    node("start", "Start", 102, 63, 146, 56, teal, { shape: "terminal" }),
    node("init", "Configure test", 89, 182, 172, 70, blue, {
      shape: "process",
    }),
    node("test", "Run test", 363, 182, 164, 70, blue, { shape: "process" }),
    node("check", "Done?", 648, 147, 178, 140, sand, { shape: "decision" }),
    node("verify", "Pass?", 648, 361, 178, 140, sand, { shape: "decision" }),
    node("end", "Continue boot", 357, 400, 176, 62, teal, {
      shape: "terminal",
    }),
    node("error", "Report fault", 89, 400, 172, 62, "#ffded9", {
      shape: "terminal",
    }),
  ],
  [
    edge("start", "init"),
    edge("init", "test"),
    edge("test", "check"),
    edge("check", "test", "No", {
      source: side("check", "top"),
      target: side("test", "top"),
      route: [
        { x: 737, y: 91 },
        { x: 445, y: 91 },
      ],
    }),
    edge("check", "verify", "Yes"),
    edge("verify", "end", "Yes"),
    edge("verify", "error", "No", {
      source: side("verify", "bottom"),
      target: side("error", "bottom"),
      route: [
        { x: 737, y: 555 },
        { x: 175, y: 555 },
      ],
    }),
  ],
  {},
  { viewport: { width: 945, height: 618 } },
);
const frame = design(
  "lin-frame",
  "protocol-frame",
  "LIN 协议帧",
  "分组、字段位宽和位时间联动，显示帧长度和总时长",
  [],
  [],
  {
    frame: {
      id: "lin",
      bitTimeUs: 50,
      fields: [
        ["Break", 13, "Header", "Dominant"],
        ["Delimiter", 1, "Header", "1"],
        ["Sync", 10, "Header", "0x55"],
        ["PID", 10, "Header", "ID + P"],
        ["Data 0", 10, "Response", "0xA5"],
        ["Data 1", 10, "Response", "0x32"],
        ["Checksum", 10, "Response", "CS"],
      ].map(([name, bits, group, value], i) => ({
        id: "field-" + i,
        name: String(name),
        bits: Number(bits),
        group: String(group),
        value: String(value),
        color: i < 4 ? blue : teal,
      })),
    },
  },
);
export const mcuTemplates = {
  "spi-functional": spi,
  "spi-modes": design(
    "spi-modes",
    "timing",
    "SPI 四种时钟模式",
    "编辑边沿和采样点，切换 CPOL 与 CPHA",
    [],
    [],
    { timing: spiTiming(0) },
  ),
  "i2c-transfer": design(
    "i2c-transfer",
    "timing",
    "I²C 数据传输",
    "起始、地址、读写位、应答和停止条件",
    [],
    [],
    { timing: i2cTiming() },
  ),
  "gpio-mux": mux,
  "clock-path": path,
  "lin-frame": frame,
  "mcu-power": power,
  "irq-router": irq,
  "controller-fsm": state,
  "dma-transfer": dma,
  "memory-test": flow,
};
export type McuTemplateId = keyof typeof mcuTemplates;
export const mcuTemplateIds = Object.keys(mcuTemplates) as McuTemplateId[];
