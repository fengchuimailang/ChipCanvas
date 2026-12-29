import { useState } from "react";
import { ChipCanvas } from "@chipcanvas/react";
import { CodeBlock } from "../code-block";
import { samples } from "../samples";

export function GalleryPage({ sampleId }: { sampleId?: string }) {
  const [selectedId, setSelectedId] = useState(sampleId ?? samples[0].id);
  const [showSource, setShowSource] = useState(false);
  const sample = samples.find((item) => item.id === selectedId) ?? samples[0];
  return (
    <article className="doc gallery">
      <h1>Gallery</h1>
      <p>
        共 {samples.length} 个可运行示例。每个示例包含 <code>ChipDiagram</code>{" "}
        数据加可选 <code>ChipView</code>，可直接复制进自己的应用。
      </p>
      <div className="gallery__list" role="group" aria-label="样例选择">
        {samples.map((item) => (
          <button
            key={item.id}
            data-sample-id={item.id}
            type="button"
            className={item.id === sample.id ? "active" : ""}
            onClick={() => {
              setSelectedId(item.id);
              setShowSource(false);
            }}
          >
            <span className="gallery__kind">{item.kind}</span>
            <span className="gallery__name">{item.name}</span>
          </button>
        ))}
      </div>
      <header className="gallery__header">
        <h2>{sample.name}</h2>
        <button
          type="button"
          className="gallery__source-toggle"
          onClick={() => setShowSource((current) => !current)}
        >
          {showSource ? "收起源码" : "查看源码"}
        </button>
      </header>
      <p className="gallery__description">{sample.description}</p>
      {showSource && <CodeBlock code={sample.source} />}
      <ChipCanvas key={sample.id} diagram={sample.diagram} view={sample.view} />
    </article>
  );
}
