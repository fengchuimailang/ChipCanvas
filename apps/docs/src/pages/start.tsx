import { CodeBlock } from "../code-block";

const installCode = `git clone --depth 1 https://github.com/fengchuimailang/ChipCanvas.git
cd ChipCanvas
pnpm install --frozen-lockfile
pnpm dev:docs`;

const workspaceCode = `{
  "dependencies": {
    "@chipcanvas/core": "workspace:*",
    "@chipcanvas/ppa": "workspace:*",
    "@chipcanvas/react": "workspace:*",
    "@chipcanvas/icons": "workspace:*",
    "@chipcanvas/themes": "workspace:*",
    "@chipcanvas/symbols": "workspace:*",
    "@chipcanvas/document": "workspace:*",
    "@chipcanvas/importers": "workspace:*"
  }
}`;

const quickStartCode = `import { ChipCanvas, type ChipDiagram } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

const diagram: ChipDiagram = {
  title: "My Chip",
  components: [
    { id: "cpu", label: "CPU", layer: 0 },
    { id: "uart", label: "UART", layer: 1 },
  ],
  connections: [
    { id: "bus", source: "cpu", target: "uart", kind: "data", bus: true },
  ],
};

export default function App() {
  return <ChipCanvas diagram={diagram} />;
}`;

const pinoutCode = `import { ChipCanvas, type ChipDiagram } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

const pinout: ChipDiagram = {
  title: "8-Pin Package Pinout",
  groups: [
    {
      id: "body",
      label: "",
      position: { x: 270, y: 120 },
      width: 220,
      height: 300,
      color: "#ffffff",
    },
  ],
  ports: [
    { id: "vos", label: "VOS", side: "left", pin: 8, position: { x: 270, y: 160 } },
    { id: "gnd", label: "GND", side: "right", pin: 1, position: { x: 490, y: 160 } },
  ],
  components: [],
  connections: [],
};

export default function App() {
  return <ChipCanvas diagram={pinout} />;
}`;

const applicationCode = `const application: ChipDiagram = {
  title: "Typical Application",
  symbols: [
    { id: "l", kind: "inductor", position: { x: 555, y: 190 }, label: "L", value: "2.2 µH" },
    { id: "co", kind: "capacitor", position: { x: 625, y: 225 }, rotation: 90, label: "Co", value: "10 µF" },
    { id: "gnd", kind: "ground", position: { x: 625, y: 270 } },
    { id: "node", kind: "junction", position: { x: 625, y: 190 } },
  ],
  components: [
    {
      id: "ic",
      label: "TPS62840YBG",
      labelPlacement: "top",
      layer: 0,
      position: { x: 355, y: 170 },
      width: 150,
      height: 120,
      pins: [{ name: "SW", side: "right", offset: 20 }],
    },
  ],
  connections: [],
  nets: [
    { id: "sw-l", source: { componentId: "ic", pin: "SW" }, target: { symbolId: "l" } },
    { id: "l-node", source: { symbolId: "l" }, target: { symbolId: "node" } },
    { id: "node-co", source: { symbolId: "node" }, target: { symbolId: "co" } },
    { id: "co-gnd", source: { symbolId: "co" }, target: { symbolId: "gnd" } },
  ],
};`;

const persistCode = `import { useState } from "react";
import { ChipCanvas, type ChipView } from "@chipcanvas/react";

const defaultView: ChipView = {
  id: "architecture",
  kind: "architecture",
  placements: {},
};

export default function App() {
  const [view, setView] = useState(defaultView);
  return (
    <ChipCanvas
      diagram={diagram}
      view={view}
      onViewChange={setView}
    />
  );
}`;

export function StartPage() {
  return (
    <article className="doc">
      <h1>快速开始</h1>
      <p>
        ChipCanvas 是框架无关的芯片设计可视化库：<code>@chipcanvas/core</code>{" "}
        提供数据模型与布局几何，<code>@chipcanvas/react</code>{" "}
        提供可交互的 SVG 画布。声明一份 <code>ChipDiagram</code>{" "}
        纯数据，即可渲染架构框图或引脚图。
      </p>

      <p>在 <a href="#/gallery">Gallery</a> 查看示例和源码，在<a href="#/icons">图标库</a>为组件试用主题或下载 SVG。晶圆分选、热力图和流水线示例使用演示数据。</p>
      <p>在 <a href="#/ppa">PPA 分析</a> 查看各版本的功耗、最高频率和面积，或下载 CSV 与 JSON 示例并导入自己的数据。</p>
      <p>想让 Agent 帮你画图或分析 PPA？<a href="#/mcp">接入 ChipCanvas MCP</a>，复制一条指令即可开始。</p>
      <h2>安装 v1.4.0</h2>
      <p>已有 React 18 或 19 项目时，下载<a href="https://github.com/fengchuimailang/ChipCanvas/releases/download/v1.4.0/ChipCanvas-1.4.0.zip">组件包</a>，解压到应用根目录。在支持通配符的终端中运行以下命令，一次安装全部七个本地包。</p>
      <CodeBlock code="npm install ./ChipCanvas-1.4.0/packages/*.tgz" />
      <h2>从源码运行</h2>
      <p>使用 Node.js 22 和 pnpm 10.28.2。运行以下命令启动本站，然后打开终端显示的地址。</p>
      <CodeBlock code={installCode} />
      <p>运行 <code>pnpm dev</code> 可启动 Playground。工作区内其他项目使用包入口前，请先运行 <code>pnpm build</code>。</p>
      <p>
        在工作区应用的 package.json 中添加所需依赖，再从仓库根目录运行 <code>pnpm install</code>。
      </p>
      <CodeBlock code={workspaceCode} />
      <p>
        样式需显式引入：<code>import "@chipcanvas/react/style.css"</code>。
        React 为 peer dependency（&gt;=18）。
      </p>

      <h2>创建和恢复项目</h2>
      <p>进入<a href="#/editor">编辑器</a>，选择“新建项目”。可以从空白画布开始，也可以选 SoC、时钟树、Mesh 或 AXI 模板。项目选择框用于切换工程。复制会保留当前图纸和布局，删除会清除该项目在当前浏览器的草稿和手动存档。</p>
      <p>编辑器自动恢复上次草稿。“保存本地”可创建独立的恢复点。跨设备使用时，请导出 .chipcanvas.json 文件。导入会替换当前图纸，保留两个版本时请先复制项目。</p>
      <CodeBlock code={`import { DiagramEditor, type ChipDiagram } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

export function Workspace({ id, diagram }: { id: string; diagram: ChipDiagram }) {
  return <DiagramEditor diagram={diagram} autoSave storageKey={\`app:chip:\${id}\`} />;
}`} />
      <h2>寄存器插图工作区（2.0 预览）</h2>
      <p>在当前源码的<a href="#/editor">编辑器</a>选择“SVD 示例”，或打开自己的 SVD 文件。通过插图索引浏览地址映射、寄存器总表和位域图。选择印刷主题、栏宽和图注语言后，可导出包含 SVG、Markdown 索引、清单和校验报告的 ZIP。</p>
      <p>修改后可恢复最近一份插图草稿。导出的项目 JSON 包含原始 XML 和导入基线。更新芯片版本时选择“重新导入 SVD”，核对重命名、删除和冲突后应用，整次合并可撤销。</p>
      <p>项目采用新版格式。请通过 <code>parseProject(text)</code> 校验文件，旧版文件需用原版本打开。嵌入编辑器时请使用独立的新版存储键。</p>
      <p>在<a href="#/ppa/explore">设计空间</a>中，旧版 CSV 和 JSON 仍然可用。模块名称或数量不同会出现提示。展开“查看模块差异”，确认没有漏报模块后再比较总功耗、面积和前沿。</p>
      <h2>导入工程数据</h2>
      <p>Playground 可在本地读取 Yosys JSON、CMSIS-SVD 和 CSV。可指定模块或外设名。导入失败会保留上一张图。SVD 返回 project 和 warnings，CSV 与 Yosys 返回 diagram、view 和 warnings。</p>
      <CodeBlock code={`import { importYosys, importSvd, importPinCsv } from "@chipcanvas/importers";

const netlist = importYosys(jsonText, "top");
const schematic = importYosys(jsonText, "top", "gate-level");
const { project, warnings } = importSvd(xmlText, { peripheralName: "TIM1" });
const pins = importPinCsv("pin,label,side\\n1,VIN,left\\n2,GND,right");
const bga = importPinCsv("row,col,label,kind\\nA,1,GND,ground");`} />
      <p>Yosys 默认使用实例框。第三个参数可选 rtl 或 gate-level，将支持的单元换成电路符号，其余保留为实例框。SVD 支持外设别名、寄存器和簇数组、位域以及 derivedFrom 继承，并保留访问属性。CSV 可填写 side、kind、direction 和复用功能，side 与 kind 可省略。</p>
      <h2>最小架构框图</h2>
      <p>
        组件用 <code>layer</code> 与 <code>order</code>{" "}
        声明语义层级，初始布局可预测；连线用 id 引用组件或引脚。
      </p>
      <CodeBlock code={quickStartCode} />

      <h2>引脚图（package-2d）</h2>
      <p>
        用一个 <code>group</code> 画封装本体，<code>ports</code> 带{" "}
        <code>pin</code> 编号时渲染为贴边的圆角引脚框，信号名在外侧。
      </p>
      <CodeBlock code={pinoutCode} />

      <h2>典型应用电路（application）</h2>
      <p>
        用 <code>symbols</code> 声明分立元件与电源符号（电阻、电容、电感、地、
        空心圆端子、节点圆点），<code>rotation</code> 控制横竖；IC 用{" "}
        <code>pins</code> 在矩形边内印引脚名，网络端点用{" "}
        <code>{"{ componentId, pin }"}</code> 或 <code>{"{ symbolId }"}</code>{" "}
        都可用于源端和目标端。引脚名拼错时会跳过该连线，可调用 <code>validateDiagram(diagram)</code> 定位问题。完整样例见 Gallery 的 TPS62840。
      </p>
      <CodeBlock code={applicationCode} />

      <h2>图种总览</h2>
      <p>
        除架构框图外，以下图种均可声明式渲染，Gallery 中各附一个可复制的完整样例：
      </p>
      <ul>
        <li>
          <code>clock-domain</code> / <code>power-domain</code>：时钟树 / 电源树，
          着色分区表示域，<code>mux</code> / <code>divider</code> 符号与{" "}
          <code>junction</code> 节点。
        </li>
        <li>
          <code>package-2d</code> / <code>ball-map</code>：引脚图与 BGA
          球栅图（行列编号、电源/地/信号/NC 着色、pin1 标记）。
        </li>
        <li>
          <code>floorplan</code>：<code>parentId</code> 嵌套分区表达 die
          层级布局，标签支持多行与面积标注。
        </li>
        <li>
          <code>memory-map</code> 表示地址映射，<code>register-map</code> 表示寄存器总表，<code>register-fields</code> 表示寄存器位域。
        </li>
        <li>
          <code>timing</code>：<code>timing.signals</code> 声明电平与{" "}
          <code>transitions</code>，自动生成波形、数据交叉沿、标记与时间轴。
        </li>
        <li>
          <code>fsm</code>：<code>shape: "state"</code> 椭圆状态（
          <code>initial</code> 双圈），<code>curve: true</code>{" "}
          网络画带标签弧线，支持自环。
        </li>
        <li>
          <code>stack-3d</code>：<code>stacks</code> 层叠侧视图，平行四边形伪
          3D 层与 TSV 互连。
        </li>
      </ul>

      <h2>布局持久化</h2>
      <p>
        画布内部维护拖动/缩放/平移状态；通过 <code>onViewChange</code>{" "}
        取出 <code>ChipView</code>（placements + routes）持久化，再经{" "}
        <code>view</code> 传回即可恢复布局，与设计模型解耦。
      </p>
      <CodeBlock code={persistCode} />
      <p>在 placements 中设置 <code>locked: true</code> 可锁定位置，组件仍可选中。设置 <code>visible: false</code> 可隐藏组件和关联连线。<code>width</code> 和 <code>height</code> 可覆盖当前视图的组件尺寸。</p>

      <h2>画布交互</h2>
      <ul>
        <li>拖动组件调整位置，Shift 点击多选，点击空白取消选择。组件聚焦后可用 Enter 或空格选择</li>
        <li>空白处拖动平移，滚轮以鼠标位置为中心缩放，大图可继续放大到可读尺寸</li>
        <li>Shift 拖动空白处框选，拖动选中组件可整组移动。开启网格吸附后按 10 个单位对齐，按住 Alt 暂停吸附。</li>
        <li>适应画布会按图形边界居中。小地图支持点击与拖动定位。</li>
        <li>自动布局根据连线分层并避开锁定组件，可一次撤销。分区、外部端口、符号及显式折点保持原位。</li>
        <li>工具栏：左对齐 / 顶端对齐 / 水平分布 / 撤销 / 重做 / 恢复初始布局</li>
        <li>工具栏导出当前画布为 SVG / PNG（2x 分辨率，样式已内联）</li>
        <li>画布聚焦后，Ctrl/Cmd+Z 撤销，Ctrl/Cmd+Shift+Z 或 Ctrl/Cmd+Y 重做。保留最近 100 次编辑，恢复初始布局会清空历史</li>
        <li>按组件名称或 ID 查找，连续按 Enter 循环定位。定位不会改动布局。</li>
        <li>层级菜单可折叠模块或嵌套分区。模块折叠后仅显示外部连线，展开时恢复原连接和坐标。折叠状态只在本次画布内有效。</li>
        <li>点击连线或组件后可追踪上游和下游。沿可见连线按方向遍历，组件内部不区分各引脚的逻辑依赖。再次点击同一追踪按钮可退出。</li>
      </ul>
    </article>
  );
}
