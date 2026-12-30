import { useCopy } from "./use-copy";
import { SiteIcon } from "./site-icon";

export function CodeBlock({ code }: { code: string }) {
  const { status, copy } = useCopy(code);
  return (
    <div className="code-block">
      <button type="button" onClick={copy} aria-live="polite">
        <SiteIcon name={status === "copied" ? "check" : "copy"} />
        {status === "copied" ? "已复制" : "复制"}
      </button>
      <pre tabIndex={0}>
        <code>{code}</code>
      </pre>
      {status === "manual" && (
        <p role="status" className="copy-error">
          无法访问剪贴板，请选中上方代码手动复制。
        </p>
      )}
    </div>
  );
}
