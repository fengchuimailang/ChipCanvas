import { useState } from "react";
import type { ChipComponent } from "@chipcanvas/core";

export function ComponentSearch({
  components,
  locate,
}: {
  components: ChipComponent[];
  locate: (item: ChipComponent) => void;
}) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [index, setIndex] = useState(0);
  function find() {
    const term = query.trim().toLowerCase();
    if (!term) return;
    const matches = components.filter(
      (c) =>
        c.id.toLowerCase().includes(term) ||
        c.label.toLowerCase().includes(term),
    );
    if (!matches.length) {
      setMessage("无匹配");
      return;
    }
    const i = index % matches.length;
    setMessage(`${i + 1}/${matches.length}`);
    setIndex(i + 1);
    locate(matches[i]);
  }
  return (
    <div className="chipcanvas__search">
      <input
        type="search"
        placeholder="组件名称或 ID"
        aria-label="查找组件"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setMessage("");
          setIndex(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            find();
          }
        }}
      />
      <span aria-live="polite">{message}</span>
      <button type="button" onClick={find} disabled={!query.trim()}>
        定位
      </button>
    </div>
  );
}
