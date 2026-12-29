import { ModuleCoverage } from "./ModuleCoverage.js";
import { useMemo, useState } from "react";
import {
  compareDesigns,
  filterDesigns,
  paretoFront,
  type PpaMetric,
  type PpaReport,
  type PpaVersion,
  type PpaObjectives,
  type PpaConstraints,
} from "@chipcanvas/ppa";

const axes = {
  "power-frequency": ["powerMw", "fmaxMHz"],
  "area-frequency": ["areaMm2", "fmaxMHz"],
  "area-power": ["areaMm2", "powerMw"],
} as const;
type Projection = keyof typeof axes;
const labels = {
  powerMw: "总功耗",
  areaMm2: "面积",
  fmaxMHz: "最高频率",
  dynamicMw: "动态功耗",
  leakageMw: "漏电功耗",
};
const units = {
  powerMw: "mW",
  areaMm2: "mm²",
  fmaxMHz: "MHz",
  dynamicMw: "mW",
  leakageMw: "mW",
};
const limits = [
  ["maxPowerMw", "功耗上限", "mW"],
  ["minFmaxMHz", "频率下限", "MHz"],
  ["maxAreaMm2", "面积上限", "mm²"],
] as const;
const maxCompare = 4;
const metrics = [
  "powerMw",
  "fmaxMHz",
  "areaMm2",
  "dynamicMw",
  "leakageMw",
] as const;
const projections = Object.keys(axes) as Projection[];

function parameter(run: PpaVersion, key: string) {
  return run.parameters && Object.hasOwn(run.parameters, key)
    ? run.parameters[key]
    : "—";
}
function fmt(n: number) {
  return String(Number(n.toPrecision(6)));
}
function axisTitle(key: PpaMetric) {
  return (
    labels[key] + " (" + units[key] + ") " + (key === "fmaxMHz" ? "↑" : "↓")
  );
}

function scale(runs: PpaVersion[], key: PpaMetric) {
  let low = Infinity,
    high = 0;
  for (const run of runs) {
    low = Math.min(low, run[key]);
    high = Math.max(high, run[key]);
  }
  const span = Math.max(high - low || high || 1, high * 0.001, 1e-100);
  const raw = (span * 1.15) / 5;
  const scale = 10 ** Math.floor(Math.log10(raw));
  const step =
    ([1, 2, 2.5, 5].find((factor) => factor * scale >= raw) ?? 10) * scale;
  const min = Math.max(0, Math.floor((low - span * 0.05) / step) * step);
  const count = Math.ceil((high + span * 0.05 - min) / step);
  const max = min + count * step;
  return {
    at: (run: PpaVersion) => 100 * ((run[key] - min) / (max - min)),
    spacing: 100 / count,
    ticks: Array.from({ length: count + 1 }, (_, i) => fmt(min + i * step)),
  };
}

type ScatterProps = {
  runs: PpaVersion[];
  front: Set<PpaVersion>;
  projection: Projection;
  joint: boolean;
  current: PpaVersion;
  select: (run: PpaVersion) => void;
};
function Scatter({
  runs,
  front,
  projection,
  joint,
  current,
  select,
}: ScatterProps) {
  const [x, y] = axes[projection];
  const sx = scale(runs, x),
    sy = scale(runs, y);
  const points = runs.map((run) => ({
    run,
    left: sx.at(run),
    top: 100 - sy.at(run),
  }));
  const line = points
    .filter((p) => front.has(p.run))
    .sort((a, b) => a.left - b.left);
  const [hovered, setHovered] = useState<PpaVersion>();
  const focus =
    points.find((p) => p.run === hovered) ??
    points.find((p) => p.run === current)!;
  return (
    <div className="cc-dse-plot" role="group" aria-label="Pareto 散点图">
      <div className="cc-dse-y">{axisTitle(y)}</div>
      <div
        className="cc-dse-grid"
        style={{ backgroundSize: sx.spacing + "% " + sy.spacing + "%" }}
      >
        {sx.ticks.map((tick, i) => (
          <span
            className="cc-dse-xtick"
            key={i}
            style={{ left: i * sx.spacing + "%" }}
          >
            {tick}
          </span>
        ))}
        {sy.ticks.map((tick, i) => (
          <span
            className="cc-dse-ytick"
            key={i}
            style={{ bottom: i * sy.spacing + "%" }}
          >
            {tick}
          </span>
        ))}
        {!joint && line.length > 1 && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <polyline
              points={line.map((p) => p.left + "," + p.top).join(" ")}
              fill="none"
              stroke="#0a9085"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {points.map(({ run, left, top }) => (
          <button
            type="button"
            key={run.version}
            className="cc-dse-point"
            style={{ left: left + "%", top: top + "%" }}
            aria-pressed={run === current}
            data-front={front.has(run)}
            aria-label={`${run.version}，${fmt(run.powerMw)} mW，${fmt(run.fmaxMHz)} MHz，${fmt(run.areaMm2)} mm²，${front.has(run) ? "前沿" : "非前沿"}`}
            onMouseEnter={() => setHovered(run)}
            onMouseLeave={() => setHovered(undefined)}
            onFocus={() => setHovered(run)}
            onBlur={() => setHovered(undefined)}
            onClick={() => select(run)}
          >
            {points.length <= 12 &&
              run.version.length <= 7 &&
              run !== focus.run &&
              !points.some(
                (p) =>
                  p.run !== run &&
                  Math.abs(p.left - left) < 10 &&
                  Math.abs(p.top - top) < 17,
              ) && <span aria-hidden="true">{run.version}</span>}
          </button>
        ))}
        <div
          className="cc-dse-tag"
          aria-hidden="true"
          style={{
            left: focus.left + "%",
            top: focus.top + "%",
            transform: `translate(${focus.left < 22 ? "-10%" : focus.left > 78 ? "-90%" : "-50%"},${focus.top < 18 ? "16px" : "calc(-100% - 15px)"})`,
          }}
        >
          <strong>{focus.run.version}</strong>
          {focus.run === hovered && (
            <span>
              {fmt(focus.run[x])} {units[x]} · {fmt(focus.run[y])} {units[y]}
            </span>
          )}
        </div>
      </div>
      <div className="cc-dse-x">{axisTitle(x)}</div>
    </div>
  );
}

type PickerProps = {
  runs: PpaVersion[];
  pinned: PpaVersion[];
  toggle: (run: PpaVersion) => void;
  keys: string[];
  baseline?: string;
  setBaseline: (name: string) => void;
};
function Comparison({
  runs,
  pinned,
  toggle,
  keys,
  baseline,
  setBaseline,
}: PickerProps) {
  const [absolute, setAbsolute] = useState(false);
  const base = pinned.find((r) => r.version === baseline) ?? pinned[0];
  if (!base)
    return (
      <section className="cc-ppa__card" aria-label="多方案对比">
        <h3>多方案对比</h3>
        <p>在图中添加方案，或勾选下方列表中的方案进行对比。</p>
      </section>
    );
  const comparisons = compareDesigns(pinned, base);
  return (
    <section className="cc-ppa__card" aria-label="多方案对比">
      <header>
        <h3>
          多方案对比{" "}
          <small>
            {pinned.length} / {maxCompare}
          </small>
        </h3>
        <div className="cc-dse-actions">
          <label>
            基准方案{" "}
            <select
              value={base.version}
              onChange={(e) => setBaseline(e.target.value)}
            >
              {pinned.map((r) => (
                <option key={r.version} value={r.version}>
                  {r.version}
                </option>
              ))}
            </select>
          </label>
          <div className="cc-ppa__tabs" role="group" aria-label="差异单位">
            <button
              type="button"
              aria-pressed={!absolute}
              onClick={() => setAbsolute(false)}
            >
              百分比
            </button>
            <button
              type="button"
              aria-pressed={absolute}
              onClick={() => setAbsolute(true)}
            >
              差值
            </button>
          </div>
        </div>
      </header>
      <div className="cc-dse-table" tabIndex={0}>
        <table aria-label="指标差异">
          <thead>
            <tr>
              <th scope="col">指标</th>
              {pinned.map((run) => (
                <th scope="col" key={run.version}>
                  {run.version} {run === base && <em>基准</em>}
                  {!runs.includes(run) && <small> 筛选外</small>}
                  <button
                    type="button"
                    className="cc-dse-remove"
                    aria-label={"移除 " + run.version}
                    onClick={() => toggle(run)}
                  >
                    ×
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map((key) => (
              <tr key={key}>
                <th scope="row">
                  {labels[key]} <small>{units[key]}</small>
                </th>
                {comparisons.map((entry) => {
                  const { value, delta, percent, improved } = entry[key];
                  const difference = absolute ? delta : percent;
                  const sign =
                    difference !== undefined && difference > 0 ? "+" : "";
                  return (
                    <td key={entry.run.version}>
                      <strong>{fmt(value)}</strong>
                      {entry.run !== base && (
                        <span
                          className="cc-dse-diff"
                          data-good={improved}
                          title={
                            difference === undefined
                              ? "基准为零，请切换到差值"
                              : undefined
                          }
                        >
                          {difference === undefined
                            ? "—"
                            : sign +
                              (absolute
                                ? fmt(delta)
                                : difference.toFixed(1) + "%")}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {keys.map((name) => (
              <tr key={"param." + name}>
                <th scope="row">{name}</th>
                {pinned.map((run) => (
                  <td key={run.version}>{parameter(run, name)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>
        绿色表示功耗或面积下降、频率上升。
        {!absolute && "基准为零时不计算百分比。"}
      </small>
    </section>
  );
}

export type PpaExplorerProps = {
  report: PpaReport;
  onInspect?: (run: PpaVersion) => void;
  initial?: {
    objectives?: PpaObjectives;
    constraints?: PpaConstraints;
    onlyFront?: boolean;
    versions?: string[];
    baseline?: string;
  };
};
export function PpaExplorer({ report, onInspect, initial }: PpaExplorerProps) {
  const { versions } = report;
  const [projection, setProjection] = useState<Projection>(
    initial?.objectives && initial.objectives !== "ppa"
      ? initial.objectives
      : "power-frequency",
  );
  const [joint, setJoint] = useState(initial?.objectives === "ppa");
  const [constraints, setConstraints] = useState<PpaConstraints>(
    initial?.constraints ?? {},
  );
  const [onlyFront, setOnlyFront] = useState(initial?.onlyFront ?? false);
  const [selected, setSelected] = useState<string>();
  const [sort, setSort] = useState<PpaMetric>("powerMw");
  const [baseline, setBaseline] = useState<string | undefined>(initial?.baseline);
  const [choices, setChoices] = useState(() =>
    initial?.versions
      ? [...new Set(initial.versions)].slice(0, maxCompare)
      : versions.slice(-3).map((v) => v.version),
  );
  const params = useMemo(() => {
    const fields = new Map<string, Set<string>>();
    for (const run of versions) {
      for (const [name, value] of Object.entries(run.parameters ?? {})) {
        if (!fields.has(name)) fields.set(name, new Set());
        fields.get(name)!.add(value);
      }
    }
    return [...fields.entries()];
  }, [versions]);
  const runs = useMemo(
    () => filterDesigns(versions, constraints),
    [versions, constraints],
  );
  const objective: PpaObjectives = joint ? "ppa" : projection;
  const front = useMemo(
    () => new Set(paretoFront(runs, objective)),
    [runs, objective],
  );
  const list = useMemo(
    () =>
      (onlyFront ? [...front] : [...runs]).sort((a, b) =>
        sort === "fmaxMHz" ? b[sort] - a[sort] : a[sort] - b[sort],
      ),
    [runs, front, onlyFront, sort],
  );
  const current =
    list.find((r) => r.version === selected) ??
    list.find((r) => front.has(r)) ??
    list[0];
  const pinned = choices
    .map((name) => versions.find((r) => r.version === name))
    .filter((v): v is PpaVersion => !!v);
  function toggle(run: PpaVersion) {
    if (baseline === run.version) setBaseline(undefined);
    const kept = pinned.filter((p) => p !== run);
    if (kept.length === pinned.length && kept.length < maxCompare)
      kept.push(run);
    setChoices(kept.map((r) => r.version));
  }
  function disabled(run: PpaVersion) {
    return pinned.length === maxCompare && !pinned.includes(run);
  }
  function reset() {
    setConstraints({});
    setOnlyFront(false);
  }
  return (
    <section className="cc-ppa cc-dse" aria-label="设计空间探索">
      <ModuleCoverage versions={versions} />
      <div className="cc-ppa__context">
        <strong>{report.design}</strong>
        <span>{report.process}</span>
        <span>{report.pvt}</span>
        <span>{report.stage}</span>
        <span>{report.workload}</span>
        <span>目标 {fmt(report.targetMHz)} MHz</span>
        <b aria-live="polite">
          {runs.length} / {versions.length} 个方案符合条件
        </b>
      </div>
      <div className="cc-dse-layout">
        <section className="cc-ppa__card cc-dse-filter" aria-label="设计约束">
          <header>
            <h3>设计约束</h3>
            <button type="button" onClick={reset}>
              重置筛选
            </button>
          </header>
          <div className="cc-dse-fields">
            {limits.map(([key, label, unit]) => (
              <label key={key}>
                {label}
                <div>
                  <input
                    type="number"
                    aria-label={label}
                    min="0"
                    step="any"
                    placeholder="不限"
                    value={constraints[key] ?? ""}
                    onChange={(e) => {
                      const n = e.target.valueAsNumber;
                      if (e.target.value === "")
                        setConstraints({ ...constraints, [key]: undefined });
                      else if (Number.isFinite(n) && n >= 0)
                        setConstraints({ ...constraints, [key]: n });
                    }}
                  />
                  <small>{unit}</small>
                </div>
              </label>
            ))}
            <button
              type="button"
              className="cc-dse-target"
              onClick={() =>
                setConstraints({ ...constraints, minFmaxMHz: report.targetMHz })
              }
            >
              采用目标频率 {fmt(report.targetMHz)} MHz
            </button>
          </div>
          {params.length > 0 && (
            <div className="cc-dse-fields">
              {params.map(([key, options]) => (
                <label key={key}>
                  {key}
                  <select
                    value={
                      Object.hasOwn(constraints.parameters ?? {}, key)
                        ? constraints.parameters![key]
                        : ""
                    }
                    onChange={(e) => {
                      const parameters = {
                        ...constraints.parameters,
                        [key]: e.target.value,
                      };
                      if (!e.target.value) delete parameters[key];
                      setConstraints({ ...constraints, parameters });
                    }}
                  >
                    <option value="">全部</option>
                    {[...options].map((v) => (
                      <option value={v} key={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
        </section>
        <section className="cc-ppa__card cc-dse-chart" aria-label="Pareto 前沿">
          <header>
            <h3>
              Pareto 前沿 <small>{front.size} 个方案</small>
            </h3>
            <div className="cc-ppa__tabs" role="group" aria-label="散点图坐标">
              {projections.map((item, i) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={item === projection}
                  onClick={() => setProjection(item)}
                >
                  {["功耗 / 频率", "面积 / 频率", "面积 / 功耗"][i]}
                </button>
              ))}
            </div>
          </header>
          <div className="cc-dse-options">
            <span>前沿方案</span>
            <span>其他方案</span>
            <span>当前选择</span>
            <label>
              <input
                type="checkbox"
                checked={joint}
                onChange={(e) => setJoint(e.target.checked)}
              />
              三指标联合判定
            </label>
          </div>
          {current ? (
            <>
              <Scatter
                runs={list}
                front={front}
                projection={projection}
                joint={joint}
                current={current}
                select={(run) => setSelected(run.version)}
              />
              <div className="cc-dse-detail">
                <select
                  aria-label="查看方案"
                  value={current.version}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {list.map((v) => (
                    <option key={v.version} value={v.version}>
                      {v.version}
                    </option>
                  ))}
                </select>
                <strong>{fmt(current.powerMw)} mW</strong>
                <strong>{fmt(current.fmaxMHz)} MHz</strong>
                <strong>{fmt(current.areaMm2)} mm²</strong>
                {onInspect && (
                  <button
                    type="button"
                    className="cc-dse-inspect"
                    onClick={() => onInspect(current)}
                  >
                    查看明细
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={pinned.includes(current)}
                  disabled={disabled(current)}
                  onClick={() => toggle(current)}
                >
                  {pinned.includes(current)
                    ? "移出对比"
                    : disabled(current)
                      ? "对比已满"
                      : "＋ 加入对比"}
                </button>
              </div>
            </>
          ) : (
            <div className="cc-dse-empty">
              <p>没有符合条件的方案</p>
              <button type="button" onClick={reset}>
                清除约束
              </button>
            </div>
          )}
          <small>
            {joint
              ? "按低功耗、高频率、小面积共同判定。散点为二维投影，前沿点不连线。"
              : "按图中两项指标判定。功耗和面积越小越好，频率越高越好。连线仅用于展示已知方案之间的权衡。"}
          </small>
        </section>
      </div>
      <Comparison
        baseline={baseline}
        setBaseline={setBaseline}
        runs={runs}
        pinned={pinned}
        keys={params.map(([name]) => name)}
        toggle={toggle}
      />
      <section className="cc-ppa__card" aria-label="候选方案">
        <header>
          <h3>
            候选方案 <small>{list.length} 个</small>
          </h3>
          <div className="cc-dse-actions">
            <label>
              <input
                type="checkbox"
                checked={onlyFront}
                onChange={(e) => setOnlyFront(e.target.checked)}
              />
              只看前沿
            </label>
            <select
              aria-label="方案排序"
              value={sort}
              onChange={(e) => setSort(e.target.value as PpaMetric)}
            >
              <option value="powerMw">功耗最低优先</option>
              <option value="fmaxMHz">频率最高优先</option>
              <option value="areaMm2">面积最小优先</option>
            </select>
          </div>
        </header>
        <div className="cc-dse-table" tabIndex={0}>
          <table aria-label="候选方案列表">
            <thead>
              <tr>
                <th>对比</th>
                <th>方案</th>
                <th>前沿</th>
                <th>功耗 (mW)</th>
                <th>频率 (MHz)</th>
                <th>面积 (mm²)</th>
                {params.map(([key]) => (
                  <th key={key}>{key}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.version} data-current={r === current}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={"对比 " + r.version}
                      checked={pinned.includes(r)}
                      disabled={disabled(r)}
                      onChange={() => toggle(r)}
                    />
                  </td>
                  <th scope="row">
                    <button
                      type="button"
                      onClick={() => setSelected(r.version)}
                    >
                      {r.version}
                    </button>
                  </th>
                  <td>{front.has(r) ? <em>前沿</em> : "—"}</td>
                  <td>{fmt(r.powerMw)}</td>
                  <td>{fmt(r.fmaxMHz)}</td>
                  <td>{fmt(r.areaMm2)}</td>
                  {params.map(([key]) => (
                    <td key={key}>{parameter(r, key)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>勾选最多四个方案进行对比。筛选不会移除已选方案。</small>
      </section>
    </section>
  );
}
