export type ChipTheme = {
  paper: string;
  node: string;
  ink: string;
  line: string;
  accent: string;
  muted: string;
};
export const themes = {
  blueprint: {
    paper: "#eff6ff",
    node: "#dbeafe",
    ink: "#172554",
    line: "#5276a9",
    accent: "#1d4ed8",
    muted: "#365784",
  },
  jade: {
    paper: "#f3faf7",
    node: "#cff5e6",
    ink: "#123831",
    line: "#377568",
    accent: "#047857",
    muted: "#346357",
  },
  graphite: {
    paper: "#f5f5f4",
    node: "#e7e5e4",
    ink: "#1c1917",
    line: "#57534e",
    accent: "#9a3412",
    muted: "#44403c",
  },
} satisfies Record<string, ChipTheme>;
export type ThemeName = keyof typeof themes;
