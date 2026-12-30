# Changelog

## 2.0.0-alpha.0 (unreleased)

- Added SVD memory maps, peripheral register tables and bit-field illustrations with bilingual captions, print themes and ZIP publication.
- Added revision-aware SVD merges, draft recovery and document operations for the editor and MCP.
- Replaced single-view project files with schema version 2. Previous project files and browser drafts remain separate.

## 1.4.0 - 2026-12-29

This release includes the 1.1 through 1.3 development milestones.

### Added

- Delivered a standalone Node.js MCP server and website onboarding with a copyable Agent prompt and client configuration.
- Added PPA CSV and JSON import, constrained Pareto search, module coverage checks and baseline comparisons for up to four designs through MCP. Local charts open with the same filters and selections.
- Added optional initial settings to the React PpaExplorer.
- Added an on-demand local browser editor with two-way MCP synchronization, change previews and conflict handling.
- Added atomic MCP design creation and edits, layout changes, revision checks and undo/redo history.

### Improved

- Improved obstacle avoidance for architecture wires and added regression tests with OpenTitan geometry.
- Expanded CMSIS-SVD register and cluster `derivedFrom` definitions and retained access metadata for register fields.
- Preserved pin kind, direction and alternate functions from package CSV imports, with pin search and semantic pin colors in the React canvas.
- Added configurable PNG export scale and background handling through `exportOptions`.
- Added a large-canvas browser performance attachment and coverage for pin search and imported metadata.
- Added the local stdio `@chipcanvas/mcp` server with in-memory design sessions,
  structural import for Verilog and SPICE, inspection and tracing tools, layout
  previews, and standalone SVG/JSON export.

## 1.0.0 - 2026-12-29

First stable release of the seven ChipCanvas libraries, the browser editor and PPA analysis site. The features developed in the v0.11 through v0.14 milestones ship together in this release. Existing diagram data and editor projects remain supported. Review the [upgrade guide](README.md#upgrading-from-v0x) for project validation, draft storage and module coverage checks.

### v0.14 highlights

- Added a home page with an interactive SoC overview and links to individual gallery samples.
- Manage local projects in the docs editor. Start with a blank canvas, RV32 SoC, clock tree, Mesh or AXI template. Copy, rename, switch and delete projects independently.
- Added workspace installation, migration and recovery guidance, package READMEs and package metadata.
- Added Firefox and WebKit tests for the editor, home page and PPA views.

### v0.13 highlights

- Validate imported projects and local snapshots before opening them. Contain rendering failures in the editor.
- Added opt-in editor drafts with automatic recovery, separate from manual saves. Enabled drafts on the site and playground.
- Report module coverage differences in the PPA overview and explorer.

### v0.12 highlights

- Added `PpaExplorer` and `#/ppa/explore` for interactive Pareto projections, joint PPA analysis and comparisons of up to four designs against a selectable baseline.
- Added `filterDesigns`, `paretoFront` and `compareDesigns` to `@chipcanvas/ppa`. Optional `param.*` columns in CSV and JSON describe design choices.
- Added `defaultVersion` to `PpaDashboard` to open the selected design's module breakdown.

### v0.11 highlights

- Added `@chipcanvas/ppa` for CSV and JSON import, unit conversion and per-version totals with condition checks.
- Added `PpaDashboard` to React and a `#/ppa` analysis page with downloadable synthetic data, linked power and area charts, and selectable version trends.

## 0.10.0 - 2026-12-29

### Added

- Added the `DiagramEditor` React component with a grouped toolbar, keyboard shortcuts, and a property panel.
- Added component creation, component deletion, and component property editing.
- Added connection creation by selecting a source component and a target component.
- Added connection selection, labels, types, bus and arrow settings, and connection deletion.
- Added a unified editor history for diagram changes and canvas layout changes with undo and redo shortcuts.
- Added local project save and restore through `localStorage`.
- Added `.chipcanvas.json` project import and export.
- Added the documentation editor page at `#/editor`.
- Added an npm release workflow triggered by `v*` tags.

### Verification

- TypeScript build and type checks pass.
- Package smoke tests pass.
- The browser suite covers the editor and the existing gallery and interaction scenarios.

