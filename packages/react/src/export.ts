function exportMarkup(
  svg: SVGSVGElement | null,
): { markup: string; width: number; height: number } | undefined {
  if (!svg) return undefined;
  const parts = (svg.getAttribute("viewBox") ?? "0 0 900 480")
    .split(/\s+/)
    .map(Number);
  const width = parts[2] || 900;
  const height = parts[3] || 480;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  inlineExportStyles(svg, clone);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.removeAttribute("class");
  const background = clone.querySelector("rect");
  if (background) {
    background.setAttribute("x", String(parts[0] || 0));
    background.setAttribute("y", String(parts[1] || 0));
    background.setAttribute("width", String(width));
    background.setAttribute("height", String(height));
  }
  return {
    markup: new XMLSerializer().serializeToString(clone),
    width,
    height,
  };
}

export function exportSvgFile(svg: SVGSVGElement | null, title: string) {
  const exported = exportMarkup(svg);
  if (!exported) return;
  downloadBlob(
    new Blob([exported.markup], { type: "image/svg+xml" }),
    `${title.replace(/\s+/g, "-")}.svg`,
  );
}

export function exportPngFile(svg: SVGSVGElement | null, title: string) {
  const exported = exportMarkup(svg);
  if (!exported) return;
  const url = URL.createObjectURL(
    new Blob([exported.markup], { type: "image/svg+xml" }),
  );
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = exported.width * 2;
    canvas.height = exported.height * 2;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#f8fafc";
      context.fillRect(0, 0, canvas.width, canvas.height);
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

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
