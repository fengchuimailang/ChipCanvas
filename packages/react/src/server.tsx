import { drawingForView } from "@chipcanvas/diagrams";
import { sceneSvg } from "@chipcanvas/exporters";
import { renderToStaticMarkup } from "react-dom/server";
import { ChipCanvas, type ChipCanvasProps } from "@chipcanvas/canvas";

export type StaticSvgRenderOptions = Pick<
  ChipCanvasProps,
  "diagram" | "view" | "theme" | "renderMode" | "layoutOptions"
>;

export type StaticSvgRenderResult = {
  markup: string;
  width: number;
  height: number;
};

const staticStyles = `
.chipcanvas__timing-label {
  fill: #111827;
  font-size: 13px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.chipcanvas__timing-wave {
  fill: none;
  stroke: #111827;
  stroke-width: 2;
}
.chipcanvas__timing-value {
  fill: #334155;
  font-size: 11px;
  font-weight: 650;
}
.chipcanvas__timing-marker {
  fill: none;
  stroke: #b91c1c;
  stroke-width: 1.5;
  stroke-dasharray: 5 4;
}
.chipcanvas__timing-axis {
  fill: none;
  stroke: #64748b;
  stroke-width: 1.5;
}
.chipcanvas__timing-tick {
  fill: #64748b;
  font-size: 11px;
}

.chipcanvas__component rect,.chipcanvas__component ellipse{stroke:#111827;stroke-width:2}
.chipcanvas__component-label{fill:#111827}
.chipcanvas__description{fill:#64748b}
.chipcanvas__group{fill:#718096}
.chipcanvas__component-label{font-family:Arial,sans-serif;font-size:14px;font-weight:650}
.chipcanvas__component-description{font-family:Arial,sans-serif;font-size:11px}
.chipcanvas__edge-label{font-family:Arial,sans-serif;font-size:12px}
.chipcanvas__group-title{font-family:Arial,sans-serif;font-weight:700}
.chipcanvas__port-label,.chipcanvas__pin-number{font-family:Arial,sans-serif;font-size:12px}
.chipcanvas__register-label{font-family:Arial,sans-serif;font-size:14px;font-weight:650}
.chipcanvas__register-field,.chipcanvas__register-bit{font-family:Arial,sans-serif;font-size:11px}
.chipcanvas__edge-label{fill:#334155;text-anchor:middle}
.chipcanvas__component-pin{fill:#111827;font-size:12px;font-weight:650}
.chipcanvas__symbol-label{fill:#111827;font-size:13px;font-weight:650}
.chipcanvas__svg[data-themed] .chipcanvas__component:not([data-legend-color])>:is(rect,ellipse:first-child){fill:var(--cc-node)!important;stroke:var(--cc-line)}
.chipcanvas__svg[data-themed] :is(.chipcanvas__component-label,.chipcanvas__edge-label,.chipcanvas__symbol-label,.chipcanvas__component-pin){fill:var(--cc-ink)}
.chipcanvas__svg[data-themed] :is(.chipcanvas__description,.chipcanvas__group){fill:var(--cc-muted)}
.chipcanvas__svg[data-themed] .chipcanvas__symbol path{stroke:var(--cc-line)}
`;

/** Render the same ChipCanvas scene without browser APIs or event handlers. */
export function renderSvgMarkup(
  options: StaticSvgRenderOptions,
): StaticSvgRenderResult {
  const pages = drawingForView(options.diagram, options.view);
  if (pages) return sceneSvg(pages[0]);
  const html = renderToStaticMarkup(
    <ChipCanvas {...options} className="chipcanvas--static" />,
  );
  const start = html.indexOf("<svg");
  const end = html.indexOf("</svg>", start);
  if (start < 0 || end < 0) throw new Error("ChipCanvas 未生成 SVG");
  const svg = html.slice(start, end + "</svg>".length);
  const withNamespace = svg.replace(
    /^<svg\b/,
    '<svg xmlns="http://www.w3.org/2000/svg"',
  );
  const styled = withNamespace.replace(">", `><style>${staticStyles}</style>`);
  const viewBox = styled.match(/\bviewBox="[^"]+"/i)?.[0] ?? "";
  const values = viewBox
    .replace(/^viewBox="|"$/g, "")
    .trim()
    .split(/\s+/)
    .map(Number);
  return {
    markup: styled,
    width: values[2] || 900,
    height: values[3] || 480,
  };
}
