export function jsonResult(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

export function errorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

export function page<T>(items: T[], offset = 0, limit = 100) {
  const safeOffset = Math.max(0, offset);
  const safeLimit = Math.min(200, Math.max(1, limit));
  return {
    items: items.slice(safeOffset, safeOffset + safeLimit),
    offset: safeOffset,
    limit: safeLimit,
    total: items.length,
  };
}
