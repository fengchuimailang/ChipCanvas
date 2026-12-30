# @chipcanvas/document

Create a bilingual figure index and standalone print SVGs from a ChipCanvas SVD project.
Use `publication(project).render(figureId)` for individual sheets or
`await exportDocument(project)` to generate a ZIP with the editable project, SVGs,
a Markdown index, a manifest and validation diagnostics. An optional asynchronous
rasterizer adds a PNG next to every SVG.
