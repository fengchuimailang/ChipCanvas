import { PackageView } from "./PackageView.js";
import { WaferView, HeatmapView } from "./Maps.js";
import { PipelineView } from "./PipelineView.js";
import { memo } from "react";
import { orderGroups, type ChipDiagram } from "@chipcanvas/core";
import { RegisterView } from "./RegisterView.js";
import { BallMapView } from "./BallMapView.js";
import { TimingView } from "./TimingView.js";
import { StackView } from "./StackView.js";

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
      {(diagram.registers ?? []).map((register) => (
        <RegisterView key={register.id} register={register} />
      ))}
      {(diagram.ballMaps ?? []).map((map) => (
        <BallMapView key={map.id} map={map} />
      ))}
      {diagram.packageSection && <PackageView data={diagram.packageSection} />}
      {diagram.wafer && <WaferView data={diagram.wafer} />}
      {diagram.heatmap && <HeatmapView data={diagram.heatmap} />}
      {diagram.pipeline && <PipelineView pipeline={diagram.pipeline} />}
      {diagram.timing && <TimingView timing={diagram.timing} />}
      {(diagram.stacks ?? []).map((stack) => (
        <StackView key={stack.id} stack={stack} />
      ))}
    </>
  );
});
