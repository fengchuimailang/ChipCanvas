import { Choices } from "./gallery-choices";
import { lazy, Suspense, useState, useEffect, useRef, memo } from "react";
import { ChipCanvas } from "@chipcanvas/react";
import { CodeBlock } from "../code-block";
import { SiteIcon } from "../site-icon";
import {
  catalog,
  categories,
  groupExamples,
  scenarios,
  matches,
  type Example,
} from "../samples/catalog";
import "./gallery.css";

const GalleryEditor = lazy(() => import("./gallery-editor"));

const Thumbnail = memo(function Thumbnail({ sample }: { sample: Example }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "300px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="gallery__thumb" inert aria-hidden="true" ref={ref}>
      {visible && (
        <ChipCanvas
          showToolbar={false}
          diagram={sample.diagram}
          view={sample.view}
        />
      )}
    </div>
  );
});

function Detail({ sample, items }: { sample: Example; items: Example[] }) {
  const [source, toggle] = useState(false);
  const index = items.indexOf(sample);
  const link = (delta: number) =>
    items[(index + delta + items.length) % items.length].id;
  return (
    <article className="gallery gallery--detail">
      <nav className="gallery__pager" aria-label="示例导航">
        <a href="#/gallery">
          <SiteIcon name="back" />
          返回 Gallery
        </a>
        {items.length > 1 && (
          <div>
            <a href={"#/gallery/" + link(-1)} aria-label="上一个示例">
              <SiteIcon name="left" />
            </a>
            <span>
              {index + 1} / {items.length}
            </span>
            <a href={"#/gallery/" + link(1)} aria-label="下一个示例">
              <SiteIcon name="right" />
            </a>
          </div>
        )}
      </nav>
      <div className="gallery__context">
        <span>
          {sample.typeName} · {sample.label}
        </span>
        <Choices sample={sample} />
      </div>
      <header className="gallery__header">
        <h2>{sample.name}</h2>
        <div className="gallery__actions">
          <button
            type="button"
            aria-expanded={source}
            onClick={() => toggle(!source)}
          >
            <SiteIcon name="code" />
            {source ? "收起源码" : "查看源码"}
          </button>
          <a href={"#/editor/gallery/" + sample.id}>
            <SiteIcon name="edit" />
            在编辑器中打开
          </a>
        </div>
      </header>
      <p className="gallery__description">{sample.description}</p>
      {source && <CodeBlock code={sample.source} />}
      <ChipCanvas diagram={sample.diagram} view={sample.view} />
    </article>
  );
}

export function GalleryPage({
  sampleId,
  editing,
}: {
  sampleId?: string;
  editing: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("全部");
  const [scenario, setScenario] = useState("");
  const previous = useRef<string | undefined>(undefined);
  const sample = catalog.find((s) => s.id === sampleId);
  const found = catalog.filter(
    (s) => matches(s, query) && (!scenario || s.tags.includes(scenario)),
  );
  const filtered = found.filter(
    (s) => category === "全部" || s.category === category,
  );
  const cards = groupExamples(filtered);
  const count = (group: string) =>
    new Set(
      found
        .filter((s) => group === "全部" || s.category === group)
        .map((s) => s.kind),
    ).size;
  useEffect(() => {
    const id = previous.current;
    previous.current = sample?.kind;
    if (!sample && id) {
      const frame = requestAnimationFrame(() => {
        const link = document.querySelector<HTMLElement>(
          '[data-diagram-kind="' + id + '"]',
        );
        link?.focus({ preventScroll: true });
        link?.scrollIntoView({ block: "nearest" });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [sample, editing]);
  if (editing && sample)
    return (
      <Suspense fallback={<p>正在打开示例…</p>}>
        <GalleryEditor key={sample.id} sample={sample} />
      </Suspense>
    );
  if (sample)
    return (
      <Detail
        key={sample.id}
        sample={sample}
        items={filtered.includes(sample) ? filtered : catalog}
      />
    );
  return (
    <article className="gallery">
      <header className="gallery__top">
        <h1>
          Gallery{" "}
          <span aria-live="polite">
            {cards.length} 个图种 · {filtered.length} 个示例
          </span>
        </h1>
        <div className="gallery__tools">
          <select
            aria-label="按应用场景筛选"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
          >
            <option value="">全部应用场景</option>
            {scenarios.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
          <label className="gallery__search">
            <SiteIcon name="search" />
            <input
              type="search"
              placeholder="搜索图名、芯片或图种"
              aria-label="搜索示例"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
      </header>
      {sampleId && <p role="status">未找到该示例，请在下方选择其他图形。</p>}
      <div className="gallery__filters" role="group" aria-label="按图种筛选">
        {categories.map((group) => (
          <button
            key={group}
            aria-pressed={category === group}
            onClick={() => setCategory(group)}
          >
            {group}
            <span>{count(group)}</span>
          </button>
        ))}
      </div>
      <select
        className="gallery__select"
        aria-label="按图种筛选"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      >
        {categories.map((group) => (
          <option value={group} key={group}>
            {group}（{count(group)}）
          </option>
        ))}
      </select>
      <div className="gallery__list">
        {cards.map(({ cover: item, type, entries, templates }) => (
          <div className="gallery__item" key={item.id}>
            <Thumbnail sample={item} />
            <a
              className="gallery__caption"
              data-diagram-kind={type.kind}
              data-sample-id={item.id}
              href={"#/gallery/" + item.id}
            >
              <div>
                <strong>
                  {type.name}
                  {entries.length > 1 && (
                    <small>
                      {templates.length > 1
                        ? templates.length + " 个模板"
                        : entries.length + " 个变体"}
                    </small>
                  )}
                </strong>
                <span title={entries.map((e) => e.name).join(" · ")}>
                  {entries.length === 1
                    ? item.name
                    : entries
                        .slice(0, 3)
                        .map((e) => e.name)
                        .join(" · ") + (entries.length > 3 ? " 等" : "")}
                </span>
              </div>
              <SiteIcon name="arrow" />
            </a>
          </div>
        ))}
      </div>
      {!filtered.length && (
        <div className="gallery__empty">
          <p>没有符合条件的示例</p>
          <button
            onClick={() => {
              setQuery("");
              setScenario("");
              setCategory("全部");
            }}
          >
            清除筛选
          </button>
        </div>
      )}
    </article>
  );
}
