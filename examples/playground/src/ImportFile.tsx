import { useRef, useState } from "react";
import type { ImportResult } from "@chipcanvas/importers";

export function ImportFile({
  onImport,
}: {
  onImport: (result: ImportResult) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [schematic, setSchematic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  async function open(file: File) {
    setBusy(true);
    setError("");
    try {
      const [text, { importPinCsv, importSvd, importYosys }] =
        await Promise.all([file.text(), import("@chipcanvas/importers")]);
      const name = filter.trim() || undefined;
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext === "json")
        onImport(
          importYosys(text, name, schematic ? "gate-level" : "architecture"),
        );
      else if (ext === "svd" || ext === "xml") onImport(importSvd(text, name));
      else if (ext === "csv") onImport(importPinCsv(text, file.name));
      else throw new Error("请选择 JSON、SVD、XML 或 CSV 文件");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <input
        aria-label="指定模块或外设"
        placeholder="模块 / 外设名（可选）"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <input
        ref={input}
        type="file"
        hidden
        accept=".json,.svd,.xml,.csv"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void open(file);
        }}
      />
      <label style={{ fontSize: 12, alignSelf: "center" }}>
        <input
          type="checkbox"
          checked={schematic}
          onChange={(e) => setSchematic(e.target.checked)}
        />{" "}
        Yosys 符号图
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? "解析中…" : "导入 JSON / SVD / CSV"}
      </button>
      {error && <span role="alert">导入失败 · {error}</span>}
    </>
  );
}
