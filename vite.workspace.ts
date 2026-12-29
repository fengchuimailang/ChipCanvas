import { fileURLToPath } from "node:url";

// Only alias the JS entries in dev. Production builds check the published
// entry points, and subpaths such as @chipcanvas/react/style.css stay intact.
export const workspaceAliases = [
  {
    find: /^@chipcanvas\/ppa$/,
    replacement: fileURLToPath(new URL("./packages/ppa/src/index.ts", import.meta.url)),
  },
  {
    find: /^@chipcanvas\/symbols$/,
    replacement: fileURLToPath(
      new URL("./packages/symbols/src/index.ts", import.meta.url),
    ),
  },
  {
    find: /^@chipcanvas\/icons\/react$/,
    replacement: fileURLToPath(
      new URL("./packages/icons/src/react.tsx", import.meta.url),
    ),
  },
  {
    find: /^@chipcanvas\/themes$/,
    replacement: fileURLToPath(
      new URL("./packages/themes/src/index.ts", import.meta.url),
    ),
  },
  {
    find: /^@chipcanvas\/icons$/,
    replacement: fileURLToPath(
      new URL("./packages/icons/src/index.ts", import.meta.url),
    ),
  },
  {
    find: /^@chipcanvas\/importers$/,
    replacement: fileURLToPath(
      new URL("./packages/importers/src/index.ts", import.meta.url),
    ),
  },
  {
    find: /^@chipcanvas\/core$/,
    replacement: fileURLToPath(
      new URL("./packages/core/src/index.ts", import.meta.url),
    ),
  },
  {
    find: /^@chipcanvas\/react$/,
    replacement: fileURLToPath(
      new URL("./packages/react/src/index.tsx", import.meta.url),
    ),
  },
];
