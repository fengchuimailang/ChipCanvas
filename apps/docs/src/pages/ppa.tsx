import { useEffect, useState } from "react";
import { PpaDashboard, PpaExplorer } from "@chipcanvas/react";
import {
  createPpaReport,
  importPpaCsv,
  importPpaJson,
  type PpaRow,
} from "@chipcanvas/ppa";
import "./ppa.css";

const modules = ["CPU Core", "SRAM", "DSP", "NoC", "DMA", "GPIO"];
// Synthetic module readings in mW and mm², ordered by design revision.
const samples = [
  [
    1060,
    [25, 14, 17, 7, 5, 3],
    [7, 6, 4, 2, 2, 1],
    [0.22, 0.18, 0.13, 0.08, 0.05, 0.03],
  ],
  [
    1090,
    [28, 16, 18, 8, 6, 4],
    [12, 11, 6, 3, 2, 1],
    [0.24, 0.2, 0.13, 0.08, 0.05, 0.04],
  ],
  [
    1150,
    [29, 15, 16, 8, 6, 3],
    [11, 10, 6, 3, 2, 1],
    [0.25, 0.27, 0.15, 0.08, 0.06, 0.04],
  ],
  [
    1130,
    [46, 22, 24, 11, 8, 5],
    [11, 11, 5, 3, 2, 1],
    [0.31, 0.31, 0.18, 0.1, 0.07, 0.05],
  ],
  [
    1420,
    [47, 24, 28, 13, 8, 6],
    [10, 11, 6, 3, 2, 1],
    [0.3, 0.29, 0.17, 0.09, 0.06, 0.05],
  ],
  [
    1350,
    [43, 23, 24, 11, 7, 4],
    [10, 10, 5, 3, 2, 1],
    [0.29, 0.28, 0.16, 0.09, 0.06, 0.04],
  ],
  [
    1280,
    [38, 21, 23, 10, 6, 4],
    [9, 9, 4, 3, 2, 1],
    [0.28, 0.26, 0.16, 0.08, 0.06, 0.04],
  ],
] as const;
const configurations = [
  [3, 16],
  [4, 16],
  [4, 32],
  [4, 64],
  [6, 64],
  [5, 32],
  [5, 16],
] as const;
const rows: PpaRow[] = samples.flatMap(([fmaxMHz, dynamic, leakage, area], i) =>
  modules.map((module, j) => ({
    design: "Orion RV32",
    process: "28 nm",
    pvt: "TT / 0.90 V / 25 °C",
    stage: "布线后",
    workload: "CoreMark",
    targetMHz: 1200,
    version: "v1." + i,
    fmaxMHz,
    "param.Pipeline": configurations[i][0],
    "param.Cache": configurations[i][1] + " KiB",
    module,
    dynamicMw: dynamic[j],
    leakageMw: leakage[j],
    areaMm2: area[j],
  })),
);
const demo = createPpaReport(rows);
const csv = [
  Object.keys(rows[0]).join(","),
  ...rows.map((row) => Object.values(row).join(",")),
].join("\n");

export default function PpaPage({ exploring }: { exploring: boolean }) {
  const [revision, setRevision] = useState(0);
  const [visited, setVisited] = useState(exploring);
  const [inspect, setInspect] = useState<string>();
  useEffect(() => {
    if (exploring) setVisited(true);
  }, [exploring]);
  const [source, setSource] = useState({ report: demo, file: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load(file: File) {
    setBusy(true);
    try {
      const text = await file.text();
      const report = /\.csv$/i.test(file.name)
        ? importPpaCsv(text)
        : importPpaJson(text);
      setSource({ report, file: file.name });
      setRevision((n) => n + 1);
      setInspect(undefined);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "请检查输入文件");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="ppa-page">
      <header>
        <h1>PPA 分析</h1>
        <span>{source.file || "演示数据"}</span>
        <div>
          {source.file && (
            <button
              disabled={busy}
              onClick={() => {
                setSource({ report: demo, file: "" });
                setRevision((n) => n + 1);
                setInspect(undefined);
                setError("");
              }}
            >
              恢复示例
            </button>
          )}
          <label className="ppa-import">
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M10 13V2M5 7l5-5 5 5M3 12v5h14v-5" />
            </svg>
            {busy ? "读取中…" : "导入数据"}
            <input
              type="file"
              accept=".json,.csv"
              disabled={busy}
              aria-label="导入 PPA 数据"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void load(file);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </header>
      <nav aria-label="分析视图">
        <a href="#/ppa" aria-current={!exploring ? "page" : undefined}>
          版本总览
        </a>
        <a href="#/ppa/explore" aria-current={exploring ? "page" : undefined}>
          设计空间
        </a>
      </nav>
      <details>
        <summary>文件格式与示例下载</summary>
        <p>
          仅在浏览器内解析。一行对应一个版本的一个模块，JSON 使用对象数组，CSV
          使用首行字段名。
          <a
            download="orion.csv"
            href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
          >
            下载 CSV
          </a>
          <a
            download="orion.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(rows, null, 2))
            }
          >
            下载 JSON
          </a>
        </p>
        <p>
          同一文件须保持 design、process、pvt、stage、workload 和 targetMHz
          一致。按 version 首次出现的顺序绘图，fmaxMHz
          为该版本的整体最高频率。版本内 module
          不可重复，请只填写互不重叠的模块，避免重复计算总计行。
        </p>
        <p>
          dynamicMw 和 leakageMw 分别表示动态功耗与漏电功耗，areaMm2
          表示面积。也可将字段换成 dynamicUw、leakageUw、areaUm2、targetGHz 或
          fmaxGHz，导入时自动换算。点击趋势图上的点可切换版本。
        </p>
        <p>
          设计空间按 version 区分方案。可选列 param.Pipeline、param.Cache 或其他
          param.
          开头的字段表示设计变量。同一方案各模块的变量名和值须一致。方案之间保持相同的统计范围。
        </p>
      </details>
      {error && <p role="alert">导入失败，{error}</p>}
      {(exploring || visited) && (
        <div hidden={!exploring}>
          <PpaExplorer
            key={revision}
            report={source.report}
            onInspect={(run) => {
              setInspect(run.version);
              window.location.hash = "/ppa";
            }}
          />
        </div>
      )}
      {!exploring && (
        <PpaDashboard
          key={revision}
          report={source.report}
          defaultVersion={inspect}
        />
      )}
    </article>
  );
}
