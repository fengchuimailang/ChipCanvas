import type { ChipTiming, ChipTimingLevel } from "@chipcanvas/core";

/** 绘制时序波形：信号 lane、电平段、数据交叉、标记与时间轴。 */
export function TimingView({ timing }: { timing: ChipTiming }) {
  const scale = timing.scale ?? 60;
  const origin = timing.position ?? { x: 24, y: 24 };
  const laneHeight = 64;
  const waveStart = origin.x + 120;
  const timeX = (time: number) => waveStart + time * scale;
  const axisY = origin.y + timing.signals.length * laneHeight + 12;
  const rawStep = timing.duration / 8;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep || 1));
  const normalized = rawStep / magnitude;
  const step =
    (normalized < 1.5 ? 1 : normalized < 3.5 ? 2 : normalized < 7.5 ? 5 : 10) *
    magnitude;
  const ticks: number[] = [];
  for (
    let i = 0;
    i <= Math.floor(timing.duration / step + 1e-9) && i < 100;
    i++
  ) {
    ticks.push(Number((i * step).toPrecision(10)));
  }
  return (
    <g className="chipcanvas__timing">
      {timing.signals.map((signal, index) => {
        const yTop = origin.y + index * laneHeight + 12;
        const yBottom = yTop + 34;
        const yMid = (yTop + yBottom) / 2;
        const levelY: Record<Exclude<ChipTimingLevel, "data">, number> = {
          high: yTop,
          low: yBottom,
          z: yMid,
          x: yMid,
        };
        const transitions = [...(signal.transitions ?? [])].sort(
          (left, right) => left.at - right.at,
        );
        const segments: {
          from: number;
          to: number;
          level: ChipTimingLevel;
          label?: string;
        }[] = [];
        let cursor = 0;
        let level = signal.initial;
        let label: string | undefined;
        for (const transition of transitions) {
          segments.push({ from: cursor, to: transition.at, level, label });
          cursor = transition.at;
          level = transition.to;
          label = transition.label;
        }
        segments.push({
          from: cursor,
          to: timing.duration,
          level,
          label,
        });
        return (
          <g key={signal.id}>
            <text
              x={origin.x}
              y={yMid + 4}
              className="chipcanvas__timing-label"
            >
              {signal.label}
            </text>
            {segments.map((segment, segmentIndex) => {
              const startX = timeX(segment.from);
              const endX = timeX(segment.to);
              return (
                <g key={`${signal.id}-seg-${segmentIndex}`}>
                  {segment.level === "x" ? (
                    <g>
                      <rect
                        x={startX}
                        width={endX - startX}
                        y={yTop}
                        height={34}
                        fill="#e0e6ed"
                      />
                      <path
                        d={`M${startX} ${yTop}L${endX} ${yBottom}M${startX} ${yBottom}L${endX} ${yTop}`}
                        className="chipcanvas__timing-wave"
                      />
                    </g>
                  ) : segment.level === "data" ? (
                    <>
                      <rect
                        x={startX}
                        y={yTop}
                        width={Math.max(0, endX - startX)}
                        height={yBottom - yTop}
                        fill="#dbeafe"
                        fillOpacity="0.5"
                      />
                      <path
                        d={`M ${startX} ${yTop} H ${endX} M ${startX} ${yBottom} H ${endX}`}
                        className="chipcanvas__timing-wave"
                      />
                    </>
                  ) : (
                    <path
                      d={`M ${startX} ${levelY[segment.level]} H ${endX}`}
                      className="chipcanvas__timing-wave"
                      strokeDasharray={
                        segment.level === "z" ? "5 4" : undefined
                      }
                    />
                  )}
                  {segment.label && (
                    <text
                      textLength={
                        segment.label.length * 7 > endX - startX - 10
                          ? Math.max(1, endX - startX - 10)
                          : undefined
                      }
                      lengthAdjust="spacingAndGlyphs"
                      x={(startX + endX) / 2}
                      y={yMid + 4}
                      textAnchor="middle"
                      className="chipcanvas__timing-value"
                    >
                      {segment.label}
                    </text>
                  )}
                </g>
              );
            })}
            {transitions.map((transition, transitionIndex) => {
              const previous =
                transitionIndex === 0
                  ? signal.initial
                  : transitions[transitionIndex - 1].to;
              if (previous === transition.to && previous !== "data")
                return null;
              const boundaryX = timeX(transition.at);
              const fromYs =
                previous === "data" ? [yTop, yBottom] : [levelY[previous]];
              const toYs =
                transition.to === "data"
                  ? [yTop, yBottom]
                  : [levelY[transition.to]];
              return (
                <g key={`${signal.id}-tr-${transitionIndex}`}>
                  {fromYs.map((fromY) =>
                    toYs.map((toY) => (
                      <path
                        key={`${fromY}-${toY}`}
                        d={`M ${boundaryX - 4} ${fromY} L ${boundaryX + 4} ${toY}`}
                        className="chipcanvas__timing-wave"
                      />
                    )),
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
      {(timing.markers ?? []).map((marker, index) => (
        <g key={`${timing.id}-marker-${index}`}>
          <path
            d={`M ${timeX(marker.at)} ${origin.y} V ${axisY}`}
            className="chipcanvas__timing-marker"
          />
          {marker.end !== undefined && (
            <g stroke="#465d75" fill="none">
              <path
                d={`M${timeX(marker.end)} ${origin.y}V${axisY}`}
                className="chipcanvas__timing-marker"
              />
              <path
                d={`M${timeX(marker.at)} ${origin.y}H${timeX(marker.end)}m-6 -4l6 4-6 4 M${timeX(marker.at) + 6} ${origin.y - 4}l-6 4 6 4`}
              />
            </g>
          )}
          {marker.label && (
            <text
              x={timeX((marker.at + (marker.end ?? marker.at)) / 2)}
              y={origin.y - 6}
              textAnchor="middle"
              className="chipcanvas__timing-value"
            >
              {marker.label}
            </text>
          )}
        </g>
      ))}
      <path
        d={`M ${waveStart} ${axisY} H ${timeX(timing.duration)}`}
        className="chipcanvas__timing-axis"
      />
      {ticks.map((tick) => (
        <g key={`${timing.id}-tick-${tick}`}>
          <path
            d={`M ${timeX(tick)} ${axisY} V ${axisY + 6}`}
            className="chipcanvas__timing-axis"
          />
          <text
            x={timeX(tick)}
            y={axisY + 20}
            textAnchor="middle"
            className="chipcanvas__timing-tick"
          >
            {tick}
          </text>
        </g>
      ))}
      <text
        x={timeX(timing.duration) + 10}
        y={axisY + 4}
        className="chipcanvas__timing-tick"
      >
        {timing.unit ?? ""}
      </text>
    </g>
  );
}
