import { mcuTemplates } from "../mcu/templates.js";
import type { ChipDiagram, ChipView } from "@chipcanvas/core";
import * as pinout_8 from "./pinout-8.js";
import * as qfp_16 from "./qfp-16.js";
import * as tps62840 from "./tps62840.js";
import * as picosoc from "./picosoc.js";
import * as tms570 from "./tms570.js";
import * as clock_tree from "./clock-tree.js";
import * as power_tree from "./power-tree.js";
import * as memory_map from "./memory-map.js";
import * as register_map from "./register-map.js";
import * as register_fields from "./register-fields.js";
import * as bga_64 from "./bga-64.js";
import * as floorplan from "./floorplan.js";
import * as timing_spi from "./timing-spi.js";
import * as fsm_uart from "./fsm-uart.js";
import * as stack_3d from "./stack-3d.js";
import * as rtl from "./rtl.js";
import * as half_adder from "./half-adder.js";
import * as pipeline from "./pipeline.js";
import * as noc_mesh from "./noc-mesh.js";
import * as noc_ring from "./noc-ring.js";
import * as noc_crossbar from "./noc-crossbar.js";
import * as axi from "./axi.js";
import * as systolic from "./systolic.js";
import * as wafer from "./wafer.js";
import * as thermal from "./thermal.js";
import * as power_density from "./power-density.js";
import * as congestion from "./congestion.js";
import * as chiplet from "./chiplet.js";
import * as package_section from "./package-section.js";
import * as bonding from "./bonding.js";
import * as soc from "./soc.js";

export const examples = {
  "pinout-8": {
    ...pinout_8,
    name: "8 脚引脚图",
    hint: "封装本体加两侧编号引脚（pin stub），显示引脚编号与功能。",
    tags: ["封装"],
  },
  "qfp-16": {
    ...qfp_16,
    name: "16 脚四边引脚图",
    hint: "四边出脚、逆时针编号的 QFP 风格引脚图。",
    tags: ["封装"],
  },
  tps62840: {
    ...tps62840,
    name: "TPS62840 典型应用电路",
    hint: "黑盒 IC 加外部分立元件（R/L/C）、地符号、节点与端子构成的 datasheet 典型应用电路。",
    tags: ["电源"],
  },
  picosoc: {
    ...picosoc,
    name: "PicoSoC 架构框图",
    hint: "模块分区、系统总线和芯片引脚组成的微架构框图。",
    tags: ["SoC", "CPU", "FPGA"],
  },
  tms570: {
    ...tms570,
    name: "TMS570 安全 MCU",
    hint: "六个电源域、共享总线与四边信号。点击图例色块高亮对应模块。布局和信号为示意，不能用作引脚分配表。",
    tags: ["MCU", "SoC"],
  },
  "clock-tree": {
    ...clock_tree,
    name: "SoC 时钟树",
    hint: "由晶振、PLL 和分频器驱动各时钟域，颜色区分时钟域。",
    tags: ["SoC", "PLL"],
  },
  "power-tree": {
    ...power_tree,
    name: "板级电源树",
    hint: "从电池经 PMIC、BUCK 和 LDO 到各电源域，圆点表示电源分支。",
    tags: ["电源"],
  },
  "memory-map": {
    ...memory_map,
    name: "Atlas32 地址映射",
    hint: "外设起止地址、容量与访问方式。双斜线标出压缩的地址间隔。",
    tags: ["MCU", "SVD"],
  },
  "register-map": {
    ...register_map,
    name: "GPIO 寄存器总表",
    hint: "按偏移排序的寄存器总表，包含绝对地址、权限、复位值和说明。",
    tags: ["MCU", "SVD", "GPIO"],
  },
  "register-fields": {
    ...register_fields,
    name: "TIMER0 寄存器位域",
    hint: "字段名居中，窄字段自动竖排，行名后显示地址。",
    tags: ["MCU", "SVD"],
  },
  "bga-64": {
    ...bga_64,
    name: "64 球 BGA 球栅图",
    hint: "底视球栅阵列显示行列编号和首脚角标，颜色区分电源、地、信号和空脚。",
    tags: ["封装"],
  },
  floorplan: {
    ...floorplan,
    name: "SoC Die Floorplan",
    hint: "parentId 嵌套分区表达 die 内层级布局，label 支持多行与 labelSize，可标注面积。",
    tags: ["SoC"],
  },
  "timing-spi": {
    ...timing_spi,
    name: "SPI Mode 0 读时序",
    hint: "波形 lane：高 / 低 / 高阻 / 数据段（交叉沿 + 数值标签）、采样标记与时间轴，全部由声明式 transitions 生成。",
    tags: ["MCU", "SPI"],
  },
  "fsm-uart": {
    ...fsm_uart,
    name: "UART 接收状态机",
    hint: "shape: state 椭圆状态节点（initial 双圈），curve 网络画带标签弧线，支持自环与双向边。",
    tags: ["MCU", "UART"],
  },
  "stack-3d": {
    ...stack_3d,
    name: "3D-IC 堆叠侧视",
    hint: "堆叠侧视图显示各层结构与 TSV 互连。",
    tags: ["封装"],
  },
  rtl: {
    ...rtl,
    name: "RTL 数据通路",
    hint: "乘加单元通过选择器切换运算结果和旁路数据，在时钟上升沿写入寄存器。",
    tags: ["FPGA"],
  },
  "half-adder": {
    ...half_adder,
    name: "半加器门级图",
    hint: "输入 A 和 B 分别接入异或门与与门，输出和位 SUM 与进位 CARRY。",
    tags: ["FPGA"],
  },
  pipeline: {
    ...pipeline,
    name: "CPU 五级流水线",
    hint: "点击周期列查看同一拍的指令。示例显示 load-use 停顿与分支跳转后的冲刷。",
    tags: ["CPU"],
  },
  "noc-mesh": {
    ...noc_mesh,
    name: "NoC 网格",
    hint: "4 × 3 路由器网格，示意向东与向南的有向链路。可选择路由器并追踪上下游。",
    tags: ["NoC", "SoC"],
  },
  "noc-ring": {
    ...noc_ring,
    name: "NoC 环形",
    hint: "四个路由器形成有向环，底部回程链路接回首节点。",
    tags: ["NoC", "SoC"],
  },
  "noc-crossbar": {
    ...noc_crossbar,
    name: "NoC 交叉开关",
    hint: "三组输入和输出端口通过一个共享交叉开关相连。",
    tags: ["NoC", "SoC"],
  },
  axi: {
    ...axi,
    name: "AXI 互连",
    hint: "双主设备和双目标的五通道连接。目标块中列出地址范围的首尾地址。",
    tags: ["AXI", "SoC"],
  },
  systolic: {
    ...systolic,
    name: "AI 脉动阵列",
    hint: "矩阵 A 向右传递，B 向下传递。深绿色表示第 3 拍首批数据到达的计算单元。",
    tags: ["AI"],
  },
  wafer: {
    ...wafer,
    name: "晶圆分选图",
    hint: "合成分选结果。仅统计完整裸片，良率排除未测项。悬停或聚焦后用左右方向键查看坐标和分档。",
    tags: ["制造"],
  },
  thermal: {
    ...thermal,
    name: "芯片温度",
    hint: "用合成数据展示两个热点。悬停查看读数，也可以聚焦网格后用方向键移动。",
    tags: ["物理设计"],
  },
  "power-density": {
    ...power_density,
    name: "功率密度",
    hint: "用合成数据展示三个计算簇。悬停查看读数，也可以聚焦网格后用方向键移动。",
    tags: ["物理设计", "电源"],
  },
  congestion: {
    ...congestion,
    name: "布线拥塞",
    hint: "用合成数据展示布线资源使用率和缺失采样区。悬停查看读数，也可以聚焦网格后用方向键移动。",
    tags: ["物理设计"],
  },
  chiplet: {
    ...chiplet,
    name: "Chiplet 俯视图",
    hint: "硅中介层上的两块计算裸片通过 UCIe 互连。每块计算裸片连接一个 HBM 堆栈。",
    tags: ["封装"],
  },
  "package-section": {
    ...package_section,
    name: "先进封装剖面",
    hint: "三块裸片通过微凸点连接中介层，铜色竖线表示 TSV。下方依次为凸点、封装基板和焊球。",
    tags: ["封装"],
  },
  bonding: {
    ...bonding,
    name: "引线键合图",
    hint: "堆叠裸片通过铜色键合线连接到基板。每根线可独立设置起点、终点和弧高。",
    tags: ["封装"],
  },
  soc: {
    ...soc,
    name: "RV32 SoC",
    hint: "CPU、SRAM 和外设",
    tags: ["SoC", "CPU"],
  },
  "spi-functional": { ...mcuTemplates["spi-functional"], tags: ["MCU", "SPI"] },
  "spi-modes": { ...mcuTemplates["spi-modes"], tags: ["MCU", "SPI"] },
  "i2c-transfer": { ...mcuTemplates["i2c-transfer"], tags: ["MCU", "I²C"] },
  "gpio-mux": { ...mcuTemplates["gpio-mux"], tags: ["MCU", "GPIO"] },
  "clock-path": { ...mcuTemplates["clock-path"], tags: ["MCU", "PLL"] },
  "lin-frame": { ...mcuTemplates["lin-frame"], tags: ["MCU", "LIN"] },
  "mcu-power": { ...mcuTemplates["mcu-power"], tags: ["MCU", "电源"] },
  "irq-router": { ...mcuTemplates["irq-router"], tags: ["MCU", "IRQ"] },
  "controller-fsm": { ...mcuTemplates["controller-fsm"], tags: ["MCU"] },
  "dma-transfer": { ...mcuTemplates["dma-transfer"], tags: ["MCU", "DMA"] },
  "memory-test": { ...mcuTemplates["memory-test"], tags: ["MCU", "PBIST"] },
} satisfies Record<
  string,
  {
    name: string;
    hint: string;
    diagram: ChipDiagram;
    view: ChipView;
    tags: string[];
  }
>;
export type ExampleId = keyof typeof examples;
