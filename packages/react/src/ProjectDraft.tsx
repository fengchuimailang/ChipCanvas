import { useEffect, useRef, useState } from "react";
import type { EditorProject } from "./project.js";

// Keep a session copy when browser storage is full or unavailable.
const pending = new Map<string, string>();
export function readDraft(key: string) {
  return pending.get(key) ?? localStorage.getItem(key);
}

export function ProjectDraft({
  project,
  draftKey,
  saved,
}: {
  project: EditorProject;
  draftKey?: string;
  saved: boolean;
}) {
  const [state, setState] = useState<"saved" | "failed" | "off" | "manual">(
    "off",
  );
  const previous = useRef(project);
  useEffect(() => {
    if (project === previous.current) return;
    if (!draftKey) {
      setState("manual");
      return;
    }
    // Undo can return to the initial snapshot. Write that transition as well.
    previous.current = project;
    const value = JSON.stringify(project);
    try {
      localStorage.setItem(draftKey, value);
      pending.delete(draftKey);
      setState("saved");
    } catch {
      pending.set(draftKey, value);
      setState("failed");
    }
  }, [project, draftKey]);
  const atRisk = !saved && state === "failed";
  useEffect(() => {
    if (!draftKey || !atRisk) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [atRisk, draftKey]);
  return (
    <span className="chipcanvas-editor__draft" data-warning={atRisk}>
      {saved
        ? "已保存"
        : state === "saved"
          ? "草稿已自动保存"
          : state === "failed"
            ? "未保存 · 本地存储不可用，请导出文件"
            : state === "manual"
              ? "未保存"
              : "尚未修改"}
    </span>
  );
}
