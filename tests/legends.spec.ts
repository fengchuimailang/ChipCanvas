import {projectFile} from "./project";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("TMS570 domains survive themes and export, can be highlighted and hidden", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4182");
  const legend = page.locator("[data-legend-id=power-domains]");
  await expect(legend.getByRole("button")).toHaveCount(6);
  await expect(page.locator("[data-component-id=legend]")).toHaveCount(0);
  await page.locator(".cc-picker summary").click();
  await page.getByLabel("主题", { exact: true }).selectOption("jade");
  const emif = page.locator("[data-component-id=emif]");
  await expect(emif.locator("rect")).toHaveCSS("fill", "rgb(60, 187, 234)");
  await legend.getByRole("button", { name: "高亮 #5" }).press("Enter");
  await expect(emif).toHaveAttribute("data-traced", "true");
  await expect(page.locator("[data-component-id=mdio]")).toHaveAttribute(
    "data-traced",
    "true",
  );
  await expect(page.locator("[data-component-id=eqep]")).not.toHaveAttribute(
    "data-traced",
    "true",
  );
  const data = page.locator("[data-net-id=emif-data] path").last();
  for (const attr of ["marker-start", "marker-end"])
    await expect(data).toHaveAttribute(attr, /url/);
  await expect(page.locator('[data-port-id="dap-TMS"] text')).toHaveAttribute(
    "transform",
    /rotate\(-90\)/,
  );
  await page.locator("[data-net-id=pcr3-dcan1]").press("Enter");
  await expect(
    page.locator("[data-net-id=bottom-bus] path").last(),
  ).toHaveAttribute("stroke", "#047857");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出 SVG" }).click();
  const exported = await readFile(await (await download).path(), "utf8");
  expect(exported).toContain('data-legend-id="power-domains"');
  expect(exported).toContain("Power domains");
  expect(exported).toContain('marker-start="url(#');
  await page.getByRole("button", { name: "图例", exact: true }).click();
  await expect(legend).toHaveCount(0);
  await expect(emif.locator("rect")).toHaveCSS("fill", "rgb(60, 187, 234)");
});

test("edit, bind, drag, undo, save and reopen multiple legends", async ({
  page,
}) => {
  await page.goto("/#/editor");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("图例设置").click();
  await button("按组件颜色生成").click();
  const legend = page.locator("[data-legend-id=legend-1]");
  await page.getByLabel("图例标题").fill("Power");
  await page.getByLabel("图例标签 1").fill("Always on");
  await page.getByLabel("图例颜色 1").fill("#abcdff");
  const cpu = page.locator("[data-component-id=cpu]");
  await expect(cpu.locator("rect").first()).toHaveCSS(
    "fill",
    "rgb(171, 205, 255)",
  );
  const original = await legend.getAttribute("transform");
  await legend.scrollIntoViewIfNeeded();
  const box = (await legend.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 30, { steps: 3 });
  await page.mouse.up();
  await expect(legend).not.toHaveAttribute("transform", original!);
  const moved = await legend.getAttribute("transform");
  await button("撤销").click();
  await expect(legend).toHaveAttribute("transform", original!);
  await button("重做").click();
  await expect(legend).toHaveAttribute("transform", moved!);
  await page.getByLabel("显示此图例").uncheck();
  await expect(legend).toHaveCount(0);
  await page.getByLabel("显示此图例").check();
  await button("添加图例").click();
  const second = page.locator("[data-legend-id=legend-2]");
  await page.getByLabel("图例类型").selectOption("line");
  await page.getByLabel("图例样式 1").selectOption("dashed");
  await expect(second.locator("path[stroke-dasharray]")).toHaveCount(1);
  await page.getByLabel("图例类型").selectOption("symbol");
  await page.getByLabel("图例样式 1").selectOption("diamond");
  await expect(second.locator("path")).toHaveCount(1);
  await page.getByLabel("图例类型").selectOption("gradient");
  await expect(second.locator("stop")).toHaveCount(2);
  const png = page.waitForEvent("download");
  await button("导出 PNG").click();
  const raster = await readFile(await (await png).path());
  const pixel = await page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const swatch = document.querySelector<SVGGraphicsElement>(
        "[data-legend-id=legend-1] rect[fill='#abcdff']",
      )!;
      const { x, y } = new DOMPoint(15, 0)
        .matrixTransform(swatch.getScreenCTM()!)
        .matrixTransform(swatch.ownerSVGElement!.getScreenCTM()!.inverse());
      return Array.from(context.getImageData(2 * x, 2 * y, 1, 1).data);
    },
    "data:image/png;base64," + raster.toString("base64"),
  );
  expect(pixel).toEqual([171, 205, 255, 255]);
  await cpu.click();
  await page.getByLabel("关联图例").selectOption("1");
  await expect(cpu.locator("rect").first()).toHaveCSS(
    "fill",
    "rgb(205, 234, 229)",
  );
  await button("保存本地").click();
  await page.reload();
  await expect(legend).toHaveAttribute("transform", moved!);
  await expect(second.locator("stop")).toHaveCount(2);
  await button("图例设置").click();
  await page.getByLabel("选择图例").selectOption("legend-2");
  await button("删除图例").click();
  await expect(second).toHaveCount(0);
  await expect(legend).toHaveCount(1);
});

test("TMS570 template reopens and malformed legend imports preserve the project", async ({
  page,
}) => {
  await page.goto("/#/editor");
  await page.getByRole("button", { name: /新建项目/ }).click();
  await page.getByLabel("项目名称").fill("MCU");
  await page.getByRole("radio", { name: /TMS570/ }).check();
  await page.getByRole("button", { name: "创建项目" }).click();
  await expect(page.getByText("已打开本地项目")).toBeVisible();
  const project = {
    diagram: { title: "bad", components: [], connections: [] },
    view: {
      kind: "architecture",
      id: "bad",
      placements: {},
      legends: [{ id: "bad", type: "gradient", items: 4 }],
    },
  };
  await page.getByLabel("导入项目文件").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(projectFile(project)),
  });
  await expect(page.getByText(/项目文件格式无效/)).toBeVisible();
  await expect(page.locator("[data-legend-id]")).toHaveCount(1);
});
