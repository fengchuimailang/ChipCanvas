import {
  parseProject,
  type ChipProject,
  type MergeOptions,
  type mergeSvd,
} from "@chipcanvas/core";
export function MergePanel({
  merge,
  options,
  setOptions,
  commit,
  cancel,
  setStatus,
}: {
  merge: ReturnType<typeof mergeSvd>;
  options: MergeOptions;
  setOptions: (next: MergeOptions) => void;
  commit: (next: ChipProject) => void;
  cancel: () => void;
  setStatus: (value: string) => void;
}) {
  return (
    <section className="cc-document__diff">
      <b>重新导入预览</b>
      {(
        [
          ["新增", merge.added],
          ["更新", merge.updated],
          ["删除", merge.removed],
        ] as const
      ).map(([label, ids]) => (
        <details key={label}>
          <summary>
            {label} {ids.length}
          </summary>
          {ids.join(" · ")}
        </details>
      ))}
      {merge.candidates.map((c) => (
        <label key={c.from + c.to}>
          <input
            type="checkbox"
            checked={options.renames?.[c.from] === c.to}
            onChange={(e) => {
              const renames = { ...options.renames };
              for (const [key, value] of Object.entries(renames))
                if (value === c.to) delete renames[key];
              if (e.target.checked) renames[c.from] = c.to;
              setOptions({ ...options, renames });
            }}
          />
          确认重命名 {c.from} → {c.to}
        </label>
      ))}
      {merge.conflicts.map((c) => (
        <div key={c.key}>
          <strong>
            {c.id} · {c.property}
          </strong>
          <details>
            <summary>对比内容</summary>
            <pre>
              本地 {JSON.stringify(c.local, null, 2)}
              {"\n"}新版 {JSON.stringify(c.incoming, null, 2)}
            </pre>
          </details>
          {(["local", "incoming"] as const).map((key) => (
            <button
              key={key}
              onClick={() =>
                setOptions({
                  ...options,
                  choices: { ...options.choices, [c.key]: key },
                })
              }
            >
              {key === "local"
                ? "保留本地"
                : c.property === "delete"
                  ? "删除并移除引用"
                  : "采用新版"}
            </button>
          ))}
        </div>
      ))}
      <button
        disabled={merge.conflicts.length > 0}
        onClick={() => {
          try {
            commit(parseProject(JSON.stringify(merge.project)));
          } catch (e) {
            setStatus(e instanceof Error ? e.message : String(e));
          }
        }}
      >
        应用更新
      </button>
      <button onClick={() => cancel()}>取消</button>
    </section>
  );
}
