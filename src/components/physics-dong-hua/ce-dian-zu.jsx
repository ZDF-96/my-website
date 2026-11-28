'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Zap,
  SlidersHorizontal,
  Activity,
  GitCompare,
  Sparkles,
  CheckCircle2,
  PlusCircle,
  Trash2,
  Play,
  Layers,
  Gauge,
  ArrowRight,
  Info,
} from 'lucide-react';

/* ============================================================================
 * 测电源电动势与内阻 · 伏安法误差与戴维南等效虚拟实验室 (V2.0 Academic Edition)
 * 核心物理关系：
 *   - 内接法(电流表内接于电源黑盒)：E_测 = E,  r_测 = r + R_A  (锚定纵截距 E)
 *   - 外接法(电压表并联于电源黑盒)：E_测 = E·R_V/(R_V+r), r_测 = r//R_V (锚定横截距 I_sc = E/r)
 * ========================================================================== */

const PRESETS = [
  {
    id: 'demo',
    label: '教学夸大误差',
    sub: '曲线分离最清晰',
    E: 1.5,
    r: 1.5,
    rA: 0.8,
    rV: 12,
    loadR: 3.0,
  },
  {
    id: 'drycell',
    label: '一号干电池',
    sub: '小内阻 · 必选外接法',
    E: 1.5,
    r: 0.8,
    rA: 0.5,
    rV: 3000,
    loadR: 4.0,
  },
  {
    id: 'fruit',
    label: '水果电池',
    sub: '大内阻 · 必选内接法',
    E: 1.2,
    r: 600,
    rA: 2.0,
    rV: 2000,
    loadR: 800,
  },
  {
    id: 'critical',
    label: '误差临界平衡',
    sub: '两种接法 r 误差相当',
    E: 3.0,
    r: 10.0,
    rA: 1.0,
    rV: 90,
    loadR: 15.0,
  },
];

const THEVENIN_STEPS = [
  { id: 0, label: '① 完整带载电路', desc: '观察外接负载 R 接入时的真实分压 / 分流损耗' },
  { id: 1, label: '② 断开负载求 U_oc', desc: '断开 a、b 端，测得空载开路电压即为等效电动势 E_测' },
  { id: 2, label: '③ 除源求等效内阻', desc: '将理想电压源 E 短路（除源），从 a、b 端看入求得 r_测' },
  { id: 3, label: '④ 戴维南等效成型', desc: '黑盒整体化简为理想电压源 E_测 与等效内阻 r_测 串联' },
];

// 对数滑块工具：让内阻/电压表阻值在 0.1Ω ~ 5000Ω 宽跨度内都能精细微调
const toLogPos = (val, min, max) =>
  (Math.log10(Math.max(val, min)) - Math.log10(min)) / (Math.log10(max) - Math.log10(min));
const fromLogPos = (pos, min, max) =>
  Math.pow(10, Math.log10(min) + pos * (Math.log10(max) - Math.log10(min)));

function formatOhm(v) {
  if (v >= 100) return v.toFixed(0);
  if (v >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

function formatCurrent(I) {
  if (I < 0.01) return `${(I * 1000).toFixed(2)} mA`;
  return `${I.toFixed(3)} A`;
}

/* ============================================================================
 * 动态电流动画样式注入（轻量原生 SVG dashoffset 动画，零 JS 帧消耗）
 * ========================================================================== */
const FlowKeyframes = () => (
  <style>{`
    @keyframes emfFlowAnim {
      from { stroke-dashoffset: 28; }
      to { stroke-dashoffset: 0; }
    }
    .emf-flow-line {
      animation: emfFlowAnim var(--flow-dur, 1.4s) linear infinite;
    }
  `}</style>
);

/* ============================================================================
 * 精细参数滑块（支持线性 & 对数双模式 + 手动数值输入）
 * ========================================================================== */
const LabSlider = ({
  label,
  symbol,
  value,
  onChange,
  min,
  max,
  step = 0.1,
  unit = '',
  logarithmic = false,
  accentClass = 'accent-cyan-400',
  badgeColor = 'text-cyan-300 border-cyan-500/30 bg-cyan-950/50',
}) => {
  const sliderVal = logarithmic ? toLogPos(value, min, max) : value;
  const handleSlider = (e) => {
    const raw = parseFloat(e.target.value);
    if (logarithmic) {
      const realVal = fromLogPos(raw, min, max);
      const rounded = realVal >= 100 ? Math.round(realVal) : Number(realVal.toFixed(2));
      onChange(Math.max(min, Math.min(max, rounded)));
    } else {
      onChange(raw);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-[#071020] p-3.5 transition-colors hover:border-slate-700">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300 truncate">
          <SlidersHorizontal size={11} className="text-slate-500 shrink-0" />
          <span>{label}</span>
          {symbol && <span className="font-mono text-[11px] text-slate-400">{symbol}</span>}
        </span>
        <div
          className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-xs font-bold shrink-0 ${badgeColor}`}
        >
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number(value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2))}
            onChange={(e) => {
              const n = parseFloat(e.target.value);
              if (!Number.isNaN(n)) onChange(Math.max(min, Math.min(max, n)));
            }}
            className="w-14 bg-transparent text-right focus:outline-none"
          />
          <span className="text-[10px] opacity-70">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={logarithmic ? 0 : min}
        max={logarithmic ? 1 : max}
        step={logarithmic ? 0.005 : step}
        value={sliderVal}
        onChange={handleSlider}
        className={`h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 ${accentClass}`}
      />
      <div className="mt-1 flex justify-between font-mono text-[9px] text-slate-500">
        <span>
          {min} {unit}
        </span>
        {logarithmic && <span className="text-slate-600">对数刻度</span>}
        <span>
          {max} {unit}
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
 * SVG 电路渲染器：内接法（支持 4 步戴维南推演 + 滑动变阻器滑片 + 电流粒子）
 * ========================================================================== */
const InnerCircuitSVG = ({ stats, step, sliderFrac }) => {
  const isOpen = step === 1;
  const isDead = step === 2;
  const isEq = step === 3;
  const hasLoadFlow = step === 0 || step === 3;

  // 滑片位置映射到变阻器宽度 [120, 180]
  const wiperX = 124 + Math.max(0, Math.min(1, sliderFrac)) * 52;
  const flowDur = `${Math.max(0.45, Math.min(2.6, 0.85 / Math.max(stats.I_in / Math.max(stats.I_sc * 0.25, 0.001), 0.15)))}s`;

  return (
    <svg viewBox="0 0 340 230" className="w-full h-auto max-w-[400px] select-none">
      {/* 等效黑盒边界 */}
      <rect
        x="26"
        y="122"
        width="288"
        height="82"
        rx="12"
        fill={isEq ? 'rgba(16,185,129,0.06)' : 'rgba(244,63,94,0.06)'}
        stroke={isEq ? '#10b981' : '#f43f5e'}
        strokeWidth="1.8"
        strokeDasharray="6 4"
      />
      <text
        x="170"
        y="138"
        fill={isEq ? '#34d399' : '#fb7185'}
        fontSize="11"
        fontWeight="bold"
        textAnchor="middle"
      >
        {isEq
          ? '戴维南等效电源 (内阻已合并 r_测 = r + R_A)'
          : isDead
            ? '除源网络：理想电压源短路，求 R_ab'
            : isOpen
              ? '空载开路状态：I = 0 ⇒ U_ab = E'
              : '等效黑盒（真实电源 + 电流表内阻 R_A）'}
      </text>

      {/* 上半部外电路：电压表 V 与 滑动变阻器 R */}
      <g opacity={isOpen || isDead ? 0.25 : 1}>
        {/* 电压表支路 */}
        <path d="M 60 102 L 60 36 L 152 36 M 188 36 L 280 36 L 280 102" stroke="#475569" strokeWidth="2" fill="none" />
        <circle cx="170" cy="36" r="17" fill="#091224" stroke="#38bdf8" strokeWidth="2.2" />
        <text x="170" y="41" fill="#38bdf8" fontSize="14" fontWeight="bold" textAnchor="middle">
          V
        </text>
        <text x="170" y="13" fill="#7dd3fc" fontSize="10.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
          U_测 = {stats.U_in.toFixed(3)} V
        </text>

        {/* 滑动变阻器 R 支路 */}
        <line x1="60" y1="102" x2="120" y2="102" stroke="#64748b" strokeWidth="2.2" />
        <rect x="120" y="92" width="64" height="20" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" rx="3" />
        <text x="152" y="106" fill="#cbd5e1" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
          R={formatOhm(stats.loadR)}Ω
        </text>
        {/* 可动滑片 */}
        <path
          d={`M ${wiperX} 74 L ${wiperX} 90 M ${wiperX} 74 L 204 74 L 204 102 L 280 102`}
          stroke="#22d3ee"
          strokeWidth="2"
          fill="none"
          strokeLinejoin="round"
        />
        <polygon points={`${wiperX - 4},83 ${wiperX + 4},83 ${wiperX},91`} fill="#22d3ee" />
      </g>

      {/* 若为开路或除源步，在 a-b 间标示端口检测 */}
      {(isOpen || isDead) && (
        <g>
          <line x1="60" y1="102" x2="112" y2="102" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />
          <line x1="228" y1="102" x2="280" y2="102" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="112" y="88" width="116" height="28" rx="6" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.5" />
          <text x="170" y="106" fill="#fbbf24" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            {isOpen ? `U_oc = ${stats.E_inner.toFixed(2)} V` : `R_ab = ${formatOhm(stats.r_inner)} Ω`}
          </text>
        </g>
      )}

      {/* 左右竖直引线连接端口 a, b 到黑盒底部 */}
      <path d="M 60 102 L 60 176 M 280 102 L 280 176" stroke="#64748b" strokeWidth="2.2" fill="none" />

      {/* 动态主电流粒子（逆时针：电源左正极流出 -> 上经 R -> 右经电流表回负极） */}
      {hasLoadFlow && (
        <path
          d="M 105 176 L 60 176 L 60 102 L 120 102 M 184 102 L 280 102 L 280 176 L 122 176"
          fill="none"
          stroke="#fb7185"
          strokeWidth="2.5"
          strokeDasharray="4 24"
          strokeLinecap="round"
          className="emf-flow-line"
          style={{ '--flow-dur': flowDur }}
        />
      )}

      {/* 端口节点 a, b */}
      <circle cx="60" cy="102" r="4.5" fill="#f8fafc" stroke="#0ea5e9" strokeWidth="2" />
      <circle cx="280" cy="102" r="4.5" fill="#f8fafc" stroke="#0ea5e9" strokeWidth="2" />
      <text x="45" y="106" fill="#f8fafc" fontSize="13" fontWeight="bold" fontFamily="monospace">
        a
      </text>
      <text x="290" y="106" fill="#f8fafc" fontSize="13" fontWeight="bold" fontFamily="monospace">
        b
      </text>

      {/* 底部黑盒内部元件 */}
      <line x1="60" y1="176" x2="104" y2="176" stroke="#64748b" strokeWidth="2.2" />

      {/* 电源 / 除源短路线 */}
      {!isDead ? (
        <g>
          <line
            x1="104"
            y1="158"
            x2="104"
            y2="194"
            stroke={isEq ? '#10b981' : '#4ade80'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <line
            x1="115"
            y1="166"
            x2="115"
            y2="186"
            stroke={isEq ? '#10b981' : '#4ade80'}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <text x="95" y="162" fill="#4ade80" fontSize="10" fontWeight="bold">
            +
          </text>
        </g>
      ) : (
        <g>
          <line x1="100" y1="176" x2="122" y2="176" stroke="#fbbf24" strokeWidth="3.5" />
          <text x="111" y="166" fill="#fbbf24" fontSize="9.5" textAnchor="middle" fontWeight="bold">
            短路除源
          </text>
        </g>
      )}

      {/* 内阻 r (或等效内阻 r') */}
      <line x1="115" y1="176" x2="142" y2="176" stroke="#64748b" strokeWidth="2.2" />
      <rect
        x="142"
        y="167"
        width="44"
        height="18"
        rx="3"
        fill="#0f172a"
        stroke={isEq ? '#10b981' : '#4ade80'}
        strokeWidth="1.8"
      />
      <text
        x="164"
        y="180"
        fill={isEq ? '#34d399' : '#86efac'}
        fontSize="10.5"
        fontFamily="monospace"
        fontWeight="bold"
        textAnchor="middle"
      >
        {isEq ? `r'` : `r=${formatOhm(stats.r)}`}
      </text>

      {/* 电流表 A（在非等效步显示于右侧黑盒内，高亮其串联分压损耗） */}
      {!isEq ? (
        <g>
          <line x1="186" y1="176" x2="218" y2="176" stroke="#64748b" strokeWidth="2.2" />
          <line x1="252" y1="176" x2="280" y2="176" stroke="#64748b" strokeWidth="2.2" />
          <circle cx="235" cy="176" r="16" fill="#091224" stroke="#f43f5e" strokeWidth="2.4" />
          <text x="235" y="181" fill="#f43f5e" fontSize="13.5" fontWeight="bold" textAnchor="middle">
            A
          </text>
          <text x="235" y="154" fill="#fda4af" fontSize="9.5" fontFamily="monospace" textAnchor="middle">
            R_A={formatOhm(stats.ra)}Ω
          </text>
          {step === 0 && (
            <text x="235" y="218" fill="#fb7185" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
              分压损耗 U_A = {stats.UA_loss.toFixed(3)}V
            </text>
          )}
        </g>
      ) : (
        <line x1="186" y1="176" x2="280" y2="176" stroke="#64748b" strokeWidth="2.2" />
      )}

      {/* 底部参数总注 */}
      <text
        x="110"
        y="218"
        fill={isEq ? '#34d399' : '#4ade80'}
        fontSize="11"
        fontFamily="monospace"
        fontWeight="bold"
        textAnchor="middle"
      >
        {isEq
          ? `E_测=${stats.E_inner.toFixed(2)}V, r_测=${formatOhm(stats.r_inner)}Ω`
          : `E=${stats.E.toFixed(1)}V, I_测=${formatCurrent(stats.I_in)}`}
      </text>
    </svg>
  );
};

/* ============================================================================
 * SVG 电路渲染器：外接法（清晰高亮电压表漏电分流 I_V + 4 步戴维南推演）
 * ========================================================================== */
const OuterCircuitSVG = ({ stats, step, sliderFrac }) => {
  const isOpen = step === 1;
  const isDead = step === 2;
  const isEq = step === 3;
  const hasLoadFlow = step === 0 || step === 3;

  const wiperX = 94 + Math.max(0, Math.min(1, sliderFrac)) * 46;
  const mainDur = `${Math.max(0.45, Math.min(2.6, 0.85 / Math.max(stats.I_out / Math.max(stats.I_sc * 0.25, 0.001), 0.15)))}s`;
  const leakDur = `${Math.max(0.6, Math.min(4.5, 1.0 / Math.max(stats.IV_leak / Math.max(stats.I_sc * 0.2, 0.001), 0.08)))}s`;

  return (
    <svg viewBox="0 0 340 230" className="w-full h-auto max-w-[400px] select-none">
      {/* 等效黑盒边界（非等效步：包裹电源+电压表；等效步：仅包裹底部合并后的新电源） */}
      {!isEq ? (
        <path
          d="M 22 14 H 318 V 206 H 22 Z M 48 66 H 292 V 130 H 48 Z"
          fill="rgba(14,165,233,0.06)"
          fillRule="evenodd"
          stroke="#0ea5e9"
          strokeWidth="1.8"
          strokeDasharray="6 4"
        />
      ) : (
        <rect
          x="26"
          y="130"
          width="288"
          height="74"
          rx="12"
          fill="rgba(16,185,129,0.06)"
          stroke="#10b981"
          strokeWidth="1.8"
          strokeDasharray="6 4"
        />
      )}

      <text
        x="170"
        y={isEq ? '146' : '28'}
        fill={isEq ? '#34d399' : '#38bdf8'}
        fontSize="10.8"
        fontWeight="bold"
        textAnchor="middle"
      >
        {isEq
          ? '戴维南等效电源（电压表已并入：r_测 = r // R_V）'
          : isDead
            ? '除源网络：r 与 R_V 并联 ⇒ r_测 = r·R_V/(r+R_V)'
            : isOpen
              ? '空载分压：电压表形成回路，U_oc = E·R_V/(R_V+r)'
              : '等效黑盒（真实电源 + 电压表分流支路 R_V）'}
      </text>

      {/* 上支路：电压表 V（等效成型后已被吸收进底部电源） */}
      {!isEq && (
        <g>
          <path d="M 60 100 L 60 46 L 152 46 M 188 46 L 280 46 L 280 100" stroke="#475569" strokeWidth="2" fill="none" />
          {/* 电压表漏电分流粒子（只要未除源，电压表支路就存在分流！） */}
          {!isDead && stats.IV_leak > 1e-6 && (
            <path
              d="M 60 100 L 60 46 L 280 46 L 280 100"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.4"
              strokeDasharray="3 25"
              strokeLinecap="round"
              className="emf-flow-line"
              style={{ '--flow-dur': leakDur }}
            />
          )}
          <circle cx="170" cy="46" r="16" fill="#091224" stroke="#38bdf8" strokeWidth="2.4" />
          <text x="170" y="51" fill="#38bdf8" fontSize="13.5" fontWeight="bold" textAnchor="middle">
            V
          </text>
          <text x="200" y="42" fill="#7dd3fc" fontSize="10" fontFamily="monospace" fontWeight="bold">
            R_V={formatOhm(stats.rv)}Ω
          </text>
          {step === 0 && (
            <text x="200" y="56" fill="#38bdf8" fontSize="9.5" fontFamily="monospace">
              分流 I_V={formatCurrent(stats.IV_leak)}
            </text>
          )}
        </g>
      )}

      {/* 中间负载支路：滑动变阻器 R + 电流表 A */}
      <g opacity={isOpen || isDead ? 0.25 : 1}>
        <line x1="60" y1="100" x2="90" y2="100" stroke="#64748b" strokeWidth="2.2" />
        <rect x="90" y="90" width="56" height="20" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" rx="3" />
        <text x="118" y="104" fill="#cbd5e1" fontSize="10.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
          R={formatOhm(stats.loadR)}
        </text>
        <path
          d={`M ${wiperX} 74 L ${wiperX} 89 M ${wiperX} 74 L 164 74 L 164 100 L 204 100`}
          stroke="#22d3ee"
          strokeWidth="2"
          fill="none"
          strokeLinejoin="round"
        />
        <polygon points={`${wiperX - 4},82 ${wiperX + 4},82 ${wiperX},90`} fill="#22d3ee" />

        <circle cx="220" cy="100" r="16" fill="#091224" stroke="#f43f5e" strokeWidth="2.2" />
        <text x="220" y="105" fill="#f43f5e" fontSize="13.5" fontWeight="bold" textAnchor="middle">
          A
        </text>
        <line x1="236" y1="100" x2="280" y2="100" stroke="#64748b" strokeWidth="2.2" />
        <text x="220" y="126" fill="#fda4af" fontSize="9.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
          I_测={formatCurrent(stats.I_out)}
        </text>
      </g>

      {/* 若为开路或除源步，覆盖端口检测标签 */}
      {(isOpen || isDead) && (
        <g>
          <rect x="108" y="86" width="124" height="28" rx="6" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.5" />
          <text x="170" y="104" fill="#fbbf24" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            {isOpen ? `U_oc = ${stats.E_outer.toFixed(3)} V` : `R_ab = ${formatOhm(stats.r_outer)} Ω`}
          </text>
        </g>
      )}

      {/* 下半回路导线与电流流动 */}
      <path d="M 60 100 L 60 176 M 280 100 L 280 176" stroke="#64748b" strokeWidth="2.2" fill="none" />
      {hasLoadFlow && (
        <path
          d="M 104 176 L 60 176 L 60 100 L 90 100 M 236 100 L 280 100 L 280 176 L 122 176"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeDasharray="4 24"
          strokeLinecap="round"
          className="emf-flow-line"
          style={{ '--flow-dur': mainDur }}
        />
      )}

      {/* 端口节点 a, b */}
      <circle cx="60" cy="100" r="4.5" fill="#f8fafc" stroke="#0ea5e9" strokeWidth="2" />
      <circle cx="280" cy="100" r="4.5" fill="#f8fafc" stroke="#0ea5e9" strokeWidth="2" />
      <text x="45" y="104" fill="#f8fafc" fontSize="13" fontWeight="bold" fontFamily="monospace">
        a
      </text>
      <text x="290" y="104" fill="#f8fafc" fontSize="13" fontWeight="bold" fontFamily="monospace">
        b
      </text>

      {/* 底部电源与内阻 */}
      <line x1="60" y1="176" x2="104" y2="176" stroke="#64748b" strokeWidth="2.2" />
      {!isDead ? (
        <g>
          <line
            x1="104"
            y1="158"
            x2="104"
            y2="194"
            stroke={isEq ? '#10b981' : '#4ade80'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <line
            x1="115"
            y1="166"
            x2="115"
            y2="186"
            stroke={isEq ? '#10b981' : '#4ade80'}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <text x="95" y="162" fill="#4ade80" fontSize="10" fontWeight="bold">
            +
          </text>
        </g>
      ) : (
        <g>
          <line x1="100" y1="176" x2="122" y2="176" stroke="#fbbf24" strokeWidth="3.5" />
          <text x="111" y="166" fill="#fbbf24" fontSize="9.5" textAnchor="middle" fontWeight="bold">
            短路除源
          </text>
        </g>
      )}

      <line x1="115" y1="176" x2="152" y2="176" stroke="#64748b" strokeWidth="2.2" />
      <rect
        x="152"
        y="167"
        width="54"
        height="18"
        rx="3"
        fill="#0f172a"
        stroke={isEq ? '#10b981' : '#4ade80'}
        strokeWidth="1.8"
      />
      <text
        x="179"
        y="180"
        fill={isEq ? '#34d399' : '#86efac'}
        fontSize="10.5"
        fontFamily="monospace"
        fontWeight="bold"
        textAnchor="middle"
      >
        {isEq ? `r'` : `r=${formatOhm(stats.r)}`}
      </text>
      <line x1="206" y1="176" x2="280" y2="176" stroke="#64748b" strokeWidth="2.2" />

      {/* 底部读数 */}
      <text
        x="170"
        y="220"
        fill={isEq ? '#34d399' : '#38bdf8'}
        fontSize="11"
        fontFamily="monospace"
        fontWeight="bold"
        textAnchor="middle"
      >
        {isEq
          ? `E_测=${stats.E_outer.toFixed(3)}V, r_测=${formatOhm(stats.r_outer)}Ω`
          : `E=${stats.E.toFixed(1)}V · 端压 U_测=${stats.U_out.toFixed(3)}V`}
      </text>
    </svg>
  );
};

/* ============================================================================
 * 视图 1：戴维南 4 步等效推演双电路台
 * ========================================================================== */
const TheveninView = ({ stats, step, setStep, loadR, setLoadR }) => {
  const sliderFrac = toLogPos(loadR, Math.max(0.2, stats.r * 0.1), Math.max(20, stats.r * 20));

  return (
    <div className="space-y-6">
      {/* 4步戴维南推导步骤条 */}
      <div className="rounded-2xl border border-slate-800 bg-[#071020] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
            <Layers size={14} /> 戴维南等效分步拆解引擎
          </span>
          <span className="text-xs text-slate-400">{THEVENIN_STEPS[step].desc}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {THEVENIN_STEPS.map((s) => (
            <button
              key={s.id}
              onClick={() => setStep(s.id)}
              className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                step === s.id
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_15px_rgba(34,211,238,0.12)]'
                  : 'border-slate-800 bg-[#050b16] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* 左右并排对照：内接法 vs 外接法 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* 内接法卡片 */}
        <div className="rounded-2xl border border-rose-500/25 bg-[#060e1d] p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-md border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-300">
                内接法（相对电源）
              </span>
              <p className="mt-1.5 text-[11px] text-slate-400">
                误差源：<strong className="text-rose-300">电流表分压</strong>（U_测 偏小，I_测 准确）
              </p>
            </div>
            <div className="flex gap-2 font-mono text-xs">
              <div className="rounded-lg border border-rose-500/20 bg-slate-950/90 px-3 py-1.5">
                <span className="text-slate-400">E_测 </span>
                <span className="font-bold text-rose-300">{stats.E_inner.toFixed(2)}V</span>
              </div>
              <div className="rounded-lg border border-rose-500/20 bg-slate-950/90 px-3 py-1.5">
                <span className="text-slate-400">r_测 </span>
                <span className="font-bold text-rose-400">{formatOhm(stats.r_inner)}Ω</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-xl border border-white/5 bg-[#030711] p-4">
            <InnerCircuitSVG stats={stats} step={step} sliderFrac={sliderFrac} />
          </div>

          <div className="rounded-xl border border-rose-500/15 bg-rose-950/20 px-4 py-2.5 font-mono text-[11px] text-rose-200/90 flex flex-wrap justify-between gap-2">
            <span>E_测 = E（无系统误差 0.0%）</span>
            <span>r_测 = r + R_A（偏大 +{stats.err_r_inner.toFixed(1)}%）</span>
          </div>
        </div>

        {/* 外接法卡片 */}
        <div className="rounded-2xl border border-sky-500/25 bg-[#060e1d] p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-md border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-300">
                外接法（相对电源）
              </span>
              <p className="mt-1.5 text-[11px] text-slate-400">
                误差源：<strong className="text-sky-300">电压表分流</strong>（U_测 准确，I_测 偏小）
              </p>
            </div>
            <div className="flex gap-2 font-mono text-xs">
              <div className="rounded-lg border border-sky-500/20 bg-slate-950/90 px-3 py-1.5">
                <span className="text-slate-400">E_测 </span>
                <span className="font-bold text-sky-300">{stats.E_outer.toFixed(3)}V</span>
              </div>
              <div className="rounded-lg border border-sky-500/20 bg-slate-950/90 px-3 py-1.5">
                <span className="text-slate-400">r_测 </span>
                <span className="font-bold text-sky-400">{formatOhm(stats.r_outer)}Ω</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-xl border border-white/5 bg-[#030711] p-4">
            <OuterCircuitSVG stats={stats} step={step} sliderFrac={sliderFrac} />
          </div>

          <div className="rounded-xl border border-sky-500/15 bg-sky-950/20 px-4 py-2.5 font-mono text-[11px] text-sky-200/90 flex flex-wrap justify-between gap-2">
            <span>E_测 = E·R_V/(R_V+r) ({stats.err_E_outer.toFixed(1)}%)</span>
            <span>r_测 = r//R_V ({stats.err_r_outer.toFixed(1)}%)</span>
          </div>
        </div>
      </div>

      {/* 交互滑动变阻器条（仅带载模式激活） */}
      {step === 0 || step === 3 ? (
        <div className="rounded-2xl border border-cyan-500/25 bg-[#071020] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-bold text-cyan-300">
              <Gauge size={14} /> 拖动滑动变阻器阻值 R（实时观察两电路滑片移动、电流流速与电表读数）
            </span>
            <span className="font-mono text-xs font-bold text-cyan-200">
              当前负载 R = {formatOhm(loadR)} Ω
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={sliderFrac}
            onChange={(e) => {
              const rMin = Math.max(0.2, stats.r * 0.1);
              const rMax = Math.max(20, stats.r * 20);
              setLoadR(Number(fromLogPos(parseFloat(e.target.value), rMin, rMax).toFixed(2)));
            }}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-cyan-400"
          />
        </div>
      ) : null}
    </div>
  );
};

/* ============================================================================
 * 视图 2：U-I 图像、工作点误差矢量与虚拟实验打点
 * ========================================================================== */
const ErrorGraphView = ({ stats, loadR, setLoadR, samples, setSamples }) => {
  const width = 820;
  const height = 460;
  const padL = 68;
  const padR = 46;
  const padT = 44;
  const padB = 58;

  const maxI = stats.I_sc * 1.18;
  const maxU = stats.E * 1.18;
  const pw = width - padL - padR;
  const ph = height - padT - padB;

  const mapX = (I) => padL + (I / Math.max(maxI, 1e-9)) * pw;
  const mapY = (U) => padT + ph - (U / Math.max(maxU, 1e-9)) * ph;

  const formatErr = (val) => (val > 0 ? `+${val.toFixed(2)}%` : `${val.toFixed(2)}%`);
  const sliderFrac = toLogPos(loadR, Math.max(0.2, stats.r * 0.1), Math.max(20, stats.r * 20));

  const recordSample = () => {
    setSamples((prev) => [
      ...prev.slice(-9),
      {
        R: loadR,
        I_in: stats.I_in,
        U_in: stats.U_in,
        I_out: stats.I_out,
        U_out: stats.U_out,
      },
    ]);
  };

  const autoCollectSamples = () => {
    const mults = [0.4, 0.9, 1.8, 3.5, 7.0];
    const next = mults.map((m) => {
      const R = Math.max(0.2, stats.r * m);
      const I_in = stats.E / (stats.r + stats.ra + R);
      const U_in = I_in * R;
      const Rpar = (R * stats.rv) / (R + stats.rv);
      const U_out = (stats.E * Rpar) / (stats.r + Rpar);
      const I_out = U_out / R;
      return { R, I_in, U_in, I_out, U_out };
    });
    setSamples(next);
  };

  // 当前工作点的真实曲线对照坐标：
  // 1) 内接法在电流 I_in 处，真实路端电压 U_true_in = E - I_in * r（误差矢量竖直向下 ΔU = -I_in * R_A）
  const U_true_at_Iin = stats.E - stats.I_in * stats.r;
  // 2) 外接法在电压 U_out 处，真实总电流 I_true_out = (E - U_out) / r（误差矢量水平向左 ΔI = -U_out / R_V）
  const I_true_at_Uout = (stats.E - stats.U_out) / stats.r;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#030712] shadow-2xl">
        {/* 顶部图例与实验打点控制栏 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#081224] px-5 py-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono">
            <span className="flex items-center gap-2 text-emerald-400">
              <span className="inline-block w-5 border-t-2 border-dashed border-emerald-400" />
              真实电源
            </span>
            <span className="flex items-center gap-2 text-rose-400">
              <span className="inline-block h-1 w-5 rounded-full bg-rose-500" />
              内接法（锚定纵截距 E）
            </span>
            <span className="flex items-center gap-2 text-sky-400">
              <span className="inline-block h-1 w-5 rounded-full bg-sky-500" />
              外接法（锚定横截距 I_短）
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={recordSample}
              className="flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <PlusCircle size={13} /> 记录当前实验点
            </button>
            <button
              onClick={autoCollectSamples}
              className="flex items-center gap-1 rounded-lg border border-purple-500/35 bg-purple-500/15 px-3 py-1.5 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/25"
            >
              <Play size={12} /> 一键采 5 组数据
            </button>
            {samples.length > 0 && (
              <button
                onClick={() => setSamples([])}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-400 hover:text-white"
              >
                <Trash2 size={12} /> 清空 ({samples.length})
              </button>
            )}
          </div>
        </div>

        {/* SVG 高精度 U-I 图像 */}
        <div className="p-3 sm:p-5">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <defs>
              <marker id="axisArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
              </marker>
              <marker id="errArrowRose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#fb7185" />
              </marker>
              <marker id="errArrowSky" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
              </marker>
            </defs>

            {/* 网格线与数值刻度 */}
            {[0, 0.25, 0.5, 0.75, 1.0].map((f, idx) => {
              const uVal = maxU * f;
              const iVal = maxI * f;
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={mapY(uVal)}
                    x2={width - padR}
                    y2={mapY(uVal)}
                    stroke="rgba(148,163,184,0.08)"
                    strokeWidth="1"
                  />
                  {idx > 0 && (
                    <text
                      x={padL - 8}
                      y={mapY(uVal) + 4}
                      fill="#64748b"
                      fontSize="10.5"
                      fontFamily="monospace"
                      textAnchor="end"
                    >
                      {uVal.toFixed(2)}
                    </text>
                  )}
                  <line
                    x1={mapX(iVal)}
                    y1={padT}
                    x2={mapX(iVal)}
                    y2={padT + ph}
                    stroke="rgba(148,163,184,0.08)"
                    strokeWidth="1"
                  />
                  {idx > 0 && (
                    <text
                      x={mapX(iVal)}
                      y={padT + ph + 18}
                      fill="#64748b"
                      fontSize="10.5"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      {maxI < 0.05 ? `${(iVal * 1000).toFixed(1)}m` : iVal.toFixed(2)}
                    </text>
                  )}
                </g>
              );
            })}

            {/* 坐标轴 */}
            <line x1={padL} y1={padT + ph} x2={padL} y2={padT - 16} stroke="#94a3b8" strokeWidth="1.8" markerEnd="url(#axisArrow)" />
            <line x1={padL} y1={padT + ph} x2={width - padR + 18} y2={padT + ph} stroke="#94a3b8" strokeWidth="1.8" markerEnd="url(#axisArrow)" />
            <text x={padL - 10} y={padT + ph + 16} fill="#94a3b8" fontSize="11" fontFamily="monospace">
              0
            </text>
            <text x={padL} y={padT - 24} fill="#e2e8f0" fontSize="12.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
              U (V)
            </text>
            <text x={width - padR + 22} y={padT + ph + 4} fill="#e2e8f0" fontSize="12.5" fontFamily="monospace" fontWeight="bold">
              I (A)
            </text>

            {/* 1. 真实电源 U-I 直线 */}
            <line
              x1={mapX(0)}
              y1={mapY(stats.E)}
              x2={mapX(stats.I_sc)}
              y2={mapY(0)}
              stroke="#34d399"
              strokeWidth="2.8"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />

            {/* 2. 外接法 U-I 直线（精确锚定横截距 I_sc） */}
            <line
              x1={mapX(0)}
              y1={mapY(stats.E_outer)}
              x2={mapX(stats.I_sc)}
              y2={mapY(0)}
              stroke="#0ea5e9"
              strokeWidth="3"
              strokeLinecap="round"
            />

            {/* 3. 内接法 U-I 直线（精确锚定纵截距 E） */}
            <line
              x1={mapX(0)}
              y1={mapY(stats.E_inner)}
              x2={mapX(stats.E_inner / stats.r_inner)}
              y2={mapY(0)}
              stroke="#f43f5e"
              strokeWidth="3"
              strokeLinecap="round"
            />

            {/* 两个物理不变锚点高亮 */}
            <g>
              <circle cx={mapX(0)} cy={mapY(stats.E)} r="5.5" fill="#f43f5e" stroke="#fff" strokeWidth="1.5" />
              <text x={mapX(0) + 10} y={mapY(stats.E) - 6} fill="#fda4af" fontSize="11" fontFamily="monospace" fontWeight="bold">
                内接法不变锚点 (0, E={stats.E.toFixed(1)}V)
              </text>

              <circle cx={mapX(stats.I_sc)} cy={mapY(0)} r="5.5" fill="#0ea5e9" stroke="#fff" strokeWidth="1.5" />
              <text
                x={mapX(stats.I_sc) - 8}
                y={mapY(0) - 12}
                fill="#7dd3fc"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="bold"
                textAnchor="end"
              >
                外接法不变锚点 I_短={formatCurrent(stats.I_sc)}
              </text>
            </g>

            {/* 实时工作点误差矢量 1：内接法竖直向下误差 ΔU = -I·R_A */}
            {Math.abs(mapY(stats.U_in) - mapY(U_true_at_Iin)) > 6 && (
              <g>
                <line
                  x1={mapX(stats.I_in)}
                  y1={mapY(U_true_at_Iin)}
                  x2={mapX(stats.I_in)}
                  y2={mapY(stats.U_in) - 5}
                  stroke="#fb7185"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                  markerEnd="url(#errArrowRose)"
                />
                <circle cx={mapX(stats.I_in)} cy={mapY(U_true_at_Iin)} r="3.5" fill="#34d399" />
                <text
                  x={mapX(stats.I_in) + 8}
                  y={(mapY(U_true_at_Iin) + mapY(stats.U_in)) * 0.5 + 3}
                  fill="#fb7185"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  ΔU = -I·R_A
                </text>
              </g>
            )}
            <circle cx={mapX(stats.I_in)} cy={mapY(stats.U_in)} r="5.5" fill="#f43f5e" stroke="#fde047" strokeWidth="1.8" />

            {/* 实时工作点误差矢量 2：外接法水平向左误差 ΔI = -U/R_V */}
            {Math.abs(mapX(I_true_at_Uout) - mapX(stats.I_out)) > 6 && (
              <g>
                <line
                  x1={mapX(I_true_at_Uout)}
                  y1={mapY(stats.U_out)}
                  x2={mapX(stats.I_out) + 5}
                  y2={mapY(stats.U_out)}
                  stroke="#38bdf8"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                  markerEnd="url(#errArrowSky)"
                />
                <circle cx={mapX(I_true_at_Uout)} cy={mapY(stats.U_out)} r="3.5" fill="#34d399" />
                <text
                  x={(mapX(I_true_at_Uout) + mapX(stats.I_out)) * 0.5}
                  y={mapY(stats.U_out) - 8}
                  fill="#38bdf8"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  ΔI = -U/R_V
                </text>
              </g>
            )}
            <circle cx={mapX(stats.I_out)} cy={mapY(stats.U_out)} r="5.5" fill="#0ea5e9" stroke="#fde047" strokeWidth="1.8" />

            {/* 用户采集的离散实验数据点 */}
            {samples.map((pt, i) => (
              <g key={i}>
                <circle cx={mapX(pt.I_in)} cy={mapY(pt.U_in)} r="4" fill="#fb7185" stroke="#fff" strokeWidth="1" />
                <circle cx={mapX(pt.I_out)} cy={mapY(pt.U_out)} r="4" fill="#38bdf8" stroke="#fff" strokeWidth="1" />
              </g>
            ))}
          </svg>
        </div>

        {/* 图像下方：滑动变阻器工作点调节条 */}
        <div className="border-t border-slate-800 bg-[#071020] px-5 py-3.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-300">
              调节外接滑动变阻器 <span className="font-mono text-cyan-300">R = {formatOhm(loadR)} Ω</span>（黄圈为当前实时工作点）
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              内接点: ({formatCurrent(stats.I_in)}, {stats.U_in.toFixed(2)}V) · 外接点: ({formatCurrent(stats.I_out)}, {stats.U_out.toFixed(2)}V)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={sliderFrac}
            onChange={(e) => {
              const rMin = Math.max(0.2, stats.r * 0.1);
              const rMax = Math.max(20, stats.r * 20);
              setLoadR(Number(fromLogPos(parseFloat(e.target.value), rMin, rMax).toFixed(2)));
            }}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-amber-400"
          />
        </div>
      </div>

      {/* 误差定量看板 + 自动选型建议 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-rose-500/25 bg-gradient-to-br from-rose-500/10 to-slate-950 p-5">
          <div className="mb-4 border-l-2 border-rose-400 pl-2.5 text-xs font-bold tracking-wider text-rose-300">
            内接法 · 系统相对误差
          </div>
          <div className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-rose-500/15 pb-2.5">
              <span className="text-xs text-slate-400">电动势误差 δ_E</span>
              <span className="font-mono text-lg font-bold text-emerald-400">0.00% (准确)</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-400">内阻误差 δ_r = +R_A / r</span>
              <span className="font-mono text-2xl font-black text-rose-400">
                {formatErr(stats.err_r_inner)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-sky-500/25 bg-gradient-to-br from-sky-500/10 to-slate-950 p-5">
          <div className="mb-4 border-l-2 border-sky-400 pl-2.5 text-xs font-bold tracking-wider text-sky-300">
            外接法 · 系统相对误差
          </div>
          <div className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-sky-500/15 pb-2.5">
              <span className="text-xs text-slate-400">电动势误差 δ_E = -r/(r+R_V)</span>
              <span className="font-mono text-lg font-bold text-sky-300">
                {formatErr(stats.err_E_outer)}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-400">内阻误差 δ_r = -r/(r+R_V)</span>
              <span className="font-mono text-2xl font-black text-sky-400">
                {formatErr(stats.err_r_outer)}
              </span>
            </div>
          </div>
        </div>

        {/* 实验选型智能决策引擎 */}
        <div
          className={`rounded-2xl border p-5 flex flex-col justify-between ${
            stats.recommend === 'outer'
              ? 'border-sky-400/40 bg-sky-950/25'
              : 'border-rose-400/40 bg-rose-950/25'
          }`}
        >
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-white">
              <CheckCircle2
                size={15}
                className={stats.recommend === 'outer' ? 'text-sky-400' : 'text-rose-400'}
              />
              实验方案选型结论
            </div>
            <div
              className={`text-lg font-black ${
                stats.recommend === 'outer' ? 'text-sky-300' : 'text-rose-300'
              }`}
            >
              优先选用：{stats.recommend === 'outer' ? '外接法（电压表并电源）' : '内接法（电流表串电源）'}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              临界特征阻值{' '}
              <span className="font-mono font-bold text-cyan-300">
                √(R_A·R_V) = {formatOhm(stats.r_crit)} Ω
              </span>
              。当前{' '}
              <span className="font-mono font-bold text-white">r = {formatOhm(stats.r)} Ω</span>
              {stats.recommend === 'outer'
                ? ' 属于小内阻电源，电流表分压占比过高，采用外接法可将内阻误差压低至更优水平。'
                : ' 属于大内阻电源，电压表分流严重，采用内接法不仅 E 绝对精确，且 r 误差更小。'}
            </p>
          </div>
          <div className="mt-3 flex items-center gap-1 font-mono text-[10px] text-slate-400">
            <Info size={11} /> 精确判据比较 |R_A/r| 与 |r/(r+R_V)|
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 主入口组件
 * ========================================================================== */
export default function EmfInternalResistanceLab() {
  const [isMounted, setIsMounted] = useState(false);
  const [activeTab, setActiveTab] = useState('thevenin'); // 'thevenin' | 'error'
  const [theveninStep, setTheveninStep] = useState(0);

  const [eTrue, setETrue] = useState(1.5);
  const [rTrue, setRTrue] = useState(1.5);
  const [rA, setRA] = useState(0.8);
  const [rV, setRV] = useState(12);
  const [loadR, setLoadR] = useState(3.0);
  const [samples, setSamples] = useState([]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const stats = useMemo(() => {
    const E = Math.max(0.5, Number(eTrue));
    const r = Math.max(0.1, Number(rTrue));
    const ra = Math.max(0.05, Number(rA));
    const rv = Math.max(2, Number(rV));
    const R = Math.max(0.1, Number(loadR));

    // 戴维南等效解析解
    const E_inner = E;
    const r_inner = r + ra;
    const E_outer = E * (rv / (rv + r));
    const r_outer = (r * rv) / (rv + r);
    const I_sc = E / r;

    // 接入外负载 R 时的实时电路求解
    const I_in = E / (r + ra + R);
    const U_in = I_in * R;
    const UA_loss = I_in * ra;

    const R_par = (R * rv) / (R + rv);
    const I_tot_out = E / (r + R_par);
    const U_out = I_tot_out * R_par;
    const I_out = U_out / R;
    const IV_leak = U_out / rv;

    const err_r_inner = ((r_inner - r) / r) * 100;
    const err_E_outer = ((E_outer - E) / E) * 100;
    const err_r_outer = ((r_outer - r) / r) * 100;

    const r_crit = Math.sqrt(ra * rv);
    const recommend = Math.abs(err_r_outer) < Math.abs(err_r_inner) ? 'outer' : 'inner';

    return {
      E,
      r,
      ra,
      rv,
      loadR: R,
      I_sc,
      E_inner,
      r_inner,
      E_outer,
      r_outer,
      I_in,
      U_in,
      UA_loss,
      I_out,
      U_out,
      IV_leak,
      err_r_inner,
      err_E_outer,
      err_r_outer,
      r_crit,
      recommend,
    };
  }, [eTrue, rTrue, rA, rV, loadR]);

  const applyPreset = (p) => {
    setETrue(p.E);
    setRTrue(p.r);
    setRA(p.rA);
    setRV(p.rV);
    setLoadR(p.loadR);
    setSamples([]);
  };

  if (!isMounted) {
    return (
      <div className="my-10 flex h-[500px] w-full items-center justify-center rounded-3xl border border-slate-800 bg-[#050b16] font-mono text-sm text-cyan-400 animate-pulse">
        正在初始化戴维南等效与伏安法误差仿真引擎...
      </div>
    );
  }

  return (
    <div className="relative my-10 w-full max-w-6xl mx-auto overflow-hidden rounded-3xl border border-slate-800/90 bg-[#050b16] font-sans text-slate-200 shadow-[0_24px_80px_rgba(2,8,23,0.7)]">
      <FlowKeyframes />

      {/* 顶部标题栏 + 场景预设 + 视图 Tabs */}
      <div className="border-b border-slate-800/90 bg-[#081224] px-5 py-4 md:px-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.15)]">
              <Zap size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg md:text-xl font-bold tracking-wide text-white">
                  测电源电动势与内阻 · 伏安法误差虚拟实验室
                </h2>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                  THÉVENIN · U-I LAB
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                戴维南四步拆解 · 实时分压/分流粒子流 · U-I 锚点与系统误差矢量
              </p>
            </div>
          </div>

          {/* 视图切换 */}
          <div className="flex rounded-xl border border-slate-700/80 bg-[#040914] p-1">
            <button
              onClick={() => setActiveTab('thevenin')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                activeTab === 'thevenin'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <GitCompare size={14} /> 戴维南等效推演
            </button>
            <button
              onClick={() => setActiveTab('error')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                activeTab === 'error'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Activity size={14} /> U-I 图像与选型决策
            </button>
          </div>
        </div>

        {/* 4大经典物理情景预设 */}
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p)}
              className="flex flex-col items-start rounded-xl border border-slate-800 bg-[#050c18] px-3.5 py-2 text-left transition-all hover:border-cyan-500/40 hover:bg-cyan-500/10"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Sparkles size={11} className="text-cyan-400" /> {p.label}
              </span>
              <span className="mt-0.5 text-[10px] text-slate-500">{p.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 全局 4 参数控制台 */}
      <div className="border-b border-slate-800/80 bg-[#060e1c] px-5 py-4 md:px-7">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <LabSlider
            label="真实电动势"
            symbol="E"
            value={eTrue}
            onChange={(v) => {
              setETrue(v);
              setSamples([]);
            }}
            min={1.0}
            max={6.0}
            step={0.1}
            unit="V"
            accentClass="accent-emerald-400"
            badgeColor="text-emerald-300 border-emerald-500/30 bg-emerald-950/40"
          />
          <LabSlider
            label="真实内阻"
            symbol="r"
            value={rTrue}
            onChange={(v) => {
              setRTrue(v);
              setSamples([]);
            }}
            min={0.1}
            max={1000}
            step={0.1}
            unit="Ω"
            logarithmic
            accentClass="accent-emerald-400"
            badgeColor="text-emerald-300 border-emerald-500/30 bg-emerald-950/40"
          />
          <LabSlider
            label="电流表内阻"
            symbol="R_A"
            value={rA}
            onChange={(v) => {
              setRA(v);
              setSamples([]);
            }}
            min={0.05}
            max={20}
            step={0.05}
            unit="Ω"
            logarithmic
            accentClass="accent-rose-400"
            badgeColor="text-rose-300 border-rose-500/30 bg-rose-950/40"
          />
          <LabSlider
            label="电压表内阻"
            symbol="R_V"
            value={rV}
            onChange={(v) => {
              setRV(v);
              setSamples([]);
            }}
            min={5}
            max={5000}
            step={1}
            unit="Ω"
            logarithmic
            accentClass="accent-sky-400"
            badgeColor="text-sky-300 border-sky-500/30 bg-sky-950/40"
          />
        </div>
      </div>

      {/* 动态主体实验内容区 */}
      <div className="p-5 md:p-7">
        {activeTab === 'thevenin' ? (
          <TheveninView
            stats={stats}
            step={theveninStep}
            setStep={setTheveninStep}
            loadR={loadR}
            setLoadR={setLoadR}
          />
        ) : (
          <ErrorGraphView
            stats={stats}
            loadR={loadR}
            setLoadR={setLoadR}
            samples={samples}
            setSamples={setSamples}
          />
        )}
      </div>

      {/* 底部核心公式速查栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/90 bg-[#081224] px-5 py-3 text-[11px] text-slate-400 md:px-7">
        <span className="flex items-center gap-1.5 font-mono">
          <ArrowRight size={12} className="text-rose-400" />
          内接法：E_测 = E，r_测 = r + R_A（均靠纵轴锚点旋转）
        </span>
        <span className="flex items-center gap-1.5 font-mono">
          <ArrowRight size={12} className="text-sky-400" />
          外接法：E_测 = E·R_V/(R_V+r)，r_测 = r·R_V/(R_V+r)（均靠横轴短路点旋转）
        </span>
      </div>
    </div>
  );
}