import { AgentPrompt } from "./mcp";
import { useState } from "react";
import { samples } from "../samples";
import {examples} from "@chipcanvas/diagrams";
const wafer=examples.wafer.diagram;
import "./home.css";
import { SiteIcon } from "../site-icon";

const blocks = [
  [
    "CPU",
    "RV32IM",
    "执行指令，向总线发出访存请求。",
    "M4 4h16v16H4z M8 8h8v8H8z M8 1v3m8-3v3M8 20v3m8-3v3M1 8h3m-3 8h3m16-8h3m-3 8h3",
  ],
  [
    "DMA",
    "2 CHANNELS",
    "在外设与存储器之间搬运数据。",
    "M2 7h19l-5-5m5 15H2l5-5M16 12l5 5-5 5M7 2 2 7l5 5",
  ],
  [
    "SRAM",
    "128 KiB",
    "暂存程序运行时的数据。",
    "M2 4h20v14H2zM6 8v6m4-6v6m4-6v6m4-6v6M5 18v3m5-3v3m4-3v3m5-3v3",
  ],
  [
    "GPIO",
    "16 PINS",
    "连接芯片外部的数字输入和输出。",
    "M3 2v12h6V2M6 14v8M15 22V10h6v12M18 2v8",
  ],
  [
    "UART",
    "115200 BAUD",
    "通过串口发送和接收调试信息。",
    "M1 17h5V6h6v11h6V6h5",
  ],
  [
    "SPI",
    "4 WIRES",
    "以同步串行方式连接闪存等外设。",
    "M2 6h20M2 12h20M2 18h20M17 3l4 3-4 3M7 9l-4 3 4 3M17 15l4 3-4 3",
  ],
] as const;

function Architecture() {
  const [selected, setSelected] = useState(0);
  return (
    <section className="home-board" aria-label="交互式架构示例">
      <header>
        <b>Orion RV32</b>
        <span>SoC 架构示例</span>
      </header>
      <div className="home-schematic">
        {blocks.map(([name, sub, , path], i) => (
          <button
            key={name}
            aria-pressed={i === selected}
            onClick={() => setSelected(i)}
          >
            <svg
              viewBox="0 0 24 24"
              width="23"
              height="23"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
            <strong>{name}</strong>
            <small>{sub}</small>
          </button>
        ))}
        <div className="home-bus">
          System Bus <span>32-bit</span>
        </div>
      </div>
      <footer aria-live="polite">
        <b>{blocks[selected][0]}</b>
        {blocks[selected][2]}
      </footer>
    </section>
  );
}

function Preview({ kind }: { kind: string }) {
  const map = wafer.wafer!;
  return (
    <svg className="home-preview" viewBox="0 0 320 148" aria-hidden="true">
      {kind === "wafer" ? (
        <g transform="translate(160,74)">
          <circle r="66" stroke="#8ea8be" fill="#fbfdff" />
          {map.dies.map(({ x, y, bin }) => (
            <rect
              key={x + "," + y}
              x={x * 4.8 - 2.1}
              y={y * 4.8 - 2.1}
              fill={map.bins[bin].color}
              width="4.2"
              height="4.2"
              rx=".55"
            />
          ))}
        </g>
      ) : kind === "timing-spi" ? (
        <>
          {Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              d={`M${80 + i * 18} 18v112`}
              stroke="#d9e3f5"
              strokeDasharray="3 3"
            />
          ))}
          {["CS_N", "SCLK", "MOSI", "MISO"].map((label, i) => (
            <text
              key={label}
              x="22"
              y={37 + 28 * i}
              fill="#445b7d"
              fontSize="11"
              fontFamily="monospace"
            >
              {label}
            </text>
          ))}
          <g
            fill="none"
            stroke="#346ce7"
            strokeWidth="2"
            strokeLinejoin="round"
          >
            <path d="M80 23h18v17h180V23h18M80 69h54V52h18v17h18V52h18v17h18V52h18v17h18V52h18v17h36" />
          </g>
          {[89, 117].map((y, j) => (
            <g key={y} transform={`translate(0,${y})`}>
              <path d="M80 0h36m144 0h36" stroke="#7792b9" />
              {[0, 1, 2, 3].map((i) => (
                <g key={i} transform={`translate(${116 + i * 36},0)`}>
                  <path
                    d="M0 0l4 -9h28l4 9-4 9H4z"
                    fill={j ? "#ede9ff" : "#dce8ff"}
                    stroke={j ? "#866ad8" : "#4777dc"}
                  />
                  <text fontSize="10" x="12" y="3" fill="#384d72">
                    {j ? "Q" : "D"}
                    {7 - i}
                  </text>
                </g>
              ))}
            </g>
          ))}
        </>
      ) : (
        <>
          <path
            d="M34 16V126H297M34 90H297M34 54H297M100 16V126M166 16V126M232 16V126"
            fill="none"
            stroke="#dde6f1"
          />
          <path
            d="M53 111L105 86 162 59 217 42 279 21"
            fill="none"
            stroke="#077f78"
            strokeWidth="2.5"
          />
          {[
            [53, 111],
            [105, 86],
            [162, 59],
            [217, 42],
            [279, 21],
            [138, 98],
            [245, 91],
          ].map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={5}
              fill={i < 5 ? "#078880" : "#9caece"}
              stroke="white"
              strokeWidth={1.5}
            />
          ))}
        </>
      )}
    </svg>
  );
}

export function HomePage() {
  return (
    <article className="home">
      <div className="home-hero">
        <div className="home-intro">
          <h1>
            看懂芯片架构，
            <br />
            <em>比较设计取舍。</em>
          </h1>
          <p>
            绘制架构框图，查看时序与晶圆分选结果，比较不同方案的功耗、频率和面积。文件在浏览器内解析。
          </p>
          <div className="home-actions">
            <a href="#/editor">
              打开编辑器 <SiteIcon name="arrow" />
            </a>
            <a href="#/start">快速开始</a>
          </div>
          <p className="home-formats">
            SVG / PNG / JSON <span>导出你的设计，继续你的工作。</span>
          </p>
        </div>
        <Architecture />
      </div>
      <AgentPrompt />
      <section className="home-examples">
        <header>
          <h2>探索示例</h2>
          <a href="#/gallery">
            查看全部 {samples.length} 个图表示例 <SiteIcon name="arrow" />
          </a>
        </header>
        <div>
          {[
            ["timing-spi", "SPI 读时序", "跟踪时钟边沿与数据位"],
            ["wafer", "晶圆分选", "按测试结果查看每颗裸片"],
            ["ppa", "PPA 设计空间", "筛选方案并查看 Pareto 前沿"],
          ].map(([kind, name, detail]) => (
            <a
              key={kind}
              href={kind === "ppa" ? "#/ppa/explore" : "#/gallery/" + kind}
            >
              <Preview kind={kind} />
              <div>
                <strong>{name}</strong>
                <SiteIcon name="arrow" />
                <small>{detail}</small>
              </div>
            </a>
          ))}
        </div>
      </section>
    </article>
  );
}
