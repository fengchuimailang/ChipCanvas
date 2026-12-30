import type {
  ChipDiagram,
  ChipTiming,
  ChipFrame,
  ChipTimingLevel,
} from "@chipcanvas/core";
import type { TimelineTarget } from "@chipcanvas/canvas";
import { clockEdges, spiLimits, type SpiOptions } from "@chipcanvas/diagrams";
import type { EditCommand } from "@chipcanvas/editor";

type Props = {
  selected?: TimelineTarget;
  select: (t: TimelineTarget) => void;
  dispatch: (c: EditCommand) => boolean;
};
const round = (t: number) => Number(t.toFixed(8));
export function moveEvent(
  d: ChipDiagram,
  target: TimelineTarget,
  delta: number,
): EditCommand | undefined {
  const { index, edge, kind } = target;
  if (kind === "field" && d.frame) {
    const frame = structuredClone(d.frame);
    frame.fields[index].bits = Math.max(1, frame.fields[index].bits + delta);
    return { op: "set_frame", frame };
  }
  if (!d.timing) return;
  const timing = structuredClone(d.timing);
  if (kind === "marker") {
    const m = timing.markers?.[index];
    if (!m) return;
    m.at = round(m.at + delta);
    if (m.end !== undefined) m.end = round(m.end + delta);
  } else {
    const tr =
      edge === undefined
        ? undefined
        : timing.signals[index]?.transitions?.[edge];
    if (!tr) return;
    tr.at = round(tr.at + delta);
  }
  return { op: "set_timing", timing };
}
function nextId(items: { id: string }[], prefix: string) {
  const ids = new Set(items.map((i) => i.id));
  let i = 1;
  while (ids.has(prefix + i)) i++;
  return prefix + i;
}
function FrameInspector({
  frame,
  selected,
  select,
  dispatch,
}: Props & { frame: ChipFrame }) {
  const fields = frame.fields;
  const i =
    selected?.kind === "field"
      ? Math.min(selected.index, fields.length - 1)
      : 0;
  const field = fields[i];
  const pick = (index: number) => select({ kind: "field", index });
  function update(next: ChipFrame, index = i) {
    if (dispatch({ op: "set_frame", frame: next })) pick(index);
  }
  function move(to: number) {
    const items = fields.slice();
    items.splice(i, 1);
    items.splice(to, 0, field);
    update({ ...frame, fields: items }, to);
  }
  return (
    <>
      <h2>协议帧</h2>
      <p>选中字段，拖动右边界调整位宽。</p>
      <label>
        当前字段
        <select value={i} onChange={(e) => pick(+e.target.value)}>
          {fields.map((f, j) => (
            <option key={f.id} value={j}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <form
        key={JSON.stringify([field, frame.id, frame.bitTimeUs])}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const next = structuredClone(frame);
          next.id = String(data.get("id"));
          next.bitTimeUs = Number(data.get("time")) || undefined;
          next.fields[i] = {
            ...field,
            name: String(data.get("name")),
            bits: Number(data.get("bits")),
            group: String(data.get("group")),
            value: String(data.get("value")),
            color: String(data.get("color")),
          };
          update(next);
        }}
      >
        <div className="cc-pair">
          <label>
            字段名
            <input name="name" defaultValue={field.name} required />
          </label>
          <label>
            位宽
            <input
              name="bits"
              type="number"
              min="1"
              defaultValue={field.bits}
              required
            />
          </label>
        </div>
        <label>
          字段值
          <input name="value" defaultValue={field.value} />
        </label>
        <div className="cc-pair">
          <label>
            分组
            <input name="group" defaultValue={field.group} />
          </label>
          <label>
            底色
            <input
              type="color"
              name="color"
              defaultValue={field.color ?? (i % 2 ? "#dceaff" : "#e7eef5")}
            />
          </label>
        </div>
        <hr />
        <div className="cc-pair">
          <label>
            帧名称
            <input name="id" defaultValue={frame.id} required />
          </label>
          <label>
            位时间 (µs)
            <input
              name="time"
              type="number"
              step="any"
              min="0.000001"
              defaultValue={frame.bitTimeUs}
            />
          </label>
        </div>
        <button>应用帧设置</button>
      </form>
      <div className="cc-pair">
        <button disabled={!i} onClick={() => move(i - 1)}>
          左移
        </button>
        <button disabled={i === fields.length - 1} onClick={() => move(i + 1)}>
          右移
        </button>
      </div>
      <div className="cc-pair">
        <button
          onClick={() => {
            const items = fields.slice();
            items.splice(i + 1, 0, {
              ...field,
              id: nextId(fields, "field-"),
              name: "Data",
              value: "",
            });
            update({ ...frame, fields: items }, i + 1);
          }}
        >
          插入字段
        </button>
        <button
          disabled={fields.length === 1}
          onClick={() =>
            update(
              { ...frame, fields: fields.filter((f) => f !== field) },
              Math.max(0, i - 1),
            )
          }
        >
          删除字段
        </button>
      </div>
    </>
  );
}
function Level({ name, value }: { name: string; value: ChipTimingLevel }) {
  return (
    <select name={name} defaultValue={value}>
      {["high", "low", "x", "z", "data"].map((l) => (
        <option key={l}>{l}</option>
      ))}
    </select>
  );
}
function TimingInspector({
  timing: t,
  selected,
  select,
  dispatch,
}: Props & { timing: ChipTiming }) {
  const { signals, markers = [] } = t;
  const isMark = selected?.kind === "marker" && !!markers[selected.index];
  const i =
    selected &&
    (isMark || (selected.kind === "signal" && signals[selected.index]))
      ? selected.index
      : 0;
  const m = markers[i],
    s = signals[i],
    edges = s?.transitions ?? [];
  const j =
    selected?.edge !== undefined && edges[selected.edge] ? selected.edge : 0;
  const tr = edges[j];
  function save(timing: ChipTiming, target?: TimelineTarget) {
    if (dispatch({ op: "set_timing", timing }) && target) select(target);
  }
  const first: TimelineTarget = { kind: "signal", index: 0 };
  const spi =
    t.spi ??
    (/^spi-[0-3]$/.test(t.id)
      ? { mode: Number(t.id.at(-1)) }
      : t.id === "spi-read"
        ? { mode: 0, transfer: "read" as const }
        : undefined);
  function generate(options: SpiOptions) {
    if (dispatch({ op: "set_spi", spi: options })) select(first);
  }
  return (
    <>
      <h2>时序设置</h2>
      {spi && (
        <label>
          载入 SPI 预设
          <select
            value=""
            onChange={(e) => generate({ ...spi, mode: Number(e.target.value) })}
          >
            <option value="" disabled>
              模式 {spi.mode ?? 0} · 重新载入波形
            </option>
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={n}>
                模式 {n} · CPOL {n >> 1} / CPHA {n % 2}
              </option>
            ))}
          </select>
        </label>
      )}
      {spi && (
        <details>
          <summary>SPI 传输参数</summary>
          <form
            key={JSON.stringify(spi)}
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              generate({
                mode: spi.mode,
                bits: Number(form.get("bits")),
                period: form.get("period")
                  ? Number(form.get("period"))
                  : undefined,
                transfer: form.get("transfer") as SpiOptions["transfer"],
                data: String(form.get("data")).trim() || undefined,
              });
            }}
          >
            <div className="cc-pair">
              <label>
                传输位宽
                <input
                  name="bits"
                  type="number"
                  min={spiLimits.minBits}
                  max={spiLimits.maxBits}
                  defaultValue={spi.bits ?? 8}
                  required
                />
              </label>
              <label>
                周期 (µs)
                <input
                  name="period"
                  type="number"
                  step="any"
                  min={spiLimits.minPeriod}
                  max={spiLimits.maxPeriod}
                  defaultValue={spi.period}
                  placeholder="使用 tCK"
                />
              </label>
            </div>
            <label>
              传输方向
              <select name="transfer" defaultValue={spi.transfer ?? "duplex"}>
                <option value="duplex">全双工</option>
                <option value="read">只读 MISO</option>
                <option value="write">只写 MOSI</option>
              </select>
            </label>
            <label>
              数据（十六进制）
              <input
                name="data"
                defaultValue={spi.data}
                placeholder="例如 0xA5"
              />
            </label>
            <p>从高位开始。重新生成会替换整组波形，可撤销。</p>
            <button>生成 SPI 波形</button>
          </form>
        </details>
      )}
      <p>拖动边沿或标注，方向键微调时间。</p>
      <label>
        信号或标注
        <select
          value={(isMark ? "m" : "s") + i}
          onChange={(e) =>
            select({
              kind: e.target.value[0] === "s" ? "signal" : "marker",
              index: Number(e.target.value.slice(1)),
            })
          }
        >
          {signals.map((s, k) => (
            <option key={s.id} value={"s" + k}>
              {s.label}
            </option>
          ))}
          {markers.map((m, k) => (
            <option key={"m" + k} value={"m" + k}>
              标注 · {m.label || m.at}
            </option>
          ))}
        </select>
      </label>
      {isMark ? (
        <form
          key={JSON.stringify([i, m])}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const items = markers.slice();
            items[i] = {
              at: Number(data.get("at")),
              end: data.get("end") ? Number(data.get("end")) : undefined,
              label: String(data.get("label")),
            };
            save({ ...t, markers: items });
          }}
        >
          <label>
            标注文字
            <input name="label" defaultValue={m.label} />
          </label>
          <div className="cc-pair">
            <label>
              起点
              <input
                type="number"
                step="any"
                min="0"
                name="at"
                defaultValue={m.at}
                required
              />
            </label>
            <label>
              终点（可选）
              <input type="number" step="any" name="end" defaultValue={m.end} />
            </label>
          </div>
          <div className="cc-pair">
            <button>应用标注</button>
            <button
              type="button"
              onClick={() =>
                save(
                  { ...t, markers: markers.filter((_, k) => k !== i) },
                  first,
                )
              }
            >
              删除标注
            </button>
          </div>
        </form>
      ) : (
        s && (
          <>
            <form
              key={JSON.stringify([s, j])}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget),
                  next = structuredClone(t);
                const signal = next.signals[i];
                signal.label = String(data.get("label"));
                signal.initial = data.get("initial") as ChipTimingLevel;
                if (signal.transitions?.[j])
                  signal.transitions[j] = {
                    at: Number(data.get("at")),
                    to: data.get("to") as ChipTimingLevel,
                    label: String(data.get("value")) || undefined,
                  };
                save(next);
              }}
            >
              <div className="cc-pair">
                <label>
                  信号名
                  <input name="label" defaultValue={s.label} required />
                </label>
                <label>
                  初始电平
                  <Level name="initial" value={s.initial} />
                </label>
              </div>
              {tr && (
                <>
                  <label>
                    当前边沿
                    <select
                      value={j}
                      onChange={(e) =>
                        select({
                          kind: "signal",
                          index: i,
                          edge: +e.target.value,
                        })
                      }
                    >
                      {edges.map((edge, k) => (
                        <option key={k} value={k}>
                          {edge.at} → {edge.to} {edge.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="cc-pair">
                    <label>
                      边沿时间
                      <input
                        name="at"
                        type="number"
                        min="0"
                        step="any"
                        defaultValue={tr.at}
                        required
                      />
                    </label>
                    <label>
                      目标电平
                      <Level name="to" value={tr.to} />
                    </label>
                  </div>
                  <label>
                    数据标签
                    <input name="value" defaultValue={tr.label} />
                  </label>
                </>
              )}
              <button>应用信号</button>
            </form>
            <div className="cc-pair">
              <button
                onClick={() => {
                  const next = structuredClone(t);
                  const at = tr
                    ? round((tr.at + (edges[j + 1]?.at ?? t.duration)) / 2)
                    : t.duration / 2;
                  (next.signals[i].transitions ??= []).splice(
                    tr ? j + 1 : 0,
                    0,
                    {
                      at,
                      to: (tr?.to ?? s.initial) === "high" ? "low" : "high",
                    },
                  );
                  save(next, {
                    kind: "signal",
                    index: i,
                    edge: tr ? j + 1 : 0,
                  });
                }}
                disabled={tr?.at === t.duration}
              >
                插入边沿
              </button>
              <button
                disabled={!tr}
                onClick={() => {
                  const next = structuredClone(t);
                  next.signals[i].transitions!.splice(j, 1);
                  save(next, { kind: "signal", index: i });
                }}
              >
                删除边沿
              </button>
            </div>
            <details>
              <summary>生成时钟波形</summary>
              <form
                key={s.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget),
                    next = structuredClone(t);
                  const signal = next.signals[i];
                  signal.initial = s.initial === "high" ? "high" : "low";
                  signal.transitions = clockEdges(
                    Number(data.get("start")),
                    Number(data.get("period")),
                    Number(data.get("count")),
                    Number(data.get("duty")) / 100,
                    signal.initial === "high",
                  );
                  save(next, { kind: "signal", index: i });
                }}
              >
                <div className="cc-pair">
                  <label>
                    起始时间
                    <input
                      name="start"
                      type="number"
                      step="any"
                      min="0"
                      defaultValue={0}
                      required
                    />
                  </label>
                  <label>
                    周期
                    <input
                      name="period"
                      type="number"
                      step="any"
                      min=".000001"
                      defaultValue={1}
                      required
                    />
                  </label>
                  <label>
                    周期数
                    <input
                      name="count"
                      type="number"
                      min="1"
                      max="512"
                      defaultValue={Math.min(
                        512,
                        Math.max(1, Math.floor(t.duration)),
                      )}
                      required
                    />
                  </label>
                  <label>
                    占空比 (%)
                    <input
                      name="duty"
                      type="number"
                      step="any"
                      min=".01"
                      max="99.99"
                      defaultValue={50}
                      required
                    />
                  </label>
                </div>
                <button>替换当前波形</button>
              </form>
            </details>
            <button
              disabled={signals.length === 1}
              onClick={() =>
                save(
                  { ...t, signals: signals.filter((_, k) => k !== i) },
                  first,
                )
              }
            >
              删除信号
            </button>
          </>
        )
      )}
      <hr />
      <div className="cc-pair">
        <button
          onClick={() => {
            const id = nextId(signals, "SIG");
            save(
              {
                ...t,
                signals: [...signals, { id, label: id, initial: "low" }],
              },
              { kind: "signal", index: signals.length },
            );
          }}
        >
          新增信号
        </button>
        <button
          onClick={() =>
            save(
              {
                ...t,
                markers: [...markers, { at: t.duration / 2, label: "T" }],
              },
              { kind: "marker", index: markers.length },
            )
          }
        >
          新增标注
        </button>
      </div>
      <form
        key={JSON.stringify([t.duration, t.unit])}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          save({
            ...t,
            duration: Number(data.get("duration")),
            unit: String(data.get("unit")),
          });
        }}
      >
        <div className="cc-pair">
          <label>
            总时长
            <input
              name="duration"
              type="number"
              step="any"
              min=".000001"
              defaultValue={t.duration}
              required
            />
          </label>
          <label>
            时间单位
            <input name="unit" defaultValue={t.unit} />
          </label>
        </div>
        <button>应用时间轴</button>
      </form>
    </>
  );
}
export function TimelineInspector({
  diagram,
  ...props
}: Props & { diagram: ChipDiagram }) {
  return (
    <aside className="chipcanvas-editor__panel" aria-label="时间轴属性">
      <div className="cc-mcu">
        {diagram.frame && <FrameInspector {...props} frame={diagram.frame} />}
        {diagram.timing && (
          <TimingInspector {...props} timing={diagram.timing} />
        )}
      </div>
    </aside>
  );
}
