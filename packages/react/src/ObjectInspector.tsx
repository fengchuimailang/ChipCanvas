import type { ChipDiagram } from "@chipcanvas/core";
import type { Target } from "@chipcanvas/diagrams";
import type { EditCommand } from "@chipcanvas/editor";

type Props = {
  diagram: ChipDiagram;
  target?: Target;
  dispatch: (command: EditCommand) => void;
};

export function ObjectInspector({ diagram, target, dispatch }: Props) {
  if (target?.kind === "region") {
    const r = diagram.regions?.find((r) => r.id === target.regionId);
    if (!r) return null;
    return (
      <form
        key={JSON.stringify([r.id, r.label])}
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({
            op: "update_region",
            id: r.id,
            label: String(new FormData(e.currentTarget).get("label")).trim(),
          });
        }}
      >
        <h3>地址区间</h3>
        <small>
          {r.start} – {r.end}
        </small>
        <label>
          区间名称
          <input name="label" required defaultValue={r.label} />
        </label>
        <button>应用名称</button>
      </form>
    );
  }
  if (target?.kind !== "field") return null;
  const reg = diagram.registers?.find((r) => r.id === target.registerId);
  const field = reg?.bits.find(
    (b) => !b.reserved && (b.id ?? b.name) === target.fieldId,
  );
  if (!field || !reg) return null;
  return (
    <form
      key={JSON.stringify([reg.id, field])}
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        dispatch({
          op: "update_field",
          id: reg.id,
          fieldId: target.fieldId,
          name: String(form.get("name")),
          description: String(form.get("description")),
          msb: Number(form.get("msb")),
          lsb: Number(form.get("lsb")),
        });
      }}
    >
      <h3>
        位域 · {field.from}:{field.to}
      </h3>
      <label>
        位域名称
        <input name="name" required defaultValue={field.name} />
      </label>
      <div className="cc-document__pair">
        <label>
          MSB
          <input
            name="msb"
            type="number"
            required
            min={0}
            max={reg.size! - 1}
            defaultValue={field.from}
          />
        </label>
        <label>
          LSB
          <input
            name="lsb"
            type="number"
            required
            min={0}
            max={reg.size! - 1}
            defaultValue={field.to}
          />
        </label>
      </div>
      <label>
        位域说明
        <textarea name="description" defaultValue={field.description} />
      </label>
      <button className="cc-document__primary">应用位域</button>
    </form>
  );
}
