import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createInterface } from "node:readline";

const cliIndex = process.argv.indexOf("--");
const [cmd, ...args] =
  cliIndex === -1
    ? [process.execPath, "packages/mcp/dist/index.js"]
    : process.argv.slice(cliIndex + 1);
const child = spawn(cmd, args, {
  stdio: ["pipe", "pipe", "pipe"],
});
child.stderr.pipe(process.stderr);
const lines = createInterface({ input: child.stdout });
let nextId = 1;
const pending = new Map();
lines.on("line", (line) => {
  if (!line.trim()) return;
  const message = JSON.parse(line);
  if (message.id !== undefined) pending.get(message.id)?.(message);
});
const request = (method, params = {}) => {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("No reply for " + method)),
      15000,
    );
    pending.set(id, (message) => {
      clearTimeout(timer);
      pending.delete(id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    });
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`,
    );
  });
};

try {
  const initialize = await request("initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "chipcanvas-smoke", version: "1" },
  });
  assert.equal(initialize.serverInfo.name, "chipcanvas");
  child.stdin.write(
    '{"jsonrpc":"2.0","method":"notifications/initialized","params":{}}\n',
  );

  const tools = await request("tools/list");
  assert.equal(new Set(tools.tools.map((tool) => tool.name)).size, 15);
  assert.ok(tools.tools.some((tool) => tool.name === "chipcanvas_import"));
  assert.ok(tools.tools.some((tool) => tool.name === "chipcanvas_render"));

  const call = async (name, args) =>
    request("tools/call", { name: "chipcanvas_" + name, arguments: args });
  const tool = async (name, args) => {
    const result = await call(name, args);
    assert.ok(!result.isError, result.content[0].text);
    return JSON.parse(result.content[0].text);
  };
  const split = {
    title: "Fanout",
    components: ["a", "b", "c"].map((id, layer) => ({ id, label: id, layer })),
    connections: [
      { id: "ab", source: "a", target: "b" },
      { id: "ac", source: "a", target: "c" },
    ],
  };
  const load = (diagram) =>
    tool("import", {
      format: "auto",
      sources: [{ filename: "chip.json", content: JSON.stringify(diagram) }],
    });
  const fanout = await load(split);
  const trace = { designId: fanout.designId, direction: "downstream" };
  const path = await tool("trace", { ...trace, seed: { netId: "ab" } });
  assert.deepEqual(path.nets, ["ab"]);
  assert.ok(!path.components.includes("c"));
  assert.equal(
    (await call("trace", { ...trace, seed: { componentId: "absent" } }))
      .isError,
    true,
  );
  const mixed = await load({
    ...split,
    nets: [
      { id: "ac", source: { componentId: "a" }, target: { componentId: "c" } },
    ],
  });
  assert.equal(mixed.nets, 1);
  assert.equal(
    (await tool("inspect", { designId: mixed.designId, scope: "nets" })).total,
    1,
  );
  const imported = await request("tools/call", {
    name: "chipcanvas_import",
    arguments: {
      format: "chipcanvas-json",
      sources: [
        {
          filename: "smoke.json",
          content: JSON.stringify({
            title: "MCP smoke",
            components: [
              { id: "source", label: "Source", layer: 0 },
              { id: "sink", label: "Sink", layer: 1 },
            ],
            connections: [
              { id: "link", source: "source", target: "sink", label: "data" },
            ],
          }),
        },
      ],
    },
  });
  const summary = JSON.parse(imported.content[0].text);
  assert.equal(summary.title, "MCP smoke");
  const designId = summary.designId;

  const inspected = await request("tools/call", {
    name: "chipcanvas_inspect",
    arguments: { designId, scope: "components", id: "source" },
  });
  const componentPage = JSON.parse(inspected.content[0].text);
  assert.equal(componentPage.total, 1);
  assert.equal(componentPage.items[0].id, "source");

  const found = await request("tools/call", {
    name: "chipcanvas_find",
    arguments: { designId, query: "sink", types: ["component"] },
  });
  assert.equal(JSON.parse(found.content[0].text).total, 1);

  const checked = await request("tools/call", {
    name: "chipcanvas_check",
    arguments: { designId },
  });
  assert.deepEqual(JSON.parse(checked.content[0].text).issues, []);

  const layout = await request("tools/call", {
    name: "chipcanvas_layout_preview",
    arguments: { designId, direction: "right" },
  });
  assert.ok(JSON.parse(layout.content[0].text).positions.source);

  const rendered = await request("tools/call", {
    name: "chipcanvas_render",
    arguments: { designId, renderMode: "text" },
  });
  assert.equal(rendered.content[1].resource.mimeType, "image/svg+xml");
  assert.match(rendered.content[1].resource.text, /<svg/);

  const reread = await request("resources/read", {
    uri: rendered.content[1].resource.uri,
  });
  assert.equal(reread.contents[0].mimeType, "image/svg+xml");
  assert.equal(reread.contents[0].text, rendered.content[1].resource.text);

  const created = await tool("create", {
    title: "RV32",
    operations: [
      { op: "add_component", id: "cpu", label: "CPU", layer: 0 },
      { op: "add_component", id: "ram", label: "RAM", layer: 1 },
      {
        op: "connect",
        id: "bus",
        source: { componentId: "cpu" },
        target: { componentId: "ram" },
        bus: true,
      },
      { op: "layout" },
    ],
  });
  assert.equal(created.nets, 1);
  const edit = {
    designId: created.designId,
    revision: created.revision,
    operations: [{ op: "remove_component", id: "ram" }],
  };
  const preview = await tool("edit", edit);
  assert.deepEqual(preview.changes.nets.removed, ["bus"]);
  assert.equal(preview.applied, false);
  assert.equal(
    (
      await call("edit", {
        ...edit,
        apply: true,
        operations: [
          ...edit.operations,
          { op: "move", id: "gone", position: { x: 5, y: 8 } },
        ],
      })
    ).isError,
    true,
  );
  const commit = await tool("edit", { ...edit, apply: true });
  assert.equal(commit.revision, 2);
  assert.equal((await call("edit", { ...edit, apply: true })).isError, true);
  const undo = await tool("history", {
    designId: edit.designId,
    revision: 2,
    action: "undo",
    apply: true,
  });
  assert.deepEqual(undo.changes.nets.added, ["bus"]);
  assert.equal(
    (
      await tool("history", {
        designId: edit.designId,
        revision: 3,
        action: "redo",
        apply: true,
      })
    ).revision,
    4,
  );
  const csv = [
    "design,process,pvt,stage,workload,targetMHz,version,fmaxMHz,module,dynamicMw,leakageMw,areaMm2,param.Cache",
    "Example,28,TT,route,MAC,1200,A,1200,CPU,10,0,1,32",
    "Example,28,TT,route,MAC,1200,B,1300,CPU,11,1,1.2,32",
    "Example,28,TT,route,MAC,1200,C,1250,CPU,11,2,1.3,32",
    "Example,28,TT,route,MAC,1200,D,1250,CPU,9,0,1,16",
  ].join("\n");
  const { reportId } = await tool("ppa_import", { content: csv });
  const explored = await tool("ppa_explore", {
    reportId,
    objectives: "ppa",
    constraints: { maxPowerMw: 13, parameters: { Cache: "32" } },
    onlyFront: true,
    openInBrowser: true,
  });
  assert.equal(explored.feasible, 3);
  assert.deepEqual(
    explored.items.map((r) => r.version),
    ["A", "B"],
  );
  const compared = await tool("ppa_compare", {
    reportId,
    baseline: "A",
    versions: ["B"],
    openInBrowser: true,
  });
  assert.equal(compared.comparisons[1].powerMw.percent, 20);
  assert.equal(compared.comparisons[1].leakageMw.percent, undefined);
  assert.equal(
    (
      await call("ppa_compare", {
        reportId,
        baseline: "missing",
        versions: ["A"],
      })
    ).isError,
    true,
  );
  const row = {
    design: "SOC",
    process: "28",
    pvt: "TT",
    stage: "route",
    workload: "core",
    targetMHz: 1000,
    version: "A",
    module: "CPU",
    dynamicMw: 8,
    leakageMw: 2,
    areaMm2: 0.1,
    fmaxMHz: 1000,
  };
  const incomplete = await tool("ppa_import", {
    format: "json",
    content: JSON.stringify([
      row,
      { ...row, module: "RAM" },
      { ...row, version: "B" },
    ]),
  });
  assert.equal(incomplete.coverageDifferences, 1);
  assert.deepEqual(incomplete.sampleDifferences[0].missing, ["RAM"]);
  assert.equal(
    (
      await call("ppa_import", {
        content: JSON.stringify([
          row,
          { ...row, version: "C", stage: "other" },
        ]),
      })
    ).isError,
    true,
  );
  const link = await tool("open_editor", { designId: fanout.designId });
  const address = new URL(link.url);
  assert.equal(address.hostname, "127.0.0.1");
  const auth = { authorization: "Bearer " + address.hash.slice(1) };
  const state = await (
    await fetch(address.origin + "/project", { headers: auth })
  ).json();
  assert.equal(state.project.diagram.title, "Fanout");
  assert.equal(
    (
      await fetch(address.origin + "/project", {
        method: "POST",
        headers: { ...auth, "content-type": "application/json" },
        body: JSON.stringify({ revision: 0, project: state.project }),
      })
    ).status,
    409,
  );
  if (process.argv.includes("--browser")) {
    const { chromium, expect } = await import("@playwright/test");
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(7000);
      await page.goto(explored.url);
      await expect(page.getByLabel("功耗上限")).toHaveValue("13");
      await expect(page.getByLabel("三指标联合判定")).toBeChecked();
      await expect(
        page.getByRole("table", { name: "候选方案列表" }).locator("tbody tr"),
      ).toHaveCount(2);
      await page.getByText("查看明细").click();
      await page.getByText(/返回设计空间/).click();
      await page.goto(compared.url);
      await expect(page.getByLabel("基准方案")).toHaveValue("A");
      await expect(page.getByRole("table", { name: "指标差异" })).toContainText(
        "+20.0%",
      );
      await page.goto(link.url);
      const label = page.getByLabel("组件标签");
      const select = () => page.locator('[data-component-id="a"]').click();
      await select();
      await label.fill("From browser");
      await page
        .getByRole("button", { name: "同步到 Agent", exact: true })
        .click();
      await expect(page.getByText(/版本 2/).first()).toBeVisible();
      const read = async () =>
        (
          await tool("inspect", {
            designId: fanout.designId,
            scope: "components",
            id: "a",
          })
        ).items[0].label;
      assert.equal(await read(), "From browser");
      await page.getByRole("button", { name: "撤销同步" }).click();
      await expect(page.getByText(/版本 3/)).toBeVisible();
      assert.equal(await read(), "a");
      await select();
      await label.fill("Unsynced");
      await tool("edit", {
        designId: fanout.designId,
        revision: 3,
        apply: true,
        operations: [
          { op: "update_component", id: "a", changes: { label: "From MCP" } },
        ],
      });
      await page.getByText("载入版本 4").click();
      await expect(label).toHaveValue("Unsynced");
      await page.getByText("确认替换本地修改").click();
      await select();
      await expect(label).toHaveValue("From MCP");
    } finally {
      await browser.close();
    }
  }
  const exported = await request("tools/call", {
    name: "chipcanvas_export",
    arguments: { designId, format: "chipcanvas-json" },
  });
  assert.match(exported.content[0].text, /MCP smoke/);
} finally {
  child.stdin.end();
  lines.close();
  if (child.exitCode === null)
    await new Promise((resolve) => child.once("close", resolve));
}
