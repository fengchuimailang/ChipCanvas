import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { ChipCanvas } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";
import "./playground.css";
import {
  architectureView,
  complexDiagram,
  complexView,
  simpleDiagram,
} from "./diagrams";

function App() {
  const [example, setExample] = useState<"complex" | "simple">("complex");
  const isComplex = example === "complex";
  return (
    <main className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">CHIP ARCHITECTURE VIEW</p>
          <h1>ChipCanvas</h1>
        </div>
        <p>支持层级模块、密集端口、彩色功能域和显式折线路径的微架构框图。</p>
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
          className={!isComplex ? "active" : ""}
          onClick={() => setExample("simple")}
        >
          PicoSoC 示例
        </button>
      </div>
      <ChipCanvas
        diagram={isComplex ? complexDiagram : simpleDiagram}
        view={isComplex ? complexView : architectureView}
      />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
