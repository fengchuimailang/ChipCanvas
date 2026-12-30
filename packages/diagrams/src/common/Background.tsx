import { FrameView } from "../mcu/FrameView.js";
import { PackageView } from "../packaging/PackageView.js";
import { WaferView, HeatmapView } from "../analysis/Maps.js";
import { PipelineView } from "../dataflow/PipelineView.js";
import { memo } from "react";
import {
  drawingLayers,
  type DrawingLayer,
  orderGroups,
  type ChipDiagram,
} from "@chipcanvas/core";
import { RegisterView } from "../memory/register-fields/RegisterView.js";
import { BallMapView } from "../packaging/BallMapView.js";
import { TimingView } from "../timing/TimingView.js";
import { StackView } from "../packaging/StackView.js";

export const Background = memo(function Background({
  diagram,
}: {
  diagram: ChipDiagram;
}) {
  const orderedGroups = orderGroups(diagram.groups ?? []);
  return (
    <>
      {orderedGroups.map((group) => {
        const labelSize = group.labelSize ?? 25;
        const labelLines = group.label.split("\n");
        return (
          <g key={group.id} className="chipcanvas__group-container">
            <rect
              x={group.position.x}
              y={group.position.y}
              width={group.width}
              height={group.height}
              rx="2"
              fill={group.color ?? "#e9eef5"}
              stroke="#263247"
              strokeWidth="2"
            />
            {group.label && (
              <text
                x={group.position.x + 14}
                y={group.position.y + labelSize + 9}
                className="chipcanvas__group-title"
                style={{ fontSize: labelSize }}
              >
                {labelLines.map((line, index) => (
                  <tspan
                    key={`${group.id}-label-${index}`}
                    x={group.position.x + 14}
                    dy={index === 0 ? 0 : labelSize + 4}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            )}
          </g>
        );
      })}
      {drawingLayers(diagram).map((layer) => (
        <Layer
          key={layer.kind + ":" + ("id" in layer.data ? layer.data.id : "")}
          layer={layer}
        />
      ))}
    </>
  );
});
function Layer({ layer }: { layer: DrawingLayer }) {
  switch (layer.kind) {
    case "register-fields":
      return <RegisterView register={layer.data} />;
    case "ball-map":
      return <BallMapView map={layer.data} />;
    case "package-section":
      return <PackageView data={layer.data} />;
    case "wafer":
      return <WaferView data={layer.data} />;
    case "heatmap":
      return <HeatmapView data={layer.data} />;
    case "pipeline":
      return <PipelineView pipeline={layer.data} />;
    case "protocol-frame":
      return <FrameView frame={layer.data} />;
    case "timing":
      return <TimingView timing={layer.data} />;
    case "stack-3d":
      return <StackView stack={layer.data} />;
  }
}
