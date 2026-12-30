import { StrictMode, useState } from "react";
import { ImportFile } from "./ImportFile";
import atlas from "../../../examples/svd/atlas.svd?raw";
import {
  importSvd,
  type ImportResult,
  type SvdResult,
} from "@chipcanvas/importers";
import { createRoot } from "react-dom/client";
import {
  AppearanceStudio,
  DiagramEditor,
  ProjectEditor,
  documentDraft,
} from "@chipcanvas/react";
import "@chipcanvas/react/style.css";
import "./playground.css";
import {examples} from "@chipcanvas/react";
const {diagram:simpleDiagram,view:architectureView}=examples.picosoc;
const {diagram:complexDiagram,view:complexView}=examples.tms570;


function App() {
  const [example, setExample] = useState<
    "complex" | "simple" | "editor" | "import"
  >("complex");
  const [last, setLast] = useState<ImportResult | SvdResult>();
  const [revision, setRevision] = useState(0);
  const imported = example === "import" ? last : undefined;
  const [error, setError] = useState("");
  function load(result: ImportResult | SvdResult) {
    setError("");
    setLast(result);
    setRevision((n) => n + 1);
    setExample("import");
  }
  const isComplex = example === "complex";
  return (
    <main className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">CHIP ARCHITECTURE VIEW</p>
          <h1>ChipCanvas</h1>
        </div>
        <p>在浏览器本地解析 Yosys JSON、CMSIS-SVD 或封装 CSV 文件。</p>
      </header>
      <div className="example-switcher" role="group" aria-label="示例选择">
        <button
          type="button"
          className={isComplex ? "active" : ""}
          onClick={() => setExample("complex")}
        >
          复杂 SoC 架构
        </button>
        <button
          type="button"
          className={example === "simple" ? "active" : ""}
          onClick={() => setExample("simple")}
        >
          PicoSoC 示例
        </button>
        <button
          type="button"
          className={example === "editor" ? "active" : ""}
          onClick={() => setExample("editor")}
        >
          编辑器
        </button>
        {last && (
          <button
            type="button"
            className={imported ? "active" : ""}
            onClick={() => setExample("import")}
          >
            已导入
          </button>
        )}
        <button onClick={() => load(importSvd(atlas))}>SVD 示例</button>
        <button
          onClick={() =>
            void documentDraft("playground").then(
              (project) => {
                if (project)
                  load({
                    project,
                    warnings: project.sources[0]?.warnings ?? [],
                  });
                else setError("尚无插图草稿");
              },
              () => setError("无法读取本地草稿"),
            )
          }
        >
          恢复插图草稿
        </button>
        <ImportFile onImport={load} />
        {error && <span role="alert">{error}</span>}
      </div>
      {imported && !("project" in imported) && imported.warnings.length > 0 && (
        <details>
          <summary>{imported.warnings.length} 条导入提示</summary>
          <pre>{imported.warnings.join("\n")}</pre>
        </details>
      )}
      {imported && "project" in imported ? (
        <ProjectEditor
          key={revision}
          project={imported.project}
          draftKey="playground"
          onChange={(project) =>
            setLast({ project, warnings: project.sources[0]?.warnings ?? [] })
          }
        />
      ) : example === "editor" ? (
        <DiagramEditor
          autoSave
          key={revision}
          diagram={simpleDiagram}
          view={architectureView}
        />
      ) : (
        <AppearanceStudio
          key={example + revision}
          diagram={
            imported?.diagram ?? (isComplex ? complexDiagram : simpleDiagram)
          }
          view={imported?.view ?? (isComplex ? complexView : architectureView)}
        />
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
