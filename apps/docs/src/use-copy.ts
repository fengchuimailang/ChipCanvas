import { useEffect, useRef, useState } from "react";

export function useCopy(value: string) {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
      timer.current = window.setTimeout(() => setStatus("ready"), 2000);
    } catch {
      setStatus("manual");
    }
  }
  return { status, copy };
}
