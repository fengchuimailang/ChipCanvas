import { Choices } from "./gallery-choices";
import { templateProject } from "@chipcanvas/diagrams";
import { useEffect, useState } from "react";
import { type ChipProject } from "@chipcanvas/core";
import { importSvd } from "@chipcanvas/importers";
import { ProjectEditor, documentDraft } from "@chipcanvas/react";
import atlas from "../../../../examples/svd/atlas.svd?raw";
import type { Example } from "../samples/catalog";
import { SiteIcon } from "../site-icon";

function exampleProject(sample: Example) {
  if (sample.kind === "register-map" || sample.kind === "memory-map")
    return importSvd(atlas).project;
  return templateProject(sample, sample.id);
}

export default function GalleryEditor({ sample }: { sample: Example }) {
  const sampleId = sample.id;
  const key = "chipcanvas:v2:gallery:" + sampleId;
  const [project, setProject] = useState<ChipProject>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    if (
      ["memory-map", "register-map", "register-fields"].includes(sample.kind)
    ) {
      void documentDraft(key)
        .then((saved) => {
          if (active) setProject(saved ?? exampleProject(sample));
        })
        .catch(() => {
          if (active) {
            setFailed(true);
            setProject(exampleProject(sample));
          }
        });
    } else setProject(exampleProject(sample));
    return () => {
      active = false;
    };
  }, [sample, key]);

  const initialFigureId =
    sample.kind === "register-map" ? "register-map.GPIO" : undefined;
  return (
    <article className="gallery">
      <nav className="gallery__pager">
        <a href={"#/gallery/" + sample.id}>
          <SiteIcon name="back" />
          返回示例
        </a>
      </nav>
      <header className="gallery__header">
        <h1>{sample.name}</h1>
        <Choices sample={sample} editing />
      </header>
      {failed ? (
        <p role="alert">
          无法读取示例草稿，已暂停自动保存。请导出项目保留修改。
        </p>
      ) : (
        <p className="gallery__description">
          此示例使用独立的本地草稿。
          {sample.kind === "register-fields"
            ? "三个寄存器已拆成独立位域图。"
            : sample.kind === "memory-map" || sample.kind === "register-map"
              ? "已载入完整的 Atlas32 示例。"
              : sample.diagram.timing
                ? "点击波形边沿调整时间，或在属性面板中编辑信号。"
                : sample.diagram.frame
                  ? "选择字段修改名称和位宽，拖动字段右边界调整长度。"
                  : !sample.diagram.components.length
                    ? "可添加组件、连线和图例，原图作为背景保留。"
                    : ""}
        </p>
      )}
      {project ? (
        <ProjectEditor
          project={project}
          initialFigureId={initialFigureId}
          draftKey={failed ? undefined : key}
        />
      ) : (
        <p>正在读取草稿…</p>
      )}
    </article>
  );
}
