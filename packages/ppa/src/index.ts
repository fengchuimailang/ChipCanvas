import { parse } from "csv-parse/browser/esm/sync";

export type PpaConditions = {
  design: string;
  process: string;
  pvt: string;
  stage: string;
  workload: string;
  targetMHz: number;
};

export type PpaModule = {
  module: string;
  dynamicMw: number;
  leakageMw: number;
  areaMm2: number;
};

export type PpaRow = PpaConditions &
  PpaModule & {
    [key: `param.${string}`]: string | number;
    version: string;
    fmaxMHz: number;
  };

export type PpaVersion = {
  version: string;
  fmaxMHz: number;
  modules: PpaModule[];
  parameters?: Record<string, string>;
  dynamicMw: number;
  leakageMw: number;
  powerMw: number;
  areaMm2: number;
};

export type PpaReport = PpaConditions & { versions: PpaVersion[] };

function readRow(value: unknown, index: number) {
  const prefix = `第 ${index + 1} 条记录`;
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(prefix + "应为对象");
  const row = value as Record<string, unknown>;
  function text(key: string) {
    const field = row[key];
    if (typeof field !== "string" || !field.trim())
      throw new Error(prefix + "缺少 " + key);
    return field.trim();
  }
  function measure(
    key: string,
    alternate: string,
    scale: number,
    positive = false,
  ) {
    if (key in row && alternate in row)
      throw new Error(prefix + "重复指定单位 " + key + " / " + alternate);
    const name = alternate in row ? alternate : key;
    const raw = row[name];
    const number =
      typeof raw === "string" &&
      /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())
        ? Number(raw)
        : raw;
    const result =
      typeof number === "number" ? number * (name === key ? 1 : scale) : NaN;
    if (!Number.isFinite(result) || result < 0 || (positive && !result))
      throw new Error(
        `${prefix}的 ${name} 必须是${positive ? "正数" : "非负数"}`,
      );
    return result;
  }
  const entries: [string, string][] = [];
  for (const [key, raw] of Object.entries(row)) {
    if (!key.startsWith("param.")) continue;
    const name = key.slice(6);
    if (
      !name ||
      name.trim() !== name ||
      !(
        (typeof raw === "string" && raw.trim()) ||
        (typeof raw === "number" && Number.isFinite(raw))
      )
    )
      throw new Error(prefix + "的设计参数无效 " + key);
    entries.push([name, String(raw).trim()]);
  }
  return {
    parameters: Object.fromEntries(entries),
    design: text("design"),
    process: text("process"),
    pvt: text("pvt"),
    stage: text("stage"),
    workload: text("workload"),
    targetMHz: measure("targetMHz", "targetGHz", 1000, true),
    version: text("version"),
    fmaxMHz: measure("fmaxMHz", "fmaxGHz", 1000, true),
    module: text("module"),
    areaMm2: measure("areaMm2", "areaUm2", 1e-6),
    dynamicMw: measure("dynamicMw", "dynamicUw", 0.001),
    leakageMw: measure("leakageMw", "leakageUw", 0.001),
  };
}

/** Each row represents a disjoint module. Versions keep their first-seen order. */
export function createPpaReport(rows: readonly PpaRow[]): PpaReport {
  return parseRows(rows);
}

function parseRows(rows: unknown): PpaReport {
  if (!Array.isArray(rows) || !rows.length)
    throw new Error("需要非空的 PPA 记录数组");
  const versions = new Map<string, PpaVersion>();
  const seen = new Map<string, Set<string>>();
  let conditions: PpaConditions | undefined;
  for (let i = 0; i < rows.length; i++) {
    const {
      version,
      fmaxMHz,
      module,
      parameters,
      areaMm2,
      dynamicMw,
      leakageMw,
      ...context
    } = readRow(rows[i], i);
    conditions ??= context;
    for (const key of Object.keys(context) as (keyof PpaConditions)[]) {
      if (context[key] !== conditions[key])
        throw new Error(
          `第 ${i + 1} 条记录的 ${key} 不一致，请按设计和测试条件拆分文件`,
        );
    }
    let run = versions.get(version);
    if (!run) {
      run = {
        version,
        fmaxMHz,
        modules: [],
        ...(Object.keys(parameters).length ? { parameters } : {}),
        dynamicMw: 0,
        leakageMw: 0,
        powerMw: 0,
        areaMm2: 0,
      };
      versions.set(version, run);
      seen.set(version, new Set());
    }
    if (
      Object.keys(run.parameters ?? {}).length !==
        Object.keys(parameters).length ||
      Object.entries(parameters).some(([k, v]) => run.parameters?.[k] !== v)
    )
      throw new Error(version + " 的设计参数不一致");
    if (run.fmaxMHz !== fmaxMHz)
      throw new Error(`${version} 的 fmaxMHz 不一致`);
    const names = seen.get(version)!;
    if (names.has(module)) throw new Error(`${version} 的模块 ${module} 重复`);
    names.add(module);
    run.modules.push({ module, areaMm2, dynamicMw, leakageMw });
    run.dynamicMw += dynamicMw;
    run.leakageMw += leakageMw;
    run.powerMw = run.dynamicMw + run.leakageMw;
    run.areaMm2 += areaMm2;
    if (!Number.isFinite(run.powerMw) || !Number.isFinite(run.areaMm2))
      throw new Error(`${version} 的汇总值超出范围`);
  }
  return { ...conditions!, versions: [...versions.values()] };
}

export function importPpaJson(text: string): PpaReport {
  let rows;
  try {
    rows = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("JSON 格式错误，请检查文件内容");
  }
  return parseRows(rows);
}

export function importPpaCsv(text: string): PpaReport {
  const rows = parse(text, {
    bom: true,
    trim: true,
    skip_empty_lines: true,
    columns(headers: string[]) {
      if (new Set(headers).size !== headers.length || headers.includes(""))
        throw new Error("CSV 表头重复或为空");
      return headers;
    },
  });
  return parseRows(rows);
}

export { areaTreemap, changePercent, type AreaTile } from "./charts.js";
export {
  paretoFront,
  compareDesigns,
  compareModuleCoverage,
  filterDesigns,
  type PpaObjectives,
  type PpaMetric,
  type PpaConstraints,
} from "./explore.js";
