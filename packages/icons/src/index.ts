/** Original 24 × 24 monoline paths. No SVG markup or external resources. */
export const categories = {
  Compute: "计算",
  Memory: "存储",
  Interconnect: "互连",
  Peripheral: "外设",
  Analog: "模拟",
  Power: "电源",
  Clock: "时钟",
  Logic: "逻辑",
  Security: "安全",
  Debug: "调试",
  Packaging: "封装",
  Sensor: "传感",
} as const;
export type IconCategory = keyof typeof categories;
export type IconDefinition = {
  label: string;
  category: IconCategory;
  path: string;
};
export const icons = {
  buffer: {
    label: "Buffer",
    category: "Logic",
    path: "M6 4L19 12L6 20ZM2 12H6M19 12H22",
  },
  voltage: {
    label: "Voltage",
    category: "Sensor",
    path: "M3 5H21V19H3ZM8 8L12 16L16 8M12 2V5M12 19V22",
  },
  ring: {
    label: "Ring",
    category: "Interconnect",
    path: "M9 4H15V9H9ZM3 15H9V20H3ZM15 15H21V20H15ZM5 15Q3 8 9 6M15 6Q21 8 19 15M9 18H15",
  },
  cpu: {
    label: "CPU",
    category: "Compute",
    path: "M5 5H19V19H5Z M9 9H15V15H9Z M8 2V5M12 2V5M16 2V5M8 19V22M12 19V22M16 19V22M2 8H5M2 12H5M2 16H5M19 8H22M19 12H22M19 16H22",
  },
  gpu: {
    label: "GPU",
    category: "Compute",
    path: "M2 5H22V19H2ZM6 9H10V15H6ZM14 9H18V15H14ZM6 22H16",
  },
  npu: {
    label: "NPU",
    category: "Compute",
    path: "M3 3h4v4h-4Z M3 10h4v4h-4Z M3 17h4v4h-4Z M10 3h4v4h-4Z M10 10h4v4h-4Z M10 17h4v4h-4Z M17 3h4v4h-4Z M17 10h4v4h-4Z M17 17h4v4h-4Z",
  },
  dsp: {
    label: "DSP",
    category: "Compute",
    path: "M3 13H6L9 4L14 20L17 10H21M3 4V20M21 4V20",
  },
  alu: {
    label: "ALU",
    category: "Compute",
    path: "M4 3L12 7L20 3V11L15 20H9L4 11ZM10 12H14M12 10V14",
  },
  fpu: {
    label: "FPU",
    category: "Compute",
    path: "M3 6H21V18H3ZM7 10H10M7 14H10M14 14H14.3M17 10V14",
  },
  mac: {
    label: "MAC",
    category: "Compute",
    path: "M3 4L9 10M3 10L9 4M14 7H21M17.5 4V10.5M4 15H20V21H4Z",
  },
  "tensor-core": {
    label: "TensorCore",
    category: "Compute",
    path: "M3 7L12 2L21 7V17L12 22L3 17ZM3 7L12 12L21 7M12 12V22M8 5L17 10V19",
  },
  dma: {
    label: "DMA",
    category: "Compute",
    path: "M2 3H9V9H2Z M15 15H22V21H15Z M13 6H19V11M16 8L19 11L22 8 M11 18H5V13M2 16L5 13L8 16",
  },
  vector: {
    label: "Vector",
    category: "Compute",
    path: "M3 4H8V9H3ZM10 4H15V9H10ZM17 4H22V9H17ZM3 16H21M17 12L21 16L17 20",
  },
  sram: {
    label: "SRAM",
    category: "Memory",
    path: "M3 4H21V20H3Z M3 9H21M3 15H21M9 4V20M15 4V20",
  },
  dram: {
    label: "DRAM",
    category: "Memory",
    path: "M3 6H21M7 6V11M17 6V11M4 11H10M14 11H20M4 15H10M14 15H20M7 15V20M17 15V20",
  },
  rom: {
    label: "ROM",
    category: "Memory",
    path: "M4 3H20V21H4ZM8 7V12M12 7H16V12H12ZM8 17H16",
  },
  flash: {
    label: "Flash",
    category: "Memory",
    path: "M5 3H19V21H5Z M2 6H5M2 12H5M2 18H5M19 6H22M19 12H22M19 18H22 M13 6L9 13H15L11 18",
  },
  cache: {
    label: "Cache",
    category: "Memory",
    path: "M4 5H20V10H4ZM4 14H14V19H4ZM17 16L19 18L22 14",
  },
  fifo: {
    label: "FIFO",
    category: "Memory",
    path: "M5 6H19V18H5ZM10 6V18M14 6V18M2 12H7M17 12H22M20 10L22 12L20 14",
  },
  hbm: {
    label: "HBM",
    category: "Memory",
    path: "M3 3H21V8H3ZM3 11H21V16H3ZM2 20H22M8 8V11M16 8V11M8 16V20M16 16V20",
  },
  register: {
    label: "Register",
    category: "Memory",
    path: "M2 7H22V17H2ZM7 7V17M12 7V17M17 7V17M9 3H15M12 3V7",
  },
  eeprom: {
    label: "EEPROM",
    category: "Memory",
    path: "M5 6H19V21H5ZM9 10H15M9 14H13M9 18H15M8 2V6M16 2V6",
  },
  axi: {
    label: "AXI",
    category: "Interconnect",
    path: "M2 4H20L18 2M22 8H4L6 6M2 12H20L18 10M22 16H4L6 14M2 20H20L18 18",
  },
  ahb: {
    label: "AHB",
    category: "Interconnect",
    path: "M2 6H21M18 3L21 6L18 9M2 14H21M2 18H21M6 11L3 14L6 17",
  },
  apb: {
    label: "APB",
    category: "Interconnect",
    path: "M3 5H21M6 5V13M18 5V13M3 13H9V20H3ZM15 13H21V20H15Z",
  },
  noc: {
    label: "NoC",
    category: "Interconnect",
    path: "M3 3H8V8H3Z M16 3H21V8H16Z M3 16H8V21H3Z M16 16H21V21H16Z M8 5.5H16M8 18.5H16M5.5 8V16M18.5 8V16M8 8L16 16",
  },
  crossbar: {
    label: "Crossbar",
    category: "Interconnect",
    path: "M3 6H21M3 12H21M3 18H21M6 3V21M12 3V21M18 3V21M4 4L8 8M16 10L20 14M10 16L14 20",
  },
  bridge: {
    label: "Bridge",
    category: "Interconnect",
    path: "M2 17H22M5 20V6M19 20V6M2 12Q5 11 5 5Q12 19 19 5Q19 11 22 12M12 12V17",
  },
  router: {
    label: "Router",
    category: "Interconnect",
    path: "M7 7H17V17H7ZM12 2V7M12 17V22M2 12H7M17 12H22M9 5L12 2L15 5M19 9L22 12L19 15",
  },
  bus: {
    label: "Bus",
    category: "Interconnect",
    path: "M3 8H21M3 16H21M6 4V8M12 4V8M18 4V8M6 16V20M12 16V20M9 19L15 5",
  },
  "ser-des": {
    label: "SerDes",
    category: "Interconnect",
    path: "M2 5H7V19H2ZM7 5L16 11V13L7 19M16 12H22M2 10H7M2 14H7",
  },
  uart: {
    label: "UART",
    category: "Peripheral",
    path: "M2 8H6V4H10V8H21M18 5L21 8L18 11 M22 16H18V20H14V16H3M6 13L3 16L6 19",
  },
  spi: {
    label: "SPI",
    category: "Peripheral",
    path: "M2 9H5V4H9V9H14V4H18V9H22 M2 18H5L8 14H14L17 18H22M2 14H5L8 18H14L17 14H22",
  },
  i2c: {
    label: "I2C",
    category: "Peripheral",
    path: "M2 8H22M2 15H22M6 4V8M10 4V15M14 20V8M18 20V15",
  },
  gpio: {
    label: "GPIO",
    category: "Peripheral",
    path: "M3 3H9V9H3Z M3 15H9V21H3Z M12 6H21M18 3L21 6L18 9 M21 18H12M15 15L12 18L15 21",
  },
  can: {
    label: "CAN",
    category: "Peripheral",
    path: "M3 7H8L12 3L16 7H21M3 17H8L12 21L16 17H21M5 7V17M19 7V17",
  },
  usb: {
    label: "USB",
    category: "Peripheral",
    path: "M12 21V3M9 6L12 3L15 6M12 17L5 12V9M12 14L19 10V7M17 4H21V7H17ZM5 6a1.5 1.5 0 1 0 .01 0",
  },
  pcie: {
    label: "PCIe",
    category: "Peripheral",
    path: "M2 4H22V16H2ZM6 16V20H10V16M13 16V20H19V16M6 8H12V12H6ZM16 8H18",
  },
  ethernet: {
    label: "Ethernet",
    category: "Peripheral",
    path: "M3 5H21V17H16V20H8V17H3ZM7 5V10M10 5V10M14 5V10M17 5V10",
  },
  timer: {
    label: "Timer",
    category: "Peripheral",
    path: "M20 14a8 8 0 1 1-16 0a8 8 0 1 1 16 0M12 6V2M9 2H15M12 14L16 10M18 8L21 5",
  },
  pwm: {
    label: "PWM",
    category: "Peripheral",
    path: "M2 18H4V6H7V18H11V6H20V18H22",
  },
  adc: {
    label: "ADC",
    category: "Analog",
    path: "M2 8C5 0 8 16 11 8S17 0 22 8 M2 20H7V17H12V14H17V11H22",
  },
  dac: {
    label: "DAC",
    category: "Analog",
    path: "M2 10H7V7H12V4H17V2H22M2 17C5 9 8 25 11 17S17 9 22 17",
  },
  "op-amp": {
    label: "OpAmp",
    category: "Analog",
    path: "M5 3V21L21 12ZM2 8H5M2 16H5M8 9H12M10 7V11M8 15H12M21 12H23",
  },
  comparator: {
    label: "Comparator",
    category: "Analog",
    path: "M5 3V21L20 12ZM2 8H5M2 16H5M8 14H11V10H14M20 12H22",
  },
  ldo: {
    label: "LDO",
    category: "Analog",
    path: "M5 5H19V15H5ZM2 10H5M19 10H22M12 15V20M8 20H16M8 9H11V12H16",
  },
  pll: {
    label: "PLL",
    category: "Analog",
    path: "M3 4H14V12H3ZM14 8H21V18H6V12M3 16L6 13L9 16M6 8H8V6H11",
  },
  vco: {
    label: "VCO",
    category: "Analog",
    path: "M3 5H21V19H3ZM6 12Q9 4 12 12T18 12M6 22L18 2M13 3L18 2L19 7",
  },
  filter: {
    label: "Filter",
    category: "Analog",
    path: "M2 6H9Q13 6 15 12T22 18M3 18H7M11 18H12M17 6H21",
  },
  pmic: {
    label: "PMIC",
    category: "Power",
    path: "M8 2L3 12H8L6 21L13 10H8Z M13 6H16V18H21M16 6H21M16 12H21",
  },
  battery: {
    label: "Battery",
    category: "Power",
    path: "M2 6H19V18H2ZM19 10H22V14H19M5 12H9M7 10V14M13 12H16",
  },
  "power-switch": {
    label: "PowerSwitch",
    category: "Power",
    path: "M2 14H6L17 6M17 14H22M5 14a2 2 0 1 0 .01 0M17 14a2 2 0 1 0 .01 0",
  },
  buck: {
    label: "Buck",
    category: "Power",
    path: "M3 6H10V13H21M17 9L21 13L17 17M3 17L7 21L11 17M7 12V21",
  },
  boost: {
    label: "Boost",
    category: "Power",
    path: "M3 18H10V11H21M17 7L21 11L17 15M3 7L7 3L11 7M7 3V12",
  },
  "power-domain": {
    label: "PowerDomain",
    category: "Power",
    path: "M4 9V4H20V9M4 15V20H20V15M13 6L8 13H15L11 18",
  },
  ground: {
    label: "Ground",
    category: "Power",
    path: "M12 3V12M3 12H21M6 16H18M9 20H15",
  },
  fuse: {
    label: "Fuse",
    category: "Power",
    path: "M2 12H5M19 12H22M5 7H19V17H5ZM5 12Q9 6 12 12T19 12",
  },
  clock: {
    label: "Clock",
    category: "Clock",
    path: "M2 17H5V7H10V17H15V7H20V17H22",
  },
  crystal: {
    label: "Crystal",
    category: "Clock",
    path: "M8 5H16V19H8ZM5 4V20M19 4V20M2 12H5M19 12H22",
  },
  oscillator: {
    label: "Oscillator",
    category: "Clock",
    path: "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M5 12Q8 4 12 12T19 12",
  },
  "clock-gate": {
    label: "ClockGate",
    category: "Clock",
    path: "M8 5H13A7 7 0 0 1 13 19H8ZM2 10H4V7H6V10H8M2 16H8M20 12H22",
  },
  divider: {
    label: "Divider",
    category: "Clock",
    path: "M2 8H5V4H9V8H13V4H17V8H22M2 20H5V14H13V20H22",
  },
  "clock-tree": {
    label: "ClockTree",
    category: "Clock",
    path: "M8 3H16V8H8ZM12 8V12M5 16V12H19V16M12 12V16M3 16H7V21H3ZM10 16H14V21H10ZM17 16H21V21H17Z",
  },
  reset: {
    label: "Reset",
    category: "Clock",
    path: "M4 10A9 9 0 1 1 5 17M4 4V10H10M12 7V13L16 15",
  },
  and: {
    label: "AND",
    category: "Logic",
    path: "M6 5H12A7 7 0 0 1 12 19H6ZM2 9H6M2 15H6M19 12H22",
  },
  or: {
    label: "OR",
    category: "Logic",
    path: "M5 5Q10 12 5 19Q15 19 20 12Q15 5 5 5ZM2 9H7M2 15H7M20 12H22",
  },
  not: {
    label: "NOT",
    category: "Logic",
    path: "M5 5L16 12L5 19ZM2 12H5M20 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0M20 12H22",
  },
  xor: {
    label: "XOR",
    category: "Logic",
    path: "M7 5Q12 12 7 19Q15 19 20 12Q15 5 7 5ZM4 5Q9 12 4 19M2 9H6M2 15H6M20 12H22",
  },
  mux: {
    label: "MUX",
    category: "Logic",
    path: "M6 3L18 7V17L6 21ZM2 8H6M2 16H6M18 12H22M12 19V22",
  },
  dff: {
    label: "DFF",
    category: "Logic",
    path: "M6 4H18V20H6ZM2 8H6M2 16H6L10 13L6 10M18 8H22",
  },
  latch: {
    label: "Latch",
    category: "Logic",
    path: "M6 4H18V20H6ZM2 8H6M2 16H6M18 8H22M10 8V16H14",
  },
  counter: {
    label: "Counter",
    category: "Logic",
    path: "M3 4H21V20H3ZM6 14V10M10 10H14V14H10ZM18 10V14",
  },
  adder: {
    label: "Adder",
    category: "Logic",
    path: "M20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0M8 12H16M12 8V16M2 12H4M20 12H22",
  },
  "secure-boot": {
    label: "SecureBoot",
    category: "Security",
    path: "M12 2L21 6V12Q20 19 12 22Q4 19 3 12V6ZM8 12L11 15L16 9",
  },
  trng: {
    label: "TRNG",
    category: "Security",
    path: "M3 5H7L17 19H21M3 19H7L10 15M14 9L17 5H21M18 2L21 5L18 8M18 16L21 19L18 22",
  },
  "key-storage": {
    label: "KeyStorage",
    category: "Security",
    path: "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17",
  },
  firewall: {
    label: "Firewall",
    category: "Security",
    path: "M2 5H22V20H2ZM2 10H22M2 15H22M8 5V10M16 5V10M12 10V15M8 15V20M16 15V20",
  },
  otp: {
    label: "OTP",
    category: "Security",
    path: "M4 8H20V21H4ZM8 8V5Q12 0 16 5V8M8 13H16M8 17H11M15 17H16",
  },
  shield: {
    label: "Shield",
    category: "Security",
    path: "M12 2L21 6V12Q20 19 12 22Q4 19 3 12V6ZM12 2V22",
  },
  jtag: {
    label: "JTAG",
    category: "Debug",
    path: "M3 5H21V19H3ZM7 9H8M12 9H13M17 9H18M7 15H8M12 15H13M17 15H18",
  },
  swd: {
    label: "SWD",
    category: "Debug",
    path: "M2 8H22M5 5L2 8L5 11M19 5L22 8L19 11M2 19H6V15H12V19H18V15H22",
  },
  trace: {
    label: "Trace",
    category: "Debug",
    path: "M2 5H9V12H16V19H22M2 19H6V15M12 8V5H22",
  },
  breakpoint: {
    label: "Breakpoint",
    category: "Debug",
    path: "M8 2H16L22 8V16L16 22H8L2 16V8ZM9 8V16M15 8V16",
  },
  "logic-analyzer": {
    label: "LogicAnalyzer",
    category: "Debug",
    path: "M2 4H22V18H2ZM5 13H8V8H12V13H16V8H19M9 21H15",
  },
  probe: {
    label: "Probe",
    category: "Debug",
    path: "M4 20L8 16M6 14L15 5L19 9L10 18ZM13 3L21 11M17 7L22 2",
  },
  die: {
    label: "Die",
    category: "Packaging",
    path: "M4 4H20V20H4ZM4 13H12V4M12 16H20M16 4V16",
  },
  wafer: {
    label: "Wafer",
    category: "Packaging",
    path: "M8 21L16 21A10 10 0 1 0 8 21ZM8 4V21M16 4V21M3 9H21M3 15H21",
  },
  chiplet: {
    label: "Chiplet",
    category: "Packaging",
    path: "M2 5H22V19H2ZM5 8H12V16H5ZM15 8H19V11H15ZM15 14H19V16H15Z",
  },
  bga: {
    label: "BGA",
    category: "Packaging",
    path: "M3 4H21V15H3ZM5 19H6M10 19H11M15 19H16M20 19H21M7 8H17M7 11H17",
  },
  tsv: {
    label: "TSV",
    category: "Packaging",
    path: "M3 4H21V9H3ZM3 15H21V20H3ZM10 2V22M14 2V22",
  },
  interposer: {
    label: "Interposer",
    category: "Packaging",
    path: "M2 14H22V19H2ZM4 5H10V11H4ZM14 5H20V11H14ZM7 11V14M17 11V14M6 19V22M18 19V22",
  },
  "bond-wire": {
    label: "BondWire",
    category: "Packaging",
    path: "M2 18H22M7 18V11H17V18M9 11C5 1 1 8 3 18M15 11C19 1 23 8 21 18",
  },
  "heat-sink": {
    label: "HeatSink",
    category: "Packaging",
    path: "M3 16H21V20H3ZM4 16V4H7V16M11 16V4H14V16M18 16V4H21V16",
  },
  temperature: {
    label: "Temperature",
    category: "Sensor",
    path: "M9 14V5A3 3 0 0 1 15 5V14A5 5 0 1 1 9 14M12 10V18M18 6H21M18 10H20",
  },
  pressure: {
    label: "Pressure",
    category: "Sensor",
    path: "M3 18A10 10 0 1 1 21 18ZM12 15L17 9M6 12H8M12 6V8",
  },
  imu: {
    label: "IMU",
    category: "Sensor",
    path: "M12 12V2M9 5L12 2L15 5M12 12L3 18M4 14L3 18L8 19M12 12L21 18M20 14L21 18L16 19",
  },
  camera: {
    label: "Camera",
    category: "Sensor",
    path: "M2 7H7L9 4H15L17 7H22V20H2ZM16 13a4 4 0 1 1-8 0a4 4 0 1 1 8 0",
  },
  microphone: {
    label: "Microphone",
    category: "Sensor",
    path: "M9 5A3 3 0 0 1 15 5V12A3 3 0 0 1 9 12ZM5 11A7 7 0 0 0 19 11M12 18V22M8 22H16",
  },
  light: {
    label: "Light",
    category: "Sensor",
    path: "M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M5 19L7 17M17 7L19 5",
  },
  touch: {
    label: "Touch",
    category: "Sensor",
    path: "M8 13V5A2 2 0 0 1 12 5V11L18 12Q21 13 19 18L17 22H9L3 14Q4 11 8 15M5 8Q2 4 6 2M15 3Q17 6 15 8",
  },
} satisfies Record<string, IconDefinition>;
export type IconName = keyof typeof icons;
export function findIcon(name: string): IconDefinition | undefined {
  return Object.hasOwn(icons, name) ? icons[name as IconName] : undefined;
}
