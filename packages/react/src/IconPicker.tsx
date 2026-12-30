import { useMemo, useState } from "react";
import { categories, findIcon, icons, type IconName } from "@chipcanvas/icons";
import { ChipIcon } from "@chipcanvas/icons/react";
import { themes, type ThemeName } from "@chipcanvas/themes";
import type { RenderMode } from "@chipcanvas/core";
import { ChipCanvas, type ChipCanvasProps } from "@chipcanvas/canvas";

function IconDownload({ name }: { name: string }) {
  const icon = findIcon(name);
  if (!icon) return null;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icon.path +
    '"/></svg>';
  return (
    <a
      download={name + ".svg"}
      href={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)}
    >
      下载单个 SVG
    </a>
  );
}

export function IconPicker({
  value,
  onChange,
}: {
  value?: string;
  onChange: (name: IconName) => void;
}) {
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("");
  const matches = (Object.keys(icons) as IconName[])
    .sort(
      (a, b) =>
        Object.keys(categories).indexOf(icons[a].category) -
        Object.keys(categories).indexOf(icons[b].category),
    )
    .filter((name) => {
      const item = icons[name];
      return (
        (!category || category === item.category) &&
        [name, item.label, item.category, categories[item.category]]
          .join(" ")
          .toLowerCase()
          .includes(filter.trim().toLowerCase())
      );
    });
  return (
    <>
      <div className="cc-picker__controls">
        <input
          type="search"
          placeholder="搜索图标或分类"
          aria-label="搜索图标"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <select
          aria-label="图标分类"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">全部分类</option>
          {Object.entries(categories).map(([id, label]) => (
            <option key={id} value={id}>
              {label} · {id}
            </option>
          ))}
        </select>
        <span role="status">{matches.length} 个图标</span>
      </div>
      <div className="cc-picker__grid">
        {matches.map((name) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={icons[name].label}
            aria-pressed={value === name}
            onClick={() => onChange(name)}
          >
            <ChipIcon name={name} aria-hidden />
            {icons[name].label}
          </button>
        ))}
        {!matches.length && <span>没有匹配项</span>}
      </div>
    </>
  );
}

/** Keeps appearance edits local to a preview. Remount when switching designs. */
export function AppearanceStudio({
  open = false,
  ...props
}: ChipCanvasProps & { open?: boolean }) {
  const { diagram } = props;
  const [target, setTarget] = useState(diagram.components[0]?.id);
  const [overrides, assign] = useState<Record<string, IconName>>({});
  const [theme, setTheme] = useState<ThemeName | "">("");
  const [mode, setMode] = useState<RenderMode>(props.renderMode ?? "detailed");
  const preview = useMemo(
    () => ({
      ...diagram,
      components: diagram.components.map((c) =>
        Object.hasOwn(overrides, c.id) ? { ...c, icon: overrides[c.id] } : c,
      ),
    }),
    [diagram, overrides],
  );
  const icon = preview.components.find((c) => c.id === target)?.icon;
  return (
    <>
      {!!diagram.components.length && (
        <details className="cc-picker" open={open}>
          <summary>图标与主题</summary>
          <div className="cc-picker__controls">
            <select
              aria-label="目标组件"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              {diagram.components.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} · {c.id}
                </option>
              ))}
            </select>
            <select
              aria-label="主题"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeName | "")}
            >
              <option value="">原始配色</option>
              {Object.keys(themes).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <select
              aria-label="显示模式"
              value={mode}
              onChange={(e) => setMode(e.target.value as RenderMode)}
            >
              <option value="detailed">详细</option>
              <option value="icon-text">图文</option>
              <option value="icon">图标</option>
              <option value="text">文字</option>
            </select>
            <button
              type="button"
              onClick={() => {
                assign({});
                setMode(props.renderMode ?? "detailed");
                setTheme("");
              }}
            >
              恢复外观
            </button>
            {typeof icon === "string" && (
              <>
                <code>icon: "{icon}"</code>
                <IconDownload name={icon} />
              </>
            )}
          </div>
          <IconPicker
            value={typeof icon === "string" ? icon : undefined}
            onChange={(name) => {
              assign({ ...overrides, [target]: name });
              if (mode === "text") setMode("icon-text");
            }}
          />
        </details>
      )}
      <ChipCanvas
        {...props}
        diagram={preview}
        renderMode={mode}
        theme={theme || props.theme}
        onComponentClick={(c) => {
          if (diagram.components.some((item) => item.id === c.id))
            setTarget(c.id);
          props.onComponentClick?.(c);
        }}
      />
    </>
  );
}
