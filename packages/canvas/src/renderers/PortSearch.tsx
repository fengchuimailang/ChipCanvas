import { useState } from "react";
import type { ChipPort } from "@chipcanvas/core";

export function PortSearch({
  ports,
  locate,
}: {
  ports: ChipPort[];
  locate: (port: ChipPort) => void;
}) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [index, setIndex] = useState(0);
  function find() {
    const term = query.trim().toLowerCase();
    if (!term) return;
    const matches = ports.filter((port) =>
      [port.id, port.label, port.kind, ...(port.functions ?? [])]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(term)),
    );
    if (!matches.length) {
      setMessage("无匹配");
      return;
    }
    const current = index % matches.length;
    setMessage(`${current + 1}/${matches.length}`);
    setIndex(current + 1);
    locate(matches[current]);
  }
  return (
    <div className="chipcanvas__search">
      <input
        type="search"
        placeholder="引脚、功能或编号"
        aria-label="查找引脚"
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
        定位引脚
      </button>
    </div>
  );
}
