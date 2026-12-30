import {diagramKinds} from "@chipcanvas/core";
type Row = { name: string; type: string; description: string };

const canvasProps: Row[] = [
  { name: "theme", type: "ThemeName | ChipTheme", description: "使用 blueprint、jade、graphite 或传入 paper、node、ink、line、accent、muted 六种颜色。省略时保留原始配色。" },
  { name: "renderMode", type: "RenderMode", description: "text、icon、icon-text 或 detailed。默认详细模式。组件级配置优先，找不到图标时回退到文字。" },
  { name: "diagram", type: "ChipDiagram", description: "必填。设计数据：组件、连线/网络、分区、引脚。" },
  { name: "layoutOptions", type: "LayoutOptions", description: "自动布局参数：方向、层间距、组件间距、padding。" },
  { name: "view", type: "ChipView", description: "视图状态：placements、routes、viewport，用于恢复布局。" },
  { name: "className", type: "string", description: "附加到画布根节点的 class。" },
  { name: "onComponentClick", type: "(component: ChipComponent) => void", description: "点击组件回调（含 Shift 多选时）。" },
  { name: "onNetClick", type: "(net: ChipNet) => void", description: "点击或键盘选择连线时回调。" },
  { name: "onPositionsChange", type: "(positions: Record<string, Point>) => void", description: "拖动/对齐/撤销等位置变化回调。" },
  { name: "onViewChange", type: "(view: ChipView) => void", description: "位置变化同步出的完整视图，供持久化。" },
  { name: "historyMode", type: '"internal" | "external"', description: "撤销重做入口。DiagramEditor 使用 external 将组件、连线和画布位置纳入同一历史。" },
];

const editorProps: Row[] = [
  { name: "diagram", type: "ChipDiagram", description: "必填。编辑器当前编辑的设计数据。" },
  { name: "view", type: "ChipView", description: "可选。用于恢复组件位置和连线路径。" },
  { name: "onDiagramChange", type: "(diagram: ChipDiagram) => void", description: "组件属性、组件增删或建立连线后回调，宿主可以持久化新的设计数据。" },
  { name: "onViewChange", type: "(view: ChipView) => void", description: "拖动组件或画布视图变化时回调。" },
  { name: "autoSave", type: "boolean", description: "默认关闭。开启后自动写入 storageKey 加 :draft 后缀的键，重新打开时优先恢复草稿。手动存档独立保存。切换 storageKey 会开始新的编辑会话。" },
  { name: "storageKey", type: "string", description: "可选。本地项目保存和恢复使用的 localStorage 键名。" },
];

const ppaApi: Row[] = [
  { name: "compareModuleCoverage", type: "(runs: readonly PpaVersion[]) => { version, reference, missing, added }[]", description: "与首个方案逐一核对模块名，返回有差异的版本、参照版本及缺少和新增的模块。统计范围不同可能影响前沿判定。" },
  { name: "PpaExplorer", type: "{ report: PpaReport, initial?: PpaExplorerProps['initial'], onInspect?: (run: PpaVersion) => void }", description: "按约束和设计参数筛选方案，查看 Pareto 前沿，最多同时对比四个方案。initial 可指定初始约束、目标、前沿筛选、候选版本和基准。传入 onInspect 后可查看选中方案的明细。" },
  { name: "filterDesigns", type: "(runs: readonly PpaVersion[], constraints?: PpaConstraints) => PpaVersion[]", description: "按 maxPowerMw、minFmaxMHz、maxAreaMm2 和 parameters 筛选，包含边界。导入时用 param. 前缀标记设计参数。" },
  { name: "paretoFront", type: "(runs: readonly PpaVersion[], objectives?: PpaObjectives) => PpaVersion[]", description: "默认 ppa 联合最小化功耗和面积、最大化 Fmax。也支持 power-frequency、area-frequency、area-power，保留并列最优方案和输入顺序。" },
  { name: "compareDesigns", type: "(runs: readonly PpaVersion[], baseline: PpaVersion)", description: "逐项返回 value、delta、percent 和 improved。差值为当前值减去基准值，基准为零时不计算百分比。" },
  { name: "PpaDashboard", type: "{ report: PpaReport, defaultVersion?: string }", description: "React 组件。按版本展示总功耗、Fmax、总面积和趋势，功耗条和面积树图可按模块联动。" },
  { name: "createPpaReport", type: "(rows: readonly PpaRow[]) => PpaReport", description: "每行是一个版本的独立模块。校验测试条件后按版本首次出现的顺序聚合，统一使用 mW、MHz 和 mm²。" },
  { name: "importPpaCsv / importPpaJson", type: "(text: string) => PpaReport", description: "读取带表头的 CSV 或 JSON 对象数组。字段和单位示例见 PPA 分析页。条件冲突、重复模块和无效读数会抛出错误。" },
  { name: "changePercent", type: "(value, previous?) => number | undefined", description: "计算相对变化百分数。缺少前值或前值为零时返回 undefined。" },
  { name: "areaTreemap", type: "(run: PpaVersion, aspectRatio?) => AreaTile[]", description: "按面积分配矩形，坐标和宽高以百分数表示，跳过面积为零的模块。" },
];

const modelTypes: Row[] = [
  { name: "ChipDiagram", type: "type", description: "title 和 components 必填。项目使用 nets 保存连线，regions 和 registers 描述地址区间与寄存器。" },
  { name: "ChipComponent", type: "type", description: "id/label/layer 必填；icon 可以是图标名称或 { path }，iconPosition 可选 left 或 top。order/position/width/height/group/description/color/moduleId 可选。position 优先于自动布局。pins 在矩形边内印引脚名；labelPlacement: top 时标题置于矩形上方。shape: state 渲染椭圆状态节点（FSM），initial: true 加双圈标记初态。" },
  { name: "ChipSymbol", type: "type", description: "kind 使用 @chipcanvas/symbols 中的 SymbolKind。先按 mirror 水平或垂直镜像，再按 rotation 顺时针旋转 0、90、180 或 270 度。label、value、labelSide 可选。" },
  { name: "ChipConnection", type: "type", description: "旧版连线：id/source/target（id 引用）。label、kind、bus、arrow 可选。" },
  { name: "ChipNet", type: "type", description: "新版网络：source/target 为 ChipNetEndpoint；route 为完整中间折点列表（单点也生效），按序直角连接并吸附目标端点，架构图按相对位置选择连接边，总线也默认显示箭头。arrow 为 both 时显示双向箭头并可双向追踪，false 隐藏箭头。相同 busId 的总线分支一起高亮。application 视图默认无箭头。curve: true 画带标签弧线（FSM），支持自环；route[0] 可作弧线控制点。" },
  { name: "ChipNetEndpoint", type: "type", description: "componentId、portId、symbolId 三选一。组件或符号可用 pin 引用命名引脚。组件也可单独用 side 指定边的中点。" },
  { name: "ChipPort", type: "type", description: "id/label/side/position 必填；pin 编号渲染为引脚框。compact 让信号名紧贴端点，上下边缘竖排。direction/color/width/componentId/moduleId 可选。" },
  { name: "ChipGroup", type: "type", description: "分区或封装本体：id/label/position/width/height；color/moduleId/parentId/labelSize 可选。parentId 支持嵌套（floorplan），label 支持 \\n 多行。" },
  { name: "ChipRegister / ChipBitField", type: "type", description: "寄存器位域行（register-fields）：label/address/position/width；bits 为 { name, from, to, color? }，from/to 为 MSB/LSB 位号，窄字段名自动竖排。" },
  { name: "ChipBallMap / ChipBall", type: "type", description: "BGA 球栅图（ball-map）：rows/columns/pitch/balls；ball 为 { row, col, label?, kind? }，kind 为 signal/power/ground/nc，缺省位置渲染为 NC，A1 角有 pin1 标记。" },
  { name: "ChipTiming / ChipTimingSignal", type: "type", description: "时序波形（timing）：duration/scale/unit/signals/markers；signal 为 { label, initial, transitions: { at, to, label? } }，电平为 high/low/z/data，data 段画双轨交叉沿。" },
  { name: "ChipStack / ChipStackLayer", type: "type", description: "堆叠侧视（stack-3d）：layers 自底向上，depth/layerGap 控制伪 3D；tsvs: { x, from, to, label? } 画层间 TSV 竖线。" },
  { name: "ChipPipeline", type: "type", description: "每行对应一条指令，cycles 从第 1 拍开始，null 表示空闲。支持 STALL 和 FLUSH，activeCycle 设定初始选中列。" },
  { name: "ChipWafer", type: "type", description: "diameter 以裸片间距为单位，原点位于圆心，y 向下。bins 定义 label、color 和 result，dies 引用分档名称。直径为偶数时使用半整数坐标。" },
  { name: "ChipHeatmap", type: "type", description: "values 是行优先的二维矩阵，缺测用 null。label、unit 必填，range 和 palette 可选。显式范围之外的值使用端点颜色，读数保留原值。" },
  { name: "PackageSection", type: "type", description: "rows 自上而下排列。parts 的 x 相对剖面起点，vias 相对各块左边缘。joint 可选 microbump、bump、bond 或 ball。wires 用从 0 开始的层号和横坐标指定焊点。" },
  { name: "ChipView", type: "type", description: "id/kind/placements 必填；label/routes/viewport/legends 可选。与设计模型解耦的视图状态。" },
  { name: "ChipLegend", type: "type", description: "在 view.legends 中添加一个或多个图例。id、position、type、items 必填。title 设置标题，columns 指定列数，visible 为 false 隐藏此图例并保留分类颜色。编辑器支持拖动标题定位。" },
  { name: "ChipLegendItem", type: "type", description: "每项提供 label 和 color。categorical 可用 componentIds 绑定模块并点击高亮。line 支持 solid、dashed、bus、arrow、both。symbol 支持 dot、ring、diamond、cross。gradient 按顺序等距放置色标。" },
  { name: "ChipPlacement", type: "type", description: "x、y 指定位置，width、height 可覆盖尺寸。locked 禁止拖动与对齐，visible 为 false 时隐藏组件及关联连线。" },
  { name: "ChipViewKind", type: "union", description: diagramKinds.join(" | ") },
  { name: "LayoutOptions", type: "type", description: "direction: right|down；layerGap 默认 110；componentGap 默认 42；padding 默认 48。" },
  { name: "LayoutResult", type: "type", description: "positions: Record<string, Point>；width/height 为画布内容尺寸（含寄存器/球栅/波形/堆叠边界）。" },
];

const coreFunctions: Row[] = [
  { name: "legendItemsFromComponents", type: "(components) => ChipLegendItem[]", description: "按已有填色生成分类色块，用组件 ID 保持关联。一个组件在同一视图中可关联一个色块。" },
  { name: "portBank", type: "(componentId, side, start, pitch, signals)", description: "从组件外侧起点按间距排列端口，返回 ports 和 nets。每个信号包含 id、label 和 direction，inout 生成双向箭头。" },
  { name: "busBranches", type: "(busId, source, trunk, taps) => ChipNet[]", description: "指定共享路径折点和每个分支的 id、target、at，生成可单独追踪的总线分支。" },
  { name: "createNoC", type: "(options) => ChipDiagram", description: "mesh 使用 rows 和 columns。ring 和 crossbar 使用 count。网格默认向右、向下传输。" },
  { name: "createAxiFabric", type: "(options) => ChipDiagram", description: "用 initiators、targets 和 dataWidth 生成五通道连接。目标提供 name、base、size，地址区间不得重叠。" },
  { name: "createSystolicArray", type: "(options) => ChipDiagram", description: "按 rows、columns 排列计算单元。precision 为显示文字，cycle 从 1 开始，高亮首批数据到达的对角线。" },
  { name: "createChiplet", type: "(options) => ChipDiagram", description: "interposer 定义边界。dies 的位置与 links 的折点相对中介层左上角，sides 指定两端连线方向。" },
  { name: "waferDies", type: "(diameter, binAt) => WaferDie[]", description: "遍历完全落入晶圆的裸片。binAt(x, y) 返回分档名称。" },
  { name: "waferStats", type: "(wafer) => stats", description: "按分档统计数量。yield 为通过数除以测试数，排除 untested。尚未测试时返回 null。" },
  { name: "heatScale", type: "(heatmap) => scale", description: "生成取色函数、显示范围和峰值坐标。输入需为非空矩形矩阵。" },
  { name: "sectionGeometry", type: "(section) => geometry", description: "计算剖面各层、接触点和键合线几何。检查层内重叠及焊点位置。" },
  { name: "traceSignals", type: "(nets, seeds, direction) => SignalTrace", description: "传入网络列表和端点数组，方向为 upstream 或 downstream。返回 components、nets、ports、symbols 四个 ID 集合，按组件粒度追踪。" },
  { name: "projectHierarchy", type: "(diagram, positions, view, folds) => { diagram, positions, view }", description: "folds.modules 与 folds.groups 为折叠 ID 集合。保留原始数据，输出折叠后的视图。" },
  { name: "createNetGeometryResolver", type: "(diagram, view?) => (positions) => NetGeometry[]", description: "复用未移动端点的路径。更新位置时替换发生变化的 Point，设计或视图变化时重新创建。" },
  { name: "autoLayout", type: "(diagram, options?, view?) => Record<string, Point>", description: "按连接关系自动分层排列组件。跳过隐藏组件，避开锁定组件，保留固定图元和显式折点。" },
  { name: "layoutDiagram", type: "(diagram, options?, view?) => LayoutResult", description: "按 layer/order 生成确定性初始布局；view.placements 与 component.position 优先。" },
  { name: "validateDiagram", type: "(diagram) => DiagramIssue[]", description: "检查同一集合内重复 ID、分区与模块的父级缺失或循环、无效端点和引脚名。每项包含 code、path、id。" },
  { name: "netGeometries", type: "(diagram, positions, view?) => NetGeometry[]", description: "返回可见网络的 net、path 与 labelPoint。两端均支持具名引脚，跳过无效或隐藏端点。view.routes 优先于网络自身的 route。" },
  { name: "viewComponents", type: "(diagram, view?) => ChipComponent[]", description: "按视图可见性过滤组件，应用尺寸覆盖。" },
  { name: "orderGroups", type: "(groups) => ChipGroup[]", description: "父分区排在子分区前面，遇到循环停止向上遍历。" },
  { name: "normalizeNets", type: "(diagram) => ChipNet[]", description: "nets 优先，否则把旧版 connections 转换为端点引用网络。" },
  { name: "placementsFromPositions", type: "(positions, previous) => ChipView", description: "把位置表合并进视图，供宿主保存。" },
  { name: "polylinePath", type: "(points) => string", description: "折点列表转 SVG polyline 路径。" },
  { name: "routePoints", type: "(source, route, target) => Point[]", description: "源端点 + route 全部折点 + 目标端点的直角走线；route 为空时中点肘形。" },
  { name: "connectionPath", type: "(source, sourceWidth, target, targetHeight, direction?) => string", description: "两端点生成带直角拐点的 SVG 路径。" },
  { name: "registerSize / ballMapSize / timingSize / stackSize", type: "(element) => { width, height }", description: "各类图元的内容尺寸，layoutDiagram 用其计算画布边界。" },
];

function ReferenceTable({ caption, rows }: { caption: string; rows: Row[] }) {
  return (
    <div
      className="doc__table-scroll"
      role="region"
      aria-label={caption + " 表格"}
      tabIndex={0}
    >
      <table className="doc__table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th>名称</th>
            <th>类型 / 签名</th>
            <th>说明</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td>
                <code>{row.name}</code>
              </td>
              <td>
                <code>{row.type}</code>
              </td>
              <td>{row.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ApiPage() {
  return (
    <article className="doc">
      <h1>API 参考</h1>
      <p>
        <code>@chipcanvas/react</code> 导出画布 ChipCanvas、项目编辑器 ProjectEditor、框图编辑器 DiagramEditor、独立选择器 IconPicker 和带外观预览的 AppearanceStudio。数据模型见 <code>@chipcanvas/core</code>，布局与布线见 <code>@chipcanvas/layout</code>。
      </p>
      <p>
        <code>@chipcanvas/icons</code> 提供 icons、categories 和 findIcon，React 组件位于 <code>@chipcanvas/icons/react</code>。<code>@chipcanvas/themes</code> 提供配色。<code>@chipcanvas/symbols</code> 的 symbols 保存路径和本地引脚坐标，symbolPin(instance, name) 返回变换后的画布坐标。
      </p>
      <ReferenceTable caption="ChipCanvasProps" rows={canvasProps} />
      <p>导入前可调用 <code>parseProject(text)</code> 解析项目文件。成功时返回 <code>ChipProject</code>，包含 diagram、views、document 和 sources。解析失败时抛出异常，宿主应保留原有项目并显示错误。</p>
      <ReferenceTable caption="DiagramEditorProps" rows={editorProps} />
      <ReferenceTable caption="PPA 分析（@chipcanvas/ppa 与 @chipcanvas/react）" rows={ppaApi} />
      <ReferenceTable caption="核心类型（@chipcanvas/core）" rows={modelTypes} />
      <ReferenceTable caption="纯函数（@chipcanvas/core 与 @chipcanvas/layout）" rows={coreFunctions} />
      <h2>数据流</h2>
      <ul>
        <li>输入单向：<code>diagram</code> 为纯数据，交互状态由画布内部管理。</li>
        <li>输出回调：<code>onPositionsChange</code> / <code>onViewChange</code> 上报，宿主持久化后经 <code>view</code> 传回。</li>
        <li>
          兼容：<code>connections</code> 与 <code>nets</code> 并存时{" "}
          <code>nets</code> 优先；显式 <code>route</code> 优先于自动直角走线。
        </li>
      </ul>
    </article>
  );
}
