import { ModuleCoverage } from "./ModuleCoverage.js";
import { useEffect, useRef, useId, useState, type CSSProperties } from "react";
import {
  areaTreemap,
  changePercent,
  type PpaReport,
  type PpaVersion,
} from "@chipcanvas/ppa";

const metrics = [
  {
    key: "powerMw",
    label: "总功耗",
    unit: "mW",
    color: "#1767da",
    icon: "M13.5 2 4 14h7l-.5 8L20 10h-7z",
  },
  {
    key: "fmaxMHz",
    label: "最高频率",
    unit: "MHz",
    color: "#008577",
    icon: "M2 12h5l3-9 4 18 3-9h5",
  },
  {
    key: "areaMm2",
    label: "总面积",
    unit: "mm²",
    color: "#7451cf",
    icon: "M3 3h18v18H3z M11 3v18 M11 13h10",
  },
] as const;
type Metric = (typeof metrics)[number];

function formatValue(n: number) {
  return n === 0 ? "0" : Number(n.toPrecision(5)).toString();
}
function share(value: number, total: number) {
  return total ? ((value / total) * 100).toFixed(1) + "%" : "—";
}
function chart(values: number[]) {
  const min = values.reduce((a, b) => Math.min(a, b)),
    max = values.reduce((a, b) => Math.max(a, b));
  const margin = Math.max(max - min || max || 1, max * 0.001, 1e-100) * 0.12;
  const raw = (max - min + 2 * margin) / 5;
  const scale = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5].find((s) => s * scale >= raw) ?? 10) * scale;
  const low = Math.max(0, Math.floor((min - margin * 0.4) / step) * step);
  const high = Math.ceil((max + margin * 0.4) / step) * step;
  const ticks = Array.from(
    { length: Math.round((high - low) / step) + 1 },
    (_, i) => low + step * i,
  );
  const points = values.map((value, i) => ({
    x: values.length === 1 ? 50 : (i / (values.length - 1)) * 100,
    y: 100 * ((high - value) / (high - low)),
  }));
  return { ticks, points };
}
function Line({
  points,
  color,
}: {
  points: { x: number; y: number }[];
  color: string;
}) {
  const id = "ppa-" + useId().replace(/:/g, "");
  const line = points.map(({ x, y }) => x + "," + y).join(" ");
  return (
    <svg
      className="cc-ppa__line"
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".18" />
          <stop offset="1" stopColor={color} stopOpacity=".015" />
        </linearGradient>
      </defs>
      <polygon points={`0,100 ${line} 100,100`} fill={`url(#${id})`} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="2.3"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Summary({
  metric,
  versions,
  index,
}: {
  metric: Metric;
  versions: PpaVersion[];
  index: number;
}) {
  const { key, label, unit, color, icon } = metric;
  const current = versions[index][key],
    previous = versions[index - 1];
  const delta = changePercent(current, previous?.[key]);
  const good =
    key === "fmaxMHz" ? current > previous?.[key] : current < previous?.[key];
  const { points } = chart(versions.map((v) => v[key]));
  return (
    <section className="cc-ppa__card cc-ppa__metric" aria-label={label}>
      <h3>
        <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
          <path
            d={icon}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
        {label}
        {key === "fmaxMHz" && " Fmax"}
      </h3>
      <div className="cc-ppa__value">
        {formatValue(current)} <small>{unit}</small>
      </div>
      <div className="cc-ppa__delta">
        {delta !== undefined && (
          <b
            data-tone={Math.abs(delta) < 0.05 ? "flat" : good ? "good" : "bad"}
          >
            {Math.abs(delta) < 0.05
              ? "持平"
              : (delta > 0 ? "↑ " : "↓ ") + Math.abs(delta).toFixed(1) + "%"}
          </b>
        )}
        <span>
          {!previous
            ? "首个版本"
            : delta === undefined
              ? "上一版为零"
              : "较 " + previous.version}
        </span>
      </div>
      {points.length > 1 && (
        <div className="cc-ppa__spark">
          <Line points={points} color={color} />
          <i
            style={{
              background: color,
              left: points[index].x + "%",
              top: points[index].y + "%",
            }}
          />
        </div>
      )}
    </section>
  );
}

function Trend({
  versions,
  index,
  onSelect,
}: {
  versions: PpaVersion[];
  index: number;
  onSelect: (version: string) => void;
}) {
  const [metric, setMetric] = useState<Metric>(metrics[0]);
  const { key, color, unit } = metric;
  const { points, ticks } = chart(versions.map((v) => v[key]));
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const point = el.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (point)
      el.scrollLeft +=
        point.getBoundingClientRect().left -
        el.getBoundingClientRect().left -
        el.clientWidth / 2 +
        point.offsetWidth / 2;
  }, [index, versions]);
  return (
    <section className="cc-ppa__card cc-ppa__trend" aria-label="版本趋势">
      <header>
        <h3>
          版本趋势 <small>{unit}</small>
        </h3>
        <div className="cc-ppa__tabs" role="group" aria-label="趋势指标">
          {metrics.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={key === m.key}
              onClick={() => setMetric(m)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </header>
      {versions.length === 1 ? (
        <p>当前只有一个版本，导入多个版本后可查看趋势。</p>
      ) : (
        <div className="cc-ppa__scroll" ref={scroll}>
          <div
            className="cc-ppa__plot"
            style={
              {
                minWidth: (versions.length - 1) * 42,
                "--ppa-line": color,
              } as CSSProperties
            }
          >
            {ticks.map((t, i) => (
              <div
                className="cc-ppa__gridline"
                key={t}
                style={{ top: (1 - i / (ticks.length - 1)) * 100 + "%" }}
              >
                <span>{formatValue(t)}</span>
              </div>
            ))}
            <Line points={points} color={color} />
            {points.map(({ x, y }, i) => {
              const run = versions[i];
              const text = formatValue(run[key]) + " " + unit;
              return (
                <button
                  type="button"
                  key={run.version}
                  aria-label={run.version + " " + text}
                  aria-pressed={index === i}
                  title={run.version + " · " + text}
                  onClick={() => onSelect(run.version)}
                  className="cc-ppa__point"
                  style={{
                    left: x + "%",
                    width: `min(90px, ${100 / (versions.length - 1)}%)`,
                  }}
                >
                  <i style={{ top: y + "%" }} />
                  <span>{run.version}</span>
                  <b style={{ top: y + "%" }}>{formatValue(run[key])}</b>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

const palette = [
  "#255496",
  "#3878c5",
  "#167e89",
  "#6356a8",
  "#c5ddf8",
  "#a8e1da",
  "#e3dbfa",
  "#f9d5a5",
];
function Breakdown({ run }: { run: PpaVersion }) {
  const [selected, setSelected] = useState<string>();
  const modules = [...run.modules].sort(
    (a, b) => b.dynamicMw + b.leakageMw - a.dynamicMw - a.leakageMw,
  );
  const byName = new Map(modules.map((m) => [m.module, m]));
  const active = selected ? byName.get(selected) : undefined;
  const top = modules[0].dynamicMw + modules[0].leakageMw || 1;
  const { powerMw, dynamicMw, leakageMw } = active
    ? { ...active, powerMw: active.dynamicMw + active.leakageMw }
    : run;
  const area = active?.areaMm2 ?? run.areaMm2;
  const fraction = powerMw ? (dynamicMw / powerMw) * 100 : 0;
  function toggle(name: string) {
    setSelected(name === selected ? undefined : name);
  }
  return (
    <div className="cc-ppa__pair">
      <section className="cc-ppa__card" aria-label="功耗分解">
        <header>
          <h3>功耗分解</h3>
          <small>{active?.module ?? "全芯片"}</small>
        </header>
        <div className="cc-ppa__split">
          <div
            className="cc-ppa__ring"
            style={{
              background: powerMw
                ? `conic-gradient(var(--ppa-dynamic) ${fraction}%,var(--ppa-leakage) 0)`
                : "#e6edf5",
            }}
          >
            <div>
              <strong>{formatValue(powerMw)}</strong>
              <small>mW</small>
            </div>
          </div>
          <div className="cc-ppa__legend">
            <span>动态功耗</span>
            <b>{formatValue(dynamicMw)} mW</b>
            <small>{share(dynamicMw, powerMw)}</small>
            <span>漏电功耗</span>
            <b>{formatValue(leakageMw)} mW</b>
            <small>{share(leakageMw, powerMw)}</small>
          </div>
        </div>
        <div className="cc-ppa__bars" aria-label="模块功耗排名">
          {modules.map((m) => (
            <button
              type="button"
              key={m.module}
              aria-pressed={selected === m.module}
              onClick={() => toggle(m.module)}
              title={`${m.module} · 动态 ${formatValue(m.dynamicMw)} mW · 漏电 ${formatValue(m.leakageMw)} mW`}
            >
              <span>{m.module}</span>
              <div aria-hidden="true">
                <i style={{ width: (m.dynamicMw / top) * 100 + "%" }} />
                <i style={{ width: (m.leakageMw / top) * 100 + "%" }} />
              </div>
              <b>{formatValue(m.dynamicMw + m.leakageMw)} mW</b>
            </button>
          ))}
        </div>
      </section>
      <section className="cc-ppa__card cc-ppa__area" aria-label="面积树图">
        <header>
          <h3>面积树图</h3>
          <small>{modules.length} 个模块</small>
        </header>
        <div className="cc-ppa__tree">
          {!run.areaMm2 && <p>总面积为零，无法计算面积占比。</p>}
          {areaTreemap(run).map(({ module, x, y, width, height }, i) => {
            const value = byName.get(module)!.areaMm2;
            const percent = share(value, run.areaMm2);
            const label = `${module} · ${formatValue(value)} mm² · ${percent}`;
            return (
              <button
                type="button"
                key={module}
                title={label}
                aria-label={label}
                aria-pressed={module === selected}
                onClick={() => toggle(module)}
                style={{
                  left: x + "%",
                  top: y + "%",
                  width: width + "%",
                  height: height + "%",
                  backgroundColor: palette[i % palette.length],
                  color: i % palette.length < 4 ? "white" : "#153354",
                }}
              >
                <span>{module}</span>
                <b>{percent}</b>
              </button>
            );
          })}
        </div>
        <div className="cc-ppa__selection">
          {active ? (
            <>
              <strong>{active.module}</strong>
              <span>
                {formatValue(area)} mm² · {share(area, run.areaMm2)}
              </span>
              <button type="button" onClick={() => setSelected(undefined)}>
                查看全部
              </button>
            </>
          ) : (
            <span>点击矩形或功耗条，查看对应模块的面积和功耗</span>
          )}
        </div>
      </section>
    </div>
  );
}

export type PpaDashboardProps = { report: PpaReport; defaultVersion?: string };

export function PpaDashboard({ report, defaultVersion }: PpaDashboardProps) {
  const { versions } = report;
  const [selected, setSelected] = useState<string>(defaultVersion ?? "");
  const position = versions.findIndex((v) => v.version === selected);
  const index = position < 0 ? versions.length - 1 : position;
  const run = versions[index];
  if (!run) return <p>暂无 PPA 数据</p>;
  return (
    <section className="cc-ppa" aria-label="PPA 分析">
      <ModuleCoverage versions={versions} />
      <div className="cc-ppa__context">
        <strong>{report.design}</strong>
        <span>{report.process}</span>
        <span>{report.pvt}</span>
        <span>{report.stage}</span>
        <span>{report.workload}</span>
        <span>目标 {formatValue(report.targetMHz)} MHz</span>
        <label>
          版本
          <select
            aria-label="设计版本"
            value={run.version}
            onChange={(e) => setSelected(e.target.value)}
          >
            {versions.map((v) => (
              <option key={v.version}>{v.version}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="cc-ppa__metrics">
        {metrics.map((metric) => (
          <Summary
            key={metric.key}
            metric={metric}
            versions={versions}
            index={index}
          />
        ))}
      </div>
      <Breakdown run={run} key={run.version} />
      <Trend versions={versions} index={index} onSelect={setSelected} />
    </section>
  );
}
