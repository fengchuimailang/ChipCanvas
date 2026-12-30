import { McpPage } from "./pages/mcp";
import { HomePage } from "./pages/home";
import { IconsPage } from "./pages/icons";
import { lazy, Suspense, StrictMode, useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@chipcanvas/react/style.css";
import { ApiPage } from "./pages/api";
import { catalog } from "./samples/catalog";
import { GalleryPage } from "./pages/gallery";
import { StartPage } from "./pages/start";
import { EditorPage } from "../../studio/src/editor";
import "./docs.css";
import { SiteIcon } from "./site-icon";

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
  if (
    hash === "ppa/explore" ||
    hash.startsWith("gallery/") ||
    hash.startsWith("editor/gallery/")
  )
    return hash;
  return routes.some((route) => route.id === hash) ? hash : "home";
}

function App() {
  const [route, setRoute] = useState(currentRoute);
  const editingExample = route.startsWith("editor/gallery/");
  const gallery = route.split("/")[0] === "gallery" || editingExample;
  const sampleId = gallery
    ? route.split("/")[editingExample ? 2 : 1]
    : undefined;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [menuOpen]);
  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    const label = routes.find((item) => item.id === route.split("/")[0])?.label;
    const name = catalog.find((s) => s.id === sampleId)?.name;
    document.title =
      (name ? name + " · " : "") +
      (label ?? "芯片设计可视化") +
      " · ChipCanvas";
    window.scrollTo(0, 0);
  }, [route, sampleId]);
  return (
    <div className="shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        跳到主要内容
      </a>
      <header className="shell__header">
        <a className="shell__brand" href="#/">
          <img src="./chip.svg" alt="" width={26} height={26} />
          ChipCanvas
        </a>
        <a
          className="shell__release"
          href="https://github.com/fengchuimailang/ChipCanvas/releases/tag/v1.4.0"
        >
          v1.4.0
        </a>
        <nav
          className={"shell__nav" + (menuOpen ? " shell__nav--open" : "")}
          id="site-navigation"
          aria-label="文档导航"
        >
          {routes.map((item) => (
            <a
              key={item.id}
              href={`#/${item.id}`}
              className={item.id === route.split("/")[0] ? "active" : ""}
              aria-current={
                item.id === route.split("/")[0] ? "page" : undefined
              }
              onClick={() => {
                setMenuOpen(false);
                if (menuOpen)
                  document
                    .getElementById("main-content")
                    ?.focus({ preventScroll: true });
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <a
          className="shell__repo"
          href="https://github.com/fengchuimailang/ChipCanvas"
        >
          GitHub <SiteIcon name="external" />
        </a>
        <button
          className="shell__menu"
          ref={menuButton}
          type="button"
          aria-expanded={menuOpen}
          aria-controls="site-navigation"
          aria-label={menuOpen ? "收起导航" : "展开导航"}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <SiteIcon name={menuOpen ? "close" : "menu"} />
        </button>
      </header>
      <main className="shell__main" id="main-content" tabIndex={-1}>
        {route === "home" && <HomePage />}
        {route === "start" && <StartPage />}
        {route === "mcp" && <McpPage />}
        {route === "api" && <ApiPage />}
        {gallery && (
          <GalleryPage sampleId={sampleId} editing={editingExample} />
        )}
        {route === "icons" && <IconsPage />}
        {route === "editor" && <EditorPage />}
        {(route === "ppa" || route === "ppa/explore") && (
          <Suspense fallback={<p>正在加载 PPA 分析…</p>}>
            <PpaPage exploring={route === "ppa/explore"} />
          </Suspense>
        )}
      </main>
      <footer className="shell__footer">
        <span>
          ChipCanvas <span>·</span> MIT 开源
        </span>
        <a href="https://github.com/fengchuimailang/ChipCanvas/releases/tag/v1.4.0">
          v1.4.0 <SiteIcon name="external" />
        </a>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
