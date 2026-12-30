import { displaysWidth } from "@chipcanvas/core";
import type {
  ChipDiagram,
  ChipComponent,
  ChipNet,
  ChipNetEndpoint,
} from "@chipcanvas/core";
import type { EditCommand } from "@chipcanvas/editor";

type Update = Extract<EditCommand, { op: "update_component" }>["changes"];
type Wire = Extract<EditCommand, { op: "update_net" }>["changes"];
export function McuInspector({
  component: c,
  change,
}: {
  component: ChipComponent;
  change: (patch: Update) => void;
}) {
  const { irq, domain, address, clock, shape } = c;
  const pins = c.pins ?? [];
  return (
    <>
      {shape === "state" && (
        <label className="chipcanvas-editor__check">
          <input
            type="checkbox"
            checked={!!c.initial}
            onChange={(e) => change({ initial: e.target.checked })}
          />
          初始状态
        </label>
      )}
      {(shape === "decision" ||
        shape === "process" ||
        shape === "terminal") && (
        <label>
          流程节点
          <select
            value={shape}
            onChange={(e) =>
              change({ shape: e.target.value as ChipComponent["shape"] })
            }
          >
            <option value="decision">条件判断</option>
            <option value="terminal">开始 / 结束</option>
            <option value="process">处理步骤</option>
          </select>
        </label>
      )}
      {shape === "mux" && (
        <label>
          有效输入
          <select
            value={c.selectPin ?? ""}
            onChange={(e) => change({ selectPin: e.target.value })}
          >
            {pins
              .filter((p) => p.side === "left")
              .map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
          </select>
        </label>
      )}
      {clock && (
        <form
          className="cc-mcu"
          key={JSON.stringify(clock)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            change({
              clock: {
                sourceMHz: f.get("mhz") ? Number(f.get("mhz")) : undefined,
                multiply: Number(f.get("mul")),
                divide: Number(f.get("div")),
              },
            });
          }}
        >
          <label>
            输入频率（MHz）
            <input
              name="mhz"
              type="number"
              step="any"
              min="0.000001"
              placeholder="留空时取上游频率"
              defaultValue={clock.sourceMHz}
            />
          </label>
          <div className="cc-pair">
            <label>
              倍频
              <input
                name="mul"
                defaultValue={clock.multiply}
                type="number"
                step="any"
                required
                min="0.000001"
              />
            </label>
            <label>
              分频
              <input
                name="div"
                defaultValue={clock.divide}
                type="number"
                step="any"
                required
                min="0.000001"
              />
            </label>
          </div>
          <button>应用时钟</button>
        </form>
      )}
      {irq && (
        <form
          className="cc-mcu"
          key={JSON.stringify(irq)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            change({
              irq: {
                channel: Number(f.get("ch")),
                priority: Number(f.get("priority")),
                masked: f.has("mask"),
              },
            });
          }}
        >
          <div className="cc-pair">
            <label>
              通道
              <input
                name="ch"
                type="number"
                min={0}
                required
                defaultValue={irq.channel}
              />
            </label>
            <label>
              优先级
              <input
                name="priority"
                type="number"
                required
                min={0}
                defaultValue={irq.priority}
              />
            </label>
          </div>
          <label className="chipcanvas-editor__check">
            <input name="mask" type="checkbox" defaultChecked={irq.masked} />
            屏蔽中断
          </label>
          <p>数值越小越优先，同级按通道号排序。</p>
          <button>应用中断</button>
        </form>
      )}
      {address && (
        <form
          className="cc-mcu"
          key={JSON.stringify(address)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            change({
              address: {
                start: String(f.get("start")).trim(),
                stride: Number(f.get("stride")),
                count: Number(f.get("count")),
              },
            });
          }}
        >
          <label>
            起始地址
            <input
              name="start"
              required
              defaultValue={address.start}
              pattern="(0[xX][0-9a-fA-F]+|[0-9]+)"
            />
          </label>
          <div className="cc-pair">
            <label>
              步长（B）
              <input
                name="stride"
                type="number"
                required
                defaultValue={address.stride}
              />
            </label>
            <label>
              传输次数
              <input
                name="count"
                type="number"
                min={1}
                required
                defaultValue={address.count}
              />
            </label>
          </div>
          <button>应用地址</button>
        </form>
      )}
      {domain && (
        <form
          className="cc-mcu"
          key={JSON.stringify(domain)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const members = String(f.get("members"))
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean);
            change({
              domain: { alwaysOn: f.has("on"), members },
              height: Math.max(c.height ?? 0, 66 + members.length * 24),
            });
          }}
        >
          <label>
            域内模块（每行一个）
            <textarea
              name="members"
              rows={4}
              defaultValue={domain.members.join("\n")}
            />
          </label>
          <label className="chipcanvas-editor__check">
            <input name="on" type="checkbox" defaultChecked={domain.alwaysOn} />
            常开域
          </label>
          <button>应用电源域</button>
        </form>
      )}
      <details className="cc-mcu">
        <summary>尺寸与端口 · {pins.length}</summary>
        <form
          key={JSON.stringify([c.width, c.height, pins])}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const list = Array.from({ length: pins.length + 1 }, (_, i) => ({
              name: String(f.get("name" + i)).trim(),
              side: f.get("side" + i) as "left" | "right",
              offset: Number(f.get("offset" + i)),
            })).filter((p) => p.name);
            change({
              width: Number(f.get("width")),
              height: Number(f.get("height")),
              pins: list,
            });
          }}
        >
          <div className="cc-pair">
            <label>
              宽度
              <input
                name="width"
                type="number"
                min={24}
                required
                defaultValue={c.width ?? 190}
              />
            </label>
            <label>
              高度
              <input
                name="height"
                type="number"
                min={24}
                required
                defaultValue={c.height ?? 92}
              />
            </label>
          </div>
          <p>端口名称、所在侧、纵向偏移。清空名称以删除。</p>
          {[...pins, { name: "", side: "left", offset: 24 }].map((p, i) => (
            <div key={i} className="cc-pin">
              <input
                name={"name" + i}
                aria-label={"端口名称 " + (i + 1)}
                placeholder="新增"
                defaultValue={p.name}
              />
              <select
                name={"side" + i}
                aria-label={"端口侧 " + (i + 1)}
                defaultValue={p.side}
              >
                <option value="left">左</option>
                <option value="right">右</option>
              </select>
              <input
                name={"offset" + i}
                aria-label={"端口偏移 " + (i + 1)}
                type="number"
                step="any"
                required
                defaultValue={p.offset}
              />
            </div>
          ))}
          <button>应用尺寸与端口</button>
        </form>
      </details>
    </>
  );
}
export function WireInspector({
  net,
  diagram,
  change,
}: {
  net: ChipNet;
  diagram: ChipDiagram;
  change: (patch: Wire) => void;
}) {
  function end(which: "source" | "target", ep: ChipNetEndpoint) {
    const node = diagram.components.find((c) => c.id === ep.componentId);
    if (!node) return null;
    return (
      <label>
        {which === "source" ? "起点端口" : "终点端口"}
        <select
          value={ep.pin ? "pin:" + ep.pin : (ep.side ?? "")}
          onChange={(e) => {
            const value = e.target.value;
            const next: ChipNetEndpoint = { componentId: node.id };
            if (value.startsWith("pin:")) next.pin = value.slice(4);
            else if (value) next.side = value as ChipNetEndpoint["side"];
            change({ [which]: next });
          }}
        >
          <option value="">自动</option>
          {["left", "right", "top", "bottom"].map((side, i) => (
            <option key={side} value={side}>
              {["左", "右", "上", "下"][i]}
            </option>
          ))}
          {node.pins?.map((p) => (
            <option key={p.name} value={"pin:" + p.name}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <div className="cc-pair">
        {end("source", net.source)}
        {end("target", net.target)}
      </div>
      <label>
        总线位宽（bit）
        <input
          type="number"
          min={1}
          value={net.width ?? ""}
          placeholder="不标注"
          onChange={(e) => {
            if (!e.target.value || e.target.validity.valid)
              change({
                width: e.target.value ? Number(e.target.value) : undefined,
                showWidth: e.target.value ? (net.showWidth ?? true) : undefined,
              });
          }}
        />
      </label>
      {net.width !== undefined && (
        <label className="chipcanvas-editor__check">
          <input
            type="checkbox"
            checked={displaysWidth(net)}
            onChange={(e) => change({ showWidth: e.target.checked })}
          />
          标注位宽
        </label>
      )}
      <label className="chipcanvas-editor__check">
        <input
          type="checkbox"
          checked={!!net.curve}
          onChange={(e) => change({ curve: e.target.checked })}
        />
        曲线连接
      </label>
      <details className="cc-mcu">
        <summary>
          {net.curve ? "控制点" : "连线折点"} · {net.route?.length ?? 0}
        </summary>
        <form
          key={JSON.stringify(net.route)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const route = Array.from(
              { length: (net.route?.length ?? 0) + 1 },
              (_, i) => ({ x: f.get("x" + i), y: f.get("y" + i) }),
            )
              .filter((p) => p.x !== "" && p.y !== "")
              .map((p) => ({ x: Number(p.x), y: Number(p.y) }));
            change({ route });
          }}
        >
          <p>填写 X、Y 坐标，留空可移除。</p>
          {[...(net.route ?? []), { x: "", y: "" }].map((p, i) => (
            <div className="cc-pair" key={i}>
              {(["x", "y"] as const).map((k) => (
                <input
                  aria-label={k + " " + (i + 1)}
                  key={k}
                  type="number"
                  step="any"
                  placeholder={k}
                  name={k + i}
                  defaultValue={p[k]}
                />
              ))}
            </div>
          ))}
          <button>应用折点</button>
        </form>
      </details>
    </>
  );
}
