import {
  busBranches,
  portBank,
  type ChipComponent,
  type ChipDiagram,
  type ChipNet,
  type ChipPort,
  type ChipView,
} from "@chipcanvas/core";

// Illustrative architecture based on the supplied block diagram, not a pin assignment.
const components: ChipComponent[] = [];
const ports: ChipPort[] = [];
const nets: ChipNet[] = [];
const domains = [
  "#ffffff",
  "#ffed44",
  "#b5bbc4",
  "#ff9747",
  "#3cbbea",
  "#36ce83",
].map((color, index) => ({
  label: index ? "#" + (index + 1) : "#1 Always on",
  color,
  componentIds: [] as string[],
}));

function block(
  id: string,
  label: string,
  x: number,
  y: number,
  width: number,
  height: number,
  domain = 1,
) {
  const group = domains[domain - 1];
  group.componentIds.push(id);
  components.push({
    id,
    label,
    position: { x, y },
    width,
    height,
    layer: 0,
    color: group.color,
  });
}

function link(
  source: string,
  target: string,
  id = target + "-link",
  bus = false,
) {
  nets.push({
    id,
    source: { componentId: source },
    target: { componentId: target },
    bus,
    arrow: false,
  });
}

type Signal = [string, NonNullable<ChipPort["direction"]>, string?];
function signals(
  block: string,
  side: ChipPort["side"],
  x: number,
  y: number,
  pitch: number,
  pins: Signal[],
) {
  const bank = portBank(
    block,
    side,
    { x, y },
    pitch,
    pins.map(([label, direction, id]) => ({
      id: id ?? block + "-" + label,
      label,
      direction,
    })),
  );
  ports.push(...bank.ports);
  nets.push(...bank.nets);
}

block("cache", "32 KB I-cache\n& D-cache w/ ECC", 46, -46, 186, 54);
block("cortex", "Dual Cortex-R5F\nCPUs in lockstep", 34, 51, 210, 66);
block("cpu-interconnect", "CPU Interconnect Subsystem", 8, 170, 277, 42);
block(
  "peripheral-interconnect",
  "Peripheral Interconnect Subsystem",
  336,
  170,
  796,
  42,
);
link("cache", "cortex", "cache-link", true);
link("cortex", "cpu-interconnect", "cpu-link", true);
link("cpu-interconnect", "peripheral-interconnect", "cpu-bus", true);

const debug: [string, number, number, number, Signal[]][] = [
  ["NMPU", 336, 80, 1, []],
  ["DMA", 446, 80, 1, []],
  [
    "DAP",
    546,
    96,
    2,
    [
      ["nTRST", "in"],
      ["TMS", "in"],
      ["TCK", "in"],
      ["TDI", "in"],
      ["TDO", "out"],
    ],
  ],
  [
    "DMM",
    660,
    92,
    2,
    [
      ["DMMENA", "in"],
      ["DMMSYNC", "in"],
      ["DMMCLK", "in"],
      ["DMMDATA[15:0]", "in"],
    ],
  ],
  [
    "RTP",
    770,
    80,
    2,
    [
      ["RTPnENA", "out"],
      ["RTPSYNC", "out"],
      ["RTPCLK", "out"],
      ["RTPDATA[15:0]", "out"],
    ],
  ],
  [
    "TPIU",
    868,
    80,
    2,
    [
      ["ETMDATA[19:0]", "out"],
      ["ETMTRACECTL", "out"],
      ["ETMTRACECLK", "out"],
    ],
  ],
];
for (const [label, x, width, domain, pins] of debug) {
  const id = label.toLowerCase();
  block(id, label, x, 66, width, 42, domain);
  if (id === "rtp" || id === "tpiu") {
    nets.push({
      id: id + "-link",
      source: { componentId: id },
      target: { componentId: "peripheral-interconnect" },
      route: [
        { x: x - 9, y: 87 },
        { x: x - 9, y: 154 },
      ],
      bus: true,
      arrow: false,
    });
  } else link(id, "peripheral-interconnect", id + "-link", true);
  signals(id, "top", x + width / 2 - (pins.length - 1) * 9, 30, 18, pins);
}
block("emac", "EMAC", 1050, 52, 72, 36, 5);
block("emac-mpu", "NMPU", 1050, 114, 72, 32);
link("emac", "emac-mpu");
link("emac-mpu", "peripheral-interconnect", "emac-link", true);
block("htu1", "HTU1", 770, 114, 80, 32);
block("ftu", "FTU", 868, 114, 80, 32, 4);
block("htu2", "HTU2", 964, 114, 78, 32, 3);
for (const id of ["htu1", "ftu", "htu2"])
  link(id, "peripheral-interconnect", id + "-link", true);

block("sram", "512 KB\nSRAM\nw/ ECC", 8, 262, 94, 102);
block(
  "flash",
  "4 MB Flash & 128 KB\nFlash for EEPROM\nemulation w/ ECC",
  116,
  262,
  178,
  102,
);
block("emif", "EMIF", 8, 420, 113, 260, 5);
link("cpu-interconnect", "sram", "ram-link", true);
link("cpu-interconnect", "flash", "flash-link", true);
nets.push({
  id: "memory-link",
  source: { componentId: "cpu-interconnect" },
  target: { componentId: "emif" },
  route: [
    { x: 109, y: 238 },
    { x: 109, y: 392 },
    { x: 65, y: 392 },
  ],
  bus: true,
  arrow: false,
});
signals("emif", "right", 156, 435, 19, [
  ["EMIF_nWAIT", "in"],
  ["EMIF_CLK", "out"],
  ["EMIF_CKE", "out"],
  ["EMIF_nCS[4:2]", "out"],
  ["EMIF_ADDR[21:0]", "out"],
  ["EMIF_nCAS", "out"],
  ["EMIF_DATA[15:0]", "inout", "emif-data"],
  ["EMIF_BA[1:0]", "out"],
  ["EMIF_nDQM[1:0]", "out"],
  ["EMIF_nOE", "out"],
  ["EMIF_nWE", "out"],
  ["EMIF_nRAS", "out"],
  ["EMIF_nCS", "out"],
]);

const controllers = [
  [
    "IOMM",
    "PMM",
    "EPC",
    "SCM",
    "SYS",
    "CCM-R5F",
    "Lockstep\nVIMs",
    "RTI",
    "DCC1",
    "STC1",
    "DCC2",
    "STC2",
  ],
  ["EMIF Slave", "MDIO", "MII", "eQEP 1,2", "eCAP 1–6", "ePWM 1–7"],
  [
    "DCAN1",
    "DCAN2",
    "DCAN3",
    "DCAN4",
    "MibSPI1",
    "MibSPI2",
    "MibSPI3",
    "MibSPI4",
    "MibSPI5",
    "LIN1 / SCI1",
    "LIN2 / SCI2",
    "SCI3",
    "SCI4",
    "I2C1",
    "I2C2",
  ],
];
const bankX = [342, 514, 810];

for (const [bank, labels] of controllers.entries()) {
  const x = bankX[bank];
  const taps = [];
  const pcr = "pcr" + (bank + 1);
  block(pcr, pcr.toUpperCase(), x - 30, 249, 154, 40);
  nets.push({
    id: pcr + "-link",
    source: { componentId: "peripheral-interconnect" },
    target: { componentId: pcr },
    route: [{ x: x + 47, y: 228 }],
    bus: true,
    arrow: false,
  });
  let y = bank === 2 ? 374 : 324;
  for (const [i, label] of labels.entries()) {
    const id =
      label === "EMIF Slave" ? "emif-slave" : label.split(" ")[0].toLowerCase();
    const height =
      bank === 0
        ? 46
        : bank === 1
          ? [48, 48, 156, 86, 48, 110][i]
          : i >= 4 && i < 9
            ? 112
            : 44;
    const domain =
      bank === 0
        ? 1
        : bank === 1
          ? i < 3
            ? 5
            : 6
          : [2, 3, 7, 8, 11, 12, 13, 14].includes(i)
            ? 3
            : 1;
    block(id, label, x, y, 110, height, domain);
    taps.push({
      id: pcr + "-" + id,
      target: { componentId: id },
      at: { x: x - 16, y: y + height / 2 },
    });
    if (bank === 1) {
      const io: Signal[][] = [
        [],
        [
          ["MDCLK", "out"],
          ["MDIO", "inout"],
        ],
        [
          ["MII_RXD[3:0]", "in"],
          ["MII_RXER", "in"],
          ["MII_TXD[3:0]", "out"],
          ["MII_TXEN", "out"],
          ["MII_TXCLK", "in"],
          ["MII_RXCLK", "in"],
          ["MII_CRS", "in"],
          ["MII_RXDV", "in"],
          ["MII_COL", "in"],
        ],
        [
          ["eQEPxA", "inout"],
          ["eQEPxB", "inout"],
          ["eQEPxS", "inout"],
          ["eQEPxI", "inout"],
        ],
        [["eCAP[6:1]", "inout"]],
        [
          ["nTZ[3:1]", "in"],
          ["SYNCO", "out"],
          ["SYNCI", "in"],
          ["ePWMxA", "out"],
          ["ePWMxB", "out"],
        ],
      ];
      signals(
        id,
        "right",
        653,
        y + height / 2 - (io[i].length - 1) * 8,
        16,
        io[i],
      );
    }
    if (bank === 2) {
      const prefix = label.split(" ")[0].replace("DCAN", "CAN").toUpperCase();
      const pins: Signal[] = prefix.startsWith("MIBSPI")
        ? ["CLK", "SIMO", "SOMI", "nCS[1:0]", "nCS[5:0]", "nENA"].map((s) => [
            prefix + "_" + s,
            "inout",
          ])
        : prefix.startsWith("I2C")
          ? [
              [prefix + "_SDA", "inout"],
              [prefix + "_SCL", "inout"],
            ]
          : [
              [prefix + "_RX", "in", prefix.toLowerCase() + "-rx"],
              [prefix + "_TX", "out", prefix.toLowerCase() + "-tx"],
            ];
      signals(
        id,
        "right",
        955,
        y + height / 2 - (pins.length - 1) * (pins.length === 2 ? 10 : 9),
        pins.length === 2 ? 20 : 18,
        pins,
      );
    }
    y += height + (bank === 2 ? 8 : 12);
  }
  nets.push(
    ...busBranches(
      pcr + "-bus",
      { componentId: pcr },
      [{ x: x - 16, y: 305 }],
      taps,
    ),
  );
}
block("crc", "CRC 1,2", 958, 249, 90, 40);
link("peripheral-interconnect", "crc", "crc-link", true);
block("system", "SYS", 200, 896, 94, 58);
block("esm", "ESM", 200, 972, 94, 40);
for (const [id, y] of [
  ["system", 925],
  ["esm", 992],
] as const)
  nets.push(
    ...busBranches(
      "pcr1-bus",
      { componentId: "pcr1" },
      [{ x: 326, y: 305 }],
      [{ id: id + "-link", target: { componentId: id }, at: { x: 326, y } }],
    ),
  );
signals("system", "left", 162, 907, 18, [
  ["nPORRST", "in"],
  ["nRST", "inout"],
  ["ECLK[2:1]", "out"],
]);
signals("esm", "left", 162, 992, 18, [["nERROR", "out"]]);

const bottom: [string, number, Signal[]][] = [
  [
    "MibADC1",
    1,
    [
      ["AD1EVT", "in"],
      ["AD1IN[7:0]", "in"],
      ["AD1IN[23:8]", "in"],
      ["AD1IN[31:24]", "in"],
    ],
  ],
  [
    "MibADC2",
    3,
    [
      ["AD2EVT", "in"],
      ["AD2IN[7:0]", "in"],
      ["AD2IN[15:8]", "in"],
    ],
  ],
  [
    "N2HET1",
    1,
    [
      ["N2HET1[31:0]", "inout"],
      ["N2HET1_PINS", "inout"],
    ],
  ],
  [
    "N2HET2",
    3,
    [
      ["N2HET2[31:0]", "inout"],
      ["N2HET2_PINS", "inout"],
    ],
  ],
  [
    "GIO",
    1,
    [
      ["GIOA[7:0]", "inout"],
      ["GIOB[7:0]", "inout"],
    ],
  ],
  [
    "FlexRay",
    4,
    [
      ["FRAY_RX1", "in"],
      ["FRAY_TX1", "out"],
      ["FRAY_RX2", "in"],
      ["FRAY_TX2", "out"],
    ],
  ],
];
nets.push(
  ...busBranches(
    "pcr3-bus",
    { componentId: "pcr3" },
    [{ x: 794, y: 1080 }],
    bottom.map(([label, domain, pins], index) => {
      const x = 12 + index * 130;
      const id = label.toLowerCase();
      block(id, label, x, 1116, 108, 46, domain);
      signals(id, "bottom", x + 54 - (pins.length - 1) * 11, 1198, 22, pins);
      return {
        id: index ? "bottom-" + id : "bottom-bus",
        target: { componentId: id },
        at: { x: x + 54, y: 1080 },
      };
    }),
  ),
);

export const diagram: ChipDiagram = {
  title: "TMS570 Safety MCU Architecture",
  modules: [
    { id: "cpu-subsystem", label: "CPU subsystem" },
    { id: "memory", label: "Memory and EMIF" },
    { id: "peripherals", label: "Serial controllers" },
    { id: "peripheral-subsystem", label: "Peripheral interconnect" },
  ],
  components: components.map((c) => ({
    ...c,
    moduleId: ["cache", "cortex", "cpu-interconnect"].includes(c.id)
      ? "cpu-subsystem"
      : ["flash", "emif", "sram"].includes(c.id)
        ? "memory"
        : /^(mibspi|dcan|sci|lin|i2c)/.test(c.id)
          ? "peripherals"
          : c.id.startsWith("pcr") || c.id === "peripheral-interconnect"
            ? "peripheral-subsystem"
            : undefined,
  })),
  ports,
  nets,
  connections: [],
};
export const view: ChipView = {
  id: "tms570-architecture",
  kind: "architecture",
  placements: {},
  legends: [
    {
      id: "power-domains",
      title: "Power domains",
      type: "categorical",
      position: { x: 8, y: 736 },
      columns: 2,
      items: domains,
    },
  ],
};
