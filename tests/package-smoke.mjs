// Consume the actual tarballs outside the workspace, without a registry publish.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const tmp = mkdtempSync(join(tmpdir(), "chipcanvas-consumer-"));
const host = createRequire(
  new URL("../apps/playground/package.json", import.meta.url),
);
const pnpm = (cwd, ...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd,
    stdio: "inherit",
  });
try {
  for (const name of readdirSync("packages")) {
    pnpm("packages/" + name, "pack", "--pack-destination", tmp);
  }
  const local = Object.fromEntries(
    readdirSync(tmp)
      .filter((file) => file.endsWith(".tgz"))
      .map((file) => ["@chipcanvas/" + file.split("-")[1], "file:./" + file]),
  );
  writeFileSync(
    join(tmp, "package.json"),
    JSON.stringify({
      private: true,
      dependencies: {
        ...local,
        react: host("react/package.json").version,
        "react-dom": host("react-dom/package.json").version,
      },
      pnpm: { overrides: local },
    }),
  );
  pnpm(
    tmp,
    "install",
    "--prefer-offline",
    "--ignore-scripts",
    "--no-frozen-lockfile",
  );
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import assert from "node:assert/strict";
    import {readFileSync} from "node:fs";
    import {createElement} from "react";
    import {renderToStaticMarkup} from "react-dom/server";
    import {importPinCsv} from "@chipcanvas/importers";
    assert.equal(importPinCsv("pin,label\\n1,GND").diagram.ports[0].label,"GND");
    import {Cpu} from "@chipcanvas/icons/react";
    assert.match(renderToStaticMarkup(createElement(Cpu)),/<path/);
    import {ChipCanvas, PpaDashboard, PpaExplorer, parseProject} from "@chipcanvas/react";
    import {createPpaReport} from "@chipcanvas/ppa";
    const report=createPpaReport([{design:"Smoke",process:"28 nm",pvt:"TT",stage:"route",workload:"test",targetMHz:100,version:"v1",fmaxMHz:110,module:"DMA",dynamicMw:2,leakageMw:1,areaMm2:.1}]);
    assert.match(renderToStaticMarkup(createElement(PpaDashboard,{report})),/DMA/);
    assert.match(renderToStaticMarkup(createElement(PpaExplorer,{report})),/Pareto/);
    assert.match(readFileSync(new URL("./ppa.css",import.meta.resolve("@chipcanvas/react/style.css")),"utf8"),/cc-ppa__tree/);
    import {createServer} from "@chipcanvas/mcp";
    import {layoutDiagram} from "@chipcanvas/layout"; import {createProject} from "@chipcanvas/core";
    const diagram={title:"Smoke",components:[{id:"cpu",label:"CPU",layer:0}],connections:[]};
    assert.deepEqual(parseProject(JSON.stringify(createProject(diagram))),createProject(diagram));
    for (const name of ["core","layout","primitives","diagrams","canvas","editor","exporters","document","icons","importers","ppa","react","symbols","themes","mcp"]) {
      const root = "./node_modules/@chipcanvas/" + name + "/";
      const metadata = JSON.parse(readFileSync(root+"package.json","utf8"));
      assert.equal(metadata.license, "MIT");
      assert.equal(metadata.repository.directory,"packages/"+name);
      assert.ok(readFileSync(root+"README.md","utf8").includes("@chipcanvas/"+name));
    }
    assert.ok(layoutDiagram(diagram).positions.cpu);
    import {editProject} from "@chipcanvas/editor";
    import {operations} from "@chipcanvas/editor/schema";
    import {ProjectEditor} from "@chipcanvas/react";
    const project=editProject(createProject(diagram),operations.parse([{op:"update_component",id:"cpu",changes:{label:"Control"}}]));
    assert.match(renderToStaticMarkup(createElement(ProjectEditor,{project})),/Control/);
    assert.match(readFileSync(new URL(import.meta.resolve("@chipcanvas/canvas/style.css")),"utf8"),/chipcanvas__svg/);
    assert.match(renderToStaticMarkup(createElement(ChipCanvas,{diagram})),/CPU/);
    assert.ok(createServer());
  `,
    ],
    { cwd: tmp, stdio: "inherit" },
  );
  // The Release CLI must work without access to the workspace or a registry.
  const standalone = mkdtempSync(join(tmpdir(), "chipcanvas-standalone-"));
  try {
    execFileSync(
      process.execPath,
      ["packages/mcp/pack-standalone.mjs", standalone],
      {
        stdio: "inherit",
      },
    );
    const [archive] = readdirSync(standalone);
    execFileSync("tar", ["-xzf", archive], { cwd: standalone });
    execFileSync(
      process.execPath,
      [
        join(process.cwd(), "tests/mcp-smoke.mjs"),
        "--",
        process.execPath,
        "package/dist/index.js",
      ],
      { cwd: standalone, stdio: "inherit", timeout: 45000 },
    );
  } finally {
    rmSync(standalone, { recursive: true, force: true });
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
