import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const useCommit = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Keep SVG event props stable across frames while using the latest committed selection and viewport.
export function useHandler<Args extends unknown[]>(
  handler: (...args: Args) => void,
) {
  const ref = useRef(handler);
  useCommit(() => {
    ref.current = handler;
  });
  return useCallback((...args: Args) => ref.current(...args), []);
}
