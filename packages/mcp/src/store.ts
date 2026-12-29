import { randomUUID } from "node:crypto";
import { parseEditorProject } from "@chipcanvas/react";
import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { importPinCsv, importSvd, importYosys } from "@chipcanvas/importers";
import {
  validateDiagram,
  type ChipDiagram,
  type ChipView,
} from "@chipcanvas/core";
import { importSpice, validateSpiceSyntax } from "./spice.js";
import { importVerilog } from "./verilog.js";
import type {
  DesignFormat,
  DesignSession,
  ImportOptions,
  SourceInput,
} from "./types.js";

export const MAX_BYTES = 20 * 1024 * 1024;
const MAX_SESSIONS = 8;

function detectFormat(source: SourceInput, content: string): DesignFormat {
  const name = source.filename ?? source.path ?? "";
  const extension = name.toLowerCase().split(".").pop();
  if (extension === "csv") return "pin-csv";
  if (extension === "svd" || extension === "xml") return "svd";
  if (extension === "v" || extension === "sv") return "verilog";
  if (extension === "cir" || extension === "sp" || extension === "spice")
    return "spice";
  if (extension === "json" || (!name && content.trimStart().startsWith("{"))) {
    const parsed = JSON.parse(content) as {
      modules?: unknown;
      components?: unknown;
    };
    return !parsed.components &&
      parsed.modules &&
      !Array.isArray(parsed.modules)
      ? "yosys-json"
      : "chipcanvas-json";
  }
  throw new Error("无法自动识别输入格式，请显式指定 format");
}

export async function sourceText(source: SourceInput, root: string) {
  if ((source.content !== undefined) === (source.path !== undefined))
    throw new Error("请提供 path 或 content 之一");
  if (source.content !== undefined) {
    if (Buffer.byteLength(source.content) > MAX_BYTES)
      throw new Error("输入内容超过 20 MB 限制");
    return source.content;
  }
  if (!source.path) throw new Error("source 需要 path 或 content");
  const path = await realpath(resolve(root, source.path));
  const rel = relative(await realpath(root), path);
  if (rel.startsWith("..") || isAbsolute(rel))
    throw new Error("文件路径超出 MCP 根目录");
  const info = await stat(path);
  if (!info.isFile() || info.size > MAX_BYTES)
    throw new Error("需要 20 MB 以内的普通文件");
  const data = await readFile(path);
  if (data.byteLength > MAX_BYTES) throw new Error("输入文件超过 20 MB 限制");
  return data.toString("utf8");
}

function fromChipCanvasJson(text: string) {
  const parsed = JSON.parse(text) as {
    diagram?: ChipDiagram;
    view?: ChipView;
  } & ChipDiagram;
  const diagram = parsed.diagram ?? parsed;
  const project = parseEditorProject(
    JSON.stringify({
      diagram: { ...diagram, connections: diagram.connections ?? [] },
      view: parsed.diagram ? parsed.view : undefined,
    }),
  );
  return { ...project, warnings: [] as string[] };
}

export class DesignStore {
  private readonly designs = new Map<string, DesignSession>();
  readonly root: string;

  constructor(root = process.env.CHIPCANVAS_MCP_ROOT ?? process.cwd()) {
    this.root = resolve(root);
  }

  async import(options: ImportOptions): Promise<DesignSession> {
    if (!options.sources.length) throw new Error("至少需要一个 source");
    const first = options.sources[0];
    const text = (await sourceText(first, this.root)).replace(/^\uFEFF/, "");
    const format =
      options.format === "auto" ? detectFormat(first, text) : options.format;
    if (format === "verilog") {
      let size = Buffer.byteLength(text);
      for (const source of options.sources.slice(1)) {
        size += Buffer.byteLength(await sourceText(source, this.root));
        if (size > MAX_BYTES) throw new Error("累计输入超过 20 MB");
      }
    }
    if (format !== "verilog" && options.sources.length > 1)
      throw new Error("只有 Verilog 支持多个源文件");
    let result: { diagram: ChipDiagram; view?: ChipView; warnings: string[] };
    if (format === "chipcanvas-json") result = fromChipCanvasJson(text);
    else if (format === "pin-csv") result = importPinCsv(text);
    else if (format === "svd") result = importSvd(text, options.peripheralName);
    else if (format === "yosys-json")
      result = importYosys(
        text,
        options.topModule,
        options.yosysStyle ?? "architecture",
      );
    else if (format === "spice") {
      result = importSpice(text, first.filename ?? first.path ?? "SPICE");
      if (options.spiceValidate) {
        try {
          await validateSpiceSyntax(text);
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          result.warnings.push(detail);
        }
      }
    } else
      result = await importVerilog(
        options.sources,
        this.root,
        options.topModule,
        options.yosysStyle ?? "architecture",
      );
    const issues = validateDiagram(result.diagram);
    const session: DesignSession = {
      id: randomUUID(),
      revision: 1,
      format,
      diagram: result.diagram,
      view: result.view,
      warnings: [
        ...result.warnings,
        ...issues.map((issue) => `${issue.code} ${issue.path} ${issue.id}`),
      ],
      sourceName: first.filename ?? first.path,
      lastUsed: Date.now(),
    };
    this.designs.set(session.id, session);
    while (this.designs.size > MAX_SESSIONS) {
      const oldest = [...this.designs.values()].sort(
        (a, b) => a.lastUsed - b.lastUsed,
      )[0];
      this.designs.delete(oldest.id);
    }
    return session;
  }

  get(id: string) {
    const session = this.designs.get(id);
    if (!session) throw new Error(`设计不存在：${id}`);
    session.lastUsed = Date.now();
    return session;
  }
}
