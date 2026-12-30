import { catalog, type Example } from "../samples/catalog";
export function Choices({
  sample,
  editing = false,
}: {
  sample: Example;
  editing?: boolean;
}) {
  const siblings = catalog.filter((s) => s.kind === sample.kind);
  const templates = [
    ...new Map(siblings.map((s) => [s.template, s.templateName])).entries(),
  ];
  const variants = siblings.filter((s) => s.template === sample.template);
  const go = (id: string) => {
    window.location.hash = (editing ? "/editor/gallery/" : "/gallery/") + id;
  };
  if (siblings.length < 2) return null;
  return (
    <div className="gallery__choices">
      {templates.length > 1 && (
        <label>
          模板
          <select
            aria-label="模板"
            value={sample.template}
            onChange={(e) =>
              go(siblings.find((s) => s.template === e.target.value)!.id)
            }
          >
            {templates.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {variants.length > 1 && (
        <label>
          变体
          <select
            aria-label="变体"
            value={sample.id}
            onChange={(e) => go(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
