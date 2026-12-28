import { useState } from "react";

export function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div className="code-block">
      <button type="button" onClick={copy}>
        {copied ? "已复制" : "复制"}
      </button>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}