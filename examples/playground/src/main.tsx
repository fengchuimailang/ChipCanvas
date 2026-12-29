import { StrictMode, useState } from "react";
import { ImportFile } from "./ImportFile";
import type { ImportResult } from "@chipcanvas/importers";
import { createRoot } from "react-dom/client";
import { AppearanceStudio, DiagramEditor } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";
import "./playground.css";
import {
  architectureView,
  complexDiagram,
  complexView,
  simpleDiagram,
} from "./diagrams";

function App() {
  const [example, setExample] = useState<
    "complex" | "simple" | "editor" | "import"
  >("complex");
  const [last, setLast] = useState<ImportResult>();
  const [revision, setRevision] = useState(0);
  const imported = example === "import" ? last : undefined;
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
          编辑器 MVP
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
        <ImportFile
          onImport={(result) => {
            setLast(result);
            setRevision((n) => n + 1);
            setExample("import");
          }}
        />
      </div>
      {imported && imported.warnings.length > 0 && (
        <details>
          <summary>{imported.warnings.length} 条导入提示</summary>
          <pre>{imported.warnings.join("\n")}</pre>
        </details>
      )}
      {example === "editor" ? (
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
