import { McpPage } from "./pages/mcp";
import { HomePage } from "./pages/home";
import { IconsPage } from "./pages/icons";
import { lazy, Suspense, StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@chipcanvas/react/style.css";
import { ApiPage } from "./pages/api";
import { GalleryPage } from "./pages/gallery";
import { StartPage } from "./pages/start";
import { EditorPage } from "./pages/editor";
import "./docs.css";

const PpaPage = lazy(() => import("./pages/ppa"));

const routes = [
  { id: "start", label: "快速开始" },
  { id: "api", label: "API 参考" },
  { id: "gallery", label: "Gallery" },
  { id: "icons", label: "图标库" },
  { id: "editor", label: "编辑器" },
  { id: "ppa", label: "PPA 分析" },
  { id: "mcp", label: "MCP" },
];

function currentRoute() {
  const hash = window.location.hash.replace("#/", "");
  if (hash === "ppa/explore" || hash.startsWith("gallery/")) return hash;
  return routes.some((route) => route.id === hash) ? hash : "home";
}

function App() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    const label = routes.find((item) => item.id === route.split("/")[0])?.label;
    document.title = (label ?? "芯片设计可视化") + " · ChipCanvas";
    window.scrollTo(0, 0);
  }, [route]);
  return (
    <div className="shell">
      <header className="shell__header">
        <a className="shell__brand" href="#/">
          <img src="./chip.svg" alt="" width={26} height={26} />
          ChipCanvas
        </a>
        <nav className="shell__nav" aria-label="文档导航">
          {routes.map((item) => (
            <a
              key={item.id}
              href={`#/${item.id}`}
              className={item.id === route.split("/")[0] ? "active" : ""}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <a
          className="shell__repo"
          href="https://github.com/fengchuimailang/ChipCanvas"
        >
          GitHub
        </a>
      </header>
      <main className="shell__main">
        {route === "home" && <HomePage />}
        {route === "start" && <StartPage />}
        {route === "mcp" && <McpPage />}
        {route === "api" && <ApiPage />}
        {route.split("/")[0] === "gallery" && (
          <GalleryPage key={route} sampleId={route.split("/")[1]} />
        )}
        {route === "icons" && <IconsPage />}
        {route === "editor" && <EditorPage />}
        {(route === "ppa" || route === "ppa/explore") && (
          <Suspense fallback={<p>正在加载 PPA 分析…</p>}>
            <PpaPage exploring={route === "ppa/explore"} />
          </Suspense>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
