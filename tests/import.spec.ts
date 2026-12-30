import { expect, test } from "@playwright/test";
test("the playground imports files locally and preserves the last canvas on errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("http://127.0.0.1:4182");
  const input = page.getByLabel("导入设计文件");
  const load = (name: string, text: string) =>
    input.setInputFiles({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(text),
    });
  await load("pin.csv", "pin,label\n1,VIN\n2,VOUT");
  await expect(page.locator(".chipcanvas__pin")).toHaveCount(2);
  await load("balls.csv", "row,col,label\nA,1,GND");
  await expect(page.locator(".chipcanvas__ball-label")).toHaveText("GND");
  await load(
    "timer.svd",
    "<device><name>Timer</name><peripherals><peripheral><name>TIM1</name><baseAddress>0x1000</baseAddress><registers><register><name>EN</name><addressOffset>4</addressOffset></register></registers></peripheral></peripherals></device>",
  );
  await expect(page.getByRole("group",{name:"Device Memory Map"})).toBeVisible();
  await page.getByRole("button",{name:/TIM1.EN Register/}).click();
  await expect(page.getByRole("group",{name:"TIM1.EN Register"})).toBeVisible();
  await page.getByLabel("指定模块或外设").fill("top");
  await load(
    "chip.json",
    JSON.stringify({
      modules: {
        first: {},
        top: {
          ports: {
            a: { bits: [2], direction: "input" },
            b: { bits: [2], direction: "output" },
          },
        },
      },
    }),
  );
  await expect(page.locator(".chipcanvas__title")).toHaveText("top");
  await expect(page.locator("[data-net-id]")).toHaveCount(1);
  await load("bad.json", "{}");
  await expect(page.getByRole("alert")).toContainText("导入失败");
  await expect(page.locator(".chipcanvas__title")).toHaveText("top");
  expect(errors).toEqual([]);
});
