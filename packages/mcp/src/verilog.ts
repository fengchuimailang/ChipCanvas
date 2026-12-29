import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { promisify } from "node:util";
import { importYosys } from "@chipcanvas/importers";
import type { ImportResult } from "@chipcanvas/importers";
import type { SourceInput } from "./types.js";

const run = promisify(execFile);

function yosysQuote(value: string) {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function yosysModuleName(value: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_$]*$/.test(value))
    throw new Error(`topModule 不是有效的 Verilog 模块名：${value}`);
  return value;
}

export async function importVerilog(
  sources: SourceInput[],
  root: string,
  topModule?: string,
  style: "architecture" | "rtl" | "gate-level" = "architecture",
): Promise<ImportResult> {
  const directory = await mkdtemp(join(tmpdir(), "chipcanvas-yosys-"));
  const files: string[] = [];
  try {
    for (const [index, source] of sources.entries()) {
      if (source.path) {
        const path = resolve(root, source.path);
        const rel = relative(root, path);
        if (rel.startsWith("..") || isAbsolute(rel))
          throw new Error("Verilog 文件路径超出 MCP 根目录");
        files.push(path);
      } else if (source.content !== undefined) {
        const name = (source.filename || `source-${index}.sv`).replace(
          /[^a-zA-Z0-9_.-]/g,
          "_",
        );
        const path = join(
          directory,
          name.endsWith(".v") || name.endsWith(".sv") ? name : `${name}.sv`,
        );
        await writeFile(path, source.content, "utf8");
        files.push(path);
      } else {
        throw new Error("Verilog source 需要 path 或 content");
      }
    }
    const output = join(directory, "design.json");
    const reads = files
      .map((file) => `read_verilog -sv ${yosysQuote(file)}`)
      .join("; ");
    const hierarchy = topModule
      ? `hierarchy -check -top ${yosysModuleName(topModule)}`
      : "hierarchy -auto-top";
    const script = `${reads}; ${hierarchy}; proc; opt; write_json ${yosysQuote(output)}`;
    const executable = process.env.CHIPCANVAS_YOSYS || "yosys";
    try {
      await run(executable, ["-Q", "-p", script], {
        cwd: root,
        timeout: 60_000,
        maxBuffer: 20 * 1024 * 1024,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Yosys 执行失败：${detail}`);
    }
    const json = await readFile(output, "utf8");
    return importYosys(json, topModule, style);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
