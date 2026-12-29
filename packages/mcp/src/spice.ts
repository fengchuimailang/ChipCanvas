import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type {
  ChipComponentPin,
  ChipDiagram,
  ChipNet,
  ChipPort,
} from "@chipcanvas/core";
import type { ImportResult } from "@chipcanvas/importers";

const nodeCounts: Record<string, number> = {
  r: 2,
  c: 2,
  l: 2,
  v: 2,
  i: 2,
  d: 2,
  q: 3,
  m: 4,
  j: 3,
  z: 3,
};

const run = promisify(execFile);
const analysisDirectives = new Set([
  ".ac",
  ".dc",
  ".disto",
  ".four",
  ".meas",
  ".noise",
  ".op",
  ".pz",
  ".sens",
  ".tf",
  ".tran",
]);

function joinContinuationLines(text: string) {
  const lines: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (
      !line ||
      line.startsWith("*") ||
      line.startsWith("$") ||
      line.startsWith("//")
    )
      continue;
    if (line.startsWith("+")) {
      if (lines.length) lines[lines.length - 1] += " " + line.slice(1).trim();
    } else lines.push(line);
  }
  return lines;
}

/** Keep the structural part of a deck before handing it to ngspice. */
export function prepareSpiceValidationDeck(text: string) {
  const lines: string[] = [];
  let inControl = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (
      !line ||
      line.startsWith("*") ||
      line.startsWith("$") ||
      line.startsWith("//")
    )
      continue;
    const directive = line.split(/\s+/)[0].toLowerCase();
    if (directive === ".control") {
      inControl = true;
      continue;
    }
    if (directive === ".endc") {
      inControl = false;
      continue;
    }
    if (
      inControl ||
      analysisDirectives.has(directive) ||
      directive === ".include" ||
      directive === ".inc" ||
      directive === ".lib"
    )
      continue;
    lines.push(line);
  }
  if (!lines.some((line) => line.toLowerCase() === ".end")) lines.push(".end");
  return lines.join("\n") + "\n";
}

/** Ask a local ngspice installation to parse structural elements only. */
export async function validateSpiceSyntax(text: string) {
  const directory = await mkdtemp(join(tmpdir(), "chipcanvas-ngspice-"));
  const deck = join(directory, "structure.cir");
  try {
    await writeFile(deck, prepareSpiceValidationDeck(text), "utf8");
    const executable = process.env.CHIPCANVAS_NGSPICE || "ngspice";
    try {
      await run(executable, ["-b", "-n", deck], {
        timeout: 30_000,
        maxBuffer: 5 * 1024 * 1024,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`ngspice 结构检查失败：${detail}`);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export function importSpice(text: string, title = "SPICE"): ImportResult {
  const components: ChipDiagram["components"] = [];
  const ports: ChipPort[] = [];
  const nets: ChipNet[] = [];
  const warnings: string[] = [];
  const portByNode = new Map<string, ChipPort>();
  let layer = 0;
  let subcircuit: string | undefined;
  const getPort = (node: string) => {
    const key = subcircuit && node !== "0" ? subcircuit + ":" + node : node;
    const existing = portByNode.get(key);
    if (existing) return existing;
    const port: ChipPort = {
      id: `node:${key}`,
      label: node,
      side: "left",
      direction: "inout",
      position: { x: 0, y: 80 + ports.length * 56 },
    };
    ports.push(port);
    portByNode.set(key, port);
    return port;
  };
  let control = false;
  for (const raw of joinContinuationLines(text)) {
    const line = raw.replace(/\s+[;$].*$/, "").trim();
    if (/^\.control\b/i.test(line)) control = true;
    if (/^\.endc\b/i.test(line)) {
      control = false;
      continue;
    }
    if (control) continue;
    if (/^\.end$/i.test(line)) break;
    if (line.startsWith(".")) {
      const directive = line.split(/\s+/)[0].toLowerCase();
      if (directive === ".subckt") subcircuit = line.split(/\s+/)[1];
      else if (directive === ".ends") subcircuit = undefined;
      else if (directive !== ".end" && directive !== ".title")
        warnings.push(`跳过 SPICE 指令 ${directive}`);
      continue;
    }
    const tokens = line.split(/\s+/);
    const name = tokens[0];
    if (!name) continue;
    const kind = name[0]?.toLowerCase();
    const params = tokens.findIndex(
      (t, i) =>
        i > 0 &&
        (/^params:/i.test(t) || t.includes("=") || tokens[i + 1] === "="),
    );
    const count =
      kind === "x"
        ? (params < 0 ? tokens.length : params) - 2
        : nodeCounts[kind];
    if (!count || count < 1) {
      warnings.push(`跳过未识别的 SPICE 元件 ${name}`);
      continue;
    }
    const nodes = tokens.slice(1, 1 + count);
    if (nodes.length < count) {
      warnings.push(`SPICE 元件 ${name} 的节点数量不足`);
      continue;
    }
    const id = `spice:${subcircuit ? subcircuit + ":" : ""}${name}`;
    const pins: ChipComponentPin[] = nodes.map((_, index) => ({
      name: `pin${index + 1}`,
      side: index % 2 ? "right" : "left",
      offset: 28 + index * 22,
    }));
    components.push({
      id,
      label: subcircuit ? `${name} · ${subcircuit}` : name,
      description: tokens.slice(1 + count).join(" ") || undefined,
      layer: layer++,
      pins,
    });
    nodes.forEach((node, index) => {
      const port = getPort(node);
      nets.push({
        id: `net:${name}:${index + 1}`,
        source: { portId: port.id },
        target: { componentId: id, pin: `pin${index + 1}` },
        label: node,
      });
    });
  }
  if (!components.length) throw new Error("SPICE 网表没有可识别的器件");
  const diagram: ChipDiagram = {
    title,
    components,
    connections: [],
    ports,
    nets,
  };
  return {
    diagram,
    view: { id: "spice", kind: "application", placements: {} },
    warnings,
  };
}
