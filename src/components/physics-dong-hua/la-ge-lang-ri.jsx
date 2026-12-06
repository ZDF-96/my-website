'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';

/* ============================================================================
 * 1. 常量、科研色板（双主题）与精简 SVG 图标
 * ========================================================================== */
const G_ACC = 10.0;
const PI2 = Math.PI * 2;

const THEMES = {
  dark: {
    canvasBg: '#070b14',
    scopeBg: '#050811',
    gridMinor: 'rgba(148, 163, 184, 0.055)',
    gridMajor: 'rgba(148, 163, 184, 0.13)',
    axis: '#94a3b8',
    text: '#e2e8f0',
    textMuted: '#94a3b8',
    textDim: '#64748b',
    structureFill: '#131c2e',
    structureStroke: '#475569',
    hatch: 'rgba(148, 163, 184, 0.22)',
    hatchWarn: 'rgba(245, 158, 11, 0.34)',
    rope1: '#cbd5e1',
    rope2: '#38bdf8',
    badgeBg: 'rgba(7, 11, 20, 0.92)',
    badgeBorder: 'rgba(148, 163, 184, 0.28)',
    panelBg: 'rgba(10, 15, 28, 0.92)',
    ghostStroke: 'rgba(148, 163, 184, 0.45)',
    ghostFill: 'rgba(148, 163, 184, 0.10)',
    primary: '#38bdf8',   // 科学蓝
    secondary: '#10b981', // 学术绿
    accent: '#f43f5e',    // 朱砂红
    amber: '#f59e0b',     // 琥珀黄
    violet: '#a78bfa',    // 靛紫
    magenta: '#e879f9',   // 示波器拉格朗日量
    blockFill1: 'rgba(14, 116, 144, 0.28)',
    blockFill2: 'rgba(5, 150, 105, 0.26)',
    blockFill3: 'rgba(126, 34, 206, 0.26)',
    pulleyFill: '#0f172a',
    pulleySpoke: 'rgba(203, 213, 225, 0.45)',
    opticsRgb: '56, 189, 248',
    stickFill: 'rgba(244, 63, 94, 0.14)',
  },
  paper: {
    canvasBg: '#fbfcfe',
    scopeBg: '#ffffff',
    gridMinor: 'rgba(15, 23, 42, 0.045)',
    gridMajor: 'rgba(15, 23, 42, 0.10)',
    axis: '#334155',
    text: '#0f172a',
    textMuted: '#475569',
    textDim: '#64748b',
    structureFill: '#e2e8f0',
    structureStroke: '#475569',
    hatch: 'rgba(51, 65, 85, 0.24)',
    hatchWarn: 'rgba(180, 83, 9, 0.28)',
    rope1: '#334155',
    rope2: '#0369a1',
    badgeBg: 'rgba(255, 255, 255, 0.94)',
    badgeBorder: 'rgba(100, 116, 139, 0.35)',
    panelBg: 'rgba(255, 255, 255, 0.95)',
    ghostStroke: 'rgba(100, 116, 139, 0.5)',
    ghostFill: 'rgba(148, 163, 184, 0.16)',
    primary: '#0284c7',
    secondary: '#059669',
    accent: '#dc2626',
    amber: '#d97706',
    violet: '#7c3aed',
    magenta: '#c026d3',
    blockFill1: 'rgba(2, 132, 199, 0.14)',
    blockFill2: 'rgba(5, 150, 105, 0.14)',
    blockFill3: 'rgba(124, 58, 237, 0.14)',
    pulleyFill: '#f1f5f9',
    pulleySpoke: 'rgba(51, 65, 85, 0.45)',
    opticsRgb: '2, 132, 199',
    stickFill: 'rgba(220, 38, 38, 0.12)',
  },
};

const TABS = [
  {
    id: 'atwood',
    num: '01',
    title: '复式阿特伍德机',
    sub: '双自由度 · 自动消去张力',
    formula: 'ℒ = ½m₁ẋ² + ½m₂(ẏ − ẋ)² + ½m₃(ẏ + ẋ)² + (m₁ − m₂ − m₃)gx + (m₂ − m₃)gy',
  },
  {
    id: 'wedge',
    num: '02',
    title: '光滑可动斜面体',
    sub: '循环坐标 X · 动量守恒',
    formula: 'ℒ = ½(M + m)Ẋ² + ½mṡ² + mẊṡ cosθ + mgs sinθ    ⇒    p_X = ∂ℒ/∂Ẋ = const',
  },
  {
    id: 'spring',
    num: '03',
    title: '有质量滑轮·弹簧摩擦',
    sub: '转动动能 · 非保守广义力',
    formula: 'ℒ = ½(m₁ + m₂ + ½m_p)ẋ² − ½kx² + m₂gx,    d/dt(∂ℒ/∂ẋ) − ∂ℒ/∂x = Q_x^nc = −μ_f m₁g',
  },
  {
    id: 'pendulum',
    num: '04',
    title: '可动小车—单摆系统',
    sub: '非线性耦合 · 约化质量 μ',
    formula: 'ℒ = ½(M + m)ẋ² + ½ml²θ̇² + mlẋθ̇ cosθ + mgl cosθ    ⇒    T_摆 = 2π√[M/(M+m) · l/g]',
  },
  {
    id: 'brach',
    num: '05',
    title: '最速降线与等时奇迹',
    sub: '变分极值 · 贝尔特拉米恒等式',
    formula: 'δt = (1/√2g) δ∫ √[(1 + y′²)/y] dx = 0    ⇒    y(1 + y′²) = 2a    ⇒    sinα / v = const',
  },
];

const IconPlay = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M6.5 4.8a1.1 1.1 0 0 1 1.7-.92l11.2 7.2a1.1 1.1 0 0 1 0 1.84l-11.2 7.2a1.1 1.1 0 0 1-1.7-.92V4.8Z" />
  </svg>
);

const IconPause = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <rect x="6" y="4.5" width="4.2" height="15" rx="1" />
    <rect x="13.8" y="4.5" width="4.2" height="15" rx="1" />
  </svg>
);

const IconReset = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

const IconSunMoon = ({ paper, className = 'w-3.5 h-3.5' }) =>
  paper ? (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  ) : (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
    </svg>
  );

/* ============================================================================
 * 2. 学术期刊级矢量精绘原语（零光晕模糊 + 亚像素对齐）
 * ========================================================================== */
const snap = (v) => Math.round(v) + 0.5;

function traceRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawAcademicGrid(ctx, w, h, th) {
  ctx.fillStyle = th.canvasBg;
  ctx.fillRect(0, 0, w, h);

  const minor = 24;
  const major = 96;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = th.gridMinor;
  ctx.beginPath();
  for (let x = minor; x < w; x += minor) {
    const sx = snap(x);
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
  }
  for (let y = minor; y < h; y += minor) {
    const sy = snap(y);
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
  }
  ctx.stroke();

  ctx.strokeStyle = th.gridMajor;
  ctx.beginPath();
  for (let x = major; x < w; x += major) {
    const sx = snap(x);
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
  }
  for (let y = major; y < h; y += major) {
    const sy = snap(y);
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawHatch(ctx, x, y, w, h, color, step = 8) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -h; i < w + h; i += step) {
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h, y);
  }
  ctx.stroke();
  ctx.restore();
}

// 锐利印刷级物理矢量（带可选数学斜体胶囊标签，彻底消除模糊）
function drawSciVector(ctx, x, y, vx, vy, color, label = '', th, opts = {}) {
  const { lineWidth = 2.0, headLen = 8.5, dashed = false, fontSize = 12, labelDx = 0, labelDy = 0, showBox = true } = opts;
  const len = Math.hypot(vx, vy);
  if (len < 4) return;
  const ang = Math.atan2(vy, vx);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.max(0, len - headLen * 0.65), 0);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'butt';
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 锐利燕尾学术箭头
  ctx.beginPath();
  ctx.moveTo(len + 0.5, 0);
  ctx.lineTo(len - headLen, -headLen * 0.42);
  ctx.lineTo(len - headLen * 0.72, 0);
  ctx.lineTo(len - headLen, headLen * 0.42);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  if (label) {
    ctx.rotate(-ang);
    ctx.font = `italic 600 ${fontSize}px "Cambria Math", "STIX Two Math", "Times New Roman", serif`;
    const tw = ctx.measureText(label).width;
    const ux = vx / len;
    const uy = vy / len;
    const lx = vx + ux * 8 - (ux < -0.3 ? tw + 2 : ux > 0.3 ? -2 : tw * 0.5) + labelDx;
    const ly = vy + uy * 10 + fontSize * 0.34 + labelDy;

    if (showBox) {
      ctx.fillStyle = th.badgeBg;
      traceRoundRect(ctx, lx - 5, ly - fontSize + 1, tw + 10, fontSize + 4, 4);
      ctx.fill();
      ctx.strokeStyle = th.badgeBorder;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillText(label, lx, ly);
  }
  ctx.restore();
}

// 工程剖面风格滑轮（精准同心圆 + 清晰辐条 + 相位标点，无模糊光晕）
function drawPrecisionPulley(ctx, cx, cy, r, rotation, rimColor, th) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = th.pulleyFill;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, PI2);
  ctx.fill();
  ctx.stroke();

  // 内凹绳槽线
  ctx.strokeStyle = th.structureStroke;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, PI2);
  ctx.stroke();

  // 旋转刻度辐条
  ctx.rotate(rotation);
  ctx.strokeStyle = th.pulleySpoke;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
    ctx.lineTo(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76);
    ctx.stroke();
  }
  // 相位红点，便于定量观察转角
  ctx.fillStyle = th.accent;
  ctx.beginPath();
  ctx.arc(r * 0.54, 0, Math.max(2.2, r * 0.09), 0, PI2);
  ctx.fill();

  // 轴承中心
  ctx.fillStyle = rimColor;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, PI2);
  ctx.fill();
  ctx.fillStyle = th.canvasBg;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.09, 0, PI2);
  ctx.fill();
  ctx.restore();
}

// 学术图解物块（清晰轮廓 + 精确质心十字 + 数学标签）
function drawSciBlock(ctx, x, y, w, h, title, sub, strokeCol, fillCol, th) {
  ctx.save();
  traceRoundRect(ctx, x, y, w, h, 4);
  ctx.fillStyle = fillCol;
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = strokeCol;
  ctx.stroke();

  // 内部细框增加工程制图层次感
  traceRoundRect(ctx, x + 3, y + 3, w - 6, h - 6, 2);
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = th.badgeBorder;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = th.text;
  ctx.font = 'italic 700 13px "Cambria Math", "Times New Roman", serif';
  ctx.fillText(title, x + w / 2, sub ? y + h * 0.46 : y + h * 0.57);
  if (sub) {
    ctx.fillStyle = th.textMuted;
    ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(sub, x + w / 2, y + h * 0.78);
  }
  ctx.textAlign = 'left';
  ctx.restore();
}

// 锐利学术球体（轻柔明暗立体感，无发虚光晕）
function drawSciSphere(ctx, x, y, r, color, th, label = '') {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.32, color);
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, PI2);
  ctx.fill();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = th.canvasBg;
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = color;
  ctx.stroke();

  if (label) {
    ctx.fillStyle = '#020617';
    ctx.font = 'bold 10.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 3.8);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

// 精密等距锯齿弹簧（工程制图线宽 + 清晰端钩）
function drawSciSpring(ctx, x1, y1, x2, y2, coils, amp, color) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 16) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const lead = 14;
  const usable = Math.max(len - 2 * lead, 8);
  const seg = usable / (coils * 2);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.0;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 + ux * lead, y1 + uy * lead);
  for (let i = 0; i < coils * 2; i++) {
    const dist = lead + (i + 0.5) * seg;
    const sgn = i % 2 === 0 ? 1 : -1;
    ctx.lineTo(x1 + ux * dist + nx * amp * sgn, y1 + uy * dist + ny * amp * sgn);
  }
  ctx.lineTo(x2 - ux * lead, y2 - uy * lead);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

// 简洁清晰学术标注牌
function drawTag(ctx, x, y, text, color, th, align = 'left') {
  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  const tw = ctx.measureText(text).width;
  const pw = tw + 12;
  const ph = 20;
  const bx = align === 'center' ? x - pw / 2 : align === 'right' ? x - pw : x;
  ctx.fillStyle = th.badgeBg;
  traceRoundRect(ctx, bx, y, pw, ph, 4);
  ctx.fill();
  ctx.strokeStyle = th.badgeBorder;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, bx + 6, y + 13.8);
  ctx.restore();
}

function solveCycloidThetaB(ratio) {
  let lo = 0.02;
  let hi = PI2 - 0.02;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    const val = (mid - Math.sin(mid)) / (1 - Math.cos(mid));
    if (val < ratio) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/* ============================================================================
 * 3. 主组件（科研学术风 v3.0，自带 SSR 挂载护盾与双主题切换）
 * ========================================================================== */
const LagrangeMechanicsLab = () => {
  const [isMounted, setIsMounted] = useState(false);
  const [paperMode, setPaperMode] = useState(false);
  const [activeTab, setActiveTab] = useState('brach');
  const [isRunning, setIsRunning] = useState(false);
  const [timeScale, setTimeScale] = useState(1.0);
  const [statusMsg, setStatusMsg] = useState('就绪 · 可点击释放或直接在画布拖拽交互');

  // --- 五大板块参数 ---
  const [atwoodP, setAtwoodP] = useState({ m1: 4.0, m2: 3.0, m3: 1.0, showVectors: true });
  const [wedgeP, setWedgeP] = useState({
    M: 4.0,
    m: 2.0,
    thetaDeg: 35,
    frame: 'GROUND', // GROUND | WEDGE
    showFixedGhost: true,
    showVectors: true,
  });
  const [springP, setSpringP] = useState({ m1: 2.0, m2: 3.5, mp: 2.0, k: 25, mu: 0.25, showVectors: true });
  const [pendP, setPendP] = useState({ M: 2.0, m: 2.0, l: 1.7, theta0Deg: 45, showFixedGhost: true, showTrail: true });
  const [brachP, setBrachP] = useState({
    mode: 'race', // race | tauto
    ratio: 1.57,
    showRollCircle: true,
    showOpticsLayer: true,
    showGeomProof: true,
  });

  const [telemetry, setTelemetry] = useState({ t: 0, T: 0, V: 0, L: 0, E: 0, extra: {} });

  const mainCanvasRef = useRef(null);
  const scopeCanvasRef = useRef(null);
  const animRef = useRef(null);
  const lastTsRef = useRef(null);
  const lastUiRef = useRef(0);
  const isRunningRef = useRef(false);
  const timeScaleRef = useRef(1.0);
  const simRef = useRef({});
  const historyRef = useRef([]);
  const dragRef = useRef({ active: false, type: null });
  const layoutMetaRef = useRef({});

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    timeScaleRef.current = timeScale;
  }, [timeScale]);

  /* ==========================================================================
   * 初始化 / 重置物理状态
   * ======================================================================== */
  const buildInitialState = useCallback(() => {
    historyRef.current = [];
    if (activeTab === 'atwood') {
      const { m1, m2, m3 } = atwoodP;
      const D = m1 * (m2 + m3) + 4 * m2 * m3;
      const a1 = ((m1 * (m2 + m3) - 4 * m2 * m3) / D) * G_ACC;
      const ydd = ((2 * m1 * (m2 - m3)) / D) * G_ACC;
      const a2 = ydd - a1;
      const a3 = -ydd - a1;
      const FT1 = ((8 * m1 * m2 * m3) / D) * G_ACC;
      const FT2 = 0.5 * FT1;
      const mRightEff = (4 * m2 * m3) / (m2 + m3);
      return {
        t: 0,
        x: 1.35,
        vx: 0,
        y: 0.85,
        vy: 0,
        x0: 1.35,
        y0: 0.85,
        L1: 2.7,
        L2: 1.7,
        a1,
        a2,
        a3,
        ydd,
        FT1,
        FT2,
        mRightEff,
        finished: false,
      };
    }

    if (activeTab === 'wedge') {
      const { M, m, thetaDeg } = wedgeP;
      const th = (thetaDeg * Math.PI) / 180;
      const sinT = Math.sin(th);
      const cosT = Math.cos(th);
      const denom = M + m * sinT * sinT;
      const aRel = ((M + m) * G_ACC * sinT) / denom;
      const aM = -(m * G_ACC * sinT * cosT) / denom;
      const N = (M * m * G_ACC * cosT) / denom;
      const aFixed = G_ACC * sinT;
      const NFixed = m * G_ACC * cosT;
      return {
        t: 0,
        X: 0,
        vX: 0,
        s: 0,
        vs: 0,
        sFixed: 0,
        LSlope: 3.2,
        th,
        aRel,
        aM,
        N,
        aFixed,
        NFixed,
        blockTrail: [],
        finished: false,
      };
    }

    if (activeTab === 'spring') {
      const { m1, m2, mp, k, mu } = springP;
      const mEff = m1 + m2 + 0.5 * mp;
      const canMove = m2 > mu * m1 + 1e-6;
      const x0 = canMove ? ((m2 - mu * m1) * G_ACC) / k : 0;
      const xMaxTheory = 2 * x0;
      const omega = Math.sqrt(k / mEff);
      const t1Theory = Math.PI / omega;
      const aInit = canMove ? ((m2 - mu * m1) * G_ACC) / mEff : 0;
      const fTRight = m2 * (G_ACC - aInit);
      const fTLeft = canMove ? m1 * aInit + mu * m1 * G_ACC : m2 * G_ACC;
      return {
        t: 0,
        x: 0,
        v: 0,
        a: aInit,
        Qnc: canMove ? -mu * m1 * G_ACC : -m2 * G_ACC,
        fTLeft,
        fTRight,
        mEff,
        x0,
        xMaxTheory,
        t1Theory,
        stickLo: Math.max(0, ((m2 - mu * m1) * G_ACC) / k),
        stickHi: ((m2 + mu * m1) * G_ACC) / k,
        locked: !canMove,
        canMove,
        phaseTrail: [{ x: 0, v: 0 }],
      };
    }

    if (activeTab === 'pendulum') {
      const { M, m, l, theta0Deg } = pendP;
      const th0 = (theta0Deg * Math.PI) / 180;
      const TSmall = PI2 * Math.sqrt((M / (M + m)) * (l / G_ACC));
      const TFixed = PI2 * Math.sqrt(l / G_ACC);
      const muRed = (M * m) / (M + m);
      return {
        t: 0,
        x: 0,
        vx: 0,
        th: th0,
        vth: 0,
        thFixed: th0,
        vthFixed: 0,
        trail: [],
        TSmall,
        TFixed,
        muRed,
        xCom0: (m * l * Math.sin(th0)) / (M + m),
      };
    }

    const yB = 2.0;
    const xB = brachP.mode === 'tauto' ? Math.PI : yB * brachP.ratio;
    const ratioEff = xB / yB;
    const thetaB = brachP.mode === 'tauto' ? Math.PI : solveCycloidThetaB(ratioEff);
    const a = yB / (1 - Math.cos(thetaB));
    const tCycloid = thetaB * Math.sqrt(a / G_ACC);
    const LLine = Math.hypot(xB, yB);
    const aLine = (G_ACC * yB) / LLine;
    const tLine = Math.sqrt((2 * LLine) / aLine);
    return {
      t: 0,
      xB,
      yB,
      a,
      thetaB,
      tCycloid,
      LLine,
      aLine,
      tLine,
      paraX: 0,
      paraVx: 0,
      tParaDone: null,
      tCycDone: null,
      tLineDone: null,
      cycTrail: [],
      paraTrail: [],
      lineTrail: [],
      tautoThetas0: [0.22, 0.9, 1.58, 2.26],
      tautoTrails: [[], [], [], []],
      flashAlpha: 0,
      finished: false,
    };
  }, [activeTab, atwoodP, wedgeP, springP, pendP, brachP]);

  const computeTelemetry = useCallback(
    (tab, s) => {
      if (tab === 'atwood') {
        const { m1, m2, m3 } = atwoodP;
        const v1 = s.vx;
        const v2 = s.vy - s.vx;
        const v3 = -s.vy - s.vx;
        const T = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2 + 0.5 * m3 * v3 * v3;
        const dz1 = s.x - s.x0;
        const dz2 = -(s.x - s.x0) + (s.y - s.y0);
        const dz3 = -(s.x - s.x0) - (s.y - s.y0);
        const V = -(m1 * dz1 + m2 * dz2 + m3 * dz3) * G_ACC;
        return {
          t: s.t,
          T,
          V,
          L: T - V,
          E: T + V,
          extra: { a1: s.a1, a2: s.a2, a3: s.a3, FT1: s.FT1, FT2: s.FT2, mRightEff: s.mRightEff },
        };
      }
      if (tab === 'wedge') {
        const { M, m } = wedgeP;
        const cosT = Math.cos(s.th);
        const sinT = Math.sin(s.th);
        const T = 0.5 * (M + m) * s.vX * s.vX + 0.5 * m * s.vs * s.vs + m * s.vX * s.vs * cosT;
        const V = -m * G_ACC * s.s * sinT;
        const pX = (M + m) * s.vX + m * s.vs * cosT;
        return {
          t: s.t,
          T,
          V,
          L: T - V,
          E: T + V,
          extra: {
            aRel: s.aRel,
            aM: s.aM,
            N: s.N,
            aFixed: s.aFixed,
            NFixed: s.NFixed,
            fInertial: m * Math.abs(s.aM),
            pX,
          },
        };
      }
      if (tab === 'spring') {
        const { m1, m2, mp, k } = springP;
        const Ttrans = 0.5 * (m1 + m2) * s.v * s.v;
        const Trot = 0.25 * mp * s.v * s.v;
        const T = Ttrans + Trot;
        const V = 0.5 * k * s.x * s.x - m2 * G_ACC * s.x;
        return {
          t: s.t,
          T,
          V,
          L: T - V,
          E: T + V,
          extra: {
            x: s.x,
            v: s.v,
            Qnc: s.Qnc,
            fTLeft: s.fTLeft,
            fTRight: s.fTRight,
            mEff: s.mEff,
            x0: s.x0,
            xMaxTheory: s.xMaxTheory,
            t1Theory: s.t1Theory,
          },
        };
      }
      if (tab === 'pendulum') {
        const { M, m, l } = pendP;
        const cosT = Math.cos(s.th);
        const T = 0.5 * (M + m) * s.vx * s.vx + 0.5 * m * l * l * s.vth * s.vth + m * l * s.vx * s.vth * cosT;
        const V = -m * G_ACC * l * cosT;
        const pX = (M + m) * s.vx + m * l * s.vth * cosT;
        return {
          t: s.t,
          T,
          V,
          L: T - V,
          E: T + V,
          extra: { thDeg: (s.th * 180) / Math.PI, pX, TSmall: s.TSmall, TFixed: s.TFixed, muRed: s.muRed },
        };
      }
      const thNow = Math.min(s.t * Math.sqrt(G_ACC / s.a), s.thetaB);
      const alpha = thNow / 2;
      const vNow = 2 * Math.sqrt(s.a * G_ACC) * Math.sin(alpha);
      const snellConst = 1 / (2 * Math.sqrt(s.a * G_ACC));
      return {
        t: s.t,
        T: 0,
        V: 0,
        L: 0,
        E: 0,
        extra: {
          tCycloid: s.tCycloid,
          tLine: s.tLine,
          tParaDone: s.tParaDone,
          tCycDone: s.tCycDone,
          tLineDone: s.tLineDone,
          alphaDeg: (alpha * 180) / Math.PI,
          vNow,
          snellConst,
          thetaBDeg: (s.thetaB * 180) / Math.PI,
          a: s.a,
          gainPct: ((s.tLine - s.tCycloid) / s.tLine) * 100,
        },
      };
    },
    [atwoodP, wedgeP, springP, pendP]
  );

  const resetSim = useCallback(() => {
    setIsRunning(false);
    isRunningRef.current = false;
    const init = buildInitialState();
    simRef.current = init;
    setTelemetry(computeTelemetry(activeTab, init));
    if (activeTab === 'spring' && !init.canMove) {
      setStatusMsg('静摩擦锁止 · m₂ ≤ μ_f m₁，系统无法启动');
    } else if (activeTab === 'brach' && brachP.mode === 'race') {
      setStatusMsg('就绪 · 可直接在画布拖拽终点 B 调整跨高比，或点击“释放演化”');
    } else if (activeTab === 'pendulum') {
      setStatusMsg('就绪 · 可直接拖动摆球设定初始摆角，松手自动释放');
    } else {
      setStatusMsg('就绪 · 点击“释放演化”开始四阶龙格—库塔（RK4）数值积分');
    }
  }, [activeTab, brachP.mode, buildInitialState, computeTelemetry]);

  useEffect(() => {
    resetSim();
  }, [resetSim]);

  /* ==========================================================================
   * 4. 物理积分引擎（RK4 与解析步进）
   * ======================================================================== */
  const stepPhysics = useCallback(
    (dt) => {
      const s = simRef.current;
      if (!s) return;

      if (activeTab === 'atwood') {
        if (s.finished) return;
        const sub = 4;
        const h = dt / sub;
        for (let i = 0; i < sub; i++) {
          s.t += h;
          s.vx += s.a1 * h;
          s.vy += s.ydd * h;
          s.x += s.vx * h;
          s.y += s.vy * h;
          const z2 = s.L1 - s.x + s.y;
          const z3 = s.L1 - s.x + s.L2 - s.y;
          if (s.x < 0.36 || s.x > 2.34 || s.y < 0.28 || s.y > 1.42 || z2 > 3.15 || z3 > 3.15) {
            s.finished = true;
            setIsRunning(false);
            setStatusMsg('演化完成 · 已抵达机械行程限位');
            break;
          }
        }
        return;
      }

      if (activeTab === 'wedge') {
        if (s.finished) return;
        s.t += dt;
        s.vX = s.aM * s.t;
        s.vs = s.aRel * s.t;
        s.X = 0.5 * s.aM * s.t * s.t;
        s.s = 0.5 * s.aRel * s.t * s.t;
        s.sFixed = Math.min(0.5 * s.aFixed * s.t * s.t, s.LSlope);
        s.blockTrail.push({ X: s.X, s: s.s });
        if (s.blockTrail.length > 200) s.blockTrail.shift();
        if (s.s >= s.LSlope) {
          const tEnd = Math.sqrt((2 * s.LSlope) / s.aRel);
          s.t = tEnd;
          s.vX = s.aM * tEnd;
          s.vs = s.aRel * tEnd;
          s.X = 0.5 * s.aM * tEnd * tEnd;
          s.s = s.LSlope;
          s.sFixed = Math.min(0.5 * s.aFixed * tEnd * tEnd, s.LSlope);
          s.finished = true;
          setIsRunning(false);
          setStatusMsg('滑块抵达斜面底端 · 可切换“斜面非惯性系”对比正交分解');
        }
        return;
      }

      if (activeTab === 'spring') {
        if (s.locked) {
          setIsRunning(false);
          return;
        }
        const { m1, m2, k, mu } = springP;
        const fMax = mu * m1 * G_ACC;
        const mEff = s.mEff;
        const evalDyn = (x, v) => {
          const fCons = m2 * G_ACC - k * x;
          let qnc = 0;
          if (v > 1e-4) qnc = -fMax;
          else if (v < -1e-4) qnc = fMax;
          else {
            if (Math.abs(fCons) <= fMax) return { a: 0, qnc: -fCons, stop: true };
            qnc = fCons > 0 ? -fMax : fMax;
          }
          return { a: (fCons + qnc) / mEff, qnc, stop: false };
        };

        const sub = 6;
        const h = dt / sub;
        for (let i = 0; i < sub; i++) {
          const prevV = s.v;
          const r1 = evalDyn(s.x, s.v);
          if (r1.stop && Math.abs(s.v) <= 1e-3) {
            s.v = 0;
            s.a = 0;
            s.Qnc = r1.qnc;
            s.fTRight = m2 * G_ACC;
            s.fTLeft = m2 * G_ACC;
            s.locked = true;
            setIsRunning(false);
            setStatusMsg('相点落入静摩擦死区（Stick Zone），系统平稳静止');
            break;
          }
          const k1x = s.v;
          const k1v = r1.a;
          const k2x = s.v + 0.5 * h * k1v;
          const k2v = evalDyn(s.x + 0.5 * h * k1x, k2x).a;
          const k3x = s.v + 0.5 * h * k2v;
          const k3v = evalDyn(s.x + 0.5 * h * k2x, k3x).a;
          const k4x = s.v + h * k3v;
          const k4v = evalDyn(s.x + h * k3x, k4x).a;

          s.x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
          s.v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
          s.t += h;

          if ((prevV > 0 && s.v <= 0) || (prevV < 0 && s.v >= 0)) {
            const fConsNow = m2 * G_ACC - k * s.x;
            if (Math.abs(fConsNow) <= fMax) {
              s.v = 0;
              s.a = 0;
              s.Qnc = -fConsNow;
              s.fTRight = m2 * G_ACC;
              s.fTLeft = m2 * G_ACC;
              s.locked = true;
              setIsRunning(false);
              setStatusMsg(`抵达极值点 x = ${s.x.toFixed(2)} m，落入静摩擦死区锁止`);
              break;
            }
          }
          const cur = evalDyn(s.x, s.v);
          s.a = cur.a;
          s.Qnc = cur.qnc;
          s.fTRight = m2 * (G_ACC - s.a);
          s.fTLeft = m1 * s.a + k * s.x - s.Qnc;
        }
        s.phaseTrail.push({ x: s.x, v: s.v });
        if (s.phaseTrail.length > 480) s.phaseTrail.shift();
        return;
      }

      if (activeTab === 'pendulum') {
        const { M, m, l } = pendP;
        const deriv = (st) => {
          const sinT = Math.sin(st.th);
          const cosT = Math.cos(st.th);
          const denom = M + m * sinT * sinT;
          return {
            dx: st.vx,
            dvx: (m * G_ACC * sinT * cosT + m * l * st.vth * st.vth * sinT) / denom,
            dth: st.vth,
            dvth: (-(M + m) * G_ACC * sinT - m * l * st.vth * st.vth * sinT * cosT) / (l * denom),
            dthF: st.vthFixed,
            dvthF: -(G_ACC / l) * Math.sin(st.thFixed),
          };
        };

        const sub = 6;
        const h = dt / sub;
        for (let i = 0; i < sub; i++) {
          const k1 = deriv(s);
          const k2 = deriv({
            x: s.x + 0.5 * h * k1.dx,
            vx: s.vx + 0.5 * h * k1.dvx,
            th: s.th + 0.5 * h * k1.dth,
            vth: s.vth + 0.5 * h * k1.dvth,
            thFixed: s.thFixed + 0.5 * h * k1.dthF,
            vthFixed: s.vthFixed + 0.5 * h * k1.dvthF,
          });
          const k3 = deriv({
            x: s.x + 0.5 * h * k2.dx,
            vx: s.vx + 0.5 * h * k2.dvx,
            th: s.th + 0.5 * h * k2.dth,
            vth: s.vth + 0.5 * h * k2.dvth,
            thFixed: s.thFixed + 0.5 * h * k2.dthF,
            vthFixed: s.vthFixed + 0.5 * h * k2.dvthF,
          });
          const k4 = deriv({
            x: s.x + h * k3.dx,
            vx: s.vx + h * k3.dvx,
            th: s.th + h * k3.dth,
            vth: s.vth + h * k3.dvth,
            thFixed: s.thFixed + h * k3.dthF,
            vthFixed: s.vthFixed + h * k3.dvthF,
          });
          s.x += (h / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx);
          s.vx += (h / 6) * (k1.dvx + 2 * k2.dvx + 2 * k3.dvx + k4.dvx);
          s.th += (h / 6) * (k1.dth + 2 * k2.dth + 2 * k3.dth + k4.dth);
          s.vth += (h / 6) * (k1.dvth + 2 * k2.dvth + 2 * k3.dvth + k4.dvth);
          s.thFixed += (h / 6) * (k1.dthF + 2 * k2.dthF + 2 * k3.dthF + k4.dthF);
          s.vthFixed += (h / 6) * (k1.dvthF + 2 * k2.dvthF + 2 * k3.dvthF + k4.dvthF);
          s.t += h;
        }
        s.trail.push({ bx: s.x + l * Math.sin(s.th), by: -l * Math.cos(s.th) });
        if (s.trail.length > 260) s.trail.shift();
        return;
      }

      if (brachP.mode === 'race') {
        if (s.finished) return;
        const sub = 6;
        const h = dt / sub;
        const { xB, yB } = s;
        const paraAcc = (x, vx) => {
          const yp = ((2 * yB) / xB) * (1 - x / xB);
          const ypp = (-2 * yB) / (xB * xB);
          return (G_ACC * yp - yp * ypp * vx * vx) / (1 + yp * yp);
        };
        for (let i = 0; i < sub; i++) {
          s.t += h;
          if (s.tCycDone === null && s.t >= s.tCycloid) s.tCycDone = s.tCycloid;
          if (s.tLineDone === null && s.t >= s.tLine) s.tLineDone = s.tLine;
          if (s.tParaDone === null) {
            const k1x = s.paraVx;
            const k1v = paraAcc(s.paraX, s.paraVx);
            const k2x = s.paraVx + 0.5 * h * k1v;
            const k2v = paraAcc(s.paraX + 0.5 * h * k1x, k2x);
            const k3x = s.paraVx + 0.5 * h * k2v;
            const k3v = paraAcc(s.paraX + 0.5 * h * k2x, k3x);
            const k4x = s.paraVx + h * k3v;
            const k4v = paraAcc(s.paraX + h * k3x, k4x);
            s.paraX += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
            s.paraVx += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
            if (s.paraX >= xB) {
              s.paraX = xB;
              s.tParaDone = s.t;
            }
          }
          if (s.tCycDone !== null && s.tLineDone !== null && s.tParaDone !== null) {
            s.finished = true;
            setIsRunning(false);
            setStatusMsg('三轨竞速完成 · 倒置摆线严格取得全局时间极小值');
            break;
          }
        }
        const thNow = Math.min(s.t * Math.sqrt(G_ACC / s.a), s.thetaB);
        s.cycTrail.push({ x: s.a * (thNow - Math.sin(thNow)), y: s.a * (1 - Math.cos(thNow)) });
        if (s.cycTrail.length > 52) s.cycTrail.shift();
        const px = Math.min(s.paraX, xB);
        s.paraTrail.push({ x: px, y: yB * (2 * (px / xB) - (px / xB) ** 2) });
        if (s.paraTrail.length > 52) s.paraTrail.shift();
        const fl = Math.min((0.5 * s.aLine * s.t * s.t) / s.LLine, 1);
        s.lineTrail.push({ x: xB * fl, y: yB * fl });
        if (s.lineTrail.length > 52) s.lineTrail.shift();
      } else {
        const prevPhase = Math.floor((s.t + 1e-6) / s.tCycloid);
        s.t += dt;
        const currPhase = Math.floor((s.t + 1e-6) / s.tCycloid);
        if (currPhase > prevPhase && currPhase % 2 === 1) {
          s.flashAlpha = 1.0;
        }
        s.flashAlpha = Math.max(0, s.flashAlpha - dt * 1.5);

        const omega = Math.sqrt(G_ACC / (4 * s.a));
        s.tautoThetas0.forEach((th0, idx) => {
          const s0 = -4 * s.a * Math.cos(th0 / 2);
          const sNow = s0 * Math.cos(omega * s.t);
          const cosH = Math.max(-1, Math.min(1, -sNow / (4 * s.a)));
          const thNow = 2 * Math.acos(cosH);
          s.tautoTrails[idx].push({ x: s.a * (thNow - Math.sin(thNow)), y: s.a * (1 - Math.cos(thNow)) });
          if (s.tautoTrails[idx].length > 34) s.tautoTrails[idx].shift();
        });
      }
    },
    [activeTab, springP, pendP, brachP.mode]
  );

  /* ==========================================================================
   * 5. 画布指针拖拽交互
   * ======================================================================== */
  const handlePointerDown = (e) => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const meta = layoutMetaRef.current;

    if (activeTab === 'brach' && brachP.mode === 'race' && meta.brachB) {
      if (Math.hypot(mx - meta.brachB.x, my - meta.brachB.y) < 30) {
        dragRef.current = { active: true, type: 'brachB' };
        canvas.setPointerCapture(e.pointerId);
        setIsRunning(false);
        setStatusMsg('正在自由拖拽终点 B · 实时反求倒置摆线参数 a 与 θ_B');
      }
    } else if (activeTab === 'pendulum' && meta.pendBob) {
      if (Math.hypot(mx - meta.pendBob.x, my - meta.pendBob.y) < 34) {
        dragRef.current = { active: true, type: 'pendBob' };
        canvas.setPointerCapture(e.pointerId);
        setIsRunning(false);
        setStatusMsg('正在设定初始摆角 θ₀ · 松手立即释放');
      }
    }
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const meta = layoutMetaRef.current;

    if (dragRef.current.type === 'brachB' && meta.brachOrigin) {
      const dx = Math.max(40, mx - meta.brachOrigin.x);
      const dy = Math.max(40, my - meta.brachOrigin.y);
      const nextRatio = Math.max(0.65, Math.min(3.1, Number((dx / dy).toFixed(2))));
      setBrachP((p) => (Math.abs(p.ratio - nextRatio) >= 0.02 ? { ...p, ratio: nextRatio } : p));
    } else if (dragRef.current.type === 'pendBob' && meta.pendPivot) {
      const ang = Math.atan2(mx - meta.pendPivot.x, my - meta.pendPivot.y);
      const deg = Math.round(Math.max(-110, Math.min(110, (ang * 180) / Math.PI)));
      const clampedDeg = Math.abs(deg) < 5 ? 5 : Math.abs(deg);
      setPendP((p) => ({ ...p, theta0Deg: clampedDeg }));
    }
  };

  const handlePointerUp = (e) => {
    if (!dragRef.current.active) return;
    const type = dragRef.current.type;
    dragRef.current = { active: false, type: null };
    try {
      mainCanvasRef.current?.releasePointerCapture(e.pointerId);
    } catch (_) {
      // ignore
    }
    if (type === 'pendBob') {
      setIsRunning(true);
      setStatusMsg('已释放 · 耦合系统 RK4 实时积分中');
    } else {
      setStatusMsg('终点 B 已更新 · 点击“释放演化”开启竞速验证');
    }
  };

  /* ==========================================================================
   * 6. 主画布科研出版级渲染器
   * ======================================================================== */
  const drawMainCanvas = useCallback(
    (ctx, w, h, absTime) => {
      const th = paperMode ? THEMES.paper : THEMES.dark;
      drawAcademicGrid(ctx, w, h, th);

      const s = simRef.current;
      if (!s || s.t === undefined) return;

      /* ---------------- 01. 复式阿特伍德机 ---------------- */
      if (activeTab === 'atwood') {
        const { m1, m2, m3, showVectors } = atwoodP;
        const ppm = Math.min((h - 100) / 3.55, 118);
        const topY = 74;
        const cx = w * 0.36;
        const R1 = 52; // 加宽主轮间距，确保 m1 与 m2 间视野绝对清爽
        const R2 = 30;

        // 顶部刚性支座梁
        ctx.fillStyle = th.structureFill;
        ctx.fillRect(cx - 170, 14, 340, 14);
        drawHatch(ctx, cx - 170, 14, 340, 14, th.hatch);
        ctx.strokeStyle = th.structureStroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - 170, snap(28));
        ctx.lineTo(cx + 170, snap(28));
        ctx.stroke();

        // 定滑轮吊杆
        ctx.strokeStyle = th.structureStroke;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(snap(cx), 28);
        ctx.lineTo(snap(cx), topY);
        ctx.stroke();

        const y1 = topY + s.x * ppm;
        const yP = topY + (s.L1 - s.x) * ppm;
        const y2 = yP + s.y * ppm;
        const y3 = yP + (s.L2 - s.y) * ppm;
        const px = cx + R1;

        // 上段轻绳
        ctx.strokeStyle = th.rope1;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(cx - R1, y1);
        ctx.lineTo(cx - R1, topY);
        ctx.arc(cx, topY, R1, Math.PI, 0, false);
        ctx.lineTo(px, yP);
        ctx.stroke();

        // 下段轻绳
        ctx.strokeStyle = th.rope2;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(px - R2, y2);
        ctx.lineTo(px - R2, yP);
        ctx.arc(px, yP, R2, Math.PI, 0, false);
        ctx.lineTo(px + R2, y3);
        ctx.stroke();

        // 精密剖面滑轮
        drawPrecisionPulley(ctx, cx, topY, R1, -((s.x - s.x0) * ppm) / R1, th.primary, th);
        drawPrecisionPulley(ctx, px, yP, R2, -((s.y - s.y0) * ppm) / R2, th.secondary, th);

        // 三物块与矢量
        const drawItem = (bx, by, mass, title, stroke, fill, acc, ft, accSide = 1) => {
          const sz = 36 + Math.min(mass, 10) * 2.1;
          drawSciBlock(ctx, bx - sz / 2, by, sz, sz, title, `${mass.toFixed(1)} kg`, stroke, fill, th);
          if (showVectors) {
            if (Math.abs(acc) > 0.04) {
              const dir = acc > 0 ? 1 : -1;
              const len = Math.min(58, Math.max(18, Math.abs(acc) * 6.8));
              drawSciVector(ctx, bx + accSide * (sz / 2 + 12), by + sz / 2, 0, dir * len, th.accent, 'a', th, { fontSize: 11 });
            }
            const tLen = Math.min(50, Math.max(18, ft * 0.85));
            drawSciVector(ctx, bx, by, 0, -tLen, th.amber, 'F_T', th, { fontSize: 10.5, lineWidth: 1.7 });
          }
        };

        drawItem(cx - R1, y1, m1, 'm₁', th.primary, th.blockFill1, s.a1, s.FT1, -1);
        drawItem(px - R2, y2, m2, 'm₂', th.secondary, th.blockFill2, s.a2, s.FT2, -1);
        drawItem(px + R2, y3, m3, 'm₃', th.violet, th.blockFill3, s.a3, s.FT2, 1);

        // 广义坐标基准线与标尺 x, y
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = th.textDim;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - R1 - 92, snap(topY));
        ctx.lineTo(cx - R1 - 4, snap(topY));
        ctx.moveTo(px + R2 + 12, snap(yP));
        ctx.lineTo(px + R2 + 88, snap(yP));
        ctx.stroke();
        ctx.setLineDash([]);
        drawSciVector(ctx, cx - R1 - 78, topY, 0, y1 - topY + 18, th.accent, 'x', th, { lineWidth: 1.6 });
        drawSciVector(ctx, px + R2 + 74, yP, 0, y2 - yP + 18, th.primary, 'y', th, { lineWidth: 1.6 });
        ctx.restore();

        // 右侧学术诊断面板：调和等效静重定量对比
        const cardW = 266;
        const cardX = w - cardW - 22;
        const cardY = 22;
        ctx.save();
        ctx.fillStyle = th.panelBg;
        traceRoundRect(ctx, cardX, cardY, cardW, 152, 8);
        ctx.fill();
        ctx.strokeStyle = th.badgeBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = th.text;
        ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
        ctx.fillText('等效质量诊断 · “等重失衡”判据', cardX + 14, cardY + 24);
        ctx.strokeStyle = th.gridMajor;
        ctx.beginPath();
        ctx.moveTo(cardX + 14, snap(cardY + 32));
        ctx.lineTo(cardX + cardW - 14, snap(cardY + 32));
        ctx.stroke();

        const maxM = Math.max(m1, m2 + m3, 1);
        const barW = cardW - 28;
        const drawBar = (yy, label, val, col) => {
          ctx.fillStyle = th.textMuted;
          ctx.font = '10.5px "JetBrains Mono", monospace';
          ctx.fillText(label, cardX + 14, cardY + yy);
          ctx.textAlign = 'right';
          ctx.fillStyle = col;
          ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
          ctx.fillText(`${val.toFixed(2)} kg`, cardX + cardW - 14, cardY + yy);
          ctx.textAlign = 'left';

          ctx.fillStyle = th.gridMajor;
          traceRoundRect(ctx, cardX + 14, cardY + yy + 5, barW, 7, 3);
          ctx.fill();
          ctx.fillStyle = col;
          traceRoundRect(ctx, cardX + 14, cardY + yy + 5, Math.max(4, (val / maxM) * barW), 7, 3);
          ctx.fill();
        };
        drawBar(50, '左侧悬重 m₁', m1, th.primary);
        drawBar(82, '右侧静总重 m₂ + m₃', m2 + m3, th.textDim);
        drawBar(114, '右侧调和等效 4m₂m₃/(m₂+m₃)', s.mRightEff, th.secondary);

        const verdict =
          Math.abs(m1 - s.mRightEff) < 0.01
            ? '结论：m₁ = m_eff，左侧严格静平衡'
            : m1 > s.mRightEff
              ? '结论：右侧失重 → m₁ 向下加速'
              : '结论：左侧较轻 → m₁ 向上加速';
        ctx.fillStyle = Math.abs(m1 - s.mRightEff) < 0.01 ? th.secondary : th.accent;
        ctx.font = 'bold 10.5px sans-serif';
        ctx.fillText(verdict, cardX + 14, cardY + 141);
        ctx.restore();
        return;
      }

      /* ---------------- 02. 光滑可动斜面体 ---------------- */
      if (activeTab === 'wedge') {
        const { M, m, frame, showFixedGhost, showVectors } = wedgeP;
        const groundY = h - 76;
        const baseLen = s.LSlope * Math.cos(s.th);
        const heightLen = s.LSlope * Math.sin(s.th);
        const ppm = Math.min((w - 190) / (baseLen + 2.1), (h - 155) / (heightLen + 0.5), 122);
        const originX = frame === 'WEDGE' ? w * 0.5 - (baseLen * ppm) * 0.45 : w * 0.43;

        // 光滑导轨地面
        ctx.strokeStyle = th.structureStroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(28, snap(groundY));
        ctx.lineTo(w - 28, snap(groundY));
        ctx.stroke();
        drawHatch(ctx, 28, groundY, w - 56, 15, th.hatch);

        const wx = frame === 'WEDGE' ? originX : originX + s.X * ppm;

        if (frame === 'GROUND') {
          // 质心垂线 X_cm = const
          const xComPhys = (M * (baseLen / 3)) / (M + m);
          const xComPx = originX + xComPhys * ppm;
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = th.secondary;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(snap(xComPx), 44);
          ctx.lineTo(snap(xComPx), groundY);
          ctx.stroke();
          drawTag(ctx, xComPx, 16, '质心守恒垂线 X_cm = const (p_X = 0)', th.secondary, th, 'center');
          ctx.restore();

          // 固定斜面幽灵对照
          if (showFixedGhost) {
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = th.ghostStroke;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(originX, groundY);
            ctx.lineTo(originX + baseLen * ppm, groundY);
            ctx.lineTo(originX, groundY - heightLen * ppm);
            ctx.closePath();
            ctx.stroke();

            const gbx = originX + s.sFixed * Math.cos(s.th) * ppm;
            const gby = groundY - (heightLen - s.sFixed * Math.sin(s.th)) * ppm;
            ctx.translate(gbx, gby);
            ctx.rotate(s.th);
            ctx.fillStyle = th.ghostFill;
            ctx.strokeStyle = th.ghostStroke;
            traceRoundRect(ctx, -21, -28, 42, 28, 4);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // 滑块绝对轨迹线
          if (s.blockTrail.length > 2) {
            ctx.save();
            ctx.strokeStyle = th.secondary;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            s.blockTrail.forEach((pt, idx) => {
              const tx = originX + (pt.X + pt.s * Math.cos(s.th)) * ppm;
              const ty = groundY - (heightLen - pt.s * Math.sin(s.th)) * ppm;
              if (idx === 0) ctx.moveTo(tx, ty);
              else ctx.lineTo(tx, ty);
            });
            ctx.stroke();
            ctx.restore();
          }
        } else {
          drawTag(
            ctx,
            24,
            18,
            `非惯性参考系（固连于斜面体 M · 参考系向左加速度 a₀ = ${Math.abs(s.aM).toFixed(2)} m/s²）`,
            th.amber,
            th
          );
          drawSciVector(ctx, wx + 135, groundY - heightLen * ppm - 24, -76, 0, th.amber, 'a₀', th, { lineWidth: 2 });
        }

        // 斜面体 M
        ctx.save();
        ctx.fillStyle = th.blockFill1;
        ctx.strokeStyle = th.primary;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(wx, groundY);
        ctx.lineTo(wx + baseLen * ppm, groundY);
        ctx.lineTo(wx, groundY - heightLen * ppm);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 倾角标注
        const cornerX = wx + baseLen * ppm;
        ctx.strokeStyle = th.primary;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(cornerX, groundY, 44, Math.PI, Math.PI + s.th, false);
        ctx.stroke();
        ctx.fillStyle = th.text;
        ctx.font = 'italic 600 12px "Cambria Math", serif';
        ctx.fillText(`θ = ${wedgeP.thetaDeg}°`, cornerX - 84, groundY - 12);
        ctx.fillText(`M = ${M.toFixed(1)} kg`, wx + 18, groundY - 20);
        ctx.restore();

        // 滑块 m
        const bx = wx + s.s * Math.cos(s.th) * ppm;
        const by = groundY - (heightLen - s.s * Math.sin(s.th)) * ppm;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(s.th);
        drawSciBlock(ctx, -22, -30, 44, 30, 'm', `${m.toFixed(1)}kg`, th.secondary, th.blockFill2, th);
        ctx.restore();

        // 受力与正交分解矢量
        if (showVectors) {
          const cxB = bx + 15 * Math.sin(s.th);
          const cyB = by - 15 * Math.cos(s.th);
          const fScale = Math.min(72 / (m * G_ACC), 3.3);

          // 非惯性系中画出标准正交分解参考轴（沿斜面 & 垂直斜面）
          if (frame === 'WEDGE') {
            ctx.save();
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = th.textDim;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(cxB - 68 * Math.sin(s.th), cyB + 68 * Math.cos(s.th));
            ctx.lineTo(cxB + 85 * Math.sin(s.th), cyB - 85 * Math.cos(s.th));
            ctx.moveTo(cxB - 48 * Math.cos(s.th), cyB - 48 * Math.sin(s.th));
            ctx.lineTo(cxB + 95 * Math.cos(s.th), cyB + 95 * Math.sin(s.th));
            ctx.stroke();
            // 标注两个夹角 θ
            ctx.setLineDash([]);
            ctx.strokeStyle = th.accent;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(cxB, cyB, 28, Math.PI / 2, Math.PI / 2 + s.th, false);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cxB, cyB, 30, 0, s.th, false);
            ctx.stroke();
            ctx.fillStyle = th.accent;
            ctx.font = 'italic 600 11px "Cambria Math", serif';
            ctx.fillText('θ', cxB - 14, cyB + 42);
            ctx.fillText('θ', cxB + 35, cyB + 14);
            ctx.restore();
          }

          drawSciVector(ctx, cxB, cyB, 0, m * G_ACC * fScale, th.primary, 'mg', th);
          drawSciVector(ctx, cxB, cyB, s.N * Math.sin(s.th) * fScale, -s.N * Math.cos(s.th) * fScale, th.secondary, 'N', th);

          if (frame === 'WEDGE') {
            const fInert = Math.max(m * Math.abs(s.aM) * fScale, 32);
            drawSciVector(ctx, cxB, cyB, fInert, 0, th.accent, 'F_惯 = ma₀', th, { lineWidth: 2.2 });
            drawSciVector(
              ctx,
              cxB + 16 * Math.cos(s.th),
              cyB + 16 * Math.sin(s.th),
              52 * Math.cos(s.th),
              52 * Math.sin(s.th),
              th.amber,
              'a_rel',
              th,
              { dashed: true }
            );
          } else if (Math.abs(s.X) > 0.02) {
            drawSciVector(ctx, originX, groundY + 34, wx - originX, 0, th.accent, `X = ${s.X.toFixed(2)} m`, th, { lineWidth: 1.8 });
          }
        }
        return;
      }

      /* ---------------- 03. 有质量滑轮·弹簧摩擦（严格水平切线 + 相空间静摩擦死区） ---------------- */
      if (activeTab === 'spring') {
        const { m1, m2, mp, k, mu, showVectors } = springP;
        const tableY = h * 0.44;
        const wallX = 56;
        const b1W = 74;
        const b1H = 52;
        const b2Sz = 46;
        const pulleyR = 23;

        // 严格水平切线几何：弹簧中心、物块挂点、水平绳、滑轮顶切点四点共线于 ropeY
        const ropeY = tableY - b1H / 2;
        const pulleyCy = ropeY + pulleyR;
        const pulleyX = Math.min(w * 0.54, w - 285);
        const tableRightX = pulleyX - pulleyR - 10;

        const baseX1 = wallX + 124;
        const initY2 = pulleyCy + 42;
        const maxStroke = Math.max(s.xMaxTheory * 1.15, 1.35);
        const horizAvail = Math.max(80, tableRightX - 16 - b1W - baseX1);
        const vertAvail = Math.max(80, h - 28 - b2Sz - initY2);
        const ppm = Math.max(24, Math.min(horizAvail / maxStroke, vertAvail / maxStroke, 86));

        const bx1 = baseX1 + s.x * ppm;
        const by2 = initY2 + s.x * ppm;

        // 1. 墙体与粗糙桌面
        ctx.fillStyle = th.structureFill;
        ctx.fillRect(wallX - 20, tableY - 112, 20, 112);
        drawHatch(ctx, wallX - 20, tableY - 112, 20, 112, th.hatch);
        ctx.fillRect(wallX - 20, tableY, tableRightX - wallX + 20, 18);
        drawHatch(ctx, wallX - 20, tableY, tableRightX - wallX + 20, 18, th.hatchWarn);
        ctx.fillRect(tableRightX - 18, tableY, 18, h - tableY - 16);
        drawHatch(ctx, tableRightX - 18, tableY, 18, h - tableY - 16, th.hatch);

        ctx.strokeStyle = th.amber;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wallX, snap(tableY));
        ctx.lineTo(tableRightX, snap(tableY));
        ctx.stroke();

        ctx.fillStyle = th.amber;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(`粗糙桌面 μ_f = ${mu.toFixed(2)}`, wallX + 14, tableY + 34);

        // 2. 桌缘工程滑轮支架
        ctx.strokeStyle = th.structureStroke;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tableRightX - 8, tableY + 8);
        ctx.lineTo(pulleyX, pulleyCy);
        ctx.stroke();

        // 3. 弹簧（严格沿 ropeY 与桌面平行）
        drawSciSpring(ctx, wallX, ropeY, bx1, ropeY, 11, 10, th.secondary);
        ctx.fillStyle = th.secondary;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(`k = ${k} N/m`, (wallX + bx1) / 2 - 30, ropeY - 20);

        // 4. 轻绳（水平段严格水平，竖直段严格铅垂）
        ctx.strokeStyle = th.primary;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx1 + b1W, snap(ropeY));
        ctx.lineTo(pulleyX, snap(ropeY));
        ctx.stroke();

        ctx.strokeStyle = th.amber;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pulleyX, pulleyCy, pulleyR, -Math.PI / 2, 0, false);
        ctx.lineTo(pulleyX + pulleyR, by2);
        ctx.stroke();

        // 5. 位移参考标尺（x=0, x0, 2x0）
        if (s.canMove) {
          const y0Ref = initY2 + b2Sz / 2;
          const yEq = y0Ref + s.x0 * ppm;
          const yMax = y0Ref + s.xMaxTheory * ppm;
          const rxStart = pulleyX + pulleyR + b2Sz / 2 + 10;
          const rxEnd = rxStart + 132;

          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1;

          ctx.strokeStyle = th.textDim;
          ctx.beginPath();
          ctx.moveTo(rxStart, snap(y0Ref));
          ctx.lineTo(rxEnd, snap(y0Ref));
          ctx.stroke();
          ctx.fillStyle = th.textMuted;
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText('初位 x = 0', rxStart + 4, y0Ref - 4);

          ctx.strokeStyle = th.primary;
          ctx.beginPath();
          ctx.moveTo(rxStart, snap(yEq));
          ctx.lineTo(rxEnd, snap(yEq));
          ctx.stroke();
          ctx.fillStyle = th.primary;
          ctx.fillText(`平衡 x₀ = ${s.x0.toFixed(2)} m`, rxStart + 4, yEq - 4);

          ctx.strokeStyle = th.accent;
          ctx.beginPath();
          ctx.moveTo(rxStart, snap(yMax));
          ctx.lineTo(rxEnd, snap(yMax));
          ctx.stroke();
          ctx.fillStyle = th.accent;
          ctx.fillText(`极值 2x₀ = ${s.xMaxTheory.toFixed(2)} m`, rxStart + 4, yMax - 4);
          ctx.restore();
        }

        // 6. 有质量定滑轮与物块
        drawPrecisionPulley(ctx, pulleyX, pulleyCy, pulleyR, (s.x * ppm) / pulleyR, th.amber, th);
        drawTag(ctx, pulleyX, pulleyCy - pulleyR - 32, `m_p = ${mp.toFixed(1)} kg (I = ½m_pR²)`, th.amber, th, 'center');

        drawSciBlock(ctx, bx1, tableY - b1H, b1W, b1H, 'm₁', `${m1.toFixed(1)} kg`, th.primary, th.blockFill1, th);
        drawSciBlock(ctx, pulleyX + pulleyR - b2Sz / 2, by2, b2Sz, b2Sz, 'm₂', `${m2.toFixed(1)} kg`, th.secondary, th.blockFill2, th);

        if (showVectors) {
          if (Math.abs(s.Qnc) > 0.05) {
            const dir = s.Qnc > 0 ? 1 : -1;
            drawSciVector(ctx, bx1 + b1W / 2, tableY - 2, dir * 48, 0, th.accent, `f=${Math.abs(s.Qnc).toFixed(1)}N`, th, { fontSize: 10 });
          }
          drawSciVector(ctx, bx1 + b1W, ropeY, 44, 0, th.primary, `F_左=${s.fTLeft.toFixed(1)}`, th, { fontSize: 10, labelDy: -14 });
          drawSciVector(ctx, pulleyX + pulleyR, by2, 0, -40, th.amber, `F_右=${s.fTRight.toFixed(1)}`, th, { fontSize: 10 });
        }

        // 7. 右上角嵌入式相平面 (x, v) + 静摩擦死区斜线带
        const pxW = 242;
        const pxH = 166;
        const pxX = w - pxW - 18;
        const pxY = 16;
        ctx.save();
        ctx.fillStyle = th.panelBg;
        traceRoundRect(ctx, pxX, pxY, pxW, pxH, 8);
        ctx.fill();
        ctx.strokeStyle = th.badgeBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = th.text;
        ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
        ctx.fillText('相空间 (x, v) · 衰减螺线与死区', pxX + 12, pxY + 19);

        const gx = pxX + 26;
        const gy = pxY + 32;
        const gw = pxW - 40;
        const gh = pxH - 48;
        const maxX = Math.max(s.xMaxTheory * 1.18, s.stickHi * 1.12, 1.2);
        const maxV = Math.max(s.x0 * Math.sqrt(k / s.mEff) * 1.35, 2.0);
        const mapPX = (vx) => gx + (vx / maxX) * gw;
        const mapPY = (vv) => gy + gh * 0.5 - (vv / maxV) * (gh * 0.44);

        // 静摩擦死区带 [stickLo, stickHi]
        if (mu > 0) {
          const sx1 = mapPX(s.stickLo);
          const sx2 = mapPX(Math.min(s.stickHi, maxX));
          ctx.fillStyle = th.stickFill;
          ctx.fillRect(sx1, gy + gh * 0.5 - 10, Math.max(2, sx2 - sx1), 20);
          ctx.fillStyle = th.accent;
          ctx.font = '9px monospace';
          ctx.fillText('静摩擦死区', sx1 + 2, gy + gh * 0.5 - 14);
        }

        // 坐标轴
        ctx.strokeStyle = th.axis;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, snap(gy + gh * 0.5));
        ctx.lineTo(gx + gw, snap(gy + gh * 0.5));
        ctx.moveTo(snap(gx), gy);
        ctx.lineTo(snap(gx), gy + gh);
        ctx.stroke();
        ctx.fillStyle = th.textMuted;
        ctx.font = 'italic 10px serif';
        ctx.fillText('x', gx + gw - 6, gy + gh * 0.5 + 12);
        ctx.fillText('v', gx - 12, gy + 8);

        // 相轨迹
        if (s.phaseTrail.length > 1) {
          ctx.strokeStyle = th.primary;
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          s.phaseTrail.forEach((pt, idx) => {
            const tx = mapPX(pt.x);
            const ty = mapPY(pt.v);
            if (idx === 0) ctx.moveTo(tx, ty);
            else ctx.lineTo(tx, ty);
          });
          ctx.stroke();
        }
        const curP = s.phaseTrail[s.phaseTrail.length - 1] || { x: 0, v: 0 };
        ctx.fillStyle = th.accent;
        ctx.beginPath();
        ctx.arc(mapPX(curP.x), mapPY(curP.v), 3.8, 0, PI2);
        ctx.fill();
        ctx.restore();
        return;
      }

      /* ---------------- 04. 可动小车—单摆系统 ---------------- */
      if (activeTab === 'pendulum') {
        const { M, m, l, showFixedGhost, showTrail } = pendP;
        const trackY = h - 54;
        const ppm = Math.min((h - 142) / (l + 0.35), 145);
        const centerX = w * 0.5;
        const pivotY = trackY - l * ppm - 54;
        const cartX = centerX + s.x * ppm;

        // 精密带刻度导轨
        ctx.strokeStyle = th.structureStroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(36, snap(trackY));
        ctx.lineTo(w - 36, snap(trackY));
        ctx.stroke();
        drawHatch(ctx, 36, trackY, w - 72, 13, th.hatch);

        // 刻度标尺（以 centerX 为 x = 0）
        ctx.fillStyle = th.textDim;
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        for (let xm = -2; xm <= 2; xm += 0.5) {
          const tx = centerX + xm * ppm;
          if (tx > 50 && tx < w - 50) {
            ctx.strokeStyle = th.textDim;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(snap(tx), trackY);
            ctx.lineTo(snap(tx), trackY + (xm % 1 === 0 ? 7 : 4));
            ctx.stroke();
            if (xm % 1 === 0) ctx.fillText(`${xm.toFixed(0)}m`, tx, trackY + 24);
          }
        }
        ctx.textAlign = 'left';

        // 质心垂线 X_cm = const
        const xComPx = centerX + s.xCom0 * ppm;
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = th.secondary;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(snap(xComPx), 42);
        ctx.lineTo(snap(xComPx), trackY);
        ctx.stroke();
        drawTag(ctx, xComPx, 14, '系统质心垂线 X_cm = const (p_x = 0)', th.secondary, th, 'center');
        ctx.restore();

        // 摆球对地轨迹
        if (showTrail && s.trail.length > 2) {
          ctx.save();
          ctx.lineCap = 'round';
          for (let i = 1; i < s.trail.length; i++) {
            const p0 = s.trail[i - 1];
            const p1 = s.trail[i];
            const frac = i / s.trail.length;
            ctx.strokeStyle = th.primary;
            ctx.globalAlpha = frac * 0.72;
            ctx.lineWidth = 1.1 + frac * 1.8;
            ctx.beginPath();
            ctx.moveTo(centerX + p0.bx * ppm, pivotY - p0.by * ppm);
            ctx.lineTo(centerX + p1.bx * ppm, pivotY - p1.by * ppm);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 固定单摆幽灵对照
        if (showFixedGhost) {
          const gbx = centerX + l * Math.sin(s.thFixed) * ppm;
          const gby = pivotY + l * Math.cos(s.thFixed) * ppm;
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = th.ghostStroke;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(centerX, pivotY);
          ctx.lineTo(gbx, gby);
          ctx.stroke();
          ctx.fillStyle = th.ghostFill;
          ctx.beginPath();
          ctx.arc(gbx, gby, 12, 0, PI2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // 对称门框小车 M
        const cartW = 176;
        const deckY = trackY - 30;
        ctx.save();
        ctx.strokeStyle = th.violet;
        ctx.lineWidth = 3.5;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cartX - cartW / 2 + 16, deckY);
        ctx.lineTo(cartX - cartW / 2 + 16, pivotY);
        ctx.lineTo(cartX + cartW / 2 - 16, pivotY);
        ctx.lineTo(cartX + cartW / 2 - 16, deckY);
        ctx.stroke();

        drawSciBlock(ctx, cartX - cartW / 2, deckY, cartW, 18, '', '', th.violet, th.blockFill3, th);
        ctx.fillStyle = th.text;
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`M = ${M.toFixed(1)} kg`, cartX, deckY + 12.5);
        ctx.textAlign = 'left';

        const wheelR = 7.5;
        const wheelRot = (s.x * ppm) / wheelR;
        [cartX - cartW / 2 + 32, cartX + cartW / 2 - 32].forEach((wx) => {
          drawPrecisionPulley(ctx, wx, trackY - wheelR, wheelR, wheelRot, th.violet, th);
        });

        // 悬点竖直虚线与摆角标注
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = th.textDim;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(snap(cartX), pivotY);
        ctx.lineTo(snap(cartX), pivotY + l * ppm * 0.62);
        ctx.stroke();
        ctx.setLineDash([]);

        if (Math.abs(s.th) > 0.04) {
          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cartX, pivotY, 42, Math.PI / 2, Math.PI / 2 - s.th, s.th > 0);
          ctx.stroke();
          ctx.fillStyle = th.accent;
          ctx.font = 'italic 600 12px "Cambria Math", serif';
          ctx.fillText('θ', cartX + (s.th > 0 ? 14 : -22), pivotY + 56);
        }

        // 摆线与摆球
        const bx = cartX + l * Math.sin(s.th) * ppm;
        const by = pivotY + l * Math.cos(s.th) * ppm;
        ctx.strokeStyle = th.primary;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cartX, pivotY);
        ctx.lineTo(bx, by);
        ctx.stroke();

        ctx.fillStyle = th.text;
        ctx.beginPath();
        ctx.arc(cartX, pivotY, 4, 0, PI2);
        ctx.fill();

        if (!isRunningRef.current) {
          const pulseR = 19 + 3 * Math.sin(absTime * 4);
          ctx.strokeStyle = th.primary;
          ctx.globalAlpha = 0.45;
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(bx, by, pulseR, 0, PI2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
        drawSciSphere(ctx, bx, by, 13.5, th.primary, th, 'm');

        layoutMetaRef.current.pendPivot = { x: cartX, y: pivotY };
        layoutMetaRef.current.pendBob = { x: bx, y: by };
        ctx.restore();
        return;
      }

      /* ---------------- 05. 最速降线与等时奇迹（学术制图级，零遮挡零裁切） ---------------- */
      const padL = 72;
      const padT = 62;
      const padR = 76;
      const padB = 54;

      const maxXPhys =
        brachP.mode === 'tauto'
          ? PI2 * s.a
          : brachP.showRollCircle
            ? Math.max(s.xB, s.a * s.thetaB + s.a * 1.1)
            : s.xB * 1.08;
      const maxYPhys = Math.max(2 * s.a * 1.05, s.yB * 1.05);
      const scale = Math.min((w - padL - padR) / maxXPhys, (h - padT - padB) / maxYPhys);
      const offsetX = padL + ((w - padL - padR) - maxXPhys * scale) * 0.28;
      const offsetY = padT;
      const toX = (px) => offsetX + px * scale;
      const toY = (py) => offsetY + py * scale;

      layoutMetaRef.current.brachOrigin = { x: toX(0), y: toY(0) };
      layoutMetaRef.current.brachB = { x: toX(s.xB), y: toY(s.yB) };

      // 光学等效分层介质 n(y) ∝ 1/√y
      if (brachP.mode === 'race' && brachP.showOpticsLayer) {
        const layers = 8;
        const yBot = toY(maxYPhys);
        const layerH = (yBot - offsetY) / layers;
        for (let i = 0; i < layers; i++) {
          const frac = (i + 0.5) / layers;
          const alpha = (paperMode ? 0.018 : 0.014) + (1 - frac) * (paperMode ? 0.075 : 0.068);
          ctx.fillStyle = `rgba(${th.opticsRgb}, ${alpha.toFixed(3)})`;
          ctx.fillRect(offsetX, offsetY + i * layerH, maxXPhys * scale, layerH);
          ctx.strokeStyle = `rgba(${th.opticsRgb}, 0.12)`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(offsetX, snap(offsetY + (i + 1) * layerH));
          ctx.lineTo(offsetX + maxXPhys * scale, snap(offsetY + (i + 1) * layerH));
          ctx.stroke();
        }
        ctx.fillStyle = th.textDim;
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText('分层介质类比：n(y) ∝ 1/√y（光学费马原理与最速降线严格同构）', offsetX + 10, yBot - 7);
      }

      // 精确坐标轴 (+x, +y)
      drawSciVector(ctx, offsetX - 10, offsetY, maxXPhys * scale + 36, 0, th.axis, 'x', th, {
        lineWidth: 1.5,
        headLen: 7,
        showBox: false,
      });
      drawSciVector(ctx, offsetX, offsetY - 10, 0, maxYPhys * scale + 28, th.axis, 'y (g↓)', th, {
        lineWidth: 1.5,
        headLen: 7,
        showBox: false,
      });

      if (brachP.mode === 'race') {
        // 1. 直线斜面
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(s.xB), toY(s.yB));
        ctx.stroke();
        ctx.restore();

        // 2. 抛物线凹轨
        ctx.save();
        ctx.strokeStyle = th.amber;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const px = (s.xB * i) / 90;
          const py = s.yB * (2 * (px / s.xB) - (px / s.xB) ** 2);
          if (i === 0) ctx.moveTo(toX(px), toY(py));
          else ctx.lineTo(toX(px), toY(py));
        }
        ctx.stroke();
        ctx.restore();

        // 3. 最速降线（倒置摆线）
        ctx.save();
        ctx.strokeStyle = th.primary;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const thAng = (s.thetaB * i) / 120;
          const px = s.a * (thAng - Math.sin(thAng));
          const py = s.a * (1 - Math.cos(thAng));
          if (i === 0) ctx.moveTo(toX(px), toY(py));
          else ctx.lineTo(toX(px), toY(py));
        }
        ctx.stroke();
        ctx.restore();

        const thNow = Math.min(s.t * Math.sqrt(G_ACC / s.a), s.thetaB);
        const cycX = s.a * (thNow - Math.sin(thNow));
        const cycY = s.a * (1 - Math.cos(thNow));

        // 4. 逆时针纯滚动生成圆与几何证明（讲义图 8 完整还原）
        if (brachP.showRollCircle) {
          const showTh = thNow > 0.02 ? thNow : Math.min(1.18, s.thetaB * 0.55);
          const cxPhys = s.a * showTh;
          const cPx = toX(cxPhys);
          const cPy = toY(s.a);
          const rPx = s.a * scale;
          const pPx = toX(s.a * (showTh - Math.sin(showTh)));
          const pPy = toY(s.a * (1 - Math.cos(showTh)));
          const tPx = toX(cxPhys);
          const tPy = toY(0);
          const dPx = toX(cxPhys);
          const dPy = toY(2 * s.a);

          ctx.save();
          // 生成圆
          ctx.strokeStyle = th.textMuted;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cPx, cPy, rPx, 0, PI2);
          ctx.stroke();

          // 等长红段 OT 与红弧 TP = a·θ
          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(toX(0), toY(0));
          ctx.lineTo(tPx, tPy);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cPx, cPy, rPx, -Math.PI / 2, -Math.PI / 2 - showTh, true);
          ctx.stroke();

          // 竖直直径 TD 与半径 CP
          ctx.strokeStyle = th.textDim;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(snap(tPx), tPy);
          ctx.lineTo(snap(dPx), dPy);
          ctx.stroke();
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(cPx, cPy);
          ctx.lineTo(pPx, pPy);
          ctx.stroke();
          ctx.setLineDash([]);

          // 逆时针角速度弧 ω
          const omR = rPx + 11;
          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cPx, cPy, omR, 0.42, -0.42, true);
          ctx.stroke();
          const tipX = cPx + omR * Math.cos(-0.42);
          const tipY = cPy + omR * Math.sin(-0.42);
          drawSciVector(ctx, tipX + 4, tipY + 8, -4, -8, th.accent, 'ω (CCW)', th, {
            lineWidth: 1.3,
            headLen: 6,
            fontSize: 10,
            showBox: false,
          });

          if (brachP.showGeomProof) {
            // 瞬心连线 TP 与切线弦 PD
            ctx.strokeStyle = th.primary;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(tPx, tPy);
            ctx.lineTo(pPx, pPy);
            ctx.stroke();

            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = th.secondary;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(pPx, pPy);
            ctx.lineTo(dPx, dPy);
            ctx.stroke();
            ctx.setLineDash([]);

            // 直角符号 ∠TPD = 90°
            const dPT = Math.hypot(tPx - pPx, tPy - pPy);
            const dPD = Math.hypot(dPx - pPx, dPy - pPy);
            if (dPT > 18 && dPD > 18) {
              const uPTx = (tPx - pPx) / dPT;
              const uPTy = (tPy - pPy) / dPT;
              const uPDx = (dPx - pPx) / dPD;
              const uPDy = (dPy - pPy) / dPD;
              const sq = 10;
              ctx.strokeStyle = th.primary;
              ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(pPx + uPTx * sq, pPy + uPTy * sq);
              ctx.lineTo(pPx + (uPTx + uPDx) * sq, pPy + (uPTy + uPDy) * sq);
              ctx.lineTo(pPx + uPDx * sq, pPy + uPDy * sq);
              ctx.stroke();

              // 切向速度矢量 v
              drawSciVector(ctx, pPx, pPy, uPDx * 52, uPDy * 52, th.secondary, 'v', th, { lineWidth: 1.9 });
            }

            // 圆心角 θ 与切线倾角 α = θ/2
            ctx.strokeStyle = th.accent;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(cPx, cPy, Math.min(26, rPx * 0.28), -Math.PI / 2, -Math.PI / 2 - showTh, true);
            ctx.stroke();

            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = th.textDim;
            ctx.beginPath();
            ctx.moveTo(snap(pPx), pPy);
            ctx.lineTo(snap(pPx), pPy + 54);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.strokeStyle = th.amber;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(pPx, pPy, 26, Math.PI / 2, Math.PI / 2 - showTh / 2, true);
            ctx.stroke();
            ctx.fillStyle = th.amber;
            ctx.font = 'italic 600 11.5px "Cambria Math", serif';
            ctx.fillText('α = θ/2', pPx + 8, pPy + 40);
          }

          // 关键点 T, C, D
          ctx.fillStyle = th.accent;
          ctx.beginPath();
          ctx.arc(tPx, tPy, 4, 0, PI2);
          ctx.fill();
          drawTag(ctx, tPx, tPy - 28, 'T (瞬心)', th.accent, th, 'center');

          ctx.fillStyle = th.text;
          ctx.beginPath();
          ctx.arc(cPx, cPy, 3, 0, PI2);
          ctx.arc(dPx, dPy, 3, 0, PI2);
          ctx.fill();
          ctx.font = 'italic 700 11px "Cambria Math", serif';
          ctx.fillText('C', cPx + 7, cPy + 4);
          ctx.fillText('D', dPx + 7, dPy + 12);
          ctx.restore();
        }

        // 起点 O 与可拖拽终点 B
        ctx.fillStyle = th.text;
        ctx.beginPath();
        ctx.arc(toX(0), toY(0), 4, 0, PI2);
        ctx.fill();
        ctx.font = 'italic 600 11.5px "Cambria Math", serif';
        ctx.fillText('O(0, 0)', toX(0) - 48, toY(0) - 9);

        const bxPx = toX(s.xB);
        const byPx = toY(s.yB);
        const ringR = 13 + 3 * Math.sin(absTime * 4);
        ctx.save();
        ctx.strokeStyle = th.textMuted;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(bxPx, byPx, ringR, 0, PI2);
        ctx.stroke();
        ctx.restore();
        drawTag(ctx, bxPx + 14, byPx - 10, 'B (可拖拽)', th.text, th);

        // 三颗竞速球（终点错位防遮挡）
        const fracLine = Math.min((0.5 * s.aLine * s.t * s.t) / s.LLine, 1);
        const lx = s.xB * fracLine;
        const ly = s.yB * fracLine;
        const px = Math.min(s.paraX, s.xB);
        const py = s.yB * (2 * (px / s.xB) - (px / s.xB) ** 2);

        drawSciSphere(ctx, toX(lx), toY(ly) - (fracLine >= 1 ? 9 : 0), 7.5, th.accent, th);
        drawSciSphere(ctx, toX(px), toY(py) - (px >= s.xB ? 4.5 : 0), 8, th.amber, th);
        drawSciSphere(ctx, toX(cycX), toY(cycY), 9.5, th.primary, th);
      } else {
        // 等时模式（整拱摆线 + 4 球同时释放）
        ctx.save();
        ctx.strokeStyle = th.primary;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const thAng = (PI2 * i) / 160;
          const px = s.a * (thAng - Math.sin(thAng));
          const py = s.a * (1 - Math.cos(thAng));
          if (i === 0) ctx.moveTo(toX(px), toY(py));
          else ctx.lineTo(toX(px), toY(py));
        }
        ctx.stroke();
        ctx.restore();

        const botX = toX(Math.PI * s.a);
        const botY = toY(2 * s.a);
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = th.secondary;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(snap(botX), offsetY);
        ctx.lineTo(snap(botX), botY + 12);
        ctx.stroke();
        drawTag(ctx, botX, botY + 16, `同步汇合最低点 · t = π√(a/g) = ${s.tCycloid.toFixed(3)} s`, th.secondary, th, 'center');

        if (s.flashAlpha > 0.02) {
          ctx.strokeStyle = th.secondary;
          ctx.globalAlpha = s.flashAlpha;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(botX, botY, 12 + (1 - s.flashAlpha) * 58, 0, PI2);
          ctx.stroke();
        }
        ctx.restore();

        const omega = Math.sqrt(G_ACC / (4 * s.a));
        const cols = [th.primary, th.secondary, th.amber, th.accent];
        s.tautoThetas0.forEach((th0, idx) => {
          const col = cols[idx];
          const sx0 = s.a * (th0 - Math.sin(th0));
          const sy0 = s.a * (1 - Math.cos(th0));
          ctx.save();
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(toX(sx0), toY(sy0), 5.5, 0, PI2);
          ctx.stroke();
          ctx.restore();

          const s0 = -4 * s.a * Math.cos(th0 / 2);
          const sNow = s0 * Math.cos(omega * s.t);
          const cosH = Math.max(-1, Math.min(1, -sNow / (4 * s.a)));
          const thNow = 2 * Math.acos(cosH);
          const bx = s.a * (thNow - Math.sin(thNow));
          const by = s.a * (1 - Math.cos(thNow));
          drawSciSphere(ctx, toX(bx), toY(by), 9.5, col, th, `${idx + 1}`);
        });
      }
    },
    [paperMode, activeTab, atwoodP, wedgeP, springP, pendP, brachP]
  );

  /* ==========================================================================
   * 7. 实时拉格朗日示波器画布
   * ======================================================================== */
  const drawScopeCanvas = useCallback(
    (ctx, w, h) => {
      const th = paperMode ? THEMES.paper : THEMES.dark;
      ctx.fillStyle = th.scopeBg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = th.gridMinor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 32; x < w; x += 32) {
        ctx.moveTo(snap(x), 0);
        ctx.lineTo(snap(x), h);
      }
      for (let y = 26; y < h; y += 26) {
        ctx.moveTo(0, snap(y));
        ctx.lineTo(w, snap(y));
      }
      ctx.stroke();

      const hist = historyRef.current;
      const padL = 48;
      const padR = 16;
      const padT = 16;
      const padB = 16;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;

      if (hist.length < 2) {
        ctx.fillStyle = th.textDim;
        ctx.font = '11.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('点击“释放演化”，实时记录标量动能 T(t)、势能 V(t)、拉格朗日量 ℒ = T − V 与总能 E', w / 2, h / 2 + 4);
        ctx.textAlign = 'left';
        return;
      }

      let minV = Infinity;
      let maxV = -Infinity;
      for (let i = 0; i < hist.length; i++) {
        const p = hist[i];
        minV = Math.min(minV, p.T, p.V, p.L, p.E);
        maxV = Math.max(maxV, p.T, p.V, p.L, p.E);
      }
      const span = Math.max(maxV - minV, 2.0);
      minV -= span * 0.14;
      maxV += span * 0.14;
      const mapY = (val) => padT + plotH * (1 - (val - minV) / (maxV - minV));

      if (minV < 0 && maxV > 0) {
        const y0 = mapY(0);
        ctx.strokeStyle = th.gridMajor;
        ctx.beginPath();
        ctx.moveTo(padL, snap(y0));
        ctx.lineTo(w - padR, snap(y0));
        ctx.stroke();
        ctx.fillStyle = th.textDim;
        ctx.font = '10px monospace';
        ctx.fillText('0 J', 12, y0 + 3);
      }
      ctx.fillStyle = th.textDim;
      ctx.font = '10px monospace';
      ctx.fillText(`${maxV.toFixed(0)} J`, 8, padT + 5);
      ctx.fillText(`${minV.toFixed(0)} J`, 8, h - padB);

      const drawCurve = (key, color, lw = 1.8, dashed = false) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i < hist.length; i++) {
          const px = padL + (plotW * i) / Math.max(hist.length - 1, 1);
          const py = mapY(hist[i][key]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        const last = hist[hist.length - 1];
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(padL + plotW, mapY(last[key]), 2.8, 0, PI2);
        ctx.fill();
        ctx.restore();
      };

      drawCurve('T', th.primary, 1.8);
      drawCurve('V', th.amber, 1.8);
      drawCurve('E', th.secondary, 1.7, true);
      drawCurve('L', th.magenta, 2.3);
    },
    [paperMode]
  );

  /* ==========================================================================
   * 8. 主循环 + 2×~3× 超采样高清 DPR 引擎
   * ======================================================================== */
  useEffect(() => {
    if (!isMounted) return;
    const mainCanvas = mainCanvasRef.current;
    if (!mainCanvas) return;
    const mainCtx = mainCanvas.getContext('2d');

    const fitHiDPI = (canvas, ctx) => {
      if (!canvas || !ctx) return;
      // 强制最低 2× 超采样，Retina 屏最高 3×，彻底消除任何斜线和文字模糊
      const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const syncAll = () => {
      fitHiDPI(mainCanvas, mainCtx);
      const sc = scopeCanvasRef.current;
      if (sc) fitHiDPI(sc, sc.getContext('2d'));
    };

    syncAll();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncAll) : null;
    if (ro) ro.observe(mainCanvas);
    window.addEventListener('resize', syncAll);

    const loop = (ts) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const rawDt = Math.min((ts - lastTsRef.current) / 1000, 0.033);
      lastTsRef.current = ts;

      if (isRunningRef.current) {
        stepPhysics(rawDt * timeScaleRef.current);
        const snapData = computeTelemetry(activeTab, simRef.current);
        if (activeTab !== 'brach') {
          historyRef.current.push({ T: snapData.T, V: snapData.V, L: snapData.L, E: snapData.E });
          if (historyRef.current.length > 340) historyRef.current.shift();
        }
        if (ts - lastUiRef.current > 60) {
          setTelemetry(snapData);
          lastUiRef.current = ts;
        }
      }

      const mw = mainCanvas.clientWidth;
      const mh = mainCanvas.clientHeight;
      if (mw > 0 && mh > 0) drawMainCanvas(mainCtx, mw, mh, ts / 1000);

      const sc = scopeCanvasRef.current;
      if (sc && activeTab !== 'brach') {
        const sctx = sc.getContext('2d');
        const sw = sc.clientWidth;
        const sh = sc.clientHeight;
        if (sw > 0 && sh > 0) drawScopeCanvas(sctx, sw, sh);
      }

      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', syncAll);
      lastTsRef.current = null;
    };
  }, [isMounted, activeTab, stepPhysics, computeTelemetry, drawMainCanvas, drawScopeCanvas]);

  const toggleRun = () => {
    const s = simRef.current;
    if (activeTab === 'spring' && s.locked && !s.canMove) return;
    if (s.finished || (activeTab === 'spring' && s.locked)) {
      const fresh = buildInitialState();
      simRef.current = fresh;
      setTelemetry(computeTelemetry(activeTab, fresh));
    }
    setIsRunning((prev) => {
      const next = !prev;
      setStatusMsg(next ? 'RK4 高精度数值积分进行中...' : '已暂停 · 可核对瞬时矢量与解析读数');
      return next;
    });
  };

  if (!isMounted) {
    return (
      <div className="w-full min-h-[580px] my-10 bg-[#070b14] rounded-2xl border border-slate-800 flex items-center justify-center font-mono text-sky-400 text-xs">
        正在载入分析力学数值仿真引擎...
      </div>
    );
  }

  const activeMeta = TABS.find((t) => t.id === activeTab) || TABS[0];
  const ex = telemetry.extra || {};

  // 双主题容器样式类名
  const shellCls = paperMode
    ? 'bg-white border-slate-200 text-slate-900 shadow-xl'
    : 'bg-[#070b14] border-slate-800 text-slate-100 shadow-2xl';
  const subPanelCls = paperMode ? 'bg-slate-50/90 border-slate-200' : 'bg-[#0b1120] border-slate-800/90';
  const dividerCls = paperMode ? 'border-slate-200' : 'border-slate-800';
  const mutedCls = paperMode ? 'text-slate-500' : 'text-slate-400';

  return (
    <section className={`w-full my-10 rounded-2xl border overflow-hidden font-sans transition-colors duration-200 ${shellCls}`}>
      {/* 顶栏：期刊论文式标题与实验仪器控件 */}
      <header className={`px-5 md:px-7 py-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${dividerCls}`}>
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono tracking-[0.18em] uppercase text-sky-500 font-semibold">
            <span className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-emerald-500' : 'bg-sky-500'}`} />
            ANALYTICAL MECHANICS · INTERACTIVE SIMULATION SUITE
          </div>
          <h2 className="text-lg md:text-2xl font-bold tracking-tight mt-0.5">
            拉格朗日力学计算仿真实验室
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex items-center rounded-lg border p-0.5 ${subPanelCls}`}>
            {[0.25, 0.5, 1.0].map((sp) => (
              <button
                key={sp}
                onClick={() => setTimeScale(sp)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors ${
                  timeScale === sp
                    ? 'bg-sky-600 text-white font-semibold'
                    : `${mutedCls} hover:text-sky-500`
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>

          <button
            onClick={() => setPaperMode((p) => !p)}
            title="切换深空科研底 / 学术白底"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${subPanelCls} hover:border-sky-500/60`}
          >
            <IconSunMoon paper={paperMode} />
            {paperMode ? '科研暗底' : '论文白底'}
          </button>

          <div className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold tabular-nums ${subPanelCls}`}>
            t = {telemetry.t.toFixed(3)} s
          </div>
        </div>
      </header>

      {/* 五模型学术编号导航条 */}
      <nav className={`px-4 md:px-6 py-2.5 border-b overflow-x-auto ${dividerCls} ${paperMode ? 'bg-slate-50/60' : 'bg-[#050811]'}`}>
        <div className="flex gap-2 min-w-max">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-left border transition-colors ${
                  active
                    ? paperMode
                      ? 'bg-sky-50 border-sky-500 text-slate-900'
                      : 'bg-sky-500/15 border-sky-500/70 text-white'
                    : paperMode
                      ? 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      : 'bg-[#0b1120] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <span
                  className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded ${
                    active ? 'bg-sky-600 text-white' : paperMode ? 'bg-slate-100 text-slate-500' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {tab.num}
                </span>
                <div>
                  <div className="text-xs font-bold leading-tight">{tab.title}</div>
                  <div className={`text-[10px] font-mono mt-0.5 ${mutedCls}`}>{tab.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 主体内容区 */}
      <div className="p-4 md:p-6 space-y-5">
        {/* 当前模型的解析拉格朗日量公式铭牌 */}
        <div className={`px-4 py-2.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-2 ${subPanelCls}`}>
          <div className="text-xs font-serif italic tracking-wide overflow-x-auto whitespace-nowrap">
            <span className="not-italic font-mono text-[10px] uppercase tracking-widest text-sky-500 mr-2.5 font-bold">
              MODEL EQUATION
            </span>
            <span className="font-semibold text-sm">{activeMeta.formula}</span>
          </div>
          <div className={`text-[11px] font-mono shrink-0 ${mutedCls}`}>{statusMsg}</div>
        </div>

        {/* 全宽高清主物理视窗 + 底部独立零遮挡图例栏 */}
        <div className={`rounded-xl border overflow-hidden ${dividerCls}`}>
          <canvas
            ref={mainCanvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`w-full h-[460px] lg:h-[530px] block touch-none ${
              activeTab === 'brach' || activeTab === 'pendulum' ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          />

          {/* 独立图例栏：彻底替代画布内浮窗，绝不遮挡任何线条 */}
          <div className={`px-4 py-2 border-t flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-[11px] font-mono ${dividerCls} ${paperMode ? 'bg-slate-50 text-slate-600' : 'bg-[#050811] text-slate-400'}`}>
            {activeTab === 'atwood' && (
              <>
                <div className="flex flex-wrap gap-4">
                  <LegendDot color="#38bdf8" label="m₁（左侧悬块）" />
                  <LegendDot color="#10b981" label="m₂（动滑轮左）" />
                  <LegendDot color="#a78bfa" label="m₃（动滑轮右）" />
                  <LegendDot color="#f59e0b" label="F_T 绳张力" />
                  <LegendDot color="#f43f5e" label="a 加速度矢量" />
                </div>
                <span>2×–3× HiDPI 矢量渲染</span>
              </>
            )}
            {activeTab === 'wedge' && (
              <>
                <div className="flex flex-wrap gap-4">
                  <LegendDot color="#38bdf8" label="可动斜面体 M" />
                  <LegendDot color="#10b981" label="滑块 m 与质心垂线" />
                  <LegendDot color="#f43f5e" label={wedgeP.frame === 'WEDGE' ? '虚拟惯性力 F_惯 = ma₀' : '斜面反冲位移 X'} />
                  <LegendDot color="#94a3b8" label="虚线：固定斜面参考 (M → ∞)" />
                </div>
                <span>当前视角：{wedgeP.frame === 'GROUND' ? '地面惯性系' : '斜面非惯性系'}</span>
              </>
            )}
            {activeTab === 'spring' && (
              <>
                <div className="flex flex-wrap gap-4">
                  <LegendDot color="#38bdf8" label="水平段张力 F_左" />
                  <LegendDot color="#f59e0b" label="竖直段张力 F_右 与圆盘滑轮" />
                  <LegendDot color="#f43f5e" label="滑动摩擦力 f / 静摩擦死区" />
                  <LegendDot color="#10b981" label="轻弹簧 k 与悬块 m₂" />
                </div>
                <span>四点严格水平切线约束</span>
              </>
            )}
            {activeTab === 'pendulum' && (
              <>
                <div className="flex flex-wrap gap-4">
                  <LegendDot color="#38bdf8" label="耦合摆球 m（支持拖拽）" />
                  <LegendDot color="#a78bfa" label="自由门框小车 M" />
                  <LegendDot color="#10b981" label="质心垂线 X_cm = const" />
                  <LegendDot color="#94a3b8" label="虚线：固定单摆参考 (M → ∞)" />
                </div>
                <span>精确非线性耦合 RK4</span>
              </>
            )}
            {activeTab === 'brach' && (
              <>
                {brachP.mode === 'race' ? (
                  <div className="flex flex-wrap gap-4">
                    <LegendDot color="#38bdf8" label={`① 倒置摆线：${ex.tCycDone ? `${ex.tCycDone.toFixed(3)}s` : `${(ex.tCycloid ?? 0).toFixed(3)}s`}`} />
                    <LegendDot color="#f59e0b" label={`② 抛物凹轨：${ex.tParaDone ? `${ex.tParaDone.toFixed(3)}s` : '待完成'}`} />
                    <LegendDot color="#f43f5e" label={`③ 直线斜面：${ex.tLineDone ? `${ex.tLineDone.toFixed(3)}s` : `${(ex.tLine ?? 0).toFixed(3)}s`}`} />
                    <LegendDot color="#10b981" label="切线弦 PD 与速度 v (α = θ/2)" />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-4">
                    <LegendDot color="#38bdf8" label="球 1（最高）" />
                    <LegendDot color="#10b981" label="球 2（中高）" />
                    <LegendDot color="#f59e0b" label="球 3（中低）" />
                    <LegendDot color="#f43f5e" label="球 4（最低）" />
                  </div>
                )}
                <span>{brachP.mode === 'race' ? '拖动终点 B 可实时变形' : '四球同瞬汇合于最低点'}</span>
              </>
            )}
          </div>
        </div>

        {/* 下方两栏：左侧定量数据 + 示波器 / 右侧实验控制台 */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-8 flex flex-col gap-5">
            {/* 定量遥测仪表行 */}
            <div className={`rounded-xl border p-4 font-mono ${subPanelCls}`}>
              <div className={`flex items-center justify-between text-[11px] pb-2 mb-3 border-b ${dividerCls}`}>
                <span className="font-bold uppercase tracking-wider">定量遥测与理论解析核验</span>
                <span className={mutedCls}>重力加速度 g = 10.0 m/s²</span>
              </div>

              {activeTab === 'atwood' && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <StatBox paper={paperMode} label="m₁ 加速度 a₁" val={`${(ex.a1 ?? 0).toFixed(3)} m/s²`} tone="text-sky-500" />
                  <StatBox paper={paperMode} label="a₂ / a₃ (m/s²)" val={`${(ex.a2 ?? 0).toFixed(2)} / ${(ex.a3 ?? 0).toFixed(2)}`} tone="text-emerald-500" />
                  <StatBox paper={paperMode} label="上绳张力 F_T1" val={`${(ex.FT1 ?? 0).toFixed(2)} N`} tone="text-amber-500" />
                  <StatBox paper={paperMode} label="下绳张力 F_T2" val={`${(ex.FT2 ?? 0).toFixed(2)} N`} tone="text-violet-500" />
                </div>
              )}

              {activeTab === 'wedge' && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <StatBox paper={paperMode} label="相对下滑 a_rel" val={`${(ex.aRel ?? 0).toFixed(3)} m/s²`} sub={`固定参考 ${(ex.aFixed ?? 0).toFixed(3)}`} tone="text-emerald-500" />
                  <StatBox paper={paperMode} label="斜面反冲 a_M" val={`${(ex.aM ?? 0).toFixed(3)} m/s²`} sub={`惯性力 ${(ex.fInertial ?? 0).toFixed(2)} N`} tone="text-rose-500" />
                  <StatBox paper={paperMode} label="法向压力 N" val={`${(ex.N ?? 0).toFixed(2)} N`} sub={`固定参考 ${(ex.NFixed ?? 0).toFixed(2)} N`} tone="text-amber-500" />
                  <StatBox paper={paperMode} label="循环动量 p_X" val={`${(ex.pX ?? 0).toFixed(5)}`} sub="kg·m/s (守恒)" tone="text-sky-500" />
                </div>
              )}

              {activeTab === 'spring' && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <StatBox paper={paperMode} label="等效质量 m_eff" val={`${(ex.mEff ?? 0).toFixed(2)} kg`} sub="m₁ + m₂ + ½m_p" tone="text-amber-500" />
                  <StatBox paper={paperMode} label="绳张力差 ΔF_T" val={`${((ex.fTRight ?? 0) - (ex.fTLeft ?? 0)).toFixed(2)} N`} sub="驱动圆盘角加速" tone="text-sky-500" />
                  <StatBox paper={paperMode} label="非保守力 Q_x^nc" val={`${(ex.Qnc ?? 0).toFixed(2)} N`} sub={`x = ${(ex.x ?? 0).toFixed(3)} m`} tone="text-rose-500" />
                  <StatBox paper={paperMode} label="首达最低点 t₁" val={`${(ex.t1Theory ?? 0).toFixed(3)} s`} sub={`2x₀ = ${(ex.xMaxTheory ?? 0).toFixed(3)} m`} tone="text-emerald-500" />
                </div>
              )}

              {activeTab === 'pendulum' && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <StatBox paper={paperMode} label="约化质量 μ" val={`${(ex.muRed ?? 0).toFixed(3)} kg`} sub="Mm / (M + m)" tone="text-violet-500" />
                  <StatBox paper={paperMode} label="瞬时摆角 θ" val={`${(ex.thDeg ?? 0).toFixed(2)}°`} sub="非线性精确解" tone="text-amber-500" />
                  <StatBox paper={paperMode} label="微振动周期 T_摆" val={`${(ex.TSmall ?? 0).toFixed(3)} s`} sub={`固定 T₀ = ${(ex.TFixed ?? 0).toFixed(3)} s`} tone="text-sky-500" />
                  <StatBox paper={paperMode} label="循环动量 p_x" val={`${(ex.pX ?? 0).toFixed(5)}`} sub="kg·m/s (守恒)" tone="text-emerald-500" />
                </div>
              )}

              {activeTab === 'brach' && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <StatBox paper={paperMode} label="摆线理论 t_min" val={`${(ex.tCycloid ?? 0).toFixed(3)} s`} sub={`较直线缩短 ${(ex.gainPct ?? 0).toFixed(1)}%`} tone="text-sky-500" />
                  <StatBox paper={paperMode} label="切线倾角 α = θ/2" val={`${(ex.alphaDeg ?? 0).toFixed(1)}°`} sub={`终点 θ_B = ${(ex.thetaBDeg ?? 0).toFixed(1)}°`} tone="text-amber-500" />
                  <StatBox paper={paperMode} label="瞬时速率 v" val={`${(ex.vNow ?? 0).toFixed(2)} m/s`} sub={`生成圆半径 a = ${(ex.a ?? 0).toFixed(2)} m`} tone="text-emerald-500" />
                  <StatBox paper={paperMode} label="斯涅耳 sinα / v" val={`${(ex.snellConst ?? 0).toFixed(4)}`} sub="s/m · 严格不变量" tone="text-fuchsia-500" />
                </div>
              )}
            </div>

            {/* 示波器或几何光学结论条 */}
            {activeTab !== 'brach' ? (
              <div className={`rounded-xl border p-4 flex-1 flex flex-col ${subPanelCls}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs">
                  <span className="font-bold">拉格朗日标量实时波形监测</span>
                  <div className="flex flex-wrap gap-3 text-[11px] font-mono tabular-nums">
                    <span className="text-sky-500">● T = {telemetry.T.toFixed(2)} J</span>
                    <span className="text-amber-500">● V = {telemetry.V.toFixed(2)} J</span>
                    <span className="text-fuchsia-500 font-bold">● ℒ = T−V = {telemetry.L.toFixed(2)} J</span>
                    <span className="text-emerald-500">--- E = T+V = {telemetry.E.toFixed(2)} J</span>
                  </div>
                </div>
                <canvas ref={scopeCanvasRef} className={`w-full h-[142px] block rounded-lg border ${dividerCls}`} />
              </div>
            ) : (
              <div className={`rounded-xl border p-4 grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs leading-relaxed ${subPanelCls}`}>
                <div className={`p-3 rounded-lg border ${dividerCls} ${paperMode ? 'bg-white' : 'bg-[#070b14]'}`}>
                  <div className="font-bold text-sky-500 mb-1">1. 天花板纯滚动与逆时针旋转</div>
                  <p className={mutedCls}>
                    圆紧贴 +x 轴下方无滑右滚，顶切点 T 为瞬心（v_T = 0），圆心右移决定底部向右、圆周必逆时针转动，红弧 TP = OT = aθ。
                  </p>
                </div>
                <div className={`p-3 rounded-lg border ${dividerCls} ${paperMode ? 'bg-white' : 'bg-[#070b14]'}`}>
                  <div className="font-bold text-emerald-500 mb-1">2. 瞬心法与圆周角证 α = θ/2</div>
                  <p className={mutedCls}>
                    由瞬心性质 v ⊥ TP 且直径所对圆周角 ∠TPD = 90°，切线恒指向底点 D，由同弧圆周角定理立得切线倾角 α = θ/2。
                  </p>
                </div>
                <div className={`p-3 rounded-lg border ${dividerCls} ${paperMode ? 'bg-white' : 'bg-[#070b14]'}`}>
                  <div className="font-bold text-fuchsia-500 mb-1">3. 光学折射律与等时奇迹</div>
                  <p className={mutedCls}>
                    贝尔特拉米恒等式直接导出 sinα / v = 1/(2√ag) = 常量，与光在折射率 n(y) ∝ 1/√y 介质中的斯涅耳定律完全同构。
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 右侧：实验参数控制面板 */}
          <div className={`xl:col-span-4 rounded-xl border p-5 flex flex-col justify-between gap-5 ${subPanelCls}`}>
            <div className="space-y-4">
              <div className={`text-[11px] font-mono font-bold uppercase tracking-wider pb-2 border-b ${dividerCls}`}>
                参数配置与作图图层
              </div>

              {activeTab === 'atwood' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setAtwoodP((p) => ({ ...p, m1: 4, m2: 3, m3: 1 }))}
                      className="py-1.5 px-2 rounded-lg text-xs font-semibold border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                    >
                      等重失衡 (4 vs 3+1)
                    </button>
                    <button
                      onClick={() => setAtwoodP((p) => ({ ...p, m1: 4, m2: 2, m3: 2 }))}
                      className="py-1.5 px-2 rounded-lg text-xs font-semibold border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"
                    >
                      对称平衡 (4 vs 2+2)
                    </button>
                  </div>
                  <SliderRow paper={paperMode} label="左侧物块 m₁" value={atwoodP.m1} unit="kg" min={1} max={10} step={0.5} onChange={(v) => setAtwoodP((p) => ({ ...p, m1: v }))} />
                  <SliderRow paper={paperMode} label="动滑轮左 m₂" value={atwoodP.m2} unit="kg" min={0.5} max={8} step={0.5} onChange={(v) => setAtwoodP((p) => ({ ...p, m2: v }))} />
                  <SliderRow paper={paperMode} label="动滑轮右 m₃" value={atwoodP.m3} unit="kg" min={0.5} max={8} step={0.5} onChange={(v) => setAtwoodP((p) => ({ ...p, m3: v }))} />
                  <ToggleRow label="显示绳张力 F_T 与加速度矢量" checked={atwoodP.showVectors} onChange={(c) => setAtwoodP((p) => ({ ...p, showVectors: c }))} />
                </>
              )}

              {activeTab === 'wedge' && (
                <>
                  <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-lg border ${dividerCls}`}>
                    <button
                      onClick={() => setWedgeP((p) => ({ ...p, frame: 'GROUND' }))}
                      className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        wedgeP.frame === 'GROUND' ? 'bg-sky-600 text-white' : mutedCls
                      }`}
                    >
                      地面惯性系
                    </button>
                    <button
                      onClick={() => setWedgeP((p) => ({ ...p, frame: 'WEDGE' }))}
                      className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        wedgeP.frame === 'WEDGE' ? 'bg-amber-600 text-white' : mutedCls
                      }`}
                    >
                      斜面非惯性系
                    </button>
                  </div>
                  <SliderRow paper={paperMode} label="斜面体质量 M" value={wedgeP.M} unit="kg" min={1} max={20} step={0.5} onChange={(v) => setWedgeP((p) => ({ ...p, M: v }))} />
                  <SliderRow paper={paperMode} label="滑块质量 m" value={wedgeP.m} unit="kg" min={0.5} max={10} step={0.5} onChange={(v) => setWedgeP((p) => ({ ...p, m: v }))} />
                  <SliderRow paper={paperMode} label="斜面倾角 θ" value={wedgeP.thetaDeg} unit="°" min={18} max={62} step={1} onChange={(v) => setWedgeP((p) => ({ ...p, thetaDeg: v }))} />
                  <ToggleRow label="叠加固定斜面参考 (M → ∞)" checked={wedgeP.showFixedGhost} onChange={(c) => setWedgeP((p) => ({ ...p, showFixedGhost: c }))} />
                  <ToggleRow label="显示受力矢量与正交分解轴" checked={wedgeP.showVectors} onChange={(c) => setWedgeP((p) => ({ ...p, showVectors: c }))} />
                </>
              )}

              {activeTab === 'spring' && (
                <>
                  <SliderRow paper={paperMode} label="桌面物块 m₁" value={springP.m1} unit="kg" min={1} max={8} step={0.5} onChange={(v) => setSpringP((p) => ({ ...p, m1: v }))} />
                  <SliderRow paper={paperMode} label="悬垂物块 m₂" value={springP.m2} unit="kg" min={1} max={8} step={0.5} onChange={(v) => setSpringP((p) => ({ ...p, m2: v }))} />
                  <SliderRow paper={paperMode} label="圆盘滑轮 m_p" value={springP.mp} unit="kg" min={0} max={8} step={0.5} onChange={(v) => setSpringP((p) => ({ ...p, mp: v }))} />
                  <SliderRow paper={paperMode} label="弹簧劲度 k" value={springP.k} unit="N/m" min={10} max={60} step={5} onChange={(v) => setSpringP((p) => ({ ...p, k: v }))} />
                  <SliderRow paper={paperMode} label="动摩擦因数 μ_f" value={springP.mu} unit="" min={0} max={0.6} step={0.05} onChange={(v) => setSpringP((p) => ({ ...p, mu: v }))} />
                  <ToggleRow label="显示摩擦力与两侧不等绳张力" checked={springP.showVectors} onChange={(c) => setSpringP((p) => ({ ...p, showVectors: c }))} />
                </>
              )}

              {activeTab === 'pendulum' && (
                <>
                  <SliderRow paper={paperMode} label="门框小车 M" value={pendP.M} unit="kg" min={0.5} max={20} step={0.5} onChange={(v) => setPendP((p) => ({ ...p, M: v }))} />
                  <SliderRow paper={paperMode} label="摆球质量 m" value={pendP.m} unit="kg" min={0.5} max={10} step={0.5} onChange={(v) => setPendP((p) => ({ ...p, m: v }))} />
                  <SliderRow paper={paperMode} label="摆长 l" value={pendP.l} unit="m" min={0.9} max={2.3} step={0.1} onChange={(v) => setPendP((p) => ({ ...p, l: v }))} />
                  <SliderRow paper={paperMode} label="初始摆角 θ₀" value={pendP.theta0Deg} unit="°" min={5} max={105} step={5} onChange={(v) => setPendP((p) => ({ ...p, theta0Deg: v }))} />
                  <ToggleRow label="叠加固定单摆参考（周期对照）" checked={pendP.showFixedGhost} onChange={(c) => setPendP((p) => ({ ...p, showFixedGhost: c }))} />
                  <ToggleRow label="绘制摆球地面系轨迹线" checked={pendP.showTrail} onChange={(c) => setPendP((p) => ({ ...p, showTrail: c }))} />
                </>
              )}

              {activeTab === 'brach' && (
                <>
                  <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-lg border ${dividerCls}`}>
                    <button
                      onClick={() => setBrachP((p) => ({ ...p, mode: 'race' }))}
                      className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        brachP.mode === 'race' ? 'bg-sky-600 text-white' : mutedCls
                      }`}
                    >
                      三轨竞速模式
                    </button>
                    <button
                      onClick={() => setBrachP((p) => ({ ...p, mode: 'tauto' }))}
                      className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        brachP.mode === 'tauto' ? 'bg-emerald-600 text-white' : mutedCls
                      }`}
                    >
                      四球等时奇迹
                    </button>
                  </div>

                  {brachP.mode === 'race' ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setBrachP((p) => ({ ...p, ratio: 1.57 }))}
                          className="py-1.5 px-2 rounded-lg text-[11px] font-semibold border border-sky-500/40 bg-sky-500/10 text-sky-500 hover:bg-sky-500/20"
                        >
                          最低点 B(πa, 2a)
                        </button>
                        <button
                          onClick={() => setBrachP((p) => ({ ...p, ratio: 2.55 }))}
                          className="py-1.5 px-2 rounded-lg text-[11px] font-semibold border border-amber-500/40 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20"
                        >
                          过谷底再爬升
                        </button>
                      </div>
                      <SliderRow paper={paperMode} label="终点跨高比 x_B / y_B" value={brachP.ratio} unit="" min={0.65} max={3.1} step={0.05} onChange={(v) => setBrachP((p) => ({ ...p, ratio: v }))} />
                      <ToggleRow label="逆时针纯滚动生成圆与瞬心 T" checked={brachP.showRollCircle} onChange={(c) => setBrachP((p) => ({ ...p, showRollCircle: c }))} />
                      <ToggleRow label="直角 ∠TPD = 90° 与倾角 α = θ/2" checked={brachP.showGeomProof} onChange={(c) => setBrachP((p) => ({ ...p, showGeomProof: c }))} />
                      <ToggleRow label="光学等效介质层 n(y) ∝ 1/√y" checked={brachP.showOpticsLayer} onChange={(c) => setBrachP((p) => ({ ...p, showOpticsLayer: c }))} />
                    </>
                  ) : (
                    <p className={`text-xs leading-relaxed p-3 rounded-lg border ${dividerCls} ${mutedCls}`}>
                      4 颗小球从倒置摆线同一半拱的不同高度同时由静止释放。沿弧长坐标 s 满足精确简谐方程 s̈ + (g/4a)s = 0，因此无论初高度如何，四球必在 t = π√(a/g) 同一毫秒同步汇合于谷底。
                    </p>
                  )}
                </>
              )}
            </div>

            {/* 底部执行按钮 */}
            <div className={`flex gap-2.5 pt-3 border-t ${dividerCls}`}>
              <button
                onClick={toggleRun}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-bold transition-colors ${
                  isRunning
                    ? 'bg-amber-600 text-white hover:bg-amber-500'
                    : 'bg-sky-600 text-white hover:bg-sky-500'
                }`}
              >
                {isRunning ? <IconPause /> : <IconPlay />}
                {isRunning ? '暂停积分' : '释放演化'}
              </button>
              <button
                onClick={resetSim}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg text-xs font-bold border transition-colors ${
                  paperMode
                    ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <IconReset /> 复位
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * 4. 轻量级子组件
 * ========================================================================== */
function LegendDot({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
      <span>{label}</span>
    </span>
  );
}

function StatBox({ paper, label, val, sub = '', tone = '' }) {
  return (
    <div className={`p-2.5 rounded-lg border ${paper ? 'bg-white border-slate-200' : 'bg-[#070b14] border-slate-800'}`}>
      <div className={`text-[10px] ${paper ? 'text-slate-500' : 'text-slate-400'}`}>{label}</div>
      <div className={`text-sm font-bold tabular-nums mt-0.5 ${tone}`}>{val}</div>
      {sub && <div className={`text-[10px] mt-0.5 truncate ${paper ? 'text-slate-400' : 'text-slate-500'}`}>{sub}</div>}
    </div>
  );
}

function SliderRow({ paper, label, value, unit, min, max, step, onChange }) {
  return (
    <div>
      <div className="flex justify-between items-center text-xs mb-1.5">
        <span className={paper ? 'text-slate-700 font-medium' : 'text-slate-300'}>{label}</span>
        <span
          className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded border tabular-nums ${
            paper ? 'bg-white border-slate-200 text-sky-700' : 'bg-[#070b14] border-slate-800 text-sky-400'
          }`}
        >
          {Number(value).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-sky-600 ${
          paper ? 'bg-slate-200' : 'bg-slate-800'
        }`}
      />
    </div>
  );
}

function ToggleRow({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between text-xs cursor-pointer select-none py-0.5">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-sky-600 cursor-pointer"
      />
    </label>
  );
}

export default LagrangeMechanicsLab;