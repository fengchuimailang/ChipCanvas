import { McuNodeView } from "../mcu/Node.js";
import { findIcon } from "@chipcanvas/icons";
import type { RenderMode } from "@chipcanvas/core";
import { memo } from "react";
import type { ChipComponent, Point } from "@chipcanvas/core";
import type { PointerEvent } from "react";

type Props = {
  rate?: number | null;
  winner?: boolean;
  mode?: RenderMode;
  legendColor?: string;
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
  rate,
  winner,
  legendColor,
  position,
  selected,
  mode,
  traced,
  locked,
  onDrag,
  onSelect,
}: Props) {
  const width = component.width ?? 190;
  const height = component.height ?? 92;
  const path =
    typeof component.icon === "string"
      ? findIcon(component.icon)?.path
      : component.icon?.path;
  const display = component.renderMode ?? mode ?? "detailed";
  const visible = !!path && display !== "text";
  const solo = visible && display === "icon";
  const top = visible && !solo && component.iconPosition === "top";
  const size = visible
    ? Math.min(solo ? 40 : 28, width * 0.32, height * (top ? 0.28 : 0.5))
    : 0;
  const inset = visible && !solo && !top ? size + 10 : 0;
  const center = (width + inset) / 2;
  const labelLines = component.label.split("\n");
  const descriptionLines =
    solo || (visible && display === "icon-text")
      ? []
      : (component.description?.split("\n") ?? []);
  const labelLineHeight = 18;
  const descriptionLineHeight = 13;
  const contentHeight =
    labelLines.length * labelLineHeight +
    (descriptionLines.length
      ? descriptionLines.length * descriptionLineHeight + 6
      : 0);
  const labelStart =
    (height - contentHeight + (top ? size + 4 : 0)) / 2 +
    labelLineHeight +
    (component.group ? 6 : 0);
  return (
    <g
      data-legend-color={legendColor}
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
      {component.shape &&
      component.shape !== "rect" &&
      component.shape !== "state" ? (
        <McuNodeView
          node={component}
          width={width}
          height={height}
          color={legendColor}
          rate={rate}
          winner={winner}
        />
      ) : (
        <>
          {component.shape === "state" ? (
            <>
              <ellipse
                cx={width / 2}
                cy={height / 2}
                rx={width / 2}
                ry={height / 2}
                style={{ fill: legendColor ?? component.color ?? "#ffffff" }}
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
                  legendColor ??
                  component.color ??
                  (component.group === "Custom logic" ? "#d56584" : "#df913c"),
              }}
            />
          )}
          {visible && (
            <g
              data-icon={
                typeof component.icon === "string" ? component.icon : "custom"
              }
              transform={`translate(${solo || top ? (width - size) / 2 : 10} ${top ? Math.max(component.group ? 19 : 4, (height - contentHeight - size) / 2) : (height - size) / 2}) scale(${size / 24})`}
            >
              <path
                d={path}
                fill="none"
                stroke="var(--cc-ink,#111827)"
                strokeWidth={1.65}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          )}
          {!solo && component.group && (
            <text
              x={width / 2}
              y="16"
              textAnchor="middle"
              className="chipcanvas__group"
            >
              {component.group}
            </text>
          )}
          {!solo && (
            <text
              x={component.labelPlacement === "top" ? 0 : center}
              y={
                component.labelPlacement === "top"
                  ? -10 - (labelLines.length - 1) * labelLineHeight
                  : labelStart
              }
              textAnchor={
                component.labelPlacement === "top" ? "start" : "middle"
              }
              className="chipcanvas__component-label"
            >
              {labelLines.map((line, index) => (
                <tspan
                  key={`${component.id}-${index}`}
                  x={component.labelPlacement === "top" ? 0 : center}
                  textLength={
                    (component.group || visible) &&
                    line.length * 8.5 > width - inset - 12
                      ? Math.max(1, width - inset - 12)
                      : undefined
                  }
                  lengthAdjust="spacingAndGlyphs"
                  dy={index === 0 ? 0 : labelLineHeight}
                >
                  {line}
                </tspan>
              ))}
            </text>
          )}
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
              x={center}
              y={labelStart + labelLines.length * labelLineHeight + 2}
              textAnchor="middle"
              className="chipcanvas__description"
            >
              {descriptionLines.map((line, index) => (
                <tspan
                  key={`${component.id}-description-${index}`}
                  x={center}
                  textLength={
                    visible && line.length * 6 > width - inset - 12
                      ? Math.max(1, width - inset - 12)
                      : undefined
                  }
                  lengthAdjust="spacingAndGlyphs"
                  dy={index === 0 ? 0 : descriptionLineHeight}
                >
                  {line}
                </tspan>
              ))}
            </text>
          )}
        </>
      )}
    </g>
  );
});
