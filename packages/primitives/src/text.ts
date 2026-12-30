function units(c: string) {
  return /[^\x00-\x7f]|[WM@%]/.test(c) ? 1.04 : /[A-Z]/.test(c) ? 0.76 : 0.61;
}
export function lines(value: string, width: number, size: number) {
  const result: string[] = [];
  let current = "",
    total = 0;
  for (const c of value) {
    const advance = units(c) * size;
    if (c === "\n") {
      result.push(current.trimEnd());
      current = "";
      total = 0;
      continue;
    }
    if (current && total + advance > width) {
      const split = c === " " ? -1 : current.lastIndexOf(" ");
      result.push((split > 0 ? current.slice(0, split) : current).trimEnd());
      current = split > 0 ? current.slice(split + 1) : "";
      total = Array.from(current).reduce(
        (n, char) => n + units(char) * size,
        0,
      );
    }
    if (current || c !== " ") {
      current += c;
      total += advance;
    }
  }
  result.push(current);
  return result;
}
