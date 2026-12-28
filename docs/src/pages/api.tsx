type Row = { name: string; type: string; description: string };

const canvasProps: Row[] = [
  { name: "diagram", type: "ChipDiagram", description: "必填。设计数据：组件、连线/网络、分区、引脚。" },
  { name: "layoutOptions", type: "LayoutOptions", description: "自动布局参数：方向、层间距、组件间距、padding。" },
  { name: "view", type: "ChipView", description: "视图状态：placements、routes、viewport，用于恢复布局。" },
  { name: "className", type: "string", description: "附加到画布根节点的 class。" },
  { name: "onComponentClick", type: "(component: ChipComponent) => void", description: "点击组件回调（含 Shift 多选时）。" },
  { name: "onPositionsChange", type: "(positions: Record<string, Point>) => void", description: "拖动/对齐/撤销等位置变化回调。" },
  { name: "onViewChange", type: "(view: ChipView) => void", description: "位置变化同步出的完整视图，供持久化。" },
];

const modelTypes: Row[] = [
  { name: "ChipDiagram", type: "type", description: "title；components、connections 必填；modules/groups/ports/nets/symbols/registers/ballMaps/timing/stacks/views 可选。" },
  { name: "ChipComponent", type: "type", description: "id/label/layer 必填；order/position/width/height/group/description/color/moduleId 可选。position 优先于自动布局。pins 在矩形边内印引脚名；labelPlacement: top 时标题置于矩形上方。shape: state 渲染椭圆状态节点（FSM），initial: true 加双圈标记初态。" },
  { name: "ChipSymbol", type: "type", description: "电路符号：kind 为 resistor/capacitor/inductor/ground/terminal/junction/mux/divider；rotation 0/90/180/270；label/value/labelSide 可选。divider 的 value 印在符号框内。" },
  { name: "ChipConnection", type: "type", description: "旧版连线：id/source/target（id 引用）；label/kind/bus 可选。" },
  { name: "ChipNet", type: "type", description: "新版网络：source/target 为 ChipNetEndpoint；route 为完整中间折点列表（单点也生效），按序直角连接并吸附目标端点，缺省为中点肘形走线；width、bus、arrow（application 视图默认无箭头）。curve: true 画带标签弧线（FSM），支持自环；route[0] 可作弧线控制点。" },
  { name: "ChipNetEndpoint", type: "type", description: "componentId / portId / symbolId 三选一；componentId 可加 pin 指定边内引脚名端点。" },
  { name: "ChipPort", type: "type", description: "id/label/side/position 必填；pin 编号渲染为引脚框；direction/color/width/componentId/moduleId 可选。" },
  { name: "ChipGroup", type: "type", description: "分区或封装本体：id/label/position/width/height；color/moduleId/parentId/labelSize 可选。parentId 支持嵌套（floorplan），label 支持 \\n 多行。" },
  { name: "ChipRegister / ChipBitField", type: "type", description: "寄存器位域行（memory-map）：label/address/position/width；bits 为 { name, from, to, color? }，from/to 为 MSB/LSB 位号，窄字段名自动竖排。" },
  { name: "ChipBallMap / ChipBall", type: "type", description: "BGA 球栅图（ball-map）：rows/columns/pitch/balls；ball 为 { row, col, label?, kind? }，kind 为 signal/power/ground/nc，缺省位置渲染为 NC，A1 角有 pin1 标记。" },
  { name: "ChipTiming / ChipTimingSignal", type: "type", description: "时序波形（timing）：duration/scale/unit/signals/markers；signal 为 { label, initial, transitions: { at, to, label? } }，电平为 high/low/z/data，data 段画双轨交叉沿。" },
  { name: "ChipStack / ChipStackLayer", type: "type", description: "堆叠侧视（stack-3d）：layers 自底向上，depth/layerGap 控制伪 3D；tsvs: { x, from, to, label? } 画层间 TSV 竖线。" },
  { name: "ChipView", type: "type", description: "id/kind/placements 必填；label/routes/viewport 可选。与设计模型解耦的视图状态。" },
  { name: "ChipPlacement", type: "type", description: "x、y 指定位置，width、height 可覆盖尺寸。locked 禁止拖动与对齐，visible 为 false 时隐藏组件及关联连线。" },
  { name: "ChipViewKind", type: "union", description: "architecture | clock-domain | power-domain | package-2d | ball-map | floorplan | memory-map | timing | fsm | stack-3d | application。" },
  { name: "LayoutOptions", type: "type", description: "direction: right|down；layerGap 默认 110；componentGap 默认 42；padding 默认 48。" },
  { name: "LayoutResult", type: "type", description: "positions: Record<string, Point>；width/height 为画布内容尺寸（含寄存器/球栅/波形/堆叠边界）。" },
];

const coreFunctions: Row[] = [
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
  );
}

export function ApiPage() {
  return (
    <article className="doc">
      <h1>API 参考</h1>
      <p>
        React 层只暴露一个组件 <code>ChipCanvas</code>；模型与几何全部来自{" "}
        <code>@chipcanvas/core</code>，类型经 <code>@chipcanvas/react</code>{" "}
        re-export，可单点导入。
      </p>
      <ReferenceTable caption="ChipCanvasProps" rows={canvasProps} />
      <ReferenceTable caption="核心类型（@chipcanvas/core）" rows={modelTypes} />
      <ReferenceTable caption="纯函数（@chipcanvas/core）" rows={coreFunctions} />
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