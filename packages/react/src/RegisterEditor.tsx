import { useEffect, useMemo, useRef, useState } from "react";
import {
  hex,
  mergeSvd,
  regionWarnings,
  type ChipDocument,
  type ChipProject,
  type FigureUpdate,
  type MergeOptions,
} from "@chipcanvas/core";
import {
  documentWarnings,
  exportDocument,
  figureIndex,
} from "@chipcanvas/document";
import { importSvd } from "@chipcanvas/importers";
import { documentDraft } from "./documentFiles.js";
import { DrawingCanvas } from "@chipcanvas/canvas";
import { createDiagramRenderer, type Target } from "@chipcanvas/diagrams";
import { editProject, EditHistory, type EditCommand } from "@chipcanvas/editor";
import { MergePanel } from "./MergePanel.js";
import { ObjectInspector } from "./ObjectInspector.js";
import { downloadBlob, rasterize, sceneSvg } from "@chipcanvas/exporters";

type Props = {
  project: ChipProject;
  onChange?: (project: ChipProject) => void;
  initialFigureId?: string;
  draftKey?: string;
};
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function RegisterEditor({
  project: initial,
  onChange,
  initialFigureId,
  draftKey,
}: Props) {
  const [project, setProject] = useState(initial);
  const [selected, select] = useState(
    initialFigureId ?? initial.document.figures[0].id,
  );
  const [query, search] = useState("");
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(100);
  const [status, setStatus] = useState("");
  const [issues, setIssues] = useState<string[]>();
  const [busy, setBusy] = useState(false);
  const [png, setPng] = useState(false);
  const [incoming, setIncoming] = useState<ChipProject>();
  const [options, setOptions] = useState<MergeOptions>({});
  const input = useRef<HTMLInputElement>(null);
  const history = useRef(new EditHistory<ChipProject>()).current;
  const [target, setTarget] = useState<Target>();
  const { document: doc, diagram } = project;
  const entries = useMemo(() => figureIndex(doc), [doc]);
  const draw = useMemo(() => createDiagramRenderer(diagram), [diagram]);
  const index = Math.max(
    0,
    doc.figures.findIndex((f) => f.id === selected),
  );
  const figure = doc.figures[index],
    entry = entries[index];
  const view = project.views.find((v) => v.id === figure.viewId)!;
  const register =
    view.kind === "register-fields"
      ? diagram.registers?.find((r) => r.id === view.targetId)
      : undefined;
  const { pages, warnings } = useMemo(
    () =>
      draw(view, {
        ...entry,
        language: doc.language,
        theme: doc.theme,
        widthMm: doc.widthMm,
      }),
    [draw, view, entry, doc],
  );
  const currentPage = Math.min(page, pages.length - 1);
  const sheet = pages[currentPage];
  const matches = entries.filter((f) =>
    (f.name + " " + f.id + " " + f.number)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const merge = useMemo(
    () => (incoming ? mergeSvd(project, incoming, options) : undefined),
    [project, incoming, options],
  );
  const [saved, setSaved] = useState("");
  useEffect(() => {
    if (!draftKey || (!history.canUndo && !history.canRedo)) return;
    let valid = true;
    setSaved("正在保存");
    void documentDraft(draftKey, project).then(
      () => {
        if (valid) setSaved("草稿已保存");
      },
      () => {
        if (valid) setSaved("草稿保存失败，请导出项目");
      },
    );
    return () => {
      valid = false;
    };
  }, [project, draftKey]);
  function go(id: string) {
    setTarget(undefined);
    select(id);
    setPage(0);
  }
  function commit(
    next: ChipProject,
    action: "undo" | "redo" | "edit" = "edit",
  ) {
    history.record(project, action);
    if (incoming || (action !== "edit" && next.views !== project.views))
      setTarget(undefined);
    setProject(next);
    onChange?.(next);
    setIssues(undefined);
    setStatus("");
    setIncoming(undefined);
  }
  function dispatch(command: EditCommand) {
    try {
      const next = editProject(project, [command]);
      commit(next);
      return next;
    } catch (e) {
      setStatus(message(e));
    }
  }
  function change(changes: FigureUpdate) {
    dispatch({ op: "update_figure", id: figure.id, ...changes });
  }
  function format(
    changes: Partial<Pick<ChipDocument, "language" | "theme" | "widthMm">>,
  ) {
    dispatch({ op: "update_document", ...changes });
  }
  function selectTarget(item?: Target) {
    if (item?.kind === "register") {
      const detail = project.views.find(
        (v) => v.kind === "register-fields" && v.targetId === item.registerId,
      );
      const f = doc.figures.find((f) => f.viewId === detail?.id);
      if (f) go(f.id);
      return;
    }
    setTarget(item);
    setStatus("");
  }
  function restore(action: "undo" | "redo") {
    const next = history.peek(action);
    if (next) commit(next, action);
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        busy ||
        incoming ||
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.defaultPrevented ||
        (e.target instanceof Element &&
          e.target.closest("input,textarea,select,[contenteditable]"))
      )
        return;
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      e.preventDefault();
      restore(key === "y" || e.shiftKey ? "redo" : "undo");
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  async function reimport(file: File) {
    setBusy(true);
    try {
      const next = importSvd(await file.text(), {
        peripheralName: project.sources[0].peripheralName,
      }).project;
      mergeSvd(project, next);
      setOptions({});
      setIncoming(next);
      setStatus("");
    } catch (e) {
      setStatus(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    setBusy(true);
    try {
      const zip = await exportDocument(project, png ? rasterize : undefined);
      downloadBlob(
        new Blob([new Uint8Array(zip)], { type: "application/zip" }),
        project.title + ".zip",
      );
    } catch (e) {
      setStatus(message(e));
    } finally {
      setBusy(false);
    }
  }
  const language = doc.language;
  return (
    <section
      className="cc-document"
      aria-label="寄存器插图工作区"
      aria-busy={busy}
    >
      <div className="cc-document__bar">
        <strong>{project.title}</strong>
        <span>{diagram.registers?.length} 个寄存器</span>
        <button
          disabled={busy || !!incoming || !history.canUndo}
          onClick={() => restore("undo")}
        >
          撤销
        </button>
        <button
          disabled={busy || !!incoming || !history.canRedo}
          onClick={() => restore("redo")}
        >
          重做
        </button>
        {project.sources.length > 0 && (
          <button disabled={busy} onClick={() => input.current?.click()}>
            重新导入 SVD
          </button>
        )}
        <input
          hidden
          type="file"
          aria-label="选择新版 SVD"
          accept=".xml,.svd"
          ref={input}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void reimport(file);
          }}
        />
        <button onClick={() => setIssues(documentWarnings(project))}>
          校验
        </button>
        <button
          onClick={() =>
            downloadBlob(
              new Blob([JSON.stringify(project)], { type: "application/json" }),
              project.title + ".chipcanvas.json",
            )
          }
        >
          导出项目
        </button>
        <label>
          <input
            type="checkbox"
            checked={png}
            onChange={(e) => setPng(e.target.checked)}
          />
          含 PNG
        </label>
        <button
          className="cc-document__primary"
          disabled={busy}
          onClick={() => void archive()}
        >
          导出整套 ZIP
        </button>
      </div>
      {status && <p role="alert">{status}</p>}
      {issues && (
        <details open>
          <summary>校验提示 · {issues.length}</summary>
          {issues.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </details>
      )}
      {merge && (
        <MergePanel
          merge={merge}
          options={options}
          setOptions={setOptions}
          commit={commit}
          cancel={() => setIncoming(undefined)}
          setStatus={setStatus}
        />
      )}
      {!issues && project.sources[0]?.warnings.length > 0 && (
        <details>
          <summary>导入提示 · {project.sources[0].warnings.length}</summary>
          {project.sources[0].warnings.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </details>
      )}
      <div className="cc-document__grid" inert={busy || !!merge}>
        <aside>
          <h3>插图索引 · {doc.figures.length}</h3>
          <input
            aria-label="筛选插图"
            placeholder="搜索外设、寄存器…"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              setLimit(100);
            }}
          />
          <nav aria-label="插图索引">
            {matches.slice(0, limit).map((f) => (
              <button
                key={f.id}
                aria-current={f.id === figure.id}
                onClick={() => go(f.id)}
              >
                <small>{f.number}</small>
                {f.name}
              </button>
            ))}
            {limit < matches.length && (
              <button onClick={() => setLimit((n) => n + 100)}>显示更多</button>
            )}
          </nav>
        </aside>
        <div className="cc-document__canvas">
          <div className="cc-document__tools">
            <span>
              {view.kind} · {doc.widthMm} mm
            </span>
            <button
              onClick={() =>
                downloadBlob(
                  new Blob([sceneSvg(sheet).markup], { type: "image/svg+xml" }),
                  entry.anchor + "-" + (currentPage + 1) + ".svg",
                )
              }
            >
              本页 SVG
            </button>
            {pages.length > 1 && (
              <>
                <button
                  disabled={!currentPage}
                  onClick={() => {
                    setTarget(undefined);
                    setPage(currentPage - 1);
                  }}
                >
                  上一页
                </button>
                {currentPage + 1} / {pages.length}
                <button
                  disabled={currentPage === pages.length - 1}
                  onClick={() => {
                    setTarget(undefined);
                    setPage(currentPage + 1);
                  }}
                >
                  下一页
                </button>
              </>
            )}
          </div>
          <div
            className="cc-document__paper"
            style={{ maxWidth: doc.widthMm * 4.2 }}
          >
            <DrawingCanvas
              key={JSON.stringify([figure.id, currentPage])}
              scene={sheet}
              selected={target}
              onSelect={selectTarget}
              onResize={(item, edge, delta) => {
                const field = register?.bits.find(
                  (b) => !b.reserved && (b.id ?? b.name) === item.fieldId,
                );
                if (field)
                  dispatch({
                    op: "update_field",
                    id: item.registerId,
                    fieldId: item.fieldId,
                    [edge]: (edge === "msb" ? field.from : field.to) + delta,
                  });
              }}
            />
          </div>
          <p className="cc-document__hint">
            {register
              ? "选中位域后可拖动左右边界"
              : view.kind === "memory-map"
                ? "点击地址区间编辑名称"
                : "点击寄存器查看位域"}{" "}
            · 滚轮缩放 · 双击复位
          </p>
          {warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
        <aside>
          <ObjectInspector
            diagram={diagram}
            target={target}
            dispatch={dispatch}
          />
          <h3>图形设置</h3>
          <div className="cc-document__pair">
            <select
              aria-label="图注语言"
              value={language}
              onChange={(e) =>
                format({ language: e.target.value as "zh" | "en" })
              }
            >
              <option value="zh">中文</option>
              <option value="en">English</option>
            </select>
            <select
              aria-label="印刷主题"
              value={doc.theme}
              onChange={(e) =>
                format({ theme: e.target.value as "mono" | "color" })
              }
            >
              <option value="mono">黑白</option>
              <option value="color">彩色</option>
            </select>
          </div>
          <label>
            栏宽（mm）
            <input
              key={doc.widthMm}
              type="number"
              min={71}
              max={529}
              list="cc-widths"
              defaultValue={doc.widthMm}
              onBlur={(e) => {
                if (
                  e.target.valueAsNumber >= 71 &&
                  e.target.valueAsNumber <= 529
                )
                  format({ widthMm: e.target.valueAsNumber });
                else e.target.value = String(doc.widthMm);
              }}
            />
          </label>
          <datalist id="cc-widths">
            <option value={85} />
            <option value={170} />
          </datalist>
          <label>
            <input
              type="checkbox"
              checked={!!view.showKey}
              onChange={(e) => change({ view: { showKey: e.target.checked } })}
            />
            显示访问图例
          </label>
          {view.kind === "memory-map" && (
            <>
              {(diagram.regions ?? [])
                .filter((r) => r.origin === "manual")
                .map((r) => (
                  <p key={r.id}>
                    {r.label}{" "}
                    <button
                      onClick={() =>
                        dispatch({ op: "remove_region", id: r.id })
                      }
                    >
                      移除区间
                    </button>
                  </p>
                ))}
              <label>
                <input
                  type="checkbox"
                  checked={view.scale === "proportional"}
                  onChange={(e) =>
                    change({
                      view: {
                        scale: e.target.checked ? "proportional" : "compact",
                      },
                    })
                  }
                />
                按容量比例显示
              </label>
              <details>
                <summary>补充地址区间</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    try {
                      const label = String(data.get("name")).trim();
                      if (
                        !["start", "end"].every((k) =>
                          /^(0x[0-9a-f]+|[0-9]+)$/i.test(
                            String(data.get(k)).trim(),
                          ),
                        )
                      )
                        throw new Error("请填写十六进制或十进制地址");
                      const start = BigInt(String(data.get("start"))),
                        end = BigInt(String(data.get("end")));
                      if (!label || start < 0n || end < start)
                        throw new Error("地址区间无效");
                      const next = dispatch({
                        op: "add_region",
                        id:
                          "manual-" +
                          crypto.getRandomValues(new Uint32Array(4)).join("-"),
                        label,
                        start: hex(start, 8),
                        end: hex(end, 8),
                      });
                      if (!next) return;
                      setIssues(regionWarnings(next.diagram.regions ?? []));
                      e.currentTarget.reset();
                    } catch (error) {
                      setStatus(message(error));
                    }
                  }}
                >
                  <input name="name" placeholder="SRAM" required />
                  <input name="start" placeholder="起始地址" required />
                  <input name="end" placeholder="结束地址（含）" required />
                  <button>添加区间</button>
                </form>
              </details>
            </>
          )}
          {register && (
            <>
              <label>
                每行位数
                <select
                  value={view.bitsPerRow ?? ""}
                  onChange={(e) =>
                    change({
                      view: {
                        bitsPerRow: (Number(e.target.value) || undefined) as
                          | 8
                          | 16
                          | 32
                          | undefined,
                      },
                    })
                  }
                >
                  <option value="">自动</option>
                  {[8, 16, 32].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                寄存器说明
                <textarea
                  value={register.description ?? ""}
                  onChange={(e) =>
                    dispatch({
                      op: "update_register",
                      id: register.id,
                      description: e.target.value,
                    })
                  }
                />
              </label>
            </>
          )}
          {view.kind === "register-map" && (
            <label>
              跳转到位域图
              <select value="" onChange={(e) => go(e.target.value)}>
                <option disabled value="">
                  选择寄存器
                </option>
                {project.views
                  .filter(
                    (v) =>
                      v.kind === "register-fields" &&
                      v.targetId?.startsWith(view.targetId + "."),
                  )
                  .map((v) => (
                    <option
                      key={v.id}
                      value={doc.figures.find((f) => f.viewId === v.id)?.id}
                    >
                      {v.targetId}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <h3>图注设置 · {entry.number}</h3>
          <label>
            标题
            <input
              value={figure.title[language]}
              onChange={(e) =>
                change({ title: { [language]: e.target.value } })
              }
            />
          </label>
          <label>
            图注
            <textarea
              value={figure.caption[language]}
              onChange={(e) =>
                change({ caption: { [language]: e.target.value } })
              }
            />
          </label>
          <div className="cc-document__pair">
            <label>
              章节
              <input
                type="number"
                min={1}
                value={figure.chapter}
                onChange={(e) => {
                  if (
                    Number.isSafeInteger(e.target.valueAsNumber) &&
                    e.target.valueAsNumber > 0
                  )
                    change({ chapter: e.target.valueAsNumber });
                }}
              />
            </label>
            <button
              disabled={!index}
              onClick={() => change({ index: index - 1 })}
            >
              上移
            </button>
            <button
              disabled={index === doc.figures.length - 1}
              onClick={() => change({ index: index + 1 })}
            >
              下移
            </button>
          </div>
        </aside>
      </div>
      <footer>
        <span>{saved}</span> <span>{entry.anchor}</span>
      </footer>
    </section>
  );
}
