import { Component, type ReactNode } from "react";
import type { EditorProject } from "./project.js";

// Keep the last committed document. A failed render never replaces the recovery point.
export class ProjectBoundary extends Component<{
  project: EditorProject;
  children: ReactNode;
  onRecover: (project: EditorProject) => void;
}> {
  state = { failed: false };
  private lastGood = this.props.project;
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate() {
    if (!this.state.failed) this.lastGood = this.props.project;
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert">
        无法显示此项目。
        <button
          type="button"
          onClick={() => {
            this.props.onRecover(this.lastGood);
            this.setState({ failed: false });
          }}
        >
          恢复上一份图纸
        </button>
      </div>
    );
  }
}
