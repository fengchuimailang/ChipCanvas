# 真实芯片数据验证记录

2026-12-29 用真实芯片数据验证 `@chipcanvas/core` 和 `@chipcanvas/importers`，并对比架构图走线优化前后的结果。基线版本为 `acbb8c5`。原始资料只用于本地分析，仓库保存了由 ChipCanvas 生成的几何示意图。

## 使用的数据

| 用途 | 原始资料 | 固定版本或校验值 |
| --- | --- | --- |
| 架构 | [OpenTitan Earl Grey 顶层 HJSON](https://github.com/lowRISC/opentitan/blob/78b6b9cd7eb307a777acc47c921d4fd25ecb28a4/hw/top_earlgrey/data/top_earlgrey.hjson) | 文件 SHA-256 `769631be0cf9fdae3c3bb96e7b96308d809b35c3733cced54ecade0b9cfa9f29` |
| 引脚 | [KiCad 8.0.9 的 RP2040 符号](https://gitlab.com/kicad/libraries/kicad-symbols/-/blob/8.0.9/MCU_RaspberryPi.kicad_sym)和 [RP2040 官方数据手册](https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf) | 符号文件 SHA-256 `14bfc4d8130feba4c204c5fed75468a913b6f68a36539f0d34c1300cfb5cc75e` |
| 寄存器 | [Raspberry Pi Pico SDK 的 RP2040 SVD](https://github.com/raspberrypi/pico-sdk/blob/09453129516d87140f9459119d9a0a0554dde496/src/rp2040/hardware_regs/RP2040.svd) | 文件 SHA-256 `1c72330127ae097c8c9a3661b509fcb9a94826d76a5c0d7e259eb605ddd7b0a6` |
| 寄存器交叉检查 | [STM32F407 SVD 的公开镜像](https://github.com/fullyautomated/st-svd/blob/68cdcb4b913ad356422034f1965d9d287395f12a/STM32F407.svd) | 文件 SHA-256 `419038b1fe00a79a9aafb95c0992dfbc6802c2ec4ab0cbd61e207450012b4023` |

KiCad 符号库采用 [CC BY-SA 4.0 及其电子设计例外](https://www.kicad.org/libraries/license/)。此处只链接原文件并记录测试结果。STM32F407 文件来自第三方公开镜像，后续若用作发布版测试夹具，应先核对上游版本和授权。

## 架构图

从 HJSON 的 `module` 读取 48 个实例，从 `inter_module.connect` 读取 169 条端点连接。转换时每个模块成为一个矩形组件，每个信号名成为相应组件左侧或右侧的引脚。矩形高度随引脚数量增长。连接不画方向箭头。未解析顶层的 `xbar` 和其他连接字段，也未加入人工分组或布局约束。源字段在布局中当作起点，这只是验证时采用的映射规则。

`validateDiagram` 返回 0 个问题，`autoLayout` 后模块之间没有重叠。固定所有模块尺寸、位置和引脚坐标，只改变自动正交走线。在原始转换数据上调用 `netGeometries`，再用 Chromium 检查编辑器渲染的 SVG，两次测量结果一致。

| Earl Grey 模块间连接 | 优化前 | 优化后 |
| --- | ---: | ---: |
| 穿过模块内部的连线数 | 79 / 169 | 0 / 169 |
| 不重复的连线与模块穿越组合 | 184 | 0 |
| 线段穿过模块的次数 | 215 | 0 |
| 连线总长（画布单位） | 255,276 | 255,600 |
| 直角转折总数 | 408 | 568 |

按线段中心线与矩形内部相交计数，沿边或在引脚处接触不计。若同一条线先后有两段穿过同一模块，记为一个组合、两次相交。两版都没有穿过起点或终点模块的内部。折点只统计方向变化，忽略同一直线上的中间点。

原先畅通的 90 条路径逐条保持不变，另 79 条被改道。全图总长增加约 0.13%，每条改道的线平均增加约 2 个折点。下图选取增加长度最多的一条线，`lc_ctrl` 到 `rram_macro` 的 `lc_nvm_debug_en`。避开 4 个模块后，它比原来长 332 个单位，约 16.5%。图中只显示这一条线。

![OpenTitan Earl Grey 同一条线避让前后对比](validation/earlgrey-comparison.svg)

[查看优化前全图](validation/earlgrey-layout.svg) · [查看优化后全图](validation/earlgrey-routed.svg)

全图依据 ChipCanvas 计算的几何绘制，简化了文字和模块样式，仅用于验证。另外检查两张全图，发现**线与线的交叉次数几乎没变**，从 2,179 次变为 2,180 次。这里先合并每条线连续共线的线段，再按不同连线的水平段与垂直段在各自内部相交计次，排除端点接触和共线重合。多条线在同一点穿过另一条线时分别计数。

算法只避让可见组件的外接矩形，保留手工折点和曲线。通道过窄、模块重叠或搜索网格超过预算且没有找到可行路径时，保留原走线。样本中的零穿越不能推广到所有布局。

### 复测方法和计算开销

安装项目依赖与 Playwright Chromium 后，运行 `pnpm exec playwright test tests/opentitan.spec.ts`。测试从优化前的 SVG 读取矩形与端点，用引脚偏移量代替原信号名，离线重建同一布局并导入编辑器。它核对渲染后的模块位置与尺寸，检查路径是否保持正交、端点位置和出入方向是否不变、是否穿过任何模块，并输出上表指标。此测试固定布局，便于独立检验走线变化。

`pnpm benchmark` 在合成大图上单独测量 Core 几何耗时。本机 Node.js 24.15.0 下，10,000 个组件、30,000 条线的全量计算中位数从 13.63 ms 增至 203.89 ms。用同一个 `createNetGeometryResolver` 移动一个组件时，中位数从 1.60 ms 增至 3.99 ms。每次预热 2 轮后取 11 轮样本。这些数字受布局和机器影响，不包含 React 或浏览器绘制时间。

## 引脚图

KiCad 符号列出了 1 至 57 共 57 个 RP2040 引脚条目。按官方 QFN-56 封装图，1 至 56 分布在四边，57 对应中央接地焊盘。测试把符号的编号和名称转成 CSV，四边按手册编号分配 `side`，另加 `kind` 和 `electrical_type` 列，再调用 `importPinCsv`。

导入返回 57 个 `ChipPort` 且没有警告。四周的 56 个编号和标签保留。中央焊盘只能被指定为某个边侧，在测试里被放到了底边，位置因此错误。额外的 `kind` 与 `electrical_type` 列被静默忽略，导入结果没有任何端口保留这些属性。符号数据本身也没有 GPIO 复用功能表，单靠现有 CSV 导入无法实现按备用功能检索或冲突提示。

这一结果支持先补封装中的中央焊盘表示，以及引脚类别和数据导入。备用功能需要另选数据源并定义清楚信号、引脚和当前配置的关系。RP2040 SVD 中的 `IO_BANK0.GPIO0_CTRL.FUNCSEL` 有 10 个枚举项，可以作为部分复用功能的数据线索，但目前 SVD 导入器不保留枚举项。

## SVD

`importSvd` 成功导入 RP2040 的 `IO_BANK0` 100 个寄存器、`DMA` 233 个寄存器，也成功导入 STM32F407 的 `GPIOA` 和 `GPIOB` 各 10 个寄存器，以上均没有警告。整片导入分别产生 RP2040 的 1181 行和 STM32F407 的 1414 行，按当前每行 106 单位的排布，高度约为 12.5 万和 15 万画布单位。因此按外设选择是目前更可用的浏览方式。

RP2040 SVD 包含 5247 个字段、302 个 `modifiedWriteValues` 节点以及大量访问属性和枚举值。`ADC.CS.ERR_STICKY` 的源数据标注 `read-write` 和 `oneToClear`，导入后的 `ChipBitField` 只有名称、说明、位范围和固定颜色。访问、写入行为及枚举信息在导入和模型层丢失。没有警告不能代表语义完整。

此前把“寄存器级 `derivedFrom` 是 STM32 SVD 的首要障碍”排在最前面，证据不足。测试的 RP2040 和 STM32F407 文件没有寄存器级或簇级继承。另抽查的 STM32F103、G031、G0B1、H743、U585、L476 和 C011 文件也没有发现这两类继承。STM32F407 确实有 28 个外设级 `derivedFrom`，当前导入器能展开无覆盖的外设别名。寄存器与簇继承仍是规范要求支持的格式，具体优先级应由目标文件样本决定。

## 据此调整的优先顺序

1. 架构图已在 Earl Grey 样本上消除穿过模块的自动走线。下一步可用同一份数据验证分组和线束汇聚能否减少交叉，同时跟踪重算成本。
2. 引脚模型和 CSV 导入先保留电源、接地等类别，支持中央焊盘。备用功能数据和冲突检查另做来源验证。
3. SVD 模型先保留访问属性、写入行为和枚举值，并改善按外设浏览。寄存器级继承继续支持在计划中，但本次样本没有证明其优先级最高。

本次量化了 Core 几何、编辑器 SVG 路径与导入结果，没有测浏览器帧率，也没有开展硬件工程师或固件工程师的使用访谈。
