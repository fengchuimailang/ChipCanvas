import { useState } from "react";
import { CodeBlock } from "../code-block";
import "./mcp.css";

const asset =
  "https://github.com/fengchuimailang/ChipCanvas/releases/download/v1.4.0/chipcanvas-mcp-standalone-1.4.0.tgz";
const args = ["-y", "--package=" + asset, "chipcanvas-mcp"];
const config = JSON.stringify(
  { mcpServers: { chipcanvas: { command: "npx", args } } },
  null,
  2,
);
const task =
  "用 ChipCanvas MCP 画一个包含 CPU、SRAM 和 UART 的 SoC，自动布局并给我可编辑的链接。";
const prompt = [
  task,
  "如果尚未接入，请先征得我同意，再用 Node.js 22 或更高版本为当前项目配置本地 stdio 服务 chipcanvas。启动命令为",
  "npx " + args.join(" "),
  "连接后用 chipcanvas_create 创建组件、总线和连线并执行布局，再用 chipcanvas_open_editor 返回本机链接。如果需要手动配置或重启客户端，请告诉我具体步骤。",
].join("\n");

export function AgentPrompt() {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("copied");
      window.setTimeout(() => setStatus("ready"), 2000);
    } catch {
      setStatus("manual");
    }
  }
  return (
    <section className="agent-prompt" aria-label="和你的 Agent 说">
      <div className="agent-text">
        <strong>
          <svg
            aria-hidden="true"
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-9l-6 4v-4H3zM8 8l3 3-3 3m5 0h3" />
          </svg>
          和你的 Agent 说
        </strong>
        <p>{task}</p>
      </div>
      <div className="agent-actions">
        <button type="button" onClick={copy} aria-live="polite">
          {status === "copied" ? "已复制" : "复制给 Agent"}
        </button>
        <a href="#/mcp">接入指南 →</a>
      </div>
      {status === "manual" && (
        <label>
          请手动复制完整指令
          <textarea
            readOnly
            rows={6}
            value={prompt}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      )}
    </section>
  );
}

export function McpPage() {
  return (
    <article className="doc mcp-guide">
      <h1>接入 ChipCanvas MCP</h1>
      <p>
        让 Agent 在本机画图、追踪信号、分析 PPA。复制下方任务给支持本地 MCP 的
        Agent，完整指令包含首次接入命令。
      </p>
      <AgentPrompt />
      <h2>手动配置</h2>
      <p>
        安装 Node.js 22 或更高版本。若客户端使用 mcpServers 格式，将 chipcanvas
        条目合并到现有配置。其他客户端选择 stdio，分别填写 command 和 args。
      </p>
      <CodeBlock code={config} />
      <p>
        保存并重新连接后，让 Agent 列出 ChipCanvas 的 15 个工具。首次启动时 npx
        会下载 <a href={asset}>v1.4.0 独立安装包</a>
        。也可以先下载并解压，将启动命令改为 node，参数只填解压后的
        package/dist/index.js 绝对路径。
      </p>
      <h2>试试这些任务</h2>
      <ul>
        <li>
          给刚才的 SoC 增加一个 SPI 控制器，先预览修改，等我确认后再应用。
        </li>
        <li>
          导入项目里的 top.json（Yosys 网表），追踪 UART 的上游信号，导出 SVG。
        </li>
        <li>
          读取 ppa.csv，筛选功耗不超过 30 mW 的方案，计算三指标 Pareto
          前沿，给我交互图表和相对基准的差异。
        </li>
      </ul>
      <p>
        在<a href="#/ppa"> PPA 分析 </a>
        下载示例数据。默认从服务工作目录读取文件，可用环境变量
        CHIPCANVAS_MCP_ROOT 指定项目根目录。Verilog 导入需要 Yosys，SPICE 可选用
        ngspice 检查语法。
      </p>
      <h2>保存与同步</h2>
      <p>
        用同一台电脑打开 Agent 返回的私有链接。在编辑器中选择“同步到
        Agent”提交修改。双方同时编辑时，先查看差异再载入新版本。链接随本机服务关闭而失效，请在结束会话前导出项目，并妥善保管链接。
      </p>
      <p>
        <a href="https://github.com/fengchuimailang/ChipCanvas/blob/v1.4.0/packages/mcp/README.md">
          工具清单与参数说明 →
        </a>
      </p>
    </article>
  );
}
