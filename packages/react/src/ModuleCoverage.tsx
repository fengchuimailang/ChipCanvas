import { useMemo } from "react";
import { compareModuleCoverage, type PpaVersion } from "@chipcanvas/ppa";

export function ModuleCoverage({ versions }: { versions: PpaVersion[] }) {
  const changes = useMemo(() => compareModuleCoverage(versions), [versions]);
  if (!changes.length) return null;
  return (
    <aside className="cc-ppa__warning" role="alert">
      <strong>模块统计范围可能不一致</strong>
      <span>
        与 {changes[0].reference} 相比，{changes.length}{" "}
        个方案的模块清单不同。总量和前沿按已有数据计算，请先确认是否漏报或重命名。
      </span>
      <details>
        <summary>查看模块差异</summary>
        <ul>
          {changes.map((item) => (
            <li key={item.version}>
              <b>{item.version}</b>
              {item.missing.length > 0 && " · 缺少 " + item.missing.join("、")}
              {item.added.length > 0 && " · 新增 " + item.added.join("、")}
            </li>
          ))}
        </ul>
      </details>
    </aside>
  );
}
