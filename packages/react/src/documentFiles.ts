import { isSheetView } from "@chipcanvas/diagrams";
import { parseProject, type ChipProject } from "@chipcanvas/core";
import { importSvd } from "@chipcanvas/importers";

export async function openDocument(file: File, peripheralName?: string) {
  const source = await file.text();
  const project = /\.json$/i.test(file.name)
    ? parseProject(source)
    : importSvd(source, { peripheralName }).project;
  if (!project.views.every(isSheetView))
    throw new Error("请选择 SVD 或寄存器插图项目");
  return project;
}

export function documentDraft(key: string, project?: ChipProject) {
  return new Promise<ChipProject | undefined>((resolve, reject) => {
    const request = indexedDB.open("chipcanvas-documents-v2", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("drafts", project ? "readwrite" : "readonly");
      const store = tx.objectStore("drafts");
      const op = project ? store.put(project, key) : store.get(key);
      tx.oncomplete = () => {
        try {
          resolve(
            project || !op.result
              ? undefined
              : parseProject(JSON.stringify(op.result)),
          );
        } catch (e) {
          reject(e);
        }
      };
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
