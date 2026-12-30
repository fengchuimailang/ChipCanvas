import { diagramCatalog, resolveVariant } from "@chipcanvas/diagrams";
import type { Scene } from "./projects";
import { useEffect, useRef, useState } from "react";
import sampleSvd from "../../../examples/svd/atlas.svd?raw";
import {
  DiagramEditor,
  ProjectEditor,
  openDocument,
  documentDraft,
  type ChipProject,
} from "@chipcanvas/react";
import {
  projectKey,
  loadWorkspace,
  loadLibrary,
  storeLibrary,
  createDocument,
  type Template,
  type Library,
  type Project,
} from "./projects";
import "./editor.css";

const titles = {
  create: "新建项目",
  copy: "复制项目",
  rename: "重命名项目",
  remove: "删除项目",
};
type Action = keyof typeof titles;

function ProjectDialog({
  action,
  current,
  close,
  submit,
}: {
  action: Action;
  current: Project;
  close: () => void;
  submit: (name: string, template: Template) => string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(
    action === "create"
      ? ""
      : current.name + (action === "copy" ? " 副本" : ""),
  );
  const [template, setTemplate] = useState<Template>("blank");
  const [kind, setKind] = useState("");
  const picked = template === "blank" ? undefined : resolveVariant(template);
  const choices = diagramCatalog.flatMap((d) =>
    kind && d.kind !== kind ? [] : d.templates,
  );
  const variants = choices.find((t) => t.id === picked?.template)?.variants;
  const [error, setError] = useState("");
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="project-dialog"
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(submit(name.trim(), template));
        }}
      >
        <h2 id="dialog-title">{titles[action]}</h2>
        {action === "remove" ? (
          <p>
            即将删除“{current.name}
            ”的本地存档和自动草稿。此操作无法撤销，请先导出需要保留的文件。
          </p>
        ) : (
          <label>
            项目名称
            <input
              autoFocus
              value={name}
              maxLength={60}
              required
              placeholder="输入项目名称"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        {action === "create" && (
          <fieldset>
            <legend>选择模板</legend>
            <select
              aria-label="按图种选择模板"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setTemplate(
                  diagramCatalog.find((d) => d.kind === e.target.value)
                    ?.templates[0].variants[0].id ?? "blank",
                );
              }}
            >
              <option value="">全部图种</option>
              {diagramCatalog.map((d) => (
                <option key={d.kind} value={d.kind}>
                  {d.name}（{d.templates.length}）
                </option>
              ))}
            </select>
            <div>
              {!kind && (
                <label data-active={template === "blank"}>
                  <input
                    name="template"
                    type="radio"
                    value="blank"
                    checked={template === "blank"}
                    onChange={() => setTemplate("blank")}
                  />
                  <span>
                    空白画布<small>从第一个组件开始</small>
                  </span>
                </label>
              )}
              {choices.map((t) => (
                <label key={t.id} data-active={picked?.template === t.id}>
                  <input
                    name="template"
                    type="radio"
                    value={t.id}
                    checked={picked?.template === t.id}
                    onChange={() => setTemplate(t.variants[0].id)}
                  />
                  <span>
                    {t.name}
                    <small>
                      {t.variants.length === 1
                        ? t.variants[0].hint
                        : t.variants.map((v) => v.name).join(" · ")}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            {variants && variants.length > 1 && (
              <label className="project-variant">
                模板变体
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value as Template)}
                >
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </fieldset>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close}>
            取消
          </button>
          <button
            className={action === "remove" ? "danger" : "primary"}
            type="submit"
          >
            {action === "remove"
              ? "确认删除"
              : action === "create"
                ? "创建项目"
                : "确定"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export function EditorPage() {
  const [svd, setSvd] = useState<ChipProject>();
  const svdInput = useRef<HTMLInputElement>(null);
  const [start] = useState(loadWorkspace);
  const [library, setLibrary] = useState(start.library);
  const [error, setError] = useState(start.error);
  const [action, setAction] = useState<Action>();
  const current = library.projects.find((p) => p.id === library.active)!;
  const [document, setDocument] = useState<Scene>(() =>
    createDocument(current),
  );
  function update(next: Library, initial?: Scene) {
    // Reject outdated project lists when another tab created or removed a project.
    if (
      JSON.stringify(loadLibrary().projects) !==
      JSON.stringify(library.projects)
    )
      throw new Error("项目列表已在其他页面更新，请导出当前项目后刷新。");
    storeLibrary(next, initial);
    setLibrary(next);
    setError("");
    if (next.active !== library.active)
      setDocument(
        initial ??
          createDocument(next.projects.find((p) => p.id === next.active)!),
      );
  }
  function message(e: unknown) {
    return e instanceof Error && !(e instanceof DOMException)
      ? e.message
      : "无法写入本地存储，请检查可用空间或导出文件。";
  }
  function submit(name: string, template: Template) {
    const { projects } = library;
    if (action !== "remove") {
      if (!name) return "请输入项目名称";
      if (
        projects.some(
          (p) => p.name === name && !(action === "rename" && p === current),
        )
      )
        return "此项目名称已存在";
    }
    try {
      if (action === "remove") {
        const rest = projects.filter((p) => p !== current);
        if (!rest.length) return "请先新建另一个项目";
        update({ projects: rest, active: rest[0].id });
        const key = projectKey(current.id);
        localStorage.removeItem(key);
        localStorage.removeItem(key + ":draft");
      } else if (action === "rename") {
        update({
          ...library,
          projects: projects.map((p) => (p === current ? { ...p, name } : p)),
        });
        setDocument({
          ...document,
          diagram: { ...document.diagram, title: name },
        });
      } else {
        const project = {
          id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
          name,
          template: action === "copy" ? current.template : template,
        };
        const source: Scene =
          action === "copy"
            ? { ...document, diagram: { ...document.diagram, title: name } }
            : createDocument(project);
        if (source.sheet)
          source.sheet = {
            ...source.sheet,
            id: project.id,
            diagram: source.diagram,
          };
        update(
          { projects: [project, ...projects], active: project.id },
          source,
        );
      }
      setAction(undefined);
      return "";
    } catch (e) {
      return message(e);
    }
  }

  async function open(file?: File) {
    try {
      const project = file
        ? await openDocument(file)
        : await documentDraft("docs");
      if (!project) throw new Error("尚无寄存器插图草稿");
      setError("");
      setSvd(project);
    } catch (e) {
      setError(message(e));
    }
  }
  if (svd)
    return (
      <article className="workspace">
        <header>
          <h1>寄存器插图</h1>
          <button onClick={() => setSvd(undefined)}>返回项目</button>
        </header>
        <ProjectEditor project={svd} draftKey="docs" />
      </article>
    );
  return (
    <article className="workspace">
      <header>
        <h1>编辑器</h1>
        <select
          aria-label="当前项目"
          value={current.id}
          onChange={(e) => {
            try {
              update({ ...library, active: e.target.value });
            } catch (err) {
              setError(message(err));
            }
          }}
        >
          {library.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <div>
          <input
            type="file"
            aria-label="打开寄存器插图"
            hidden
            ref={svdInput}
            accept=".svd,.xml,.json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void open(file);
            }}
          />
          <button onClick={() => void open(new File([sampleSvd], "atlas.svd"))}>
            SVD 示例
          </button>
          <button onClick={() => svdInput.current?.click()}>
            打开 SVD / 插图项目
          </button>
          <button onClick={() => void open()}>恢复插图草稿</button>
          <button onClick={() => setAction("rename")}>重命名</button>
          <button onClick={() => setAction("copy")}>复制</button>
          <button
            disabled={library.projects.length === 1}
            title={
              library.projects.length === 1
                ? "请至少保留一个项目"
                : "删除当前项目"
            }
            onClick={() => setAction("remove")}
          >
            删除
          </button>
          <button className="primary" onClick={() => setAction("create")}>
            ＋ 新建项目
          </button>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {action && (
        <ProjectDialog
          action={action}
          current={current}
          close={() => setAction(undefined)}
          submit={submit}
        />
      )}
      {document.sheet ? (
        <ProjectEditor
          project={document.sheet}
          onChange={(sheet) => {
            setDocument({
              sheet,
              diagram: sheet.diagram,
              view: sheet.views[0],
            });
            try {
              localStorage.setItem(
                projectKey(current.id),
                JSON.stringify(sheet),
              );
              setError("");
            } catch (err) {
              setError(message(err));
            }
          }}
        />
      ) : (
        <DiagramEditor
          autoSave
          storageKey={projectKey(current.id)}
          diagram={document.diagram}
          view={document.view}
          onDiagramChange={(diagram) => setDocument((s) => ({ ...s, diagram }))}
          onViewChange={(view) => setDocument((s) => ({ ...s, view }))}
        />
      )}
      <details className="workspace-help">
        <summary>本地存储与编辑快捷键</summary>
        <p>
          草稿保存在当前浏览器，打开项目时自动恢复。“保存本地”会另存一个恢复点，“恢复本地”可回到该版本。导入会替换当前图纸，可立即撤销。跨设备使用请导出项目文件。
        </p>
        <p>
          按 V 选择，按 A 添加组件，按 L 后依次选择起点和终点。按 Ctrl / ⌘ + Z
          撤销，按 Ctrl / ⌘ + Shift + Z 重做。
        </p>
      </details>
    </article>
  );
}
