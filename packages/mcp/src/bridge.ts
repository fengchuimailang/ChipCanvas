import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { parseEditorProject, type PpaExplorerProps } from "@chipcanvas/react";
import { revise, undoRedo, historyStatus } from "./edit.js";
import { DesignStore, MAX_BYTES } from "./store.js";
import type { DesignSession } from "./types.js";

const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ChipCanvas · Agent 工作台</title><link rel="stylesheet" href="/live.css"><div id="root"></div><script type="module" src="/live.js"></script></html>`;

const change = z.union([
  z.strictObject({
    revision: z.number().int(),
    project: z.object({ diagram: z.unknown(), view: z.unknown().optional() }),
  }),
  z.strictObject({
    revision: z.number().int(),
    action: z.enum(["undo", "redo"]),
  }),
]);

/** One on-demand, same-origin loopback editor per stdio process. Nothing is served from the project directory. */
export class EditorBridge {
  private readonly keys = new WeakMap<DesignSession, string>();
  private origin = "";
  private listening?: Promise<void>;
  private readonly http = createServer((req, res) => {
    this.handle(req, res).catch((e) => {
      res.statusCode = 400;
      res.end(e instanceof Error ? e.message : "无法更新设计");
    });
  });
  constructor(private store: DesignStore) {}
  private reports = new Map<string, PpaExplorerProps>();
  async openReport(props: PpaExplorerProps) {
    await this.start();
    const key = randomUUID();
    this.reports.set(key, props);
    if (this.reports.size > 8)
      this.reports.delete(this.reports.keys().next().value!);
    return this.origin + "/ppa#" + key;
  }
  private async start() {
    this.listening ??= new Promise<void>((resolve, reject) => {
      this.http.once("error", reject);
      this.http.listen(0, "127.0.0.1", () => {
        const addr = this.http.address();
        if (!addr || typeof addr === "string")
          return reject(new Error("本机编辑器无法启动"));
        this.origin = "http://127.0.0.1:" + addr.port;
        this.http.unref();
        resolve();
      });
    });
    await this.listening;
  }
  async open(session: DesignSession) {
    await this.start();
    const key = this.keys.get(session) ?? randomUUID();
    this.keys.set(session, key);
    return {
      designId: session.id,
      revision: session.revision,
      url: this.origin + "/#" + session.id + ":" + key,
    };
  }
  close() {
    this.http.close();
    this.http.closeAllConnections();
  }
  private async handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'",
    );
    if (
      "http://" + req.headers.host !== this.origin ||
      (req.headers.origin && req.headers.origin !== this.origin)
    ) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url ?? "/", this.origin);
    if (req.method === "GET" && ["/", "/ppa"].includes(url.pathname)) {
      res
        .writeHead(200, { "content-type": "text/html;charset=utf-8" })
        .end(html);
      return;
    }
    if (
      req.method === "GET" &&
      (url.pathname === "/live.js" || url.pathname === "/live.css")
    ) {
      const data = await readFile(new URL("." + url.pathname, import.meta.url));
      res
        .writeHead(200, {
          "content-type": url.pathname.endsWith("js")
            ? "text/javascript"
            : "text/css",
        })
        .end(data);
      return;
    }
    if (req.method === "GET" && url.pathname === "/report") {
      const key = req.headers.authorization?.match(/^Bearer ([\da-f-]+)$/)?.[1];
      const props = key ? this.reports.get(key) : undefined;
      if (!props) {
        res.writeHead(403).end("报告已过期，请重新请求分析链接");
        return;
      }
      res
        .writeHead(200, { "content-type": "application/json" })
        .end(JSON.stringify(props));
      return;
    }
    if (
      url.pathname !== "/project" ||
      !["GET", "POST"].includes(req.method ?? "")
    ) {
      res.writeHead(404).end();
      return;
    }
    const auth = /^Bearer ([\da-f-]+):([\da-f-]+)$/.exec(
      req.headers.authorization ?? "",
    );
    let session: DesignSession | undefined;
    try {
      if (auth) session = this.store.get(auth[1]);
    } catch {
      /* expired */
    }
    if (!session || !auth || this.keys.get(session) !== auth[2]) {
      res.writeHead(403).end("链接已失效，请向 Agent 重新获取");
      return;
    }
    if (req.method === "POST") {
      const chunks: Buffer[] = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > MAX_BYTES) {
          res.writeHead(413).end("项目超过 20 MB");
          return;
        }
        chunks.push(chunk);
      }
      const body = change.parse(
        JSON.parse(Buffer.concat(chunks).toString("utf8")),
      );
      if (session.revision !== body.revision) {
        res.writeHead(409).end("Agent 已更新图纸，请先查看差异");
        return;
      }
      if ("action" in body) undoRedo(session, body.revision, body.action, true);
      else
        revise(
          session,
          body.revision,
          parseEditorProject(JSON.stringify(body.project)),
          true,
        );
    } else if (url.searchParams.get("since") === String(session.revision)) {
      res.writeHead(204).end();
      return;
    }
    res.writeHead(200, { "content-type": "application/json" }).end(
      JSON.stringify({
        revision: session.revision,
        designId: session.id,
        ...historyStatus(session),
        project: { diagram: session.diagram, view: session.view },
      }),
    );
  }
}
