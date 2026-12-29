import type {
  ChipComponent,
  ChipDiagram,
  ChipNet,
  ChipPort,
  ChipView,
} from "@chipcanvas/react";

export const simpleDiagram: ChipDiagram = {
  title: "Your Chip",
  modules: [
    { id: "picosoc", label: "PicoSoC" },
    { id: "custom-circuit", label: "Your Circuit" },
  ],
  groups: [
    {
      id: "pico",
      moduleId: "picosoc",
      label: "PicoSoC",
      position: { x: 36, y: 44 },
      width: 338,
      height: 388,
      color: "#b9dfb3",
    },
    {
      id: "custom",
      moduleId: "custom-circuit",
      label: "Your Circuit",
      position: { x: 386, y: 44 },
      width: 326,
      height: 388,
      color: "#d5d65c",
    },
  ],
  ports: [
    {
      id: "flash-sck",
      label: "FLASH_SCK",
      side: "left",
      position: { x: 18, y: 124 },
    },
    {
      id: "flash-csb",
      label: "FLASH_CSB",
      side: "left",
      position: { x: 18, y: 142 },
    },
    {
      id: "flash-io0",
      label: "FLASH_IO0",
      side: "left",
      position: { x: 18, y: 162 },
    },
    {
      id: "flash-io1",
      label: "FLASH_IO1",
      side: "left",
      position: { x: 18, y: 182 },
    },
    {
      id: "serial-tx",
      label: "SERIAL_TX",
      side: "left",
      position: { x: 18, y: 227 },
    },
    {
      id: "serial-rx",
      label: "SERIAL_RX",
      side: "left",
      position: { x: 18, y: 254 },
    },
    {
      id: "clock",
      label: "SYSTEM_CLOCK",
      side: "left",
      position: { x: 18, y: 443 },
    },
    {
      id: "reset",
      label: "SYSTEM_RESET",
      side: "left",
      position: { x: 18, y: 465 },
    },
    ...Array.from({ length: 5 }, (_, index) => ({
      id: `gpio-${index}`,
      label: `GPIO_${index}`,
      side: "right" as const,
      position: { x: 712, y: 110 + index * 16 },
    })),
  ],
  components: [
    {
      id: "flash",
      moduleId: "picosoc",
      label: "XIP SPI\nFlash Controller",
      group: "Core",
      description: "QSPI boot interface",
      layer: 0,
      position: { x: 48, y: 100 },
      width: 120,
      height: 92,
    },
    {
      id: "uart",
      moduleId: "picosoc",
      label: "UART",
      group: "Core",
      description: "serial I/O",
      layer: 0,
      position: { x: 48, y: 206 },
      width: 120,
      height: 68,
    },
    {
      id: "sram",
      moduleId: "picosoc",
      label: "SRAM",
      group: "Core",
      description: "default 1 kB",
      layer: 0,
      position: { x: 48, y: 286 },
      width: 120,
      height: 126,
    },
    {
      id: "cpu",
      moduleId: "picosoc",
      label: "PicoRV32",
      group: "Core",
      description: "RISC-V ISA · RV32IMC",
      layer: 1,
      position: { x: 188, y: 132 },
      width: 128,
      height: 280,
    },
    {
      id: "gpio",
      moduleId: "custom-circuit",
      label: "GPIO Controller",
      group: "Custom logic",
      description: "Digital I/O",
      layer: 2,
      position: { x: 422, y: 100 },
      width: 250,
      height: 84,
    },
    {
      id: "custom-a",
      moduleId: "custom-circuit",
      label: "Custom Block",
      group: "Custom logic",
      description: "User logic",
      layer: 2,
      position: { x: 422, y: 192 },
      width: 250,
      height: 118,
    },
    {
      id: "custom-b",
      moduleId: "custom-circuit",
      label: "Custom Block",
      group: "Custom logic",
      description: "User logic",
      layer: 2,
      position: { x: 422, y: 324 },
      width: 250,
      height: 88,
    },
  ],
  connections: [
    { id: "flash-in", source: "flash", target: "flash-sck", kind: "control" },
    {
      id: "flash-select",
      source: "flash",
      target: "flash-csb",
      kind: "control",
    },
    { id: "flash-data0", source: "flash", target: "flash-io0", arrow: false },
    { id: "flash-data1", source: "flash", target: "flash-io1", arrow: false },
    { id: "tx", source: "uart", target: "serial-tx", kind: "data" },
    { id: "rx", source: "serial-rx", target: "uart", kind: "data" },
    {
      id: "sys-bus",
      source: "cpu",
      target: "gpio",
      label: "32-bit",
      kind: "data",
      bus: true,
    },
    {
      id: "memory-bus",
      source: "cpu",
      target: "sram",
      kind: "data",
      bus: true,
    },
    {
      id: "cpu-gpio",
      source: "cpu",
      target: "custom-a",
      kind: "data",
      bus: true,
    },
    {
      id: "cpu-custom",
      source: "cpu",
      target: "custom-b",
      kind: "data",
      bus: true,
    },
    {
      id: "clock-core",
      source: "clock",
      target: "cpu",
      kind: "clock",
    },
    {
      id: "reset-core",
      source: "reset",
      target: "gpio",
      kind: "reset",
    },
    ...Array.from({ length: 5 }, (_, index) => ({
      id: `gpio-out-${index}`,
      source: "gpio",
      target: `gpio-${index}`,
      kind: "data" as const,
    })),
  ],
};

export const architectureView: ChipView = {
  id: "architecture",
  label: "Top-level architecture",
  kind: "architecture",
  placements: {
    flash: { x: 48, y: 100 },
    uart: { x: 48, y: 206 },
    sram: { x: 48, y: 286 },
    cpu: { x: 188, y: 132 },
    gpio: { x: 422, y: 100 },
    "custom-a": { x: 422, y: 192 },
    "custom-b": { x: 422, y: 324 },
  },
  routes: {
    "sys-bus": [{ x: 369, y: 142 }],
    "clock-core": [{ x: 252, y: 443 }],
    "reset-core": [
      { x: 399, y: 465 },
      { x: 399, y: 158 },
    ],
  },
};

function block(
  id: string,
  label: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color = "#ffffff",
  description?: string,
): ChipComponent {
  return {
    id,
    label,
    description,
    layer: 0,
    position: { x, y },
    width,
    height,
    color,
  };
}

function pin(
  id: string,
  label: string,
  side: "left" | "right",
  x: number,
  y: number,
): ChipPort {
  return { id, label, side, position: { x, y } };
}

function wire(
  id: string,
  source: string,
  target: string,
  route: Array<{ x: number; y: number }>,
  options: Pick<ChipNet, "label" | "kind" | "bus"> = {},
): ChipNet {
  return {
    id,
    source: { componentId: source },
    target: { componentId: target },
    route,
    ...options,
  };
}

const complexComponents: ChipComponent[] = [
  block("cache", "32KB Icache\n& Dcache w/ ECC", 70, 28, 160, 48, "#ffffff"),
  block(
    "cortex",
    "Dual Cortex-R5F\nCPUs in lockstep",
    60,
    94,
    180,
    58,
    "#ffffff",
  ),
  block(
    "cpu-interconnect",
    "CPU Interconnect Subsystem",
    5,
    170,
    260,
    36,
    "#ffffff",
  ),
  block("nmpu", "NMPU", 360, 96, 72, 36, "#ffffff"),
  block("dma", "DMA", 450, 96, 72, 36, "#ffffff"),
  block("dap", "DAP", 535, 96, 72, 36, "#eafa00"),
  block("dmm", "DMM", 269, 96, 72, 36, "#eafa00"),
  block("rtp", "RTP", 625, 96, 72, 36, "#eafa00"),
  block("tpiu", "TPIU", 714, 96, 72, 36, "#eafa00"),
  block("emac", "EMAC", 804, 96, 64, 36, "#08aade"),
  block(
    "peripheral-interconnect",
    "Peripheral Interconnect Subsystem",
    340,
    170,
    560,
    36,
    "#ffffff",
  ),
  block("pcr1", "PCR1", 355, 220, 65, 32, "#ffffff"),
  block("pcr2", "PCR2", 450, 220, 100, 32, "#ffffff"),
  block("pcr3", "PCR3", 580, 220, 100, 32, "#ffffff"),
  block("flash", "512KB\nSRAM w/\nECC", 35, 274, 86, 126, "#ffffff"),
  block(
    "pom",
    "4MB Flash\n& 128KB\nFlash for\nEEPROM\nEmulation\nw/ ECC",
    130,
    270,
    112,
    142,
    "#ffffff",
  ),
  block("emif", "EMIF", 35, 448, 206, 106, "#08aade"),
  block("emif-slave", "EMIF\nSlave", 352, 270, 86, 46, "#08aade"),
  block("mdio", "MDIO", 352, 326, 86, 40, "#08aade"),
  block("mii", "MII", 352, 386, 86, 102, "#08aade"),
  block("eqep", "eQEP\n1,2", 456, 490, 88, 62, "#0aaf49"),
  block("ecap", "eCAP\n1..6", 456, 560, 88, 62, "#0aaf49"),
  block("epwm", "ePWM\n1..7", 456, 630, 88, 62, "#0aaf49"),
  block("dcan1", "DCAN1", 840, 374, 80, 44, "#d0d0d0"),
  block("dcan2", "DCAN2", 840, 432, 80, 44, "#d0d0d0"),
  block("dcan3", "DCAN3", 840, 490, 80, 44, "#d0d0d0"),
  block("dcan4", "DCAN4", 840, 548, 80, 44, "#d0d0d0"),
  block("mibspi1", "MibSPI1", 700, 270, 110, 64, "#ffffff"),
  block("mibspi2", "MibSPI2", 700, 348, 110, 64, "#ffffff"),
  block("mibspi3", "MibSPI3", 700, 426, 110, 64, "#ffffff"),
  block("mibspi4", "MibSPI4", 700, 504, 110, 64, "#aaaaaa"),
  block("mibspi5", "MibSPI5", 700, 582, 110, 64, "#aaaaaa"),
  block("lin1", "LIN1", 840, 666, 80, 44, "#ffffff"),
  block("sys", "SYS", 320, 620, 86, 42, "#ffffff"),
  block("esm", "ESM", 320, 680, 86, 42, "#ffffff"),
  block(
    "legend",
    "Color Legend\nfor Power Domains",
    40,
    615,
    220,
    92,
    "#ffffff",
    "Core/RAM · Core · Peripheral · Safety",
  ),
  block("mibadc1", "MibADC1", 55, 830, 92, 40, "#ffffff"),
  block("mibadc2", "MibADC2", 170, 830, 92, 40, "#aaaaaa"),
  block("n2het1", "N2HET1", 285, 830, 92, 40, "#ffffff"),
  block("n2het2", "N2HET2", 400, 830, 92, 40, "#ffffff"),
  block("gio", "GIO", 515, 830, 72, 40, "#ffffff"),
  block("flexray", "FlexRay", 610, 830, 92, 40, "#f27b13"),
  block("crc", "CRC\n1,2", 845, 220, 70, 42, "#ffffff"),
];

const complexPorts: ChipPort[] = [
  pin("nporrst", "nPORRST", "left", 0, 588),
  pin("nerror", "nERROR", "left", 0, 743),
  pin("emif-clk", "EMIF_CLK", "left", 0, 470),
  pin("emif-data", "EMIF_DATA[15:0]", "left", 0, 500),
  pin("emif-addr", "EMIF_ADDR[21:0]", "left", 0, 530),
  pin("can1rx", "CAN1_RX", "right", 955, 386),
  pin("can1tx", "CAN1_TX", "right", 955, 406),
  pin("can2rx", "CAN2_RX", "right", 955, 444),
  pin("can2tx", "CAN2_TX", "right", 955, 464),
  pin("mibspi-clk", "MIBSPI1_CLK", "right", 955, 281),
  pin("mibspi-simo", "MIBSPI1_SIMO[1:0]", "right", 955, 302),
  pin("mibspi-miso", "MIBSPI1_SOMI[1:0]", "right", 955, 323),
  pin("lin1rx", "LIN1_RX", "right", 955, 678),
  pin("lin1tx", "LIN1_TX", "right", 955, 698),
  { id: "mibadc1-bus", label: "", side: "top", position: { x: 101, y: 830 } },
  { id: "mibadc2-bus", label: "", side: "top", position: { x: 216, y: 830 } },
  { id: "n2het1-bus", label: "", side: "top", position: { x: 331, y: 830 } },
  { id: "n2het2-bus", label: "", side: "top", position: { x: 446, y: 830 } },
  { id: "gio-bus", label: "", side: "top", position: { x: 551, y: 830 } },
  { id: "flexray-bus", label: "", side: "top", position: { x: 656, y: 830 } },
];

export const complexDiagram: ChipDiagram = {
  title: "TMS570 Safety MCU Architecture",
  modules: [
    { id: "cpu-subsystem", label: "CPU Interconnect Subsystem" },
    { id: "peripheral-subsystem", label: "Peripheral Interconnect Subsystem" },
    { id: "memory", label: "Memory and EMIF" },
    { id: "peripherals", label: "Peripheral Controllers" },
  ],
  components: complexComponents.map((component) => ({
    ...component,
    moduleId:
      component.id === "cpu-interconnect" || component.id === "cortex"
        ? "cpu-subsystem"
        : component.id === "peripheral-interconnect"
          ? "peripheral-subsystem"
          : component.id.includes("mibspi") || component.id.includes("dcan")
            ? "peripherals"
            : "memory",
  })),
  ports: complexPorts,
  connections: [],
  nets: [
    wire("cache-link", "cache", "cortex", [], { bus: true }),
    wire(
      "cpu-link",
      "cortex",
      "cpu-interconnect",
      [
        { x: 150, y: 152 },
        { x: 150, y: 170 },
      ],
      { bus: true },
    ),
    wire(
      "cpu-peripheral",
      "cpu-interconnect",
      "peripheral-interconnect",
      [
        { x: 265, y: 188 },
        { x: 340, y: 188 },
      ],
      { label: "CPU bus", bus: true },
    ),
    wire("nmpu-link", "nmpu", "peripheral-interconnect", [{ x: 396, y: 132 }]),
    wire("dma-link", "dma", "peripheral-interconnect", [{ x: 486, y: 132 }]),
    wire(
      "memory-link",
      "cpu-interconnect",
      "emif",
      [
        { x: 245, y: 234 },
        { x: 275, y: 234 },
        { x: 275, y: 425 },
        { x: 138, y: 425 },
      ],
      { bus: true },
    ),
    wire("emif-slave-link", "peripheral-interconnect", "emif-slave", [
      { x: 429, y: 206 },
    ]),
    wire("mdio-link", "peripheral-interconnect", "mdio", [
      { x: 443, y: 259 },
      { x: 465, y: 259 },
      { x: 465, y: 346 },
    ]),
    wire("mii-link", "mdio", "mii", [], { bus: true }),
    wire("dcan-link", "peripheral-interconnect", "dcan1", [
      { x: 825, y: 206 },
      { x: 825, y: 396 },
    ]),
    wire("spi-link", "peripheral-interconnect", "mibspi1", [
      { x: 755, y: 206 },
    ]),
    wire("eqep-link", "peripheral-interconnect", "eqep", [
      { x: 560, y: 206 },
      { x: 560, y: 521 },
    ]),
    wire("ecap-link", "peripheral-interconnect", "ecap", [
      { x: 567, y: 206 },
      { x: 567, y: 591 },
    ]),
    wire("epwm-link", "peripheral-interconnect", "epwm", [
      { x: 574, y: 206 },
      { x: 574, y: 661 },
    ]),
    wire("system-link", "peripheral-interconnect", "sys", [
      { x: 345, y: 206 },
      { x: 345, y: 600 },
      { x: 363, y: 600 },
    ]),
    wire("error-link", "sys", "esm", []),
    {
      id: "bottom-bus",
      source: { portId: "mibadc1-bus" },
      target: { portId: "flexray-bus" },
      route: [
        { x: 101, y: 805 },
        { x: 656, y: 805 },
      ],
      label: "Peripheral I/O bus",
      bus: true,
      arrow: false,
    },
    {
      id: "reset-link",
      source: { portId: "nporrst" },
      target: { componentId: "sys" },
      route: [
        { x: 290, y: 588 },
        { x: 290, y: 641 },
      ],
      kind: "reset",
    },
    {
      id: "error-out",
      source: { componentId: "esm" },
      target: { portId: "nerror" },
      route: [
        { x: 290, y: 701 },
        { x: 290, y: 743 },
      ],
    },
    {
      id: "emif-clock",
      source: { componentId: "emif" },
      target: { portId: "emif-clk" },
    },
    {
      id: "emif-data",
      source: { componentId: "emif" },
      target: { portId: "emif-data" },
      bus: true,
      arrow: false,
    },
    {
      id: "emif-address",
      source: { componentId: "emif" },
      target: { portId: "emif-addr" },
      bus: true,
    },
    ...["dcan1", "dcan2", "lin1"].flatMap((id) => {
      const prefix = id === "lin1" ? "lin" : id.slice(1);
      const port = id === "lin1" ? id : prefix;
      return [
        {
          id: prefix + "-rx",
          source: { portId: port + "rx" },
          target: { componentId: id },
        },
        {
          id: prefix + "-tx",
          source: { componentId: id },
          target: { portId: port + "tx" },
        },
      ];
    }),
    {
      id: "spi-clock",
      source: { componentId: "mibspi1" },
      target: { portId: "mibspi-clk" },
    },
    {
      id: "spi-simo",
      source: { componentId: "mibspi1" },
      target: { portId: "mibspi-simo" },
    },
    {
      id: "spi-miso",
      source: { portId: "mibspi-miso" },
      target: { componentId: "mibspi1" },
    },
  ],
};

export const complexView: ChipView = {
  id: "tms570-architecture",
  label: "TMS570 top-level architecture",
  kind: "architecture",
  placements: Object.fromEntries(
    complexComponents.map((component) => [component.id, component.position!]),
  ),
  viewport: { width: 900, height: 900 },
};
