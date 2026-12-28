import { memo } from "react";
import type { ChipComponent, Point } from "@chipcanvas/core";
import type { PointerEvent } from "react";

type Props = {
  component: ChipComponent;
  position: Point;
  selected: boolean;
  traced?: boolean;
  locked: boolean;
  onDrag: (event: PointerEvent<SVGGElement>, id: string) => void;
  onSelect: (
    component: ChipComponent,
    additive: boolean,
    keyboard?: boolean,
  ) => void;
};

export const ComponentView = memo(function ComponentView({
  component,
  position,
  selected,
  traced,
  locked,
  onDrag,
  onSelect,
}: Props) {
  const width = component.width ?? 190;
  const height = component.height ?? 92;
  const labelLines = component.label.split("\n");
  const descriptionLines = component.description?.split("\n") ?? [];
  const labelLineHeight = 18;
  const descriptionLineHeight = 13;
  const contentHeight =
    labelLines.length * labelLineHeight +
    (descriptionLines.length
      ? descriptionLines.length * descriptionLineHeight + 6
      : 0);
  const labelStart =
    (height - contentHeight) / 2 + labelLineHeight + (component.group ? 6 : 0);
  return (
    <g
      data-traced={traced || undefined}
      data-component-id={component.id}
      aria-pressed={selected}
      data-locked={locked || undefined}
      transform={`translate(${position.x} ${position.y})`}
      className={`chipcanvas__component chipcanvas__interactive ${selected ? "chipcanvas__component--selected" : ""}`}
      role="button"
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(component, event.shiftKey, true);
        }
      }}
      tabIndex={0}
      aria-label={`${component.label}组件`}
      onPointerDown={(event) => !locked && onDrag(event, component.id)}
      onClick={(event) => onSelect(component, event.shiftKey)}
    >
      {component.shape === "state" ? (
        <>
          <ellipse
            cx={width / 2}
            cy={height / 2}
            rx={width / 2}
            ry={height / 2}
            style={{ fill: component.color ?? "#ffffff" }}
          />
          {component.initial && (
            <ellipse
              cx={width / 2}
              cy={height / 2}
              rx={width / 2 - 5}
              ry={height / 2 - 5}
              fill="none"
            />
          )}
        </>
      ) : (
        <rect
          width={width}
          height={height}
          rx="2"
          style={{
            fill:
              component.color ??
              (component.group === "Custom logic" ? "#d56584" : "#df913c"),
          }}
        />
      )}
      {component.group && (
        <text
          x={width / 2}
          y="16"
          textAnchor="middle"
          className="chipcanvas__group"
        >
          {component.group}
        </text>
      )}
      <text
        x={component.labelPlacement === "top" ? 0 : width / 2}
        y={
          component.labelPlacement === "top"
            ? -10 - (labelLines.length - 1) * labelLineHeight
            : labelStart
        }
        textAnchor={component.labelPlacement === "top" ? "start" : "middle"}
        className="chipcanvas__component-label"
      >
        {labelLines.map((line, index) => (
          <tspan
            key={`${component.id}-${index}`}
            x={component.labelPlacement === "top" ? 0 : width / 2}
            textLength={
              component.group && line.length * 8.5 > width - 12
                ? Math.max(1, width - 12)
                : undefined
            }
            lengthAdjust="spacingAndGlyphs"
            dy={index === 0 ? 0 : labelLineHeight}
          >
            {line}
          </tspan>
        ))}
      </text>
      {(component.pins ?? []).map((pin) => (
        <text
          key={`${component.id}-pin-${pin.name}`}
          x={pin.side === "left" ? 10 : width - 10}
          y={pin.offset}
          textAnchor={pin.side === "left" ? "start" : "end"}
          className="chipcanvas__component-pin"
        >
          {pin.name}
        </text>
      ))}
      {descriptionLines.length > 0 && (
        <text
          x={width / 2}
          y={labelStart + labelLines.length * labelLineHeight + 2}
          textAnchor="middle"
          className="chipcanvas__description"
        >
          {descriptionLines.map((line, index) => (
            <tspan
              key={`${component.id}-description-${index}`}
              x={width / 2}
              dy={index === 0 ? 0 : descriptionLineHeight}
            >
              {line}
            </tspan>
          ))}
        </text>
      )}
    </g>
  );
});
