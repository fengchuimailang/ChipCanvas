/** The caller owns the current snapshot. A new edit always discards redo. */
export class EditHistory<T> {
  private past: T[] = [];
  private future: T[] = [];
  constructor(private limit = 30) {}
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  peek(action: "undo" | "redo") {
    return (action === "undo" ? this.past : this.future).at(-1);
  }
  record(current: T, action: "undo" | "redo" | "edit" = "edit") {
    if (action === "undo") {
      if (!this.canUndo) throw new Error("没有可撤销的修改");
      this.past.pop();
      this.future.push(current);
    } else {
      if (action === "redo") {
        if (!this.canRedo) throw new Error("没有可重做的修改");
        this.future.pop();
      } else this.future = [];
      this.past.push(current);
      if (this.past.length > this.limit) this.past.shift();
    }
  }
}
