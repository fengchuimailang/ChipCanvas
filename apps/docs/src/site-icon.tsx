import type { CSSProperties } from "react";

const paths = {
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  code: "m7 6-6 6 6 6M17 6l6 6-6 6M14 4l-4 16",
  edit: "M4 16 16 4l4 4L8 20H4v-4Zm9-9 4 4",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  external:
    "M14 3h7v7m0-7L10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5",
  copy: "M9 9h12v12H9zM15 9V3H3v12h6",
  check: "m5 12 4 4L19 6",
  terminal: "m4 6 6 6-6 6m9 0h7",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M6 18 18 6",
} as const;

export function SiteIcon({
  name,
  style,
}: {
  name: keyof typeof paths;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
