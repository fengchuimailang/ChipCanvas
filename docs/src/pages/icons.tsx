import { AppearanceStudio, type ChipDiagram } from "@chipcanvas/react";
import { CodeBlock } from "../code-block";
const diagram: ChipDiagram = {
  title: "Edge accelerator",
  components: [
    {
      id: "cpu",
      label: "Control",
      description: "RV32",
      icon: "cpu",
      color: "#cfe5fd",
      layer: 0,
    },
    {
      id: "dma",
      label: "DMA",
      description: "128 bit",
      icon: "dma",
      color: "#cdeae5",
      layer: 1,
    },
    {
      id: "array",
      label: "Compute",
      description: "8 × 8 MAC",
      icon: "npu",
      color: "#e3dafa",
      position: { x: 648, y: 116 },
      layer: 2,
    },
    {
      id: "ram",
      label: "Scratchpad",
      description: "512 KiB",
      icon: "sram",
      color: "#f8e3bc",
      layer: 1,
    },
  ],
  connections: [],
  nets: [
    {
      id: "start",
      source: { componentId: "cpu" },
      target: { componentId: "dma" },
    },
    {
      id: "data",
      source: { componentId: "dma" },
      target: { componentId: "array", side: "top" },
      route: [{ x: 743, y: 94 }],
    },
    {
      id: "weights",
      source: { componentId: "ram" },
      target: { componentId: "array", side: "bottom" },
      route: [{ x: 743, y: 228 }],
    },
  ],
};
export function IconsPage() {
  return (
    <article className="doc">
      <h1>芯片图标库</h1>
      <p>
        从下拉框或画布选择目标组件，点击图标即可预览。外观修改仅在本页生效，支持导出
        SVG 和 PNG。
      </p>
      <AppearanceStudio open diagram={diagram} />
      <h2>在项目中使用</h2>
      <CodeBlock
        code={
          'import { Cpu } from "@chipcanvas/icons/react";\n<Cpu size={24} color="#2563eb" />\n\n// ChipComponent\n{ id: "core", label: "CPU", layer: 0, icon: "cpu", iconPosition: "left" }\n\n<ChipCanvas diagram={diagram} theme="jade" renderMode="icon-text" />'
        }
      />
      <p>
        也可将 icon 设为含 path 字段的对象，传入 24 × 24 坐标系下的 SVG
        路径数据。
      </p>
    </article>
  );
}
