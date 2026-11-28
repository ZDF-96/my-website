'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Zap,
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Activity,
  GitCompare,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Target,
  Layers,
  Gauge,
} from 'lucide-react';

/* ============================================================================
 * 戴维南定理 · 交互式步进推演与最大功率传输实验室 (V2.0 Academic Edition)
 * 物理模型：线性有源二端网络 (Vs, R1, R2) + 可调负载 RL
 * 覆盖：开路电压 Uoc / 除源内阻 Rth / 对外等效与对内不等效对比 / U-I 与 P-RL 图谱
 * ========================================================================== */

const PRESETS = [
  { id: 'classic', label: '标准教学例题', sub: '24V · 4Ω / 12Ω', Vs: 24, R1: 4, R2: 12, RL: 8 },
  { id: 'maxpower', label: '最大功率匹配', sub: 'R_L = R_th = 3Ω', Vs: 24, R1: 4, R2: 12, RL: 3 },
  { id: 'stiff', label: '低内阻强电压源', sub: 'R1 很小 · 压降微弱', Vs: 20, R1: 1, R2: 19, RL: 10 },
  { id: 'weak', label: '高内阻弱电源', sub: '分压明显 · 负载敏感', Vs: 30, R1: 15, R2: 15, RL: 7.5 },
];

const STEPS = [
  { id: 1, short: '1. 原始电路', title: '完整有源二端网络 + 负载 RL' },
  { id: 2, short: '2. 断开求 Uoc', title: '移去负载 RL，测开路电压 Uoc' },
  { id: 3, short: '3. 置零求 Rth', title: '独立源短路置零，求等效内阻 Rth' },
  { id: 4, short: '4. 戴维南等效', title: '化简为 Uoc 与 Rth 串联并接回 RL' },
];

const FlowStyles = () => (
  <style>{`
    @keyframes thvFlow {
      from { stroke-dashoffset: 32; }
      to { stroke-dashoffset: 0; }
    }
    .thv-flow {
      animation: thvFlow var(--thv-dur, 1.2s) linear infinite;
    }
  `}</style>
);

const speedDuration = (current) => {
  const absI = Math.abs(current);
  if (absI < 0.01) return '99s';
  return `${Math.max(0.32, Math.min(2.8, 1.8 / Math.max(absI, 0.25))).toFixed(2)}s`;
};

export default function TheveninSimulator() {
  const [Vs, setVs] = useState(24);
  const [R1, setR1] = useState(4);
  const [R2, setR2] = useState(12);
  const [RL, setRL] = useState(8);

  const [step, setStep] = useState(1);
  const [viewMode, setViewMode] = useState('derivation'); // 'derivation' | 'compare' | 'curves'
  const [autoPlay, setAutoPlay] = useState(false);

  // 自动分步播讲计时器
  useEffect(() => {
    if (!autoPlay) return;
    setViewMode('derivation');
    const timer = setInterval(() => {
      setStep((prev) => (prev >= 4 ? 1 : prev + 1));
    }, 2800);
    return () => clearInterval(timer);
  }, [autoPlay]);

  // 全套精确解析物理量
  const phys = useMemo(() => {
    const Uoc = (Vs * R2) / (R1 + R2);
    const Rth = (R1 * R2) / (R1 + R2);
    const Isc = Uoc / Rth; // = Vs / R1

    // 步骤 2 空载时内部环路电流（关键物理事实：端口断开但黑盒内仍有损耗！）
    const I_oc_loop = Vs / (R1 + R2);

    // 原始完整电路求解
    const R2L = (R2 * RL) / (R2 + RL);
    const I_total = Vs / (R1 + R2L);
    const U_AB_orig = I_total * R2L;
    const I2_orig = U_AB_orig / R2;
    const IL_orig = U_AB_orig / RL;

    // 戴维南等效电路求解
    const IL_th = Uoc / (Rth + RL);
    const U_AB_th = IL_th * RL;

    // 功率与效率对比（验证“对外完全等效、对内不等效”）
    const PL = IL_th * IL_th * RL;
    const Pmax = (Uoc * Uoc) / (4 * Rth);
    const P_int_orig = I_total * I_total * R1 + I2_orig * I2_orig * R2;
    const P_int_th = IL_th * IL_th * Rth;
    const P_src_orig = Vs * I_total;
    const P_src_th = Uoc * IL_th;

    const eta_orig = P_src_orig > 0 ? (PL / P_src_orig) * 100 : 0;
    const eta_th = P_src_th > 0 ? (PL / P_src_th) * 100 : 0;
    const isMatched = Math.abs(RL - Rth) / Math.max(Rth, 0.1) < 0.02;

    return {
      Uoc,
      Rth,
      Isc,
      I_oc_loop,
      I_total,
      I2_orig,
      U_AB_orig,
      IL_orig,
      IL_th,
      U_AB_th,
      PL,
      Pmax,
      P_int_orig,
      P_int_th,
      P_src_orig,
      P_src_th,
      eta_orig,
      eta_th,
      isMatched,
    };
  }, [Vs, R1, R2, RL]);

  const applyPreset = (p) => {
    setAutoPlay(false);
    setVs(p.Vs);
    setR1(p.R1);
    setR2(p.R2);
    setRL(p.RL);
  };

  return (
    <div className="my-10 w-full max-w-6xl mx-auto overflow-hidden rounded-3xl border border-slate-800/90 bg-[#050b16] font-sans text-slate-100 shadow-[0_24px_80px_rgba(2,8,23,0.7)]">
      <FlowStyles />

      {/* ================= 顶部标题栏 + 视图切换 + 预设 ================= */}
      <div className="border-b border-slate-800/90 bg-[#081224] px-5 py-4 md:px-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.16)]">
              <Zap size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg md:text-xl font-bold tracking-wide text-white">
                  戴维南定理 · 步进推演与最大功率传输实验室
                </h2>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                  THÉVENIN · MPPT LAB
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                有源二端网络等效化简 · 实时支路电流动画 · U-I 外特性与 P_L(R_L) 功率匹配曲线
              </p>
            </div>
          </div>

          {/* 三大视窗模态切换 */}
          <div className="flex flex-wrap rounded-xl border border-slate-700/80 bg-[#040914] p-1 text-xs">
            {[
              { id: 'derivation', label: '四步动态推演', icon: <Layers size={13} /> },
              { id: 'compare', label: '原/等效并排对照', icon: <GitCompare size={13} /> },
              { id: 'curves', label: '外特性与最大功率', icon: <Activity size={13} /> },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setViewMode(m.id);
                  if (m.id !== 'derivation') setAutoPlay(false);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition-all ${
                  viewMode === m.id
                    ? 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-200'
                    : 'border border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 组典型教学情景预设 */}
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
              <span className="mt-0.5 font-mono text-[10px] text-slate-500">{p.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ================= 参数调节中控台 ================= */}
      <div className="border-b border-slate-800/80 bg-[#060e1c] px-5 py-4 md:px-7">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <ParamSlider
            label="激励电源"
            symbol="Vs"
            value={Vs}
            onChange={setVs}
            min={6}
            max={48}
            step={0.5}
            unit="V"
            accent="accent-cyan-400"
            badge="border-cyan-500/30 bg-cyan-950/50 text-cyan-300"
          />
          <ParamSlider
            label="串联内阻"
            symbol="R1"
            value={R1}
            onChange={setR1}
            min={1}
            max={25}
            step={0.5}
            unit="Ω"
            accent="accent-cyan-400"
            badge="border-cyan-500/30 bg-cyan-950/50 text-cyan-300"
          />
          <ParamSlider
            label="分压内阻"
            symbol="R2"
            value={R2}
            onChange={setR2}
            min={1}
            max={25}
            step={0.5}
            unit="Ω"
            accent="accent-cyan-400"
            badge="border-cyan-500/30 bg-cyan-950/50 text-cyan-300"
          />
          <div className="relative">
            <ParamSlider
              label="外接负载"
              symbol="RL"
              value={RL}
              onChange={setRL}
              min={0.5}
              max={25}
              step={0.1}
              unit="Ω"
              accent="accent-lime-400"
              badge={
                phys.isMatched
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                  : 'border-lime-500/30 bg-lime-950/40 text-lime-300'
              }
            />
            <button
              onClick={() => setRL(Number(phys.Rth.toFixed(2)))}
              className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 py-1 font-mono text-[10px] font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
            >
              <Target size={11} />
              {phys.isMatched
                ? `已达最大功率匹配 (R_L = R_th = ${phys.Rth.toFixed(2)}Ω)`
                : `一键匹配最大功率 (令 R_L = R_th = ${phys.Rth.toFixed(2)}Ω)`}
            </button>
          </div>
        </div>
      </div>

      {/* ================= 主体视窗内容 ================= */}
      <div className="p-5 md:p-7 space-y-6">
        {/* 视图 A：四步动态推演 */}
        {viewMode === 'derivation' && (
          <>
            {/* 步骤导航栏 + 自动演示 */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4">
                {STEPS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setAutoPlay(false);
                      setStep(s.id);
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                      step === s.id
                        ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.16)]'
                        : 'border-slate-800 bg-[#071020] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold">{s.short}</div>
                    <div className="mt-0.5 truncate text-[10px] opacity-70">{s.title}</div>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setAutoPlay((a) => !a)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
                    autoPlay
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                >
                  {autoPlay ? <Pause size={14} /> : <Play size={14} />}
                  {autoPlay ? '暂停演示' : '自动推演'}
                </button>
                <button
                  onClick={() => {
                    setAutoPlay(false);
                    setStep(1);
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-900/70 p-2.5 text-slate-400 hover:text-white"
                  title="回到步骤 1"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>

            {/* 核心高精度 SVG 电路舞台 */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#030712] p-4 md:p-6 shadow-inner">
              <div
                className="pointer-events-none absolute inset-0 opacity-35"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(56,189,248,0.16) 1px, transparent 1px)',
                  backgroundSize: '22px 22px',
                }}
              />
              <div className="relative z-10 flex items-center justify-center">
                <MainCircuitSVG step={step} Vs={Vs} R1={R1} R2={R2} RL={RL} phys={phys} />
              </div>
            </div>

            {/* 动态代入解析卡片 */}
            <StepExplanationCard step={step} Vs={Vs} R1={R1} R2={R2} RL={RL} phys={phys} />
          </>
        )}

        {/* 视图 B：原电路 vs 戴维南等效并排对照 */}
        {viewMode === 'compare' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <div className="rounded-2xl border border-cyan-500/25 bg-[#040914] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="rounded-md border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-300">
                    原始复杂网络 N + 负载 RL
                  </span>
                  <span className="font-mono text-xs text-lime-300">
                    I_L = {phys.IL_orig.toFixed(3)} A · U_AB = {phys.U_AB_orig.toFixed(2)} V
                  </span>
                </div>
                <MainCircuitSVG step={1} Vs={Vs} R1={R1} R2={R2} RL={RL} phys={phys} compact />
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-[#040914] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="rounded-md border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300">
                    戴维南等效网络 (Uoc, Rth) + 负载 RL
                  </span>
                  <span className="font-mono text-xs text-lime-300">
                    I_L = {phys.IL_th.toFixed(3)} A · U_AB = {phys.U_AB_th.toFixed(2)} V
                  </span>
                </div>
                <MainCircuitSVG step={4} Vs={Vs} R1={R1} R2={R2} RL={RL} phys={phys} compact />
              </div>
            </div>

            {/* 等效性边界深度对照表 */}
            <EquivalenceAuditPanel phys={phys} />
          </div>
        )}

        {/* 视图 C：外特性 U-I 与 最大功率传输 P_L(R_L) 双图谱 */}
        {viewMode === 'curves' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <PowerTransferGraph RL={RL} phys={phys} onSelectRL={setRL} />
              <PortUIGraph RL={RL} phys={phys} />
            </div>
            <EquivalenceAuditPanel phys={phys} />
          </div>
        )}
      </div>

      {/* ================= 底部四大关键指标遥测条 ================= */}
      <div className="grid grid-cols-2 border-t border-slate-800/90 bg-[#081224] md:grid-cols-4">
        <MetricCell
          label="开路电压 U_oc (V_th)"
          value={`${phys.Uoc.toFixed(2)} V`}
          accent="text-amber-300"
        />
        <MetricCell
          label="等效内阻 R_th = R1 // R2"
          value={`${phys.Rth.toFixed(2)} Ω`}
          accent="text-amber-300"
        />
        <MetricCell
          label="负载电流 I_L / 端压 U_AB"
          value={`${phys.IL_th.toFixed(3)} A · ${phys.U_AB_th.toFixed(2)} V`}
          accent="text-lime-300"
        />
        <MetricCell
          label="当前负载功率 / 理论极限 P_max"
          value={`${phys.PL.toFixed(2)} / ${phys.Pmax.toFixed(2)} W`}
          accent={phys.isMatched ? 'text-emerald-300' : 'text-cyan-300'}
        />
      </div>
    </div>
  );
}

/* ============================================================================
 * 高精度电路 SVG 引擎 (带立体元件框、节点电流粒子、数字仪表与并行除源光路)
 * ========================================================================== */
function MainCircuitSVG({ step, Vs, R1, R2, RL, phys, compact = false }) {
  const cOrig = '#22d3ee';
  const cTh = '#facc15';
  const cLoad = '#a3e635';
  const cWire = '#64748b';

  const isEq = step === 4;
  const isOpen = step === 2;
  const isZero = step === 3;
  const hasLoad = step === 1 || step === 4;

  return (
    <svg
      viewBox="0 0 680 306"
      className={`w-full h-auto select-none ${compact ? 'max-w-[540px]' : 'max-w-[680px]'}`}
    >
      <defs>
        <marker id="thvArrowLoad" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,1 L8,4 L0,7 z" fill={cLoad} />
        </marker>
        <marker id="thvArrowTh" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,1 L8,4 L0,7 z" fill={cTh} />
        </marker>
        <linearGradient id="boxOrigGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(34,211,238,0.09)" />
          <stop offset="100%" stopColor="rgba(14,165,233,0.02)" />
        </linearGradient>
        <linearGradient id="boxThGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(250,204,21,0.10)" />
          <stop offset="100%" stopColor="rgba(245,158,11,0.02)" />
        </linearGradient>
      </defs>

      {/* 有源二端黑盒虚线边界 */}
      <rect
        x="24"
        y="16"
        width="368"
        height="268"
        rx="16"
        fill={isEq ? 'url(#boxThGrad)' : 'url(#boxOrigGrad)'}
        stroke={isEq ? 'rgba(250,204,21,0.55)' : isZero ? 'rgba(250,204,21,0.45)' : 'rgba(34,211,238,0.45)'}
        strokeWidth="1.8"
        strokeDasharray="7 5"
      />
      <text
        x="40"
        y="37"
        fill={isEq || isZero ? cTh : '#67e8f9'}
        fontSize="12"
        fontWeight="bold"
      >
        {isEq
          ? '戴维南等效有源二端网络 (Uoc, Rth)'
          : isZero
            ? '除源无源网络 N₀ (独立电压源短路)'
            : '原线性有源二端网络 N'}
      </text>

      {/* 公共输出引线连接到端口 A, B */}
      <g stroke={isEq ? cTh : cOrig} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <line x1="326" y1="74" x2="418" y2="74" />
        <line x1="326" y1="234" x2="418" y2="234" />
      </g>

      {/* ================= 步骤 1, 2, 3：原始网络 N ================= */}
      {!isEq && (
        <g stroke={cOrig} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* 外框与支路导线 */}
          <path d="M 96 176 L 96 234 L 326 234" />
          <path d="M 96 124 L 96 74 L 172 74" />
          <path d="M 244 74 L 326 74" />
          <path d="M 326 74 L 326 118" />
          <path d="M 326 190 L 326 234" />

          {/* 节点圆点 */}
          <circle cx="326" cy="74" r="3.5" fill={cOrig} stroke="none" />
          <circle cx="326" cy="234" r="3.5" fill={cOrig} stroke="none" />

          {/* R1 电阻元件 */}
          <rect x="172" y="59" width="72" height="30" rx="5" fill="#0b172a" stroke={isZero ? cTh : cOrig} strokeWidth="2.4" />
          <text x="208" y="79" fill={isZero ? cTh : '#bae6fd'} fontSize="13" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="middle">
            R1
          </text>
          <text x="208" y="49" fill={isZero ? cTh : cOrig} fontSize="12" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="middle">
            {R1.toFixed(1)} Ω
          </text>

          {/* R2 电阻元件 */}
          <rect x="311" y="118" width="30" height="72" rx="5" fill="#0b172a" stroke={isZero ? cTh : cOrig} strokeWidth="2.4" />
          <text x="326" y="159" fill={isZero ? cTh : '#bae6fd'} fontSize="13" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="middle">
            R2
          </text>
          <text x="298" y="158" fill={isZero ? cTh : cOrig} fontSize="12" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="end">
            {R2.toFixed(1)} Ω
          </text>
        </g>
      )}

      {/* 步骤 1 & 2：独立电压源 Vs */}
      {(step === 1 || step === 2) && (
        <g>
          <circle cx="96" cy="150" r="26" fill="#081526" stroke={cOrig} strokeWidth="2.8" />
          <text x="96" y="143" fill={cOrig} fontSize="16" fontWeight="bold" textAnchor="middle">
            +
          </text>
          <text x="96" y="167" fill={cOrig} fontSize="16" fontWeight="bold" textAnchor="middle">
            −
          </text>
          <text x="58" y="146" fill="#e2e8f0" fontSize="13" fontFamily="monospace" fontWeight="bold" textAnchor="end">
            Vs
          </text>
          <text x="58" y="164" fill={cOrig} fontSize="12" fontFamily="monospace" fontWeight="bold" textAnchor="end">
            {Vs.toFixed(1)}V
          </text>
        </g>
      )}

      {/* 步骤 3：电压源短路置零高亮 + R1//R2 并联检测示意 */}
      {isZero && (
        <g>
          <line x1="96" y1="122" x2="96" y2="178" stroke={cTh} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="96" cy="124" r="3.5" fill={cTh} />
          <circle cx="96" cy="176" r="3.5" fill={cTh} />
          <rect x="34" y="138" width="54" height="24" rx="6" fill="rgba(250,204,21,0.15)" stroke={cTh} strokeWidth="1.2" />
          <text x="61" y="154" fill={cTh} fontSize="10.5" fontWeight="bold" textAnchor="middle">
            短路置零
          </text>

          {/* 从 A-B 端看入的两条并联测阻光路提示 */}
          <path
            d="M 416 74 L 326 74 L 326 118 M 326 190 L 326 234 L 416 234"
            fill="none"
            stroke={cTh}
            strokeWidth="2.2"
            strokeDasharray="4 28"
            className="thv-flow"
            style={{ '--thv-dur': '1.3s' }}
          />
          <path
            d="M 416 74 L 244 74 M 172 74 L 96 74 L 96 234 L 416 234"
            fill="none"
            stroke="#fb923c"
            strokeWidth="2.2"
            strokeDasharray="4 28"
            className="thv-flow"
            style={{ '--thv-dur': '1.6s' }}
          />
          <text x="208" y="216" fill={cTh} fontSize="11.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            从 A、B 端看入：R1 与 R2 并联
          </text>
        </g>
      )}

      {/* ================= 步骤 4：戴维南等效网络 ================= */}
      {isEq && (
        <g stroke={cTh} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 96 176 L 96 234 L 326 234" />
          <path d="M 96 124 L 96 74 L 172 74" />
          <path d="M 244 74 L 326 74" />

          {/* Uoc 等效电源 */}
          <circle cx="96" cy="150" r="26" fill="#181305" stroke={cTh} strokeWidth="2.8" />
          <text x="96" y="143" fill={cTh} fontSize="16" stroke="none" fontWeight="bold" textAnchor="middle">
            +
          </text>
          <text x="96" y="167" fill={cTh} fontSize="16" stroke="none" fontWeight="bold" textAnchor="middle">
            −
          </text>
          <text x="58" y="146" fill="#fef08a" fontSize="13" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="end">
            Uoc
          </text>
          <text x="58" y="164" fill={cTh} fontSize="12" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="end">
            {phys.Uoc.toFixed(2)}V
          </text>

          {/* Rth 等效内阻 */}
          <rect x="172" y="59" width="72" height="30" rx="5" fill="#181305" stroke={cTh} strokeWidth="2.4" />
          <text x="208" y="79" fill="#fef08a" fontSize="13" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="middle">
            Rth
          </text>
          <text x="208" y="49" fill={cTh} fontSize="12" fontFamily="monospace" fontWeight="bold" stroke="none" textAnchor="middle">
            {phys.Rth.toFixed(2)} Ω
          </text>

          {/* 内部简化标注 */}
          <text x="226" y="160" fill="rgba(250,204,21,0.45)" fontSize="11.5" fontFamily="monospace" stroke="none" textAnchor="middle">
            原 R1、R2 网络已化简为单串联支路
          </text>
        </g>
      )}

      {/* ================= 动态支路电流粒子流 ================= */}
      {/* 步骤 1：主干电流 I_total + R2 分流 I2 + 负载电流 IL */}
      {step === 1 && (
        <g fill="none" strokeLinecap="round">
          <path
            d="M 96 124 L 96 74 L 172 74 M 244 74 L 326 74"
            stroke="#67e8f9"
            strokeWidth="3"
            strokeDasharray="4 28"
            className="thv-flow"
            style={{ '--thv-dur': speedDuration(phys.I_total) }}
          />
          <path
            d="M 326 74 L 326 118 M 326 190 L 326 234 L 96 234 L 96 176"
            stroke="#38bdf8"
            strokeWidth="2.6"
            strokeDasharray="4 28"
            className="thv-flow"
            style={{ '--thv-dur': speedDuration(phys.I2_orig) }}
          />
          <path
            d="M 326 74 L 540 74 L 540 118 M 540 190 L 540 234 L 326 234"
            stroke={cLoad}
            strokeWidth="3"
            strokeDasharray="4 28"
            className="thv-flow"
            style={{ '--thv-dur': speedDuration(phys.IL_orig) }}
          />
          {/* 支路电流实时读数 */}
          <text x="136" y="64" fill="#67e8f9" fontSize="10.5" fontFamily="monospace" textAnchor="middle">
            I₁={phys.I_total.toFixed(2)}A
          </text>
          <text x="355" y="158" fill="#38bdf8" fontSize="10.5" fontFamily="monospace">
            I₂={phys.I2_orig.toFixed(2)}A
          </text>
        </g>
      )}

      {/* 步骤 2：开路状态下，内部 R1-R2 环路仍有电流！ */}
      {step === 2 && (
        <g fill="none" strokeLinecap="round">
          <path
            d="M 96 124 L 96 74 L 172 74 M 244 74 L 326 74 L 326 118 M 326 190 L 326 234 L 96 234 L 96 176"
            stroke="#38bdf8"
            strokeWidth="3"
            strokeDasharray="4 28"
            className="thv-flow"
            style={{ '--thv-dur': speedDuration(phys.I_oc_loop) }}
          />
          <text x="208" y="148" fill="#7dd3fc" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            内部环流 I_oc = {phys.I_oc_loop.toFixed(2)} A
          </text>
          <text x="208" y="166" fill="#94a3b8" fontSize="10" textAnchor="middle">
            (端口断路，但黑盒内仍分压耗能)
          </text>
        </g>
      )}

      {/* 步骤 4：等效单回路电流 IL */}
      {step === 4 && (
        <path
          d="M 96 124 L 96 74 L 172 74 M 244 74 L 540 74 L 540 118 M 540 190 L 540 234 L 96 234 L 96 176"
          fill="none"
          stroke={cLoad}
          strokeWidth="3"
          strokeDasharray="4 28"
          strokeLinecap="round"
          className="thv-flow"
          style={{ '--thv-dur': speedDuration(phys.IL_th) }}
        />
      )}

      {/* ================= 接线端子 A, B ================= */}
      <g>
        <circle cx="422" cy="74" r="6" fill="#030712" stroke={isEq ? cTh : cOrig} strokeWidth="2.8" />
        <text x="422" y="54" fill="#f8fafc" fontSize="15" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
          A
        </text>
        <circle cx="422" cy="234" r="6" fill="#030712" stroke={isEq ? cTh : cOrig} strokeWidth="2.8" />
        <text x="422" y="259" fill="#f8fafc" fontSize="15" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
          B
        </text>
      </g>

      {/* ================= 右侧外电路：负载 RL 或测量仪器 ================= */}
      {hasLoad && (
        <g>
          <path
            d="M 428 74 L 540 74 L 540 118 M 540 190 L 540 234 L 428 234"
            stroke={cLoad}
            strokeWidth="2.8"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 负载电阻 RL */}
          <rect
            x="525"
            y="118"
            width="30"
            height="72"
            rx="5"
            fill="rgba(163,230,53,0.12)"
            stroke={cLoad}
            strokeWidth="2.6"
          />
          <text x="540" y="159" fill="#d9f99d" fontSize="13" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            RL
          </text>
          <text x="568" y="146" fill={cLoad} fontSize="13" fontFamily="monospace" fontWeight="bold">
            {RL.toFixed(1)} Ω
          </text>
          <text x="568" y="165" fill="#bef264" fontSize="11.5" fontFamily="monospace">
            P_L = {phys.PL.toFixed(2)}W
          </text>

          {/* 负载电流方向箭头 */}
          <line x1="448" y1="54" x2="508" y2="54" stroke={cLoad} strokeWidth="2.2" markerEnd="url(#thvArrowLoad)" />
          <text x="480" y="42" fill={cLoad} fontSize="12.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            I_L = {(step === 1 ? phys.IL_orig : phys.IL_th).toFixed(3)} A
          </text>

          {/* 端压 U_AB 标注 */}
          <line x1="456" y1="90" x2="456" y2="218" stroke="rgba(148,163,184,0.35)" strokeWidth="1.2" strokeDasharray="3 3" />
          <rect x="424" y="138" width="84" height="28" rx="7" fill="#091326" stroke="rgba(163,230,53,0.4)" strokeWidth="1.2" />
          <text x="466" y="156" fill="#ecfccb" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            U={phys.U_AB_th.toFixed(2)}V
          </text>
        </g>
      )}

      {/* 步骤 2：数字电压表测 Uoc */}
      {isOpen && (
        <g>
          <path
            d="M 428 74 L 540 74 L 540 124 M 540 176 L 540 234 L 428 234"
            stroke={cTh}
            strokeWidth="2.2"
            strokeDasharray="5 4"
            fill="none"
          />
          <circle cx="540" cy="150" r="25" fill="#0c111e" stroke={cTh} strokeWidth="2.8" />
          <text x="540" y="157" fill={cTh} fontSize="20" fontWeight="bold" textAnchor="middle">
            V
          </text>
          <rect x="576" y="128" width="96" height="44" rx="8" fill="#181305" stroke={cTh} strokeWidth="1.4" />
          <text x="624" y="146" fill="#fef08a" fontSize="10.5" textAnchor="middle">
            开路电压 Uoc
          </text>
          <text x="624" y="164" fill={cTh} fontSize="13.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            {phys.Uoc.toFixed(2)} V
          </text>
          <text x="484" y="62" fill="#94a3b8" fontSize="10.5" fontFamily="monospace" textAnchor="middle">
            I_外 = 0 A
          </text>
        </g>
      )}

      {/* 步骤 3：数字欧姆表测 Rth */}
      {isZero && (
        <g>
          <path
            d="M 428 74 L 540 74 L 540 124 M 540 176 L 540 234 L 428 234"
            stroke={cTh}
            strokeWidth="2.2"
            strokeDasharray="5 4"
            fill="none"
          />
          <circle cx="540" cy="150" r="25" fill="#0c111e" stroke={cTh} strokeWidth="2.8" />
          <text x="540" y="157" fill={cTh} fontSize="20" fontWeight="bold" textAnchor="middle">
            Ω
          </text>
          <rect x="576" y="128" width="96" height="44" rx="8" fill="#181305" stroke={cTh} strokeWidth="1.4" />
          <text x="624" y="146" fill="#fef08a" fontSize="10.5" textAnchor="middle">
            等效内阻 Rth
          </text>
          <text x="624" y="164" fill={cTh} fontSize="13.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            {phys.Rth.toFixed(2)} Ω
          </text>
          {/* 看入方向箭头 */}
          <line x1="492" y1="150" x2="438" y2="150" stroke={cTh} strokeWidth="2.2" markerEnd="url(#thvArrowTh)" />
          <text x="466" y="139" fill={cTh} fontSize="10.5" textAnchor="middle">
            看入阻抗
          </text>
        </g>
      )}

      {/* 底部静默水印防截断 */}
      <text x="668" y="296" fill={cWire} opacity="0.45" fontSize="9.5" fontFamily="monospace" textAnchor="end">
        PORT A-B LINEAR NETWORK ENGINE
      </text>
    </svg>
  );
}

/* ============================================================================
 * 动态代入解析卡片
 * ========================================================================== */
function StepExplanationCard({ step, Vs, R1, R2, RL, phys }) {
  const styles = {
    1: 'border-cyan-500/40 bg-cyan-950/20 text-cyan-100',
    2: 'border-amber-500/40 bg-amber-950/20 text-amber-100',
    3: 'border-amber-500/40 bg-amber-950/20 text-amber-100',
    4: 'border-emerald-500/40 bg-emerald-950/20 text-emerald-100',
  }[step];

  return (
    <div className={`rounded-2xl border-l-4 border p-4 md:p-5 text-xs md:text-sm leading-relaxed ${styles}`}>
      {step === 1 && (
        <div className="space-y-1.5">
          <div className="font-bold text-cyan-300">步骤 1 · 原始有源二端网络带载运行</div>
          <p className="text-slate-300">
            端口 <span className="font-mono text-white">A、B</span> 左侧为含电源的线性电阻网络，右侧接负载{' '}
            <span className="font-mono text-lime-300">RL = {RL.toFixed(1)} Ω</span>。按常规串并联计算：总电流{' '}
            <span className="font-mono text-cyan-300">I₁ = {phys.I_total.toFixed(3)} A</span>，经 R₂ 分流后流过负载的真实电流为{' '}
            <span className="font-mono font-bold text-lime-300">I_L = {phys.IL_orig.toFixed(3)} A</span>，端压{' '}
            <span className="font-mono font-bold text-lime-300">U_AB = {phys.U_AB_orig.toFixed(2)} V</span>。
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-1.5">
          <div className="font-bold text-amber-300">步骤 2 · 移去负载求开路电压 Uoc</div>
          <p className="text-slate-300">
            断开负载 RL 后端口无外电流，但 <span className="font-mono text-cyan-300">Vs - R1 - R2</span> 仍构成闭合回路（环流{' '}
            <span className="font-mono text-cyan-300">{phys.I_oc_loop.toFixed(2)} A</span>）。由串联分压得开路电压：
          </p>
          <div className="mt-1 rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-amber-200">
            U_oc = Vs × R₂ / (R₁ + R₂) = {Vs.toFixed(1)} × {R2.toFixed(1)} / ({R1.toFixed(1)} + {R2.toFixed(1)}) ={' '}
            <strong className="text-amber-300">{phys.Uoc.toFixed(3)} V</strong>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-1.5">
          <div className="font-bold text-amber-300">步骤 3 · 独立源置零（除源）求等效内阻 Rth</div>
          <p className="text-slate-300">
            保持负载断开，将内部独立电压源 <span className="font-mono text-cyan-300">Vs</span> 短路变为理想导线（若含独立电流源则开路）。此时从{' '}
            <span className="font-mono text-white">A、B</span> 端向内看，R₁ 与 R₂ 呈严格并联关系：
          </p>
          <div className="mt-1 rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-amber-200">
            R_th = R₁ // R₂ = ({R1.toFixed(1)} × {R2.toFixed(1)}) / ({R1.toFixed(1)} + {R2.toFixed(1)}) ={' '}
            <strong className="text-amber-300">{phys.Rth.toFixed(3)} Ω</strong>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-1.5">
          <div className="font-bold text-emerald-300">步骤 4 · 戴维南等效成型与真值校验</div>
          <p className="text-slate-300">
            将原复杂黑盒替换为 <span className="font-mono text-amber-300">Uoc = {phys.Uoc.toFixed(2)} V</span> 与{' '}
            <span className="font-mono text-amber-300">Rth = {phys.Rth.toFixed(2)} Ω</span> 的串联组合并接回负载：
          </p>
          <div className="mt-1 rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-emerald-200">
            I_L = U_oc / (R_th + R_L) = {phys.Uoc.toFixed(2)} / ({phys.Rth.toFixed(2)} + {RL.toFixed(1)}) ={' '}
            <strong className="text-lime-300">{phys.IL_th.toFixed(3)} A</strong>（与原电路 {phys.IL_orig.toFixed(3)} A 误差为 0.000%）
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 外特性 U-I 曲线图 (电源外特性直线 + 负载射线交点 Q)
 * ========================================================================== */
function PortUIGraph({ RL, phys }) {
  const w = 480;
  const h = 300;
  const padL = 52;
  const padR = 26;
  const padT = 36;
  const padB = 42;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const maxI = Math.max(phys.Isc * 1.18, 1);
  const maxU = Math.max(phys.Uoc * 1.18, 1);
  const toX = (I) => padL + (I / maxI) * pw;
  const toY = (U) => padT + ph - (U / maxU) * ph;

  // 负载射线 U = RL * I 延伸至画布边界
  const rayEndI = Math.min(maxI, maxU / Math.max(RL, 0.05));
  const rayEndU = rayEndI * RL;

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#040914] p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-cyan-300">端口外特性 U_AB - I_L 与静态工作点 Q</span>
        <span className="font-mono text-[10px] text-slate-400">U = Uoc − I_L · Rth</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        {/* 网格 */}
        {[0, 0.25, 0.5, 0.75, 1].map((f, i) => (
          <g key={i}>
            <line x1={padL} y1={padT + ph * f} x2={padL + pw} y2={padT + ph * f} stroke="rgba(148,163,184,0.08)" />
            <line x1={padL + pw * f} y1={padT} x2={padL + pw * f} y2={padT + ph} stroke="rgba(148,163,184,0.08)" />
          </g>
        ))}

        {/* 坐标轴 */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="#64748b" strokeWidth="1.6" />
        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="#64748b" strokeWidth="1.6" />
        <text x={padL - 8} y={padT - 10} fill="#94a3b8" fontSize="11" fontFamily="monospace" textAnchor="middle">
          U(V)
        </text>
        <text x={padL + pw} y={padT + ph + 28} fill="#94a3b8" fontSize="11" fontFamily="monospace" textAnchor="end">
          I_L (A)
        </text>

        {/* 功率矩形面积 U_AB * I_L = P_L */}
        <rect
          x={padL}
          y={toY(phys.U_AB_th)}
          width={Math.max(0, toX(phys.IL_th) - padL)}
          height={Math.max(0, padT + ph - toY(phys.U_AB_th))}
          fill="rgba(163,230,53,0.12)"
          stroke="rgba(163,230,53,0.35)"
          strokeDasharray="3 3"
        />

        {/* 电源外特性直线（原网络与戴维南网络 100% 重合） */}
        <line
          x1={toX(0)}
          y1={toY(phys.Uoc)}
          x2={toX(phys.Isc)}
          y2={toY(0)}
          stroke="#facc15"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* 负载线 U = RL * I */}
        <line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(rayEndI)}
          y2={toY(rayEndU)}
          stroke="#a3e635"
          strokeWidth="2.2"
          strokeDasharray="6 4"
        />

        {/* 截距标注 */}
        <circle cx={toX(0)} cy={toY(phys.Uoc)} r="4" fill="#facc15" />
        <text x={toX(0) + 8} y={toY(phys.Uoc) - 4} fill="#fde047" fontSize="10.5" fontFamily="monospace">
          Uoc={phys.Uoc.toFixed(1)}V
        </text>
        <circle cx={toX(phys.Isc)} cy={toY(0)} r="4" fill="#facc15" />
        <text x={toX(phys.Isc)} y={padT + ph + 15} fill="#fde047" fontSize="10" fontFamily="monospace" textAnchor="middle">
          Isc={phys.Isc.toFixed(1)}A
        </text>

        {/* 静态工作点 Q */}
        <circle cx={toX(phys.IL_th)} cy={toY(phys.U_AB_th)} r="6" fill="#a3e635" stroke="#fff" strokeWidth="1.8" />
        <text
          x={Math.min(padL + pw - 95, toX(phys.IL_th) + 10)}
          y={Math.max(padT + 14, toY(phys.U_AB_th) - 10)}
          fill="#d9f99d"
          fontSize="10.5"
          fontFamily="monospace"
          fontWeight="bold"
        >
          Q({phys.IL_th.toFixed(2)}A, {phys.U_AB_th.toFixed(1)}V)
        </text>
      </svg>
      <p className="mt-1 text-[11px] text-slate-400">
        绿色阴影矩形面积即负载吸收功率 <span className="font-mono text-lime-300">P_L = U_AB·I_L = {phys.PL.toFixed(2)} W</span>，当工作点位于直线中点时面积最大。
      </p>
    </div>
  );
}

/* ============================================================================
 * 负载功率匹配曲线 P_L(R_L) (展示最大功率传输定理 R_L = R_th)
 * ========================================================================== */
function PowerTransferGraph({ RL, phys, onSelectRL }) {
  const w = 480;
  const h = 300;
  const padL = 52;
  const padR = 24;
  const padT = 36;
  const padB = 42;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const maxR = Math.max(25, phys.Rth * 3.5);
  const maxP = Math.max(phys.Pmax * 1.2, 1);
  const toX = (r) => padL + (Math.min(r, maxR) / maxR) * pw;
  const toY = (p) => padT + ph - (p / maxP) * ph;

  // 构建平滑 P(R) 路径
  const pathD = useMemo(() => {
    const pts = [];
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const r = (i / N) * maxR;
      const p = r === 0 ? 0 : (phys.Uoc * phys.Uoc * r) / Math.pow(phys.Rth + r, 2);
      pts.push(`${i === 0 ? 'M' : 'L'} ${toX(r).toFixed(1)} ${toY(p).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [phys.Uoc, phys.Rth, maxR, maxP]);

  const handleSvgClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * w;
    const rel = (clickX - padL) / pw;
    if (rel >= 0 && rel <= 1) {
      const nextR = Math.max(0.5, Math.min(25, Number((rel * maxR).toFixed(1))));
      onSelectRL(nextR);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#040914] p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-amber-300">负载功率传输曲线 P_L(R_L) · 点击可直设 RL</span>
        <span className="font-mono text-[10px] text-slate-400">P_max = Uoc² / 4Rth</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} onClick={handleSvgClick} className="w-full h-auto cursor-pointer">
        {[0, 0.25, 0.5, 0.75, 1].map((f, i) => (
          <g key={i}>
            <line x1={padL} y1={padT + ph * f} x2={padL + pw} y2={padT + ph * f} stroke="rgba(148,163,184,0.08)" />
            <line x1={padL + pw * f} y1={padT} x2={padL + pw * f} y2={padT + ph} stroke="rgba(148,163,184,0.08)" />
          </g>
        ))}

        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="#64748b" strokeWidth="1.6" />
        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="#64748b" strokeWidth="1.6" />
        <text x={padL - 8} y={padT - 10} fill="#94a3b8" fontSize="11" fontFamily="monospace" textAnchor="middle">
          P(W)
        </text>
        <text x={padL + pw} y={padT + ph + 28} fill="#94a3b8" fontSize="11" fontFamily="monospace" textAnchor="end">
          R_L (Ω)
        </text>

        {/* 峰值垂线 R_L = R_th */}
        <line
          x1={toX(phys.Rth)}
          y1={toY(phys.Pmax)}
          x2={toX(phys.Rth)}
          y2={padT + ph}
          stroke="rgba(250,204,21,0.55)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <circle cx={toX(phys.Rth)} cy={toY(phys.Pmax)} r="4.5" fill="#facc15" />
        <text
          x={toX(phys.Rth) + 8}
          y={toY(phys.Pmax) - 6}
          fill="#fde047"
          fontSize="10.5"
          fontFamily="monospace"
          fontWeight="bold"
        >
          P_max={phys.Pmax.toFixed(1)}W (Rth={phys.Rth.toFixed(1)}Ω)
        </text>
        <text x={toX(phys.Rth)} y={padT + ph + 15} fill="#fde047" fontSize="10" fontFamily="monospace" textAnchor="middle">
          Rth
        </text>

        {/* 功率主曲线 */}
        <path d={pathD} fill="none" stroke="#22d3ee" strokeWidth="2.8" strokeLinecap="round" />

        {/* 当前负载 RL 工作点 */}
        <circle cx={toX(RL)} cy={toY(phys.PL)} r="6" fill="#a3e635" stroke="#fff" strokeWidth="1.8" />
        <text
          x={Math.min(padL + pw - 96, toX(RL) + 10)}
          y={Math.min(padT + ph - 10, toY(phys.PL) + 16)}
          fill="#d9f99d"
          fontSize="10.5"
          fontFamily="monospace"
          fontWeight="bold"
        >
          ({RL.toFixed(1)}Ω, {phys.PL.toFixed(1)}W)
        </text>
      </svg>
      <p className="mt-1 text-[11px] text-slate-400">
        最大功率传输定理：当且仅当 <span className="font-mono text-amber-300">R_L = R_th</span> 时，负载获得最大功率{' '}
        <span className="font-mono text-amber-300">P_max = {phys.Pmax.toFixed(2)} W</span>。
      </p>
    </div>
  );
}

/* ============================================================================
 * 核心教学易错点面板：对外完全等效 vs 对黑盒内部不等效
 * ========================================================================== */
function EquivalenceAuditPanel({ phys }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/15 p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-emerald-300">
          <CheckCircle2 size={15} /> 对外电路 100% 严格等效
        </div>
        <div className="space-y-1.5 font-mono text-xs text-slate-300">
          <div className="flex justify-between border-b border-emerald-500/10 pb-1">
            <span>负载电流 I_L (原 vs 等效)</span>
            <span className="text-emerald-300 font-bold">
              {phys.IL_orig.toFixed(3)} A ≡ {phys.IL_th.toFixed(3)} A
            </span>
          </div>
          <div className="flex justify-between border-b border-emerald-500/10 pb-1">
            <span>端口电压 U_AB (原 vs 等效)</span>
            <span className="text-emerald-300 font-bold">
              {phys.U_AB_orig.toFixed(2)} V ≡ {phys.U_AB_th.toFixed(2)} V
            </span>
          </div>
          <div className="flex justify-between">
            <span>负载吸收功率 P_L</span>
            <span className="text-emerald-300 font-bold">{phys.PL.toFixed(2)} W (完全一致)</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-500/25 bg-amber-950/15 p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-amber-300">
          <AlertTriangle size={15} /> 易错警示：对黑盒内部不等效！
        </div>
        <div className="space-y-1.5 font-mono text-xs text-slate-300">
          <div className="flex justify-between border-b border-amber-500/10 pb-1">
            <span>黑盒内部发热 (原 vs 等效)</span>
            <span className="text-amber-300 font-bold">
              {phys.P_int_orig.toFixed(2)} W ≠ {phys.P_int_th.toFixed(2)} W
            </span>
          </div>
          <div className="flex justify-between border-b border-amber-500/10 pb-1">
            <span>系统传输效率 (原真实 vs 等效模型)</span>
            <span className="text-amber-300 font-bold">
              {phys.eta_orig.toFixed(1)}% ≠ {phys.eta_th.toFixed(1)}%
            </span>
          </div>
          <p className="pt-0.5 font-sans text-[11px] text-slate-400">
            求负载电流、电压、功率可直接用戴维南等效；但求<strong className="text-amber-200">原电源输出总功率或真实效率</strong>必须回到原电路计算！
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 辅助 UI 子组件
 * ========================================================================== */
function ParamSlider({ label, symbol, value, onChange, min, max, step, unit, accent, badge }) {
  return (
    <div className="rounded-2xl border border-slate-800/90 bg-[#071020] p-3.5 transition-colors hover:border-slate-700">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <SlidersHorizontal size={11} className="text-slate-500" />
          {label}
          <span className="font-mono text-[11px] text-slate-400">{symbol}</span>
        </span>
        <div className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-xs font-bold ${badge}`}>
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number(value.toFixed(1))}
            onChange={(e) => {
              const n = parseFloat(e.target.value);
              if (!Number.isNaN(n)) onChange(Math.max(min, Math.min(max, n)));
            }}
            className="w-12 bg-transparent text-right focus:outline-none"
          />
          <span className="text-[10px] opacity-75">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 ${accent}`}
      />
      <div className="mt-1 flex justify-between font-mono text-[9px] text-slate-500">
        <span>
          {min} {unit}
        </span>
        <span>
          {max} {unit}
        </span>
      </div>
    </div>
  );
}

function MetricCell({ label, value, accent }) {
  return (
    <div className="border-r border-slate-800 px-4 py-3 last:border-r-0">
      <div className="truncate text-[10px] text-slate-400">{label}</div>
      <div className={`mt-0.5 truncate font-mono text-xs font-bold ${accent}`}>{value}</div>
    </div>
  );
}