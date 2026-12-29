import * as pipeline from "./pipeline";
import pipelineSource from "./pipeline.ts?raw";
import * as half_adder from "./half-adder";
import half_adderSource from "./half-adder.ts?raw";
import * as rtl from "./rtl";
import rtlSource from "./rtl.ts?raw";
import type { ChipDiagram, ChipView, ChipViewKind } from "@chipcanvas/react";
import * as pinout8 from "./pinout-8";
import * as qfp16 from "./qfp-16";
import * as picosoc from "./picosoc";
import * as tps62840 from "./tps62840";
import * as clockTree from "./clock-tree";
import * as powerTree from "./power-tree";
import * as memoryMap from "./memory-map";
import * as bga64 from "./bga-64";
import * as floorplan from "./floorplan";
import * as timingSpi from "./timing-spi";
import * as fsmUart from "./fsm-uart";
import * as stack3d from "./stack-3d";
import pinout8Source from "./pinout-8.ts?raw";
import qfp16Source from "./qfp-16.ts?raw";
import picosocSource from "./picosoc.ts?raw";
import tps62840Source from "./tps62840.ts?raw";
import clockTreeSource from "./clock-tree.ts?raw";
import powerTreeSource from "./power-tree.ts?raw";
import memoryMapSource from "./memory-map.ts?raw";
import bga64Source from "./bga-64.ts?raw";
import floorplanSource from "./floorplan.ts?raw";
import timingSpiSource from "./timing-spi.ts?raw";
import fsmUartSource from "./fsm-uart.ts?raw";
import stack3dSource from "./stack-3d.ts?raw";

export type GallerySample = {
  id: string;
  name: string;
  kind: ChipViewKind;
  description: string;
  diagram: ChipDiagram;
  view?: ChipView;
  source: string;
};

export const samples: GallerySample[] = [
  {
    id: "pinout-8",
    name: "8 脚引脚图",
    kind: "package-2d",
    description:
      "封装本体加两侧编号引脚（pin stub），复刻 datasheet 常见的 pin configuration 图。",
    diagram: pinout8.diagram,
    view: pinout8.view,
    source: pinout8Source,
  },
  {
    id: "qfp-16",
    name: "16 脚四边引脚图",
    kind: "package-2d",
    description: "四边出脚、逆时针编号的 QFP 风格引脚图。",
    diagram: qfp16.diagram,
    view: qfp16.view,
    source: qfp16Source,
  },
  {
    id: "tps62840",
    name: "TPS62840 典型应用电路",
    kind: "application",
    description:
      "黑盒 IC 加外部分立元件（R/L/C）、地符号、节点与端子构成的 datasheet 典型应用电路。",
    diagram: tps62840.diagram,
    view: tps62840.view,
    source: tps62840Source,
  },
  {
    id: "picosoc",
    name: "PicoSoC 架构框图",
    kind: "architecture",
    description: "模块分区、系统总线和芯片引脚组成的微架构框图。",
    diagram: picosoc.diagram,
    view: picosoc.view,
    source: picosocSource,
  },
  {
    id: "clock-tree",
    name: "SoC 时钟树",
    kind: "clock-domain",
    description:
      "晶振 → PLL → 分频器 / 时钟 mux 到各时钟域；域用着色分区表示，时钟网络用 clock 类型。",
    diagram: clockTree.diagram,
    view: clockTree.view,
    source: clockTreeSource,
  },
  {
    id: "power-tree",
    name: "板级电源树",
    kind: "power-domain",
    description:
      "电池 → PMIC → BUCK / LDO 到各电源域；电源网络用 power 类型，节点圆点表示轨分支。",
    diagram: powerTree.diagram,
    view: powerTree.view,
    source: powerTreeSource,
  },
  {
    id: "memory-map",
    name: "TIMER0 寄存器映射",
    kind: "memory-map",
    description:
      "寄存器位域行：位编号在单元格上方，字段名居中，窄字段自动竖排；地址标在行名后。",
    diagram: memoryMap.diagram,
    view: memoryMap.view,
    source: memoryMapSource,
  },
  {
    id: "bga-64",
    name: "64 球 BGA 球栅图",
    kind: "ball-map",
    description:
      "底视球栅阵列：行列编号、电源 / 地 / 信号 / NC 着色、pin1 角标；balls 可用循环生成。",
    diagram: bga64.diagram,
    view: bga64.view,
    source: bga64Source,
  },
  {
    id: "floorplan",
    name: "SoC Die Floorplan",
    kind: "floorplan",
    description:
      "parentId 嵌套分区表达 die 内层级布局，label 支持多行与 labelSize，可标注面积。",
    diagram: floorplan.diagram,
    view: floorplan.view,
    source: floorplanSource,
  },
  {
    id: "timing-spi",
    name: "SPI Mode 0 读时序",
    kind: "timing",
    description:
      "波形 lane：高 / 低 / 高阻 / 数据段（交叉沿 + 数值标签）、采样标记与时间轴，全部由声明式 transitions 生成。",
    diagram: timingSpi.diagram,
    view: timingSpi.view,
    source: timingSpiSource,
  },
  {
    id: "fsm-uart",
    name: "UART 接收状态机",
    kind: "fsm",
    description:
      "shape: state 椭圆状态节点（initial 双圈），curve 网络画带标签弧线，支持自环与双向边。",
    diagram: fsmUart.diagram,
    view: fsmUart.view,
    source: fsmUartSource,
  },
  {
    id: "stack-3d",
    name: "3D-IC 堆叠侧视",
    kind: "stack-3d",
    description:
      "2D-first 的堆叠侧视图：平行四边形伪 3D 层、TSV 竖线互连、层描述标注。",
    diagram: stack3d.diagram,
    view: stack3d.view,
    source: stack3dSource,
  },
  {
    id: "rtl",
    name: "RTL 数据通路",
    kind: "rtl",
    description:
      "乘加单元通过选择器切换运算结果和旁路数据，在时钟上升沿写入寄存器。",
    diagram: rtl.diagram,
    view: rtl.view,
    source: rtlSource,
  },
  {
    id: "half-adder",
    name: "半加器门级图",
    kind: "gate-level",
    description:
      "输入 A 和 B 分别接入异或门与与门，输出和位 SUM 与进位 CARRY。",
    diagram: half_adder.diagram,
    view: half_adder.view,
    source: half_adderSource,
  },
  {
    id: "pipeline",
    name: "CPU 五级流水线",
    kind: "pipeline",
    description:
      "点击周期列查看同一拍的指令。示例显示 load-use 停顿与分支跳转后的冲刷。",
    diagram: pipeline.diagram,
    view: pipeline.view,
    source: pipelineSource,
  },
];
