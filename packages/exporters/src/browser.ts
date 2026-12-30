export type ExportOptions = {
  /** Raster multiplier for PNG export. Defaults to 2. */
  scale?: number;
  /** Override the paper color. Use null for a transparent raster background. */
  background?: string | null;
};

function exportMarkup(
  svg: SVGSVGElement | null,
  options: ExportOptions = {},
):
  | { markup: string; width: number; height: number; background: string | null }
  | undefined {
  if (!svg) return undefined;
  const parts = (svg.getAttribute("viewBox") ?? "0 0 900 480")
    .split(/\s+/)
    .map(Number);
  const width = parts[2] || 900;
  const height = parts[3] || 480;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  inlineExportStyles(svg, clone);
  clone.querySelectorAll("[data-editor-only]").forEach((el) => el.remove());
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.removeAttribute("class");
  const background = Array.from(clone.children).find(
    (element) => element.tagName.toLowerCase() === "rect",
  ) as SVGRectElement | undefined;
  const sourceBackground = Array.from(svg.children).find(
    (element) => element.tagName.toLowerCase() === "rect",
  ) as SVGRectElement | undefined;
  const backgroundColor =
    options.background === undefined
      ? (sourceBackground?.getAttribute("fill") ??
        (sourceBackground
          ? window.getComputedStyle(sourceBackground).fill
          : null))
      : options.background;
  if (background) {
    background.setAttribute("x", String(parts[0] || 0));
    background.setAttribute("y", String(parts[1] || 0));
    background.setAttribute("width", String(width));
    background.setAttribute("height", String(height));
    if (options.background !== undefined) {
      const fill = backgroundColor ?? "none";
      background.setAttribute("fill", fill);
      background.style.setProperty("fill", fill);
    }
  }
  return {
    markup: new XMLSerializer().serializeToString(clone),
    width,
    height,
    background: backgroundColor === "none" ? null : backgroundColor,
  };
}

export function exportSvgFile(
  svg: SVGSVGElement | null,
  title: string,
  options?: ExportOptions,
) {
  const exported = exportMarkup(svg, options);
  if (!exported) return;
  downloadBlob(
    new Blob([exported.markup], { type: "image/svg+xml" }),
    `${title.replace(/\s+/g, "-")}.svg`,
  );
}

export function exportPngFile(
  svg: SVGSVGElement | null,
  title: string,
  options: ExportOptions = {},
) {
  const exported = exportMarkup(svg, options);
  if (!exported) return;
  const url = URL.createObjectURL(
    new Blob([exported.markup], { type: "image/svg+xml" }),
  );
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    const scale = Number.isFinite(options.scale)
      ? Math.min(8, Math.max(0.25, options.scale!))
      : 2;
    canvas.width = Math.round(exported.width * scale);
    canvas.height = Math.round(exported.height * scale);
    const context = canvas.getContext("2d");
    if (context) {
      if (exported.background) {
        context.fillStyle = exported.background;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, `${title.replace(/\s+/g, "-")}.png`);
      });
    }
    URL.revokeObjectURL(url);
  };
  image.onerror = () => URL.revokeObjectURL(url);
  image.src = url;
}

const exportStyleProperties = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
  "letter-spacing",
  "text-transform",
  "paint-order",
  "opacity",
];

/** 把画布 CSS 计算样式内联到导出副本，使独立 SVG 文件脱离样式表仍正确渲染。 */
function inlineExportStyles(source: SVGSVGElement, clone: SVGSVGElement) {
  const sourceElements = [source, ...source.querySelectorAll("*")];
  const cloneElements = [clone, ...clone.querySelectorAll("*")];
  sourceElements.forEach((element, index) => {
    const computed = window.getComputedStyle(element);
    const target = cloneElements[index];
    if (!(target instanceof SVGElement)) return;
    for (const property of exportStyleProperties) {
      const value = computed.getPropertyValue(property);
      if (value) target.style.setProperty(property, value);
    }
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function rasterize(page: {
  width: number;
  height: number;
  markup: string;
}) {
  const image = new Image();
  const url = URL.createObjectURL(
    new Blob([page.markup], { type: "image/svg+xml" }),
  );
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((page.width * 300) / 72);
    canvas.height = Math.round((page.height * 300) / 72);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("浏览器无法生成 PNG");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("PNG 尺寸过大");
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}
