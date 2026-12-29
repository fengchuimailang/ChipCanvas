import { execFileSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { build } from "esbuild";

const destination = resolve(process.argv[2] ?? ".");
const root = import.meta.dirname;
const stage = mkdtempSync(join(tmpdir(), "chipcanvas-mcp-"));
try {
  const { version, type, license, repository, bin, engines, description } =
    JSON.parse(readFileSync(join(root, "package.json")));
  writeFileSync(
    join(stage, "package.json"),
    JSON.stringify(
      {
        name: "@chipcanvas/mcp-standalone",
        version,
        type,
        license,
        repository,
        bin,
        engines,
        description,
      },
      null,
      2,
    ),
  );
  mkdirSync(join(stage, "dist"));
  for (const file of ["README.md", "dist/live.js", "dist/live.css"])
    copyFileSync(join(root, file), join(stage, file));
  copyFileSync(join(root, "../../LICENSE"), join(stage, "LICENSE"));
  const outfile = join(stage, "dist/index.js");
  const result = await build({
    absWorkingDir: root,
    entryPoints: ["dist/index.js"],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    metafile: true,
    legalComments: "eof",
    minify: true,
    banner: {
      js: 'import { createRequire as nodeRequire } from "node:module"; const require = nodeRequire(import.meta.url);',
    },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  chmodSync(outfile, 0o755);
  const notices = new Map();
  for (const input of Object.keys(result.metafile.inputs)) {
    if (!input.includes("node_modules/")) continue;
    let dir = dirname(resolve(root, input));
    while (dir !== dirname(dir)) {
      const files = readdirSync(dir);
      const license = files.find((name) =>
        /^licen[sc]e(\.(md|txt))?$/i.test(name),
      );
      if (license && files.includes("package.json")) {
        const pkg = JSON.parse(readFileSync(join(dir, "package.json")));
        notices.set(
          pkg.name + "@" + pkg.version,
          readFileSync(join(dir, license), "utf8").trim(),
        );
        break;
      }
      dir = dirname(dir);
    }
    if (dir === dirname(dir)) throw new Error("Missing license for " + input);
  }
  writeFileSync(
    join(stage, "THIRD_PARTY_NOTICES.txt"),
    [...notices]
      .sort()
      .map(([name, text]) => name + "\n" + text + "\n")
      .join("\n"),
  );
  mkdirSync(destination, { recursive: true });
  execFileSync(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["pack", "--ignore-scripts", "--pack-destination", destination],
    { cwd: stage, stdio: "inherit" },
  );
} finally {
  rmSync(stage, { recursive: true, force: true });
}
