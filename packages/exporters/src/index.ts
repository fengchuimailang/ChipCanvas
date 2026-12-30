import { sceneFont, type Scene } from "@chipcanvas/primitives";
export * from "./browser.js";
export function xml(raw: string) {
  return String(raw)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function sceneSvg(scene: Scene<unknown>) {
  const { title, width, height, widthMm, inset } = scene;
  const body = scene.marks
    .map((mark) => {
      if (mark.kind === "rect") {
        const { x, y, width, height } = mark.bounds;
        return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${xml(mark.fill)}" stroke="${xml(mark.stroke)}" stroke-width=".55"/>`;
      }
      return `<text x="${mark.x}" y="${mark.y}" font-size="${mark.size}" fill="${xml(mark.fill)}"${mark.bold ? ' font-weight="700"' : ""}${mark.center ? ' text-anchor="middle"' : ""}>${xml(mark.value)}</text>`;
    })
    .join("");
  return {
    width,
    height,
    markup: `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${xml(title)}" width="${widthMm}mm" height="${height}pt" viewBox="0 0 ${width} ${height}"><title>${xml(title)}</title><rect width="100%" height="100%" fill="white"/><g transform="translate(${inset} ${inset})" font-family="${sceneFont}">${body}</g></svg>`,
  };
}
