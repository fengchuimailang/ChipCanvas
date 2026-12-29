import { randomUUID } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  compareDesigns,
  compareModuleCoverage,
  filterDesigns,
  importPpaCsv,
  importPpaJson,
  paretoFront,
  type PpaReport,
  type PpaVersion,
} from "@chipcanvas/ppa";
import { sourceText } from "./store.js";
import { jsonResult, errorResult, page } from "./results.js";
import type { EditorBridge } from "./bridge.js";

const parameters = z.record(z.string(), z.string());
const constraints = z.strictObject({
  maxPowerMw: z.number().nonnegative().optional(),
  minFmaxMHz: z.number().nonnegative().optional(),
  maxAreaMm2: z.number().nonnegative().optional(),
  parameters: parameters.optional(),
});
const common = {
  reportId: z.string(),
  openInBrowser: z
    .boolean()
    .optional()
    .describe(
      "Return a private local interactive chart URL with the same settings.",
    ),
};
function totals({ modules, ...run }: PpaVersion) {
  return { ...run, moduleCount: modules.length };
}
function coverage(versions: PpaVersion[]) {
  const differences = compareModuleCoverage(versions);
  return {
    comparableModuleNames: differences.length === 0,
    coverageDifferences: differences.length,
    sampleDifferences: differences
      .slice(0, 8)
      .map(({ missing, added, ...info }) => ({
        ...info,
        missing: missing.slice(0, 20),
        added: added.slice(0, 20),
      })),
    warning: differences.length
      ? "模块清单不同，请先确认统计范围。所有总量及前沿按已有数据计算。"
      : undefined,
  };
}

export function registerPpa(
  server: McpServer,
  root: string,
  bridge: EditorBridge,
) {
  const reports = new Map<string, PpaReport>();
  function get(id: string) {
    const report = reports.get(id);
    if (!report) throw new Error("报告不存在或已过期，请重新导入");
    reports.delete(id);
    reports.set(id, report);
    return report;
  }
  server.registerTool(
    "chipcanvas_ppa_import",
    {
      title: "Import PPA measurements",
      description:
        "Load CSV or JSON module rows from path or content. Required: design, process, pvt, stage, workload, targetMHz, version, fmaxMHz, module, dynamicMw, leakageMw, areaMm2. Optional param.* columns. Use the returned reportId for comparison and exploration.",
      inputSchema: z.object({
        path: z.string().optional(),
        content: z.string().optional(),
        format: z.enum(["auto", "csv", "json"]).optional(),
      }),
    },
    async (input) => {
      try {
        const text = await sourceText(input, root);
        const json =
          input.format === "json" ||
          ((input.format ?? "auto") === "auto" &&
            text.trimStart().startsWith("["));
        const report = json ? importPpaJson(text) : importPpaCsv(text);
        const reportId = randomUUID();
        reports.set(reportId, report);
        if (reports.size > 8) reports.delete(reports.keys().next().value!);
        const { versions, ...conditions } = report;
        return jsonResult({
          reportId,
          conditions,
          ...coverage(versions),
          versions: page(versions.map(totals), 0, 25),
        });
      } catch (e) {
        return errorResult(e);
      }
    },
  );
  server.registerTool(
    "chipcanvas_ppa_explore",
    {
      title: "Filter designs and compute Pareto frontier",
      description:
        "Apply inclusive constraints before Pareto selection. Minimize power and area, maximize Fmax. Default ppa evaluates all three. Parameter values are strings. Reported totals use mW, MHz, mm².",
      inputSchema: z.object({
        ...common,
        objectives: z
          .enum(["ppa", "area-power", "area-frequency", "power-frequency"])
          .optional(),
        constraints: constraints.optional(),
        onlyFront: z.boolean().optional(),
        offset: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(200).optional(),
      }),
    },
    async ({
      reportId,
      objectives = "ppa",
      constraints,
      onlyFront = false,
      offset,
      limit,
      openInBrowser,
    }) => {
      try {
        const report = get(reportId);
        const feasible = filterDesigns(report.versions, constraints);
        const front = new Set(paretoFront(feasible, objectives));
        const items = (onlyFront ? [...front] : feasible).map((run) => ({
          ...totals(run),
          pareto: front.has(run),
        }));
        const initial = {
          objectives,
          constraints,
          onlyFront,
          versions: [...front].slice(0, 4).map((r) => r.version),
        };
        return jsonResult({
          reportId,
          objectives,
          constraints,
          feasible: feasible.length,
          frontierCount: front.size,
          ...coverage(feasible),
          ...page(items, offset, limit),
          url: openInBrowser
            ? await bridge.openReport({ report, initial })
            : undefined,
        });
      } catch (e) {
        return errorResult(e);
      }
    },
  );
  server.registerTool(
    "chipcanvas_ppa_compare",
    {
      title: "Compare measured designs against a baseline",
      description:
        "Compare up to four designs including baseline. Deltas are candidate minus baseline. A zero baseline has no percent. Power and area improvements are negative deltas.",
      inputSchema: z.object({
        ...common,
        baseline: z.string().min(1),
        versions: z.array(z.string().min(1)).min(1).max(4),
      }),
    },
    async ({ reportId, baseline, versions, openInBrowser }) => {
      try {
        const report = get(reportId);
        const names = [...new Set([baseline, ...versions])];
        if (names.length < 2 || names.length > 4)
          throw new Error("含基准在内需要 2 至 4 个不同方案");
        const runs = names.map((name) => {
          const run = report.versions.find((r) => r.version === name);
          if (!run) throw new Error("找不到方案 " + name);
          return run;
        });
        const comparisons = compareDesigns(runs, runs[0]).map(
          ({ run, ...metrics }) => ({
            version: run.version,
            parameters: run.parameters,
            ...metrics,
          }),
        );
        return jsonResult({
          reportId,
          baseline,
          comparisons,
          ...coverage(runs),
          url: openInBrowser
            ? await bridge.openReport({
                report,
                initial: { objectives: "ppa", versions: names, baseline },
              })
            : undefined,
        });
      } catch (e) {
        return errorResult(e);
      }
    },
  );
}
