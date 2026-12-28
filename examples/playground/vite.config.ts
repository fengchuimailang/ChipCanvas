import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

import { workspaceAliases } from "../../vite.workspace";

export default defineConfig(({ command }) => ({
  resolve: { alias: command === "serve" ? workspaceAliases : [] },
  plugins: [react()],
}));
