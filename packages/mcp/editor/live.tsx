import {
  PpaDashboard,
  PpaExplorer,
  type PpaExplorerProps,
} from "@chipcanvas/react";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ChipCanvas,
  DiagramEditor,
  type EditorProject,
} from "@chipcanvas/react";
import { projectChanges } from "@chipcanvas/core";
import "@chipcanvas/react/style.css";
import "./live.css";

type Snapshot = {
  project: EditorProject;
  revision: number;
  designId: string;
  canUndo: boolean;
  canRedo: boolean;
};
const authorization = "Bearer " + location.hash.slice(1);

async function exchange(
  path: string,
  body?: unknown,
): Promise<Snapshot | undefined> {
  const result = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: { authorization, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!result.ok) throw new Error((await result.text()) || "会话不可用");
  return result.status === 204 ? undefined : await result.json();
}

function ChangeList({ from, to }: { from: EditorProject; to: EditorProject }) {
  const changes = projectChanges(from, to);
  const before = new Map(from.diagram.components.map((c) => [c.id, c.label]));
  return (
    <div className="changes">
      {(["components", "nets", "placements"] as const).map((key, i) => {
        const c = changes[key];
        return (
          c.added.length + c.removed.length + c.updated.length > 0 && (
            <p key={key}>
              <b>{["组件", "连线", "布局"][i]}</b>
              {c.added.length > 0 && " · 新增 " + c.added.join("、")}
              {c.removed.length > 0 && " · 删除 " + c.removed.join("、")}
              {c.updated.length > 0 && " · 修改 " + c.updated.join("、")}
            </p>
          )
        );
      })}
      {to.diagram.components.map(
        (c) =>
          before.has(c.id) &&
          before.get(c.id) !== c.label && (
            <p key={c.id}>
              {c.id} · {before.get(c.id)} → {c.label}
            </p>
          ),
      )}
      {changes.attributesChanged && <p>图纸属性已变化</p>}
      {changes.viewChanged && <p>视图已变化</p>}
    </div>
  );
}

function LiveEditor() {
  const [base, setBase] = useState<Snapshot>();
  const [remote, setRemote] = useState<Snapshot>();
  const [working, setWorking] = useState<EditorProject>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const current = useRef(0);
  const dirty = !!(
    working &&
    base &&
    JSON.stringify(working) !== JSON.stringify(base.project)
  );
  function accept(next: Snapshot) {
    current.current = next.revision;
    setBase(next);
    setWorking(next.project);
    setRemote(undefined);
    setError("");
    setConfirm(false);
  }
  useEffect(() => {
    let disposed = false;
    let timer: number;
    async function poll() {
      try {
        const response = await exchange("/project?since=" + current.current);
        if (disposed) return;
        if (response && response.revision > current.current) {
          if (current.current === 0) accept(response);
          else {
            current.current = response.revision;
            setRemote(response);
            setConfirm(false);
          }
        }
        setError((prev) => (prev.startsWith("连接中断") ? "" : prev));
      } catch (err) {
        if (!disposed)
          setError(
            err instanceof TypeError
              ? "连接中断，保留当前画布。请检查 MCP 进程或导出文件。"
              : String(err),
          );
      } finally {
        if (!disposed) timer = window.setTimeout(poll, 1500);
      }
    }
    void poll();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function send(action?: "undo" | "redo") {
    if (!base || busy) return;
    setBusy(true);
    try {
      const next = await exchange("/project", {
        revision: base.revision,
        ...(action ? { action } : { project: working }),
      });
      if (next && next.revision >= current.current) accept(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "同步失败");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <header>
        <b>ChipCanvas</b>
        <span>Agent 工作台</span>
        {base && <small>本机连接 · 版本 {base.revision}</small>}
      </header>
      {error && <p role="alert">{error}</p>}
      {base && working ? (
        <>
          <section className="sync">
            <div>
              <strong>
                {remote
                  ? "Agent 已提交新版本"
                  : dirty
                    ? "浏览器中有未同步修改"
                    : "与 Agent 已同步"}
              </strong>
              {remote ? (
                <ChangeList from={working} to={remote.project} />
              ) : dirty ? (
                <ChangeList from={base.project} to={working} />
              ) : (
                <p>
                  编辑后点击“同步到
                  Agent”。链接仅供本机使用，请在结束会话前导出文件。
                </p>
              )}
            </div>
            {remote ? (
              <div>
                {dirty && <p>本地修改将被替换，请先导出需要保留的图纸。</p>}
                <button
                  className="primary"
                  onClick={() =>
                    dirty && !confirm ? setConfirm(true) : accept(remote)
                  }
                >
                  {confirm ? "确认替换本地修改" : "载入版本 " + remote.revision}
                </button>
                {confirm && (
                  <button onClick={() => setConfirm(false)}>取消</button>
                )}
              </div>
            ) : (
              <div>
                <button
                  onClick={() => send("undo")}
                  disabled={busy || dirty || !base.canUndo}
                >
                  撤销同步
                </button>
                <button
                  onClick={() => send("redo")}
                  disabled={busy || dirty || !base.canRedo}
                >
                  重做同步
                </button>
                <button
                  className="primary"
                  disabled={!dirty || busy}
                  onClick={() => send()}
                >
                  同步到 Agent
                </button>
              </div>
            )}
          </section>
          {remote && (
            <details className="incoming">
              <summary>预览 Agent 图纸</summary>
              <ChipCanvas
                diagram={remote.project.diagram}
                view={remote.project.view}
              />
            </details>
          )}
          <div inert={busy}>
            <DiagramEditor
              key={base.revision}
              storageKey={"chipcanvas:agent:" + base.designId}
              diagram={working.diagram}
              view={working.view}
              onDiagramChange={(diagram) =>
                setWorking((p) => p && { ...p, diagram })
              }
              onViewChange={(view) => setWorking((p) => p && { ...p, view })}
            />
          </div>
        </>
      ) : (
        !error && <p>正在连接本机 MCP…</p>
      )}
    </main>
  );
}
function LivePpa() {
  const [props, setProps] = useState<PpaExplorerProps>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState<string>();
  useEffect(() => {
    fetch("/report", { headers: { authorization } })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        setProps(await res.json());
      })
      .catch((e) => setError(String(e)));
  }, []);
  return (
    <main>
      <header>
        <b>ChipCanvas</b>
        <span>Agent · PPA 设计空间</span>
        <small>仅限本机</small>
      </header>
      {error && <p role="alert">{error}</p>}
      {props && (
        <>
          <div hidden={!!version}>
            <PpaExplorer {...props} onInspect={(r) => setVersion(r.version)} />
          </div>
          {version && (
            <>
              <section className="sync">
                <button onClick={() => setVersion(undefined)}>
                  ← 返回设计空间
                </button>
              </section>
              <PpaDashboard report={props.report} defaultVersion={version} />
            </>
          )}
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  location.pathname === "/ppa" ? <LivePpa /> : <LiveEditor />,
);
