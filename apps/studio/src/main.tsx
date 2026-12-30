import { createRoot } from "react-dom/client";
import "@chipcanvas/react/style.css";
import { EditorPage } from "./editor";
createRoot(document.getElementById("root")!).render(<EditorPage />);
