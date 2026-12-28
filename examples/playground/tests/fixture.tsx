import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { ChipCanvas, type ChipDiagram, type ChipView } from "@chipcanvas/react";
import "@chipcanvas/react/style.css";

const diagram: ChipDiagram = {
  title: "Fixture",
  components: ["a", "b", "fixed", "hidden"].map((id, layer) => ({
    id,
    label: id,
    layer,
    width: 100,
    height: 60,
  })),
  connections: [
    { id: "wire", source: "a", target: "b" },
    { id: "invisible", source: "b", target: "hidden" },
  ],
};
const initial: ChipView = {
  id: "test",
  kind: "architecture",
  placements: {
    a: { x: 40, y: 40 },
    b: { x: 240, y: 160 },
    fixed: { x: 480, y: 90, locked: true },
    hidden: { x: 720, y: 190, visible: false },
  },
};
function Host() {
  const [view, setView] = useState(initial);
  const [calls, setCalls] = useState(0);
  return (
    <>
      <output>{calls}</output>
      <ChipCanvas
        diagram={diagram}
        view={view}
        onViewChange={(next) => {
          setView(next);
          setCalls((n) => n + 1);
        }}
      />
      <ChipCanvas diagram={diagram} view={initial} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Host />
  </StrictMode>,
);
