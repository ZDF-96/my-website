'use client';
import React, { useState, useEffect, useRef, useCallback, memo } from 'react';

/* ============================================================================
   1. 底层工具函数与通用 UI 组件
============================================================================ */
const PI2 = Math.PI * 2;
const DEG2RAD = Math.PI / 180;
const hsl = (h, s, l, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;

// 帧率无关的高精度动画 Hook（屏蔽 60Hz / 120Hz 刷新率差异）
const useAnimationFrame = (callback) => {
  const reqRef = useRef(null);
  const prevRef = useRef(undefined);
  const cbRef = useRef(callback);

  useEffect(() => {
    cbRef.current = callback;
  }, [callback]);

  useEffect(() => {
    const loop = (ts) => {
      if (prevRef.current !== undefined) {
        const dt = Math.min(0.05, Math.max(0, (ts - prevRef.current) / 1000));
        cbRef.current(dt, ts / 1000);
      }
      prevRef.current = ts;
      reqRef.current = requestAnimationFrame(loop);
    };
    reqRef.current = requestAnimationFrame(loop);
    return () => {
      if (reqRef.current) cancelAnimationFrame(reqRef.current);
    };
  }, []);
};

// 高分屏 Retina Canvas 自适应管理
const syncRetinaCanvas = (canvas, cssW, cssH) => {
  if (!canvas || cssW <= 0 || cssH <= 0) return { ctx: null, w: 0, h: 0 };
  const dpr = Math.max(1, Math.min(2.5, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: cssW, h: cssH };
};

// 绘制锐利矢量箭头
const drawArrow = (ctx, x1, y1, x2, y2, color, lineWidth = 2, headLen = 7, dashed = false) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * (headLen * 0.5), y2 - Math.sin(ang) * (headLen * 0.5));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(ang - 0.45), y2 - headLen * Math.sin(ang - 0.45));
  ctx.lineTo(x2 - headLen * 0.72 * Math.cos(ang), y2 - headLen * 0.72 * Math.sin(ang));
  ctx.lineTo(x2 - headLen * Math.cos(ang + 0.45), y2 - headLen * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

// 通用物理参数滑块（修复原 bg-gray-850 失效类，支持精准数值显示）
const Slider = memo(({ label, value, onChange, min, max, step = 1, unit = '', accent = 'cyan', disabled = false }) => {
  const accentMap = {
    cyan: { text: 'text-cyan-400', range: 'accent-cyan-400' },
    emerald: { text: 'text-emerald-400', range: 'accent-emerald-400' },
    amber: { text: 'text-amber-400', range: 'accent-amber-400' },
    fuchsia: { text: 'text-fuchsia-400', range: 'accent-fuchsia-400' },
    rose: { text: 'text-rose-400', range: 'accent-rose-400' }
  };
  const style = accentMap[accent] || accentMap.cyan;
  const displayVal = Number.isInteger(step) ? value : Number(value).toFixed(step < 0.1 ? 2 : 1);

  return (
    <div className={disabled ? 'opacity-35 pointer-events-none select-none' : ''}>
      <div className="flex justify-between items-center text-xs mb-1.5">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className={`${style.text} font-mono font-bold bg-slate-950/80 px-2 py-0.5 rounded border border-slate-800`}>
          {displayVal}{unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer ${style.range}`}
      />
    </div>
  );
});
Slider.displayName = 'Slider';

const GlassCard = memo(({ children, className = '' }) => (
  <div className={`bg-slate-900/55 backdrop-blur-xl border border-white/10 rounded-2xl shadow-xl ${className}`}>
    {children}
  </div>
));
GlassCard.displayName = 'GlassCard';

/* ============================================================================
   物理计算：根据 (Ex, Ey, phaseDiff, noise) 计算规范偏振诊断与斯托克斯参量
   约定：光波沿 +z 迎面射向观察者；E_x = Ex cos(ωt), E_y = Ey cos(ωt + Δφ)
   顺时针旋转 = 右旋 (RHP, Δφ ∈ (0°, 180°))；逆时针 = 左旋 (LHP, Δφ ∈ (-180°, 0°))
============================================================================ */
function analyzePolarizationState(Ex, Ey, phaseDiff, noise) {
  const normPhase = ((((phaseDiff + 180) % 360) + 360) % 360) - 180; // (-180, 180]
  const rad = normPhase * DEG2RAD;
  const dop = Math.max(0, Math.min(1, 1 - noise)); // 偏振度 P ∈ [0, 1]

  const I0 = Ex * Ex + Ey * Ey;
  if (I0 < 1e-6) {
    return {
      type: '零光场 (无光强)',
      handedness: '—',
      dop: 0,
      stokes: [0, 0, 0, 0],
      azimuthDeg: 0,
      desc: '两个正交电场分量振幅均为零。'
    };
  }

  // 归一化斯托克斯矢量（混入非偏振背景 1 - P）
  const s1Pure = (Ex * Ex - Ey * Ey) / I0;
  const s2Pure = (2 * Ex * Ey * Math.cos(rad)) / I0;
  const s3Pure = (2 * Ex * Ey * Math.sin(rad)) / I0; // >0 右旋, <0 左旋
  const stokes = [1, s1Pure * dop, s2Pure * dop, s3Pure * dop];

  const azimuthDeg = (0.5 * Math.atan2(s2Pure, s1Pure)) / DEG2RAD;

  if (dop <= 0.05) {
    return {
      type: '自然光 (非偏振光)',
      handedness: '各向同性无规则',
      dop,
      stokes,
      azimuthDeg: 0,
      desc: '各方向电场相位完全随机且统计均等，偏振度 P ≈ 0，矢量末端无固定闭合轨迹。'
    };
  }

  if (dop < 0.98) {
    return {
      type: '部分偏振光',
      handedness: Math.abs(s3Pure) > 0.1 ? (s3Pure > 0 ? '含右旋优势分量' : '含左旋优势分量') : '线性优势方向',
      dop,
      stokes,
      azimuthDeg,
      desc: `可等效为 ${(dop * 100).toFixed(0)}% 完全偏振光与 ${((1 - dop) * 100).toFixed(0)}% 自然光的非相干叠加，轨迹在优势包络附近涨落。`
    };
  }

  const isLinear = Ex < 0.01 || Ey < 0.01 || Math.abs(Math.sin(rad)) < 0.02;
  if (isLinear) {
    const lineAngle = Ex < 0.01 ? 90 : (Math.atan2(Ey * Math.cos(rad), Ex) / DEG2RAD);
    return {
      type: '线偏振光',
      handedness: '无旋向 (平面振动)',
      dop: 1,
      stokes,
      azimuthDeg: lineAngle,
      desc: `正交分量相位差为 0° 或 ±180°（或单分量为零），合成电场严格沿方位角 ${lineAngle.toFixed(1)}° 直线往复振动。`
    };
  }

  const isCircular = Math.abs(Ex - Ey) < 0.03 && Math.abs(Math.abs(normPhase) - 90) < 2;
  const isRight = Math.sin(rad) > 0;
  if (isCircular) {
    return {
      type: isRight ? '右旋圆偏振光 (RHP)' : '左旋圆偏振光 (LHP)',
      handedness: isRight ? '顺时针 · 右旋 (迎光视角)' : '逆时针 · 左旋 (迎光视角)',
      dop: 1,
      stokes,
      azimuthDeg: 0,
      desc: `等幅正交分量相位差严格为 ${isRight ? '+90°' : '-90°'}，合成光矢量大小恒定，迎着光看呈${isRight ? '顺时针' : '逆时针'}匀速旋转。`
    };
  }

  const isAxisAligned = Math.abs(Math.abs(normPhase) - 90) < 2;
  return {
    type: `${isRight ? '右旋' : '左旋'}${isAxisAligned ? '正' : '斜'}椭圆偏振光`,
    handedness: isRight ? '顺时针 · 右旋 (迎光视角)' : '逆时针 · 左旋 (迎光视角)',
    dop: 1,
    stokes,
    azimuthDeg,
    desc: isAxisAligned
      ? '相位差为 ±90° 但两分量振幅不等，合成轨迹为长短轴与 X/Y 轴重合的正椭圆。'
      : `两正交分量存在非特异相位差 (${normPhase.toFixed(0)}°)，合成主轴倾斜 ${azimuthDeg.toFixed(1)}° 的椭圆偏振光。`
  };
}

/* ============================================================================
   视图组件 A: 2D 截面画布（高分屏矢量投影 + 旋向指示 + 实时涨落）
============================================================================ */
const Canvas2DView = ({ Ex, Ey, phaseDiff, noise, isRunning, speed }) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const timeRef = useRef(0);
  const trailRef = useRef([]);

  useEffect(() => {
    trailRef.current = [];
  }, [Ex, Ey, phaseDiff, noise]);

  useAnimationFrame((dt) => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const rect = container.getBoundingClientRect();
    const size = Math.max(240, Math.min(rect.width, 500));
    const { ctx, w, h } = syncRetinaCanvas(canvas, size, size);
    if (!ctx) return;

    if (isRunning) {
      timeRef.current += dt * 2.4 * speed;
    }
    const t = timeRef.current;

    // 背景深空网格
    ctx.fillStyle = '#040711';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h) * 0.21; // 支持 Ex/Ey 最大到 2.0 不越界

    // 细密极坐标辅助网
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    [0.5, 1.0, 1.5, 2.0].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r * scale, 0, PI2);
      ctx.stroke();
    });

    // 坐标主轴
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(w - 16, cy);
    ctx.moveTo(cx, 16);
    ctx.lineTo(cx, h - 16);
    ctx.stroke();

    // 外接振幅包络矩形 [-Ex, Ex] x [-Ey, Ey]
    if (Ex > 0.01 && Ey > 0.01) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(cx - Ex * scale, cy - Ey * scale, Ex * scale * 2, Ey * scale * 2);
      ctx.setLineDash([]);
    }

    // 理论稳态偏振轨迹（浅色参考）
    const idealRad = phaseDiff * DEG2RAD;
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let a = 0; a <= PI2 + 0.05; a += 0.04) {
      const ix = cx + Ex * Math.cos(a) * scale;
      const iy = cy - Ey * Math.cos(a + idealRad) * scale;
      if (a === 0) ctx.moveTo(ix, iy);
      else ctx.lineTo(ix, iy);
    }
    ctx.stroke();

    // 计算当前光矢量（带物理非相干相位/振幅涨落）
    const dop = Math.max(0, Math.min(1, 1 - noise));
    const jitterA = noise > 0 ? Math.sin(t * 17.3 + 0.7) * noise : 0;
    const jitterB = noise > 0 ? Math.cos(t * 23.7 + 1.9) * noise : 0;
    const randPhase = noise > 0 ? Math.sin(t * 13.1) * Math.PI * noise : 0;

    let curX = 0;
    let curY = 0;
    if (dop <= 0.05) {
      const rAmp = Math.max(Ex, Ey, 1.0) * (0.65 + 0.35 * Math.sin(t * 11.7));
      const rAng = t * 5.7 + Math.sin(t * 19.3) * 2.6;
      curX = rAmp * Math.cos(rAng);
      curY = rAmp * Math.sin(rAng);
    } else {
      curX = Ex * (1 + jitterA * 0.28) * Math.cos(t);
      curY = Ey * (1 + jitterB * 0.28) * Math.cos(t + idealRad + randPhase);
    }

    const xPix = cx + curX * scale;
    const yPix = cy - curY * scale;

    if (isRunning || trailRef.current.length === 0) {
      trailRef.current.push({ x: xPix, y: yPix });
      if (trailRef.current.length > 115) trailRef.current.shift();
    }

    // 渐变发光余辉轨迹
    const trail = trailRef.current;
    if (trail.length > 1) {
      ctx.lineCap = 'round';
      for (let i = 0; i < trail.length - 1; i++) {
        const ratio = i / (trail.length - 1);
        ctx.strokeStyle = hsl(192, 95, 62, ratio * 0.92);
        ctx.lineWidth = 1.2 + ratio * 2.2;
        ctx.beginPath();
        ctx.moveTo(trail[i].x, trail[i].y);
        ctx.lineTo(trail[i + 1].x, trail[i + 1].y);
        ctx.stroke();
      }
    }

    // 旋向切线箭头指示（纯椭圆/圆偏振时标示旋转方向）
    if (noise < 0.05 && Ex > 0.05 && Ey > 0.05 && Math.abs(Math.sin(idealRad)) > 0.05) {
      const refT = 0.35;
      const rx1 = cx + Ex * Math.cos(refT) * scale;
      const ry1 = cy - Ey * Math.cos(refT + idealRad) * scale;
      const dtTiny = 0.08;
      const rx2 = cx + Ex * Math.cos(refT + dtTiny) * scale;
      const ry2 = cy - Ey * Math.cos(refT + dtTiny + idealRad) * scale;
      const vx = rx2 - rx1;
      const vy = ry2 - ry1;
      const vLen = Math.hypot(vx, vy) || 1;
      drawArrow(ctx, rx1, ry1, rx1 + (vx / vLen) * 18, ry1 + (vy / vLen) * 18, 'rgba(250, 204, 21, 0.85)', 1.8, 7);
    }

    // 正交投影辅助虚线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(xPix, cy);
    ctx.lineTo(xPix, yPix);
    ctx.moveTo(cx, yPix);
    ctx.lineTo(xPix, yPix);
    ctx.stroke();
    ctx.setLineDash([]);

    // 分量矢量 E_x（玫红）与 E_y（翠绿）
    drawArrow(ctx, cx, cy, xPix, cy, '#fb7185', 2.2, 7);
    drawArrow(ctx, cx, cy, cx, yPix, '#34d399', 2.2, 7);

    // 合成总电场矢量 E（亮白青光）
    ctx.save();
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#22d3ee';
    drawArrow(ctx, cx, cy, xPix, yPix, '#ffffff', 2.6, 9);
    ctx.restore();

    // 矢量末端高光粒子
    ctx.fillStyle = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#38bdf8';
    ctx.beginPath();
    ctx.arc(xPix, yPix, 4.5, 0, PI2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 迎光符号 ⊙ (+z 指向观察者)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, PI2);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.8, 0, PI2);
    ctx.fill();
  });

  return (
    <div ref={containerRef} className="relative w-full max-w-[500px] mx-auto aspect-square">
      <div className="absolute -inset-1 bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 rounded-2xl blur-xl pointer-events-none" />
      <div className="relative bg-[#040711] rounded-2xl p-2 shadow-2xl border border-white/10 h-full">
        <canvas ref={canvasRef} className="w-full h-full block rounded-xl" />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-rose-400 font-mono text-xs font-bold bg-slate-950/80 px-1.5 py-0.5 rounded border border-rose-500/30">
          E_x
        </span>
        <span className="absolute top-4 left-1/2 -translate-x-1/2 text-emerald-400 font-mono text-xs font-bold bg-slate-950/80 px-1.5 py-0.5 rounded border border-emerald-500/30">
          E_y
        </span>
        <div className="absolute top-4 left-4 px-2.5 py-1 bg-slate-950/80 backdrop-blur-sm border border-white/10 rounded-lg text-[10px] text-slate-300 font-mono flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
          迎光截面 (+z 指向屏幕外 ⊙)
        </div>
        <div className="absolute bottom-4 right-4 px-2 py-0.5 bg-slate-950/80 border border-white/10 rounded text-[10px] text-amber-300/90 font-mono">
          黄箭头：旋向切线
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   视图组件 B: 3D 空间波形画布（视角预设 + 光矢量齿梳 + 虚拟接收屏）
============================================================================ */
const Canvas3DView = ({ Ex, Ey, phaseDiff, noise, isRunning, speed }) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const timeRef = useRef(0);
  const anglesRef = useRef({ x: -0.34, y: -0.58 });
  const dragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  const [showComponents, setShowComponents] = useState(true);
  const [showComb, setShowComb] = useState(true);

  const project = useCallback((x, y, z, w, h) => {
    const { x: ax, y: ay } = anglesRef.current;
    const cosX = Math.cos(ax);
    const sinX = Math.sin(ax);
    const cosY = Math.cos(ay);
    const sinY = Math.sin(ay);

    const y1 = y * cosX - z * sinX;
    const z1 = y * sinX + z * cosX;
    const x2 = x * cosY + z1 * sinY;
    const z2 = -x * sinY + z1 * cosY;

    const fov = 620;
    const dist = 560;
    const denom = Math.max(80, dist + z2);
    const factor = fov / denom;
    return { x: w / 2 + x2 * factor, y: h / 2 - y1 * factor, depth: z2 };
  }, []);

  useAnimationFrame((dt) => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const rect = container.getBoundingClientRect();
    const wCss = Math.max(280, rect.width);
    const hCss = Math.min(wCss * 0.84, 500);
    const { ctx, w, h } = syncRetinaCanvas(canvas, wCss, hCss);
    if (!ctx) return;

    if (isRunning) {
      timeRef.current += dt * 2.4 * speed;
    }
    const t = timeRef.current;

    ctx.fillStyle = '#03050c';
    ctx.fillRect(0, 0, w, h);

    // 淡背景参考线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
    }

    const zStart = -210;
    const zEnd = 210;
    const zStep = 3.5;
    const scale = Math.min(w, h) * 0.115;

    // 绘制虚拟光接收屏 (z = zEnd)
    const maxAmp = Math.max(Ex, Ey, 1.2) * 1.38 * scale;
    const pTL = project(-maxAmp, maxAmp, zEnd, w, h);
    const pTR = project(maxAmp, maxAmp, zEnd, w, h);
    const pBR = project(maxAmp, -maxAmp, zEnd, w, h);
    const pBL = project(-maxAmp, -maxAmp, zEnd, w, h);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 光屏 X/Y 坐标十字线
    const pX1 = project(-maxAmp, 0, zEnd, w, h);
    const pX2 = project(maxAmp, 0, zEnd, w, h);
    const pY1 = project(0, -maxAmp, zEnd, w, h);
    const pY2 = project(0, maxAmp, zEnd, w, h);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.moveTo(pX1.x, pX1.y);
    ctx.lineTo(pX2.x, pX2.y);
    ctx.moveTo(pY1.x, pY1.y);
    ctx.lineTo(pY2.x, pY2.y);
    ctx.stroke();

    // 传播主轴 Z 轴（带箭头指向接收屏）
    const pStart = project(0, 0, zStart - 25, w, h);
    const pEnd = project(0, 0, zEnd + 36, w, h);
    drawArrow(ctx, pStart.x, pStart.y, pEnd.x, pEnd.y, 'rgba(148, 163, 184, 0.45)', 1.5, 8);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('k (+z)', pEnd.x + 6, pEnd.y + 4);

    // 采样 3D 空间光波点集
    const helixPoints = [];
    const baseRad = phaseDiff * DEG2RAD;

    for (let z = zStart; z <= zEnd; z += zStep) {
      const kZ = (z - zStart) * 0.052;
      const curPhase = t - kZ;
      const noiseRad = noise > 0 ? Math.sin(curPhase * 6.5) * Math.PI * noise : 0;

      const xVal = Ex * Math.cos(curPhase) * scale;
      const yVal = Ey * Math.cos(curPhase + baseRad + noiseRad) * scale;

      const ptAxis = project(0, 0, z, w, h);
      const ptX = project(xVal, 0, z, w, h);
      const ptY = project(0, yVal, z, w, h);
      const ptComp = project(xVal, yVal, z, w, h);

      helixPoints.push({ z, x: xVal, y: yVal, ptAxis, ptX, ptY, ptComp });
    }

    // 1. 分量波 E_x (玫红) 与 E_y (翠绿)
    if (showComponents) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      helixPoints.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.ptX.x, p.ptX.y) : ctx.lineTo(p.ptX.x, p.ptX.y)));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      helixPoints.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.ptY.x, p.ptY.y) : ctx.lineTo(p.ptY.x, p.ptY.y)));
      ctx.stroke();
    }

    // 2. 光矢量空间齿梳（教科书级立体螺旋带效果）
    if (showComb) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1;
      for (let i = 0; i < helixPoints.length; i += 4) {
        const p = helixPoints[i];
        ctx.beginPath();
        ctx.moveTo(p.ptAxis.x, p.ptAxis.y);
        ctx.lineTo(p.ptComp.x, p.ptComp.y);
        ctx.stroke();
      }
    }

    // 3. 合成空间主螺旋曲线
    ctx.strokeStyle = hsl(192, 95, 65, 0.92);
    ctx.lineWidth = 2.6;
    ctx.shadowBlur = 8;
    ctx.shadowColor = 'rgba(34, 211, 238, 0.65)';
    ctx.beginPath();
    helixPoints.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.ptComp.x, p.ptComp.y) : ctx.lineTo(p.ptComp.x, p.ptComp.y)));
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 4. 接收屏上的理论偏振椭圆投影
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let ang = 0; ang <= PI2 + 0.08; ang += 0.07) {
      const ix = Ex * Math.cos(ang) * scale;
      const iy = Ey * Math.cos(ang + baseRad) * scale;
      const pt = project(ix, iy, zEnd, w, h);
      if (ang === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    // 5. 接收屏端实时电场矢量
    const endPt = helixPoints[helixPoints.length - 1];
    if (endPt) {
      const scrCenter = project(0, 0, zEnd, w, h);
      drawArrow(ctx, scrCenter.x, scrCenter.y, endPt.ptComp.x, endPt.ptComp.y, '#22d3ee', 2.4, 8);
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#22d3ee';
      ctx.beginPath();
      ctx.arc(endPt.ptComp.x, endPt.ptComp.y, 4.5, 0, PI2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = 'rgba(203, 213, 225, 0.7)';
    ctx.font = '10px monospace';
    ctx.fillText('接收光屏 (X-Y)', pTR.x - 30, pTR.y - 8);
  });

  const clampPitch = (val) => Math.max(-1.45, Math.min(1.45, val));

  const handleMouseDown = (e) => {
    dragging.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
  };
  const handleMouseMove = (e) => {
    if (!dragging.current) return;
    anglesRef.current.y += (e.clientX - lastMouse.current.x) * 0.007;
    anglesRef.current.x = clampPitch(anglesRef.current.x + (e.clientY - lastMouse.current.y) * 0.007);
    lastMouse.current = { x: e.clientX, y: e.clientY };
  };
  const handleMouseUp = () => {
    dragging.current = false;
  };
  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      dragging.current = true;
      lastMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };
  const handleTouchMove = (e) => {
    if (!dragging.current || e.touches.length !== 1) return;
    anglesRef.current.y += (e.touches[0].clientX - lastMouse.current.x) * 0.008;
    anglesRef.current.x = clampPitch(anglesRef.current.x + (e.touches[0].clientY - lastMouse.current.y) * 0.008);
    lastMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const viewPresets = [
    { label: '斜侧全景', x: -0.34, y: -0.58 },
    { label: '迎光 X-Y', x: 0, y: 0 },
    { label: '侧视 Y-Z', x: 0, y: -Math.PI / 2 },
    { label: '俯视 X-Z', x: -Math.PI / 2 + 0.05, y: 0 }
  ];

  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-3">
      <div
        ref={containerRef}
        className="relative w-full cursor-grab active:cursor-grabbing select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleMouseUp}
      >
        <div className="absolute -inset-1 bg-gradient-to-br from-purple-500/20 to-cyan-500/20 rounded-2xl blur-xl pointer-events-none" />
        <div className="relative bg-[#03050c] rounded-2xl p-2 shadow-2xl border border-white/10">
          <canvas ref={canvasRef} className="w-full block rounded-xl" />
          <div className="absolute top-4 left-4 px-2.5 py-1 bg-slate-950/80 backdrop-blur-sm border border-white/10 rounded-lg text-[10px] text-slate-300 font-mono pointer-events-none">
            拖拽旋转 3D 视角 · 观察空间螺旋传播
          </div>
        </div>
      </div>

      {/* 3D 视角快捷预设与图层开关 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap gap-1.5">
          {viewPresets.map((vp) => (
            <button
              key={vp.label}
              onClick={() => {
                anglesRef.current = { x: vp.x, y: vp.y };
              }}
              className="px-2.5 py-1 text-[11px] font-mono rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-cyan-300 transition-colors"
            >
              {vp.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <button
            onClick={() => setShowComponents((v) => !v)}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-lg border transition-colors ${
              showComponents
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
          >
            正交分量波
          </button>
          <button
            onClick={() => setShowComb((v) => !v)}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-lg border transition-colors ${
              showComb
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
          >
            矢量齿梳
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   模块 3: 偏振光制备与波片调制导轨（完整光路 + 琼斯矩阵严格传递）
============================================================================ */
const EllipticalPolarizationLab = () => {
  const [experimentPath, setExperimentPath] = useState('linear-path'); // linear-path | natural-path
  const [inputAngle, setInputAngle] = useState(30); // 入射偏振面 / 起偏器透光轴角度 α (相对快轴 X)
  const [waveplatePhase, setWaveplatePhase] = useState(90); // 波片相位延迟 Δφ (0° ~ 360°)
  const [isRunning, setIsRunning] = useState(true);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const timeRef = useRef(0);

  // 分析出射态
  const alphaRad = inputAngle * DEG2RAD;
  const ampScale = experimentPath === 'natural-path' ? Math.SQRT1_2 : 1.0; // 自然光经理想起偏器光强减半 (振幅 × 1/√2)
  const outEx = Math.abs(Math.cos(alphaRad)) * ampScale;
  const outEy = Math.abs(Math.sin(alphaRad)) * ampScale;
  const outAnalysis = analyzePolarizationState(outEx, outEy, waveplatePhase, 0);

  useAnimationFrame((dt) => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const rect = container.getBoundingClientRect();
    const wCss = Math.max(300, rect.width);
    const hCss = Math.min(Math.max(wCss * 0.54, 300), 420);
    const { ctx, w, h } = syncRetinaCanvas(canvas, wCss, hCss);
    if (!ctx) return;

    if (isRunning) timeRef.current += dt * 2.6;
    const t = timeRef.current;

    ctx.fillStyle = '#040711';
    ctx.fillRect(0, 0, w, h);

    const cy = h * 0.48;
    const posSource = w * 0.14;
    const posPolarizer = w * 0.38;
    const posWaveplate = experimentPath === 'natural-path' ? w * 0.62 : w * 0.5;
    const posDetector = w * 0.86;
    const spotR = Math.min(44, w * 0.068);

    // 光学导轨中心光轴线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(posSource, cy);
    ctx.lineTo(posDetector, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // 流动光束段（带能量流动画）
    const drawBeamSegment = (x1, x2, color, thickness = 3) => {
      const grad = ctx.createLinearGradient(x1, cy, x2, cy);
      grad.addColorStop(0, color);
      grad.addColorStop(1, color);
      ctx.save();
      ctx.strokeStyle = grad;
      ctx.lineWidth = thickness;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(x1, cy);
      ctx.lineTo(x2, cy);
      ctx.stroke();

      // 流动波包点
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = color;
      const span = x2 - x1;
      for (let i = 0; i < 3; i++) {
        const px = x1 + (((t * 48 + (i * span) / 3) % span) + span) % span;
        ctx.beginPath();
        ctx.arc(px, cy, 2.2, 0, PI2);
        ctx.fill();
      }
      ctx.restore();
    };

    if (experimentPath === 'natural-path') {
      drawBeamSegment(posSource + spotR, posPolarizer - 14, '#94a3b8', 3.5);
      drawBeamSegment(posPolarizer + 14, posWaveplate - 14, '#fb7185', 2.8);
      drawBeamSegment(posWaveplate + 14, posDetector - spotR, '#38bdf8', 2.8);
    } else {
      drawBeamSegment(posSource + spotR, posWaveplate - 14, '#fb7185', 3.2);
      drawBeamSegment(posWaveplate + 14, posDetector - spotR, '#38bdf8', 3.2);
    }

    // 辅助函数：绘制观测截面板
    const drawSpot = (x, y, ex, ey, color, title, sub, opts = {}) => {
      const { showEllipse = false, ampX = 1, ampY = 1, delay = 0 } = opts;
      ctx.save();
      ctx.fillStyle = 'rgba(7, 12, 24, 0.94)';
      ctx.beginPath();
      ctx.arc(x, y, spotR, 0, PI2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 内部十字参考
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - spotR + 4, y);
      ctx.lineTo(x + spotR - 4, y);
      ctx.moveTo(x, y - spotR + 4);
      ctx.lineTo(x, y + spotR - 4);
      ctx.stroke();

      if (showEllipse) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1.6;
        for (let a = 0; a <= PI2 + 0.06; a += 0.05) {
          const tx = ampX * Math.cos(a) * (spotR * 0.85);
          const ty = ampY * Math.cos(a + delay) * (spotR * 0.85);
          if (a === 0) ctx.moveTo(x + tx, y - ty);
          else ctx.lineTo(x + tx, y - ty);
        }
        ctx.stroke();
      }

      const tipX = x + ex * (spotR * 0.85);
      const tipY = y - ey * (spotR * 0.85);
      ctx.shadowBlur = 9;
      ctx.shadowColor = color;
      drawArrow(ctx, x, y, tipX, tipY, color, 2.3, 6);
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3, 0, PI2);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(title, x, y + spotR + 20);
      if (sub) {
        ctx.fillStyle = '#64748b';
        ctx.font = '10px monospace';
        ctx.fillText(sub, x, y + spotR + 34);
      }
      ctx.restore();
    };

    const aRad = inputAngle * DEG2RAD;
    const dRad = waveplatePhase * DEG2RAD;

    // 1. 入射端
    if (experimentPath === 'linear-path') {
      const ex = Math.cos(aRad) * Math.cos(t);
      const ey = Math.sin(aRad) * Math.cos(t);
      drawSpot(posSource, cy, ex, ey, '#fb7185', '1. 线偏振光源', `α = ${inputAngle}°`, {
        showEllipse: true,
        ampX: Math.cos(aRad),
        ampY: Math.sin(aRad),
        delay: 0
      });
    } else {
      const randAng = t * 5.9 + Math.sin(t * 17.1) * 2.5;
      const randR = 0.72 + 0.25 * Math.sin(t * 11.3);
      drawSpot(posSource, cy, randR * Math.cos(randAng), randR * Math.sin(randAng), '#94a3b8', '1. 自然光源', 'I = I₀ (无规则)');
    }

    // 2. 起偏器（仅自然光路线显示）
    if (experimentPath === 'natural-path') {
      ctx.save();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
      ctx.lineWidth = 2;
      ctx.fillRect(posPolarizer - 10, cy - 58, 20, 116);
      ctx.strokeRect(posPolarizer - 10, cy - 58, 20, 116);

      // 透光轴角度小圆盘标识
      const axR = 16;
      const ayTop = cy - 76;
      ctx.beginPath();
      ctx.arc(posPolarizer, ayTop, axR, 0, PI2);
      ctx.fillStyle = '#090f1d';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(posPolarizer - Math.cos(aRad) * 12, ayTop + Math.sin(aRad) * 12);
      ctx.lineTo(posPolarizer + Math.cos(aRad) * 12, ayTop - Math.sin(aRad) * 12);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('2. 起偏器 P', posPolarizer, cy + 78);
      ctx.fillStyle = '#64748b';
      ctx.font = '10px monospace';
      ctx.fillText(`透光轴 ${inputAngle}° · I=0.5I₀`, posPolarizer, cy + 92);
      ctx.restore();
    }

    // 3. 波片（视觉厚度随相位延迟 Δφ 变化）
    const wpThick = 12 + (waveplatePhase / 360) * 18;
    ctx.save();
    ctx.fillStyle = 'rgba(234, 179, 8, 0.14)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.fillRect(posWaveplate - wpThick / 2, cy - 62, wpThick, 124);
    ctx.strokeRect(posWaveplate - wpThick / 2, cy - 62, wpThick, 124);

    // 快轴 X / 慢轴 Y 标示
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(experimentPath === 'natural-path' ? '3. 相位延迟波片' : '2. 相位延迟波片', posWaveplate, cy + 78);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    const wpTag =
      waveplatePhase === 90
        ? 'λ/4 波片 (Δφ=90°)'
        : waveplatePhase === 180
          ? 'λ/2 波片 (Δφ=180°)'
          : waveplatePhase === 360
            ? '全波片 (Δφ=360°)'
            : `Δφ = ${waveplatePhase}°`;
    ctx.fillText(wpTag, posWaveplate, cy + 92);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.fillText('快轴 // X · 慢轴 // Y', posWaveplate, cy - 70);
    ctx.restore();

    // 4. 出射偏振合成态
    const exOut = Math.cos(aRad) * ampScale * Math.cos(t);
    const eyOut = Math.sin(aRad) * ampScale * Math.cos(t + dRad);
    drawSpot(
      posDetector,
      cy,
      exOut,
      eyOut,
      '#38bdf8',
      experimentPath === 'natural-path' ? '4. 出射合成光' : '3. 出射合成光',
      outAnalysis.type,
      { showEllipse: true, ampX: Math.cos(aRad) * ampScale, ampY: Math.sin(aRad) * ampScale, delay: dRad }
    );
  });

  const wpPresets = [
    { name: 'λ/4 圆偏振', a: 45, p: 90 },
    { name: 'λ/4 正椭圆', a: 28, p: 90 },
    { name: 'λ/2 转偏振面', a: 30, p: 180 },
    { name: '斜椭圆 (45°)', a: 45, p: 45 }
  ];

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-white/10 pb-4 gap-4">
        <div>
          <h3 className="text-xl md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">
            波片相位调制与椭圆偏振制备导轨
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Optical Train: Waveplate Retardation Δφ = (2π/λ)|n_e − n_o|d
          </p>
        </div>
        <div className="flex bg-slate-900/90 border border-white/10 rounded-xl p-1 gap-1">
          <button
            onClick={() => {
              setExperimentPath('linear-path');
              setInputAngle(30);
            }}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all ${
              experimentPath === 'linear-path' ? 'bg-cyan-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            路线一：线偏振光直接调制
          </button>
          <button
            onClick={() => {
              setExperimentPath('natural-path');
              setInputAngle(45);
            }}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all ${
              experimentPath === 'natural-path' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            路线二：自然光起偏再调制
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-stretch">
        <div className="w-full lg:w-4/12 flex flex-col justify-between gap-4">
          <GlassCard className="p-5 space-y-5">
            <div>
              <div className="text-[11px] font-mono text-slate-400 mb-2">经典波片实验预设</div>
              <div className="grid grid-cols-2 gap-1.5">
                {wpPresets.map((item) => (
                  <button
                    key={item.name}
                    onClick={() => {
                      setInputAngle(item.a);
                      setWaveplatePhase(item.p);
                    }}
                    className="py-1.5 px-2 text-[11px] font-bold rounded-lg bg-slate-950/70 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-emerald-300 transition-colors"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>

            <Slider
              label={experimentPath === 'linear-path' ? '入射偏振面与快轴夹角 (α)' : '起偏器透光轴与快轴夹角 (α)'}
              value={inputAngle}
              onChange={setInputAngle}
              min={0}
              max={90}
              unit="°"
              accent="emerald"
            />
            <Slider
              label="波片相位延迟量 (Δφ)"
              value={waveplatePhase}
              onChange={setWaveplatePhase}
              min={0}
              max={360}
              step={5}
              unit="°"
              accent="amber"
            />

            <button
              onClick={() => setIsRunning((r) => !r)}
              className="w-full py-2 text-xs font-bold font-mono rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600/70 text-slate-200 transition-colors"
            >
              {isRunning ? '⏸ 暂停波包动画' : '▶ 继续波包动画'}
            </button>
          </GlassCard>

          <div className="p-4 bg-slate-900/70 border-l-4 border-emerald-400 rounded-xl space-y-1.5">
            <div className="flex justify-between items-center text-xs font-mono">
              <span className="text-emerald-400 font-bold">出射偏振诊断</span>
              <span className="text-slate-400">
                透过率 I/I₀ = {experimentPath === 'natural-path' ? '50%' : '100%'}
              </span>
            </div>
            <div className="text-base font-black text-white">{outAnalysis.type}</div>
            <p className="text-xs text-slate-400 leading-relaxed">{outAnalysis.desc}</p>
          </div>
        </div>

        <div
          ref={containerRef}
          className="w-full lg:w-8/12 bg-[#040711] border border-slate-800/90 rounded-2xl overflow-hidden shadow-2xl flex items-center"
        >
          <canvas ref={canvasRef} className="w-full block" />
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   模块 4: 晶体双折射与分束模拟器（正/负单轴晶体 + 自然光/线偏振光 + 动态波速）
============================================================================ */
const BirefringenceSimulator = () => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const timeRef = useRef(0);

  const [crystalType, setCrystalType] = useState('calcite'); // calcite (负单轴) | quartz (正单轴)
  const [lightType, setLightType] = useState('linear'); // linear | natural
  const [incidentAngle, setIncidentAngle] = useState(20);
  const [opticAxisAngle, setOpticAxisAngle] = useState(42);
  const [polAngle, setPolAngle] = useState(45);

  const iRad = incidentAngle * DEG2RAD;
  const aRad = opticAxisAngle * DEG2RAD;
  const pRad = polAngle * DEG2RAD;

  const isNegative = crystalType === 'calcite';
  const no = isNegative ? 1.658 : 1.544;
  const ne = isNegative ? 1.486 : 1.553;

  const iE = lightType === 'natural' ? 0.5 : Math.pow(Math.cos(pRad), 2);
  const iO = lightType === 'natural' ? 0.5 : Math.pow(Math.sin(pRad), 2);

  const to = Math.asin(Math.sin(iRad) / no);
  const visualGain = isNegative ? 2.1 : 22; // 石英 Δn 极小，教学示意适度放大以体现相反劈裂方向
  const te = to + (no - ne) * visualGain * Math.sin(2 * (to - aRad));
  const splitDeg = Math.abs((te - to) / DEG2RAD);

  useAnimationFrame((dt) => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const rect = container.getBoundingClientRect();
    const wCss = Math.max(300, rect.width);
    const hCss = Math.min(Math.max(wCss * 0.62, 340), 460);
    const { ctx, w, h } = syncRetinaCanvas(canvas, wCss, hCss);
    if (!ctx) return;

    timeRef.current += dt * 1.4;
    const t = timeRef.current;

    ctx.fillStyle = '#060b16';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.46;
    const sy = h * 0.24;
    const by = h * 0.72;
    const crystalW = w * 0.78;
    const crystalLeft = (w - crystalW) / 2;
    const crystalH = by - sy;

    // 绘制各向异性双折射晶体块
    const grad = ctx.createLinearGradient(crystalLeft, sy, crystalLeft + crystalW, by);
    grad.addColorStop(0, isNegative ? 'rgba(30, 58, 138, 0.34)' : 'rgba(88, 28, 135, 0.32)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(crystalLeft, sy, crystalW, crystalH);
    ctx.strokeStyle = isNegative ? 'rgba(56, 189, 248, 0.45)' : 'rgba(192, 132, 252, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(crystalLeft, sy, crystalW, crystalH);

    // 晶体内光轴平行虚线簇（限制在晶体区域内裁剪绘制）
    ctx.save();
    ctx.beginPath();
    ctx.rect(crystalLeft, sy, crystalW, crystalH);
    ctx.clip();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = 1.2;
    const dxAxis = Math.sin(aRad) * 420;
    const dyAxis = Math.cos(aRad) * 420;
    for (let ox = crystalLeft - 240; ox <= crystalLeft + crystalW + 240; ox += 52) {
      ctx.beginPath();
      ctx.moveTo(ox - dxAxis, sy - dyAxis);
      ctx.lineTo(ox + dxAxis, sy + dyAxis);
      ctx.stroke();
    }
    ctx.restore();

    // 界面法线
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, sy - 64);
    ctx.lineTo(cx, by + 48);
    ctx.stroke();
    ctx.restore();

    // 入射光线
    const inLen = sy - 18;
    const inX = cx - inLen * Math.tan(iRad);
    const inY = 18;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.moveTo(inX, inY);
    ctx.lineTo(cx, sy);
    ctx.stroke();
    ctx.restore();

    // 入射光动态脉冲
    const pIn = (t * 0.9) % 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(inX + (cx - inX) * pIn, inY + (sy - inY) * pIn, 3.2, 0, PI2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(lightType === 'natural' ? '自然光入射 (I₀)' : `线偏振入射 (α=${polAngle}°)`, Math.max(12, inX - 48), 14);

    // 出射光线几何坐标
    const oX = cx + crystalH * Math.tan(to);
    const eX = cx + crystalH * Math.tan(te);
    const exitLen = h - by - 44;
    const oExitX = oX + exitLen * Math.tan(iRad);
    const eExitX = eX + exitLen * Math.tan(iRad);
    const exitY = by + exitLen;

    // 渲染单束折射光（带脉冲速度差 & 教材圆点/短线符号）
    const drawRay = (xBot, xExit, intensity, rgbStr, hex, isOray, vRel) => {
      const extinguished = intensity < 0.008;
      const alpha = extinguished ? 0.14 : Math.max(0.22, intensity);

      ctx.save();
      ctx.strokeStyle = `rgba(${rgbStr}, ${alpha})`;
      ctx.lineWidth = extinguished ? 1.5 : 2 + intensity * 1.8;
      if (extinguished) ctx.setLineDash([4, 4]);
      if (!extinguished) {
        ctx.shadowBlur = 10 * intensity;
        ctx.shadowColor = hex;
      }
      ctx.beginPath();
      ctx.moveTo(cx, sy);
      ctx.lineTo(xBot, by);
      ctx.lineTo(xExit, exitY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      // 晶体内传播光脉冲（直观体现负晶体 v_e > v_o，正晶体 v_o > v_e）
      if (!extinguished) {
        const phase = (t * vRel) % 1;
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.arc(cx + (xBot - cx) * phase, sy + crystalH * phase, 3.3, 0, PI2);
        ctx.fill();

        // 教科书偏振符号：o光画圆点 (⊥主截面)，e光画短横线 (//主截面)
        const rayAng = Math.atan2(crystalH, xBot - cx);
        for (let f = 0.22; f <= 0.8; f += 0.22) {
          const mx = cx + f * (xBot - cx);
          const my = sy + f * crystalH;
          if (isOray) {
            ctx.fillStyle = `rgba(${rgbStr}, ${Math.min(1, alpha + 0.15)})`;
            ctx.beginPath();
            ctx.arc(mx, my, 2.8, 0, PI2);
            ctx.fill();
          } else {
            const dx = 6.5 * Math.sin(rayAng);
            const dy = 6.5 * Math.cos(rayAng);
            ctx.strokeStyle = `rgba(${rgbStr}, ${Math.min(1, alpha + 0.15)})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(mx - dx, my + dy);
            ctx.lineTo(mx + dx, my - dy);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    };

    // v ∝ 1/n，负晶体 e光更快，正晶体 o光更快
    drawRay(oX, oExitX, iO, '56, 189, 248', '#38bdf8', true, 1.0 / no);
    drawRay(eX, eExitX, iE, '244, 63, 94', '#f43f5e', false, 1.0 / ne);

    // 底部防重叠智能标签（保证绝不裁切出画布）
    const minSep = 115;
    let labelOX = oExitX;
    let labelEX = eExitX;
    if (Math.abs(labelOX - labelEX) < minSep) {
      const mid = (labelOX + labelEX) / 2;
      if (labelOX <= labelEX) {
        labelOX = mid - minSep / 2;
        labelEX = mid + minSep / 2;
      } else {
        labelEX = mid - minSep / 2;
        labelOX = mid + minSep / 2;
      }
    }
    labelOX = Math.max(66, Math.min(w - 66, labelOX));
    labelEX = Math.max(66, Math.min(w - 66, labelEX));

    ctx.textAlign = 'center';
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = iO < 0.01 ? 'rgba(56, 189, 248, 0.45)' : '#38bdf8';
    ctx.fillText(iO < 0.01 ? 'o光 · 熄灭 (0%)' : `o光 (•) · ${(iO * 100).toFixed(0)}%`, labelOX, h - 16);

    ctx.fillStyle = iE < 0.01 ? 'rgba(244, 63, 94, 0.45)' : '#fb7185';
    ctx.fillText(iE < 0.01 ? 'e光 · 熄灭 (0%)' : `e光 (|) · ${(iE * 100).toFixed(0)}%`, labelEX, h - 16);

    // 晶体角标
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.font = '10px monospace';
    ctx.fillText(`光轴角 ${opticAxisAngle}°`, crystalLeft + 10, sy + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.fillText(`${isNegative ? '方解石 (n_o > n_e)' : '石英 (n_e > n_o)'}`, crystalLeft + crystalW - 10, sy + 18);
  });

  const birefPresets = [
    { name: '正入射双折射', i: 0, a: 42, p: 45 },
    { name: '沿光轴(不双折射)', i: 0, a: 0, p: 45 },
    { name: '波片切法(⊥光轴)', i: 0, a: 90, p: 45 },
    { name: 'o光熄灭 (α=0°)', i: 20, a: 42, p: 0 },
    { name: 'e光熄灭 (α=90°)', i: 20, a: 42, p: 90 }
  ];

  const isMerged = splitDeg < 0.35;

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-white/10 pb-4 gap-4">
        <div>
          <h3 className="text-xl md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400">
            单轴晶体双折射与马吕斯分束模拟
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            o-Ray (⊥ 主截面) & e-Ray (// 主截面) · 脉冲直观展现 v_o ≠ v_e
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex bg-slate-900 border border-white/10 rounded-xl p-1">
            <button
              onClick={() => setCrystalType('calcite')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                crystalType === 'calcite' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              方解石 (负晶体)
            </button>
            <button
              onClick={() => setCrystalType('quartz')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                crystalType === 'quartz' ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              石英 (正晶体)
            </button>
          </div>
          <div className="flex bg-slate-900 border border-white/10 rounded-xl p-1">
            <button
              onClick={() => setLightType('linear')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                lightType === 'linear' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              线偏振入射
            </button>
            <button
              onClick={() => setLightType('natural')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                lightType === 'natural' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              自然光入射
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-stretch">
        <div className="w-full lg:w-4/12 flex flex-col justify-between gap-4">
          <GlassCard className="p-5 space-y-5">
            <div className="flex flex-wrap gap-1.5">
              {birefPresets.map((item) => (
                <button
                  key={item.name}
                  onClick={() => {
                    setIncidentAngle(item.i);
                    setOpticAxisAngle(item.a);
                    setPolAngle(item.p);
                    if (item.p === 0 || item.p === 90) setLightType('linear');
                  }}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-amber-300 transition-colors"
                >
                  {item.name}
                </button>
              ))}
            </div>

            <Slider
              label="入射光偏振角 α (相对主截面)"
              value={polAngle}
              onChange={setPolAngle}
              min={0}
              max={90}
              unit="°"
              accent="amber"
              disabled={lightType === 'natural'}
            />
            <Slider
              label="光束入射角 θ_i"
              value={incidentAngle}
              onChange={setIncidentAngle}
              min={0}
              max={55}
              unit="°"
              accent="cyan"
            />
            <Slider
              label="晶体光轴倾角"
              value={opticAxisAngle}
              onChange={setOpticAxisAngle}
              min={0}
              max={90}
              unit="°"
              accent="amber"
            />
          </GlassCard>

          <div className="p-4 bg-slate-900/70 border-l-4 border-amber-400 rounded-xl text-xs text-slate-300 leading-relaxed space-y-1.5">
            <div className="font-mono font-bold text-amber-400">
              {isMerged
                ? opticAxisAngle === 90 && incidentAngle === 0
                  ? '⚡ 特殊几何：光束垂直于光轴 (波片工作构型)'
                  : '⚡ 特殊几何：光束沿光轴传播 (不发生双折射)'
                : `实时分束诊断 · n_o=${no}, n_e=${ne}`}
            </div>
            <p>
              {lightType === 'natural'
                ? '自然光无优势偏振方向，分解后 o 光与 e 光恒定各占 50% 光强。'
                : `线偏振光按马吕斯投影分解：I_e = I₀cos²(${polAngle}°) = ${(iE * 100).toFixed(0)}%，I_o = I₀sin²(${polAngle}°) = ${(iO * 100).toFixed(0)}%。`}
              {isMerged && opticAxisAngle === 90 && incidentAngle === 0
                ? ' 此时 o、e 光空间路径重合但波速不同，正是制造 λ/4、λ/2 波片的原理！'
                : ''}
            </p>
          </div>
        </div>

        <div
          ref={containerRef}
          className="w-full lg:w-8/12 bg-[#060b16] border border-slate-800/90 rounded-2xl overflow-hidden shadow-2xl flex items-center"
        >
          <canvas ref={canvasRef} className="w-full block" />
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   模块 5: 偏振态实验检验仪（修正纯椭圆 S1²+S3²=1 + 盲盒探案模式 + 目镜视窗）
============================================================================ */
const STOKES_LIBRARY = {
  natural: { label: '自然光 (非偏振光)', stokes: [1, 0, 0, 0] },
  partial: { label: '部分偏振光 (P = 0.5)', stokes: [1, 0.5, 0, 0] },
  linear: { label: '线偏振光 (方位 0°)', stokes: [1, 1, 0, 0] },
  circular: { label: '右旋圆偏振光', stokes: [1, 0, 0, 1] },
  elliptical: { label: '纯椭圆偏振光 (主轴 0°)', stokes: [1, 0.6, 0, 0.8] } // 0.6² + 0.8² = 1.00 严格完全偏振！
};

const SOURCE_KEYS = ['natural', 'partial', 'linear', 'circular', 'elliptical'];

const PolarizationInspector = () => {
  const [sourceType, setSourceType] = useState('elliptical');
  const [mysteryMode, setMysteryMode] = useState(false);
  const [guessResult, setGuessResult] = useState(null); // null | { ok, picked }

  const [polAngle, setPolAngle] = useState(0);
  const [hasWaveplate, setHasWaveplate] = useState(false);
  const [wpAngle, setWpAngle] = useState(0);
  const [autoSweep, setAutoSweep] = useState(false);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // 严格穆勒矩阵计算透射光强
  const getIntensity = useCallback(
    (thetaP, withWP, thetaW, srcKey = sourceType) => {
      const [S0, s1In, s2In, s3In] = STOKES_LIBRARY[srcKey].stokes;
      let S1 = s1In;
      let S2 = s2In;

      if (withWP) {
        const tw = thetaW * DEG2RAD;
        const Cw = Math.cos(2 * tw);
        const Sw = Math.sin(2 * tw);
        const nS1 = s1In * Cw * Cw + s2In * Cw * Sw - s3In * Sw;
        const nS2 = s1In * Cw * Sw + s2In * Sw * Sw + s3In * Cw;
        S1 = nS1;
        S2 = nS2;
      }

      const tp = thetaP * DEG2RAD;
      const Cp = Math.cos(2 * tp);
      const Sp = Math.sin(2 * tp);
      return Math.max(0, 0.5 * (S0 + S1 * Cp + S2 * Sp));
    },
    [sourceType]
  );

  // 360° 极值统计
  let iMax = 0;
  let iMin = 1;
  for (let a = 0; a < 360; a += 2) {
    const val = getIntensity(a, hasWaveplate, wpAngle);
    if (val > iMax) iMax = val;
    if (val < iMin) iMin = val;
  }
  const currentI = getIntensity(polAngle, hasWaveplate, wpAngle);
  const isExtinctNow = currentI < 0.004;
  const hasExtinctionInSweep = iMin < 0.004;
  const isConstantInSweep = iMax - iMin < 0.01;
  const apparentP = iMax + iMin > 1e-6 ? (iMax - iMin) / (iMax + iMin) : 0;

  // 自动匀速扫描检偏器
  useAnimationFrame((dt) => {
    if (autoSweep) {
      setPolAngle((prev) => (prev + dt * 55) % 360);
    }
  });

  // 极坐标光强雷达图渲染
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const wCss = Math.max(280, rect.width);
      const hCss = Math.min(Math.max(wCss * 0.74, 320), 430);
      const { ctx, w, h } = syncRetinaCanvas(canvas, wCss, hCss);
      if (!ctx) return;

      ctx.fillStyle = '#04060d';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.56;
      const cy = h * 0.52;
      const radius = Math.min(w * 0.36, h * 0.39);

      // 极坐标同心圆 (25%, 50%, 75%, 100%)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      [0.25, 0.5, 0.75, 1.0].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * r, 0, PI2);
        ctx.stroke();
      });

      // 坐标主轴
      ctx.beginPath();
      ctx.moveTo(cx - radius - 16, cy);
      ctx.lineTo(cx + radius + 16, cy);
      ctx.moveTo(cx, cy - radius - 16);
      ctx.lineTo(cx, cy + radius + 16);
      ctx.stroke();

      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.font = '10px monospace';
      ctx.fillText('0°', cx + radius + 6, cy + 4);
      ctx.fillText('180°', cx - radius - 30, cy + 4);
      ctx.fillText('90°', cx - 8, cy - radius - 8);
      ctx.fillText('270°', cx - 12, cy + radius + 16);

      // 如果插入了 1/4 波片，画出波片光轴虚线
      if (hasWaveplate) {
        const wRad = wpAngle * DEG2RAD;
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 1.08 * Math.cos(wRad), cy + radius * 1.08 * Math.sin(wRad));
        ctx.lineTo(cx + radius * 1.08 * Math.cos(wRad), cy - radius * 1.08 * Math.sin(wRad));
        ctx.stroke();
        ctx.restore();
      }

      // 360° 透射光强包络曲线
      ctx.beginPath();
      for (let a = 0; a <= 360; a++) {
        const I = getIntensity(a, hasWaveplate, wpAngle);
        const rad = a * DEG2RAD;
        const x = cx + I * radius * Math.cos(rad);
        const y = cy - I * radius * Math.sin(rad);
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.4;
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.6)';
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 当前检偏器方位线与强度指针
      const pRad = polAngle * DEG2RAD;
      const px = cx + currentI * radius * Math.cos(pRad);
      const py = cy - currentI * radius * Math.sin(pRad);

      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      ctx.moveTo(cx - radius * Math.cos(pRad), cy + radius * Math.sin(pRad));
      ctx.lineTo(cx + radius * Math.cos(pRad), cy - radius * Math.sin(pRad));
      ctx.stroke();
      ctx.restore();

      drawArrow(ctx, cx, cy, px, py, '#f43f5e', 2.6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, PI2);
      ctx.fill();

      // 左上角：目镜实时明暗视窗
      const eyeX = 48;
      const eyeY = 62;
      const eyeR = 26;
      ctx.save();
      const lum = Math.round(currentI * 255);
      const eyeGrad = ctx.createRadialGradient(eyeX, eyeY, 2, eyeX, eyeY, eyeR);
      eyeGrad.addColorStop(0, `rgba(${Math.min(255, lum + 35)}, ${Math.min(255, lum + 45)}, 255, ${0.08 + currentI * 0.92})`);
      eyeGrad.addColorStop(1, `rgba(14, 116, 144, ${currentI * 0.35})`);
      ctx.fillStyle = '#02040a';
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, eyeR, 0, PI2);
      ctx.fill();
      ctx.fillStyle = eyeGrad;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, eyeR - 2, 0, PI2);
      ctx.fill();
      ctx.strokeStyle = isExtinctNow ? '#f43f5e' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText('检偏目镜', eyeX, eyeY + eyeR + 15);
      ctx.restore();

      // 读数 HUD
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`I = ${(currentI * 100).toFixed(1)}% I₀`, 16, h - 42);
      ctx.fillStyle = isExtinctNow ? '#fb7185' : '#94a3b8';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(
        isExtinctNow ? '● 触发彻底消光 (I = 0)' : `检偏角 θ_p = ${Math.round(polAngle)}°`,
        16,
        h - 20
      );
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [sourceType, polAngle, hasWaveplate, wpAngle, currentI, isExtinctNow, getIntensity]);

  const startNewMystery = () => {
    const next = SOURCE_KEYS[Math.floor(Math.random() * SOURCE_KEYS.length)];
    setSourceType(next);
    setHasWaveplate(false);
    setWpAngle(0);
    setPolAngle(0);
    setGuessResult(null);
  };

  // 动态判定引导文案
  const liveHint = !hasWaveplate
    ? isConstantInSweep
      ? '单用检偏器转一圈光强恒定不变 → 待测光必为【自然光】或【圆偏振光】，请插入 1/4 波片继续甄别！'
      : hasExtinctionInSweep
        ? '单用检偏器转一圈出现两次彻底消光 (I_min = 0) → 无需波片即可直接判定为【线偏振光】！'
        : '单用检偏器光强有变化但无法消光 (I_min > 0) → 待测光为【部分偏振光】或【椭圆偏振光】；请先停在光强最大角，再插入 1/4 波片并使其光轴平行该最大方位！'
    : isConstantInSweep
      ? '插入 1/4 波片后旋转检偏器光强依然恒定 → 确认为【自然光】！'
      : hasExtinctionInSweep
        ? '插入 1/4 波片并旋转检偏器后出现彻底消光 (I_min = 0) → 波片已将其转化为线偏振光，原光必为【圆偏振光】或【椭圆偏振光】！'
        : '插入 1/4 波片后仍不出现消光 → 若波片已对齐原光强最大方位仍无消光，则确认为【部分偏振光】！';

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-white/10 pb-4 gap-4">
        <div>
          <h3 className="text-xl md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-400">
            偏振态实验检验判定仪 (Stokes–Mueller)
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            结合检偏器与 λ/4 波片，严谨鉴别 5 种光的偏振态
          </p>
        </div>
        <div className="flex bg-slate-900 border border-white/10 rounded-xl p-1 gap-1">
          <button
            onClick={() => {
              setMysteryMode(false);
              setGuessResult(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
              !mysteryMode ? 'bg-fuchsia-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            教学明牌模式
          </button>
          <button
            onClick={() => {
              setMysteryMode(true);
              startNewMystery();
            }}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
              mysteryMode ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            🕵️ 盲盒探案模式
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-stretch">
        <div className="w-full lg:w-5/12 flex flex-col justify-between gap-4">
          <GlassCard className="p-5 space-y-5">
            {!mysteryMode ? (
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-2">步骤 0：设定待测光源</label>
                <select
                  className="w-full bg-slate-950 border border-slate-700 text-sm text-white rounded-xl p-2.5 outline-none font-medium focus:border-fuchsia-500"
                  value={sourceType}
                  onChange={(e) => {
                    setSourceType(e.target.value);
                    setHasWaveplate(false);
                  }}
                >
                  {SOURCE_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {STOKES_LIBRARY[k].label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-amber-300">🕵️ 当前为未知盲盒光源</span>
                  <button
                    onClick={startNewMystery}
                    className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200"
                  >
                    🎲 换一束未知光
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {SOURCE_KEYS.map((k) => (
                    <button
                      key={k}
                      onClick={() => setGuessResult({ ok: k === sourceType, picked: k })}
                      className="py-1.5 px-1 text-[11px] font-bold rounded-lg bg-slate-950/90 hover:bg-fuchsia-500/20 border border-slate-700 hover:border-fuchsia-400 text-slate-200 transition-colors"
                    >
                      {STOKES_LIBRARY[k].label.split(' ')[0]}
                    </button>
                  ))}
                </div>
                {guessResult && (
                  <div
                    className={`text-xs font-mono px-3 py-2 rounded-lg border ${
                      guessResult.ok
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {guessResult.ok
                      ? `✅ 判定正确！这束光确实是【${STOKES_LIBRARY[sourceType].label}】。`
                      : `❌ 判定有误，你选择了【${STOKES_LIBRARY[guessResult.picked].label}】，请结合下方光学提示继续检验。`}
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <label className="relative flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={hasWaveplate}
                    onChange={(e) => setHasWaveplate(e.target.checked)}
                  />
                  <div className="w-11 h-6 bg-slate-700 rounded-full peer peer-checked:bg-fuchsia-500 after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
                  <span className="ml-3 text-sm font-bold text-white">步骤 1：插入 1/4 波片</span>
                </label>
                {hasWaveplate && (
                  <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                    黄虚线=波片快轴
                  </span>
                )}
              </div>
              <Slider
                label="1/4 波片快轴方位角"
                value={wpAngle}
                onChange={setWpAngle}
                min={0}
                max={180}
                unit="°"
                accent="amber"
                disabled={!hasWaveplate}
              />
            </div>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <Slider
                label="步骤 2：旋转后端检偏器方位角"
                value={Math.round(polAngle)}
                onChange={(v) => {
                  setAutoSweep(false);
                  setPolAngle(v);
                }}
                min={0}
                max={360}
                unit="°"
                accent="fuchsia"
              />
              <button
                onClick={() => setAutoSweep((s) => !s)}
                className={`w-full py-2 text-xs font-bold font-mono rounded-xl border transition-colors ${
                  autoSweep
                    ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200'
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {autoSweep ? '⏸ 停止自动旋转检偏器' : '🔄 自动匀速旋转检偏器一圈'}
              </button>
            </div>
          </GlassCard>

          <div className="p-4 bg-slate-900/70 border-l-4 border-fuchsia-400 rounded-xl space-y-2">
            <div className="grid grid-cols-3 gap-2 font-mono text-[11px] pb-2 border-b border-white/10">
              <div>
                <span className="text-slate-500 block">I_max</span>
                <span className="text-cyan-300 font-bold">{(iMax * 100).toFixed(1)}%</span>
              </div>
              <div>
                <span className="text-slate-500 block">I_min</span>
                <span className={hasExtinctionInSweep ? 'text-rose-400 font-bold' : 'text-slate-200 font-bold'}>
                  {(iMin * 100).toFixed(1)}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">表观偏振度 P</span>
                <span className="text-amber-300 font-bold">{apparentP.toFixed(2)}</span>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{liveHint}</p>
          </div>
        </div>

        <div
          ref={containerRef}
          className="w-full lg:w-7/12 bg-[#04060d] border border-slate-800/90 rounded-2xl overflow-hidden shadow-2xl p-2 flex items-center justify-center"
        >
          <canvas ref={canvasRef} className="w-full block" />
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   主入口组件：偏振光学综合仿真实验室 3.0
============================================================================ */
export default function PolarizationOpticsLab() {
  const [isMounted, setIsMounted] = useState(false);
  const [activeTab, setActiveTab] = useState('synth2d');

  // 2D / 3D 共享物理参数
  const [mode, setMode] = useState('circular');
  const [Ex, setEx] = useState(1.0);
  const [Ey, setEy] = useState(1.0);
  const [phaseDiff, setPhaseDiff] = useState(90);
  const [noise, setNoise] = useState(0); // 0 = 完全偏振 (P=1), 1 = 自然光 (P=0)
  const [isRunning, setIsRunning] = useState(true);
  const [speed, setSpeed] = useState(1.0);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const presets = {
    linear: { label: '线偏振', Ex: 1.0, Ey: 1.0, phaseDiff: 0, noise: 0 },
    circularR: { label: '右旋圆偏振', Ex: 1.0, Ey: 1.0, phaseDiff: 90, noise: 0 },
    circularL: { label: '左旋圆偏振', Ex: 1.0, Ey: 1.0, phaseDiff: -90, noise: 0 },
    elliptical: { label: '斜椭圆偏振', Ex: 1.2, Ey: 0.7, phaseDiff: 45, noise: 0 },
    partial: { label: '部分偏振', Ex: 1.2, Ey: 0.6, phaseDiff: 25, noise: 0.45 },
    natural: { label: '自然光', Ex: 1.0, Ey: 1.0, phaseDiff: 0, noise: 1.0 }
  };

  const applyPreset = (key) => {
    const p = presets[key];
    setEx(p.Ex);
    setEy(p.Ey);
    setPhaseDiff(p.phaseDiff);
    setNoise(p.noise);
    setMode(key);
  };

  const polarization = analyzePolarizationState(Ex, Ey, phaseDiff, noise);
  const isSynthesis = activeTab === 'synth2d' || activeTab === 'synth3d';

  const tabs = [
    { id: 'synth2d', label: '2D 截面合成', sub: 'Lissajous · Stokes', activeClass: 'bg-cyan-400 text-slate-950 shadow-cyan-500/30' },
    { id: 'synth3d', label: '3D 空间波形', sub: 'Helix · 拖拽视角', activeClass: 'bg-purple-500 text-white shadow-purple-500/30' },
    { id: 'elliptical', label: '波片偏振制备', sub: 'λ/4 · λ/2 导轨', activeClass: 'bg-emerald-400 text-slate-950 shadow-emerald-500/30' },
    { id: 'inspector', label: '偏振态检验仪', sub: 'Mueller · 盲盒探案', activeClass: 'bg-fuchsia-500 text-white shadow-fuchsia-500/30' },
    { id: 'biref', label: '晶体双折射', sub: 'o光 / e光 · 正负晶体', activeClass: 'bg-amber-400 text-slate-950 shadow-amber-500/30' }
  ];

  if (!isMounted) {
    return (
      <div className="my-8 flex h-[520px] w-full max-w-6xl mx-auto items-center justify-center rounded-3xl border border-slate-800 bg-slate-950 font-mono text-sm text-cyan-400 animate-pulse">
        ⚡ 正在初始化偏振光学综合仿真实验室...
      </div>
    );
  }

  return (
    <div className="relative p-5 md:p-8 bg-[#03060f] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] border border-slate-800/90 text-slate-200 my-8 overflow-hidden max-w-6xl mx-auto font-sans">
      {/* 环境微光装饰 */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 bg-cyan-500/10 rounded-full blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 bg-fuchsia-600/10 rounded-full blur-[120px]" />

      {/* 顶部实验室抬头 */}
      <div className="relative z-10 text-center mb-6 pb-5 border-b border-white/10">
        <h2 className="text-2xl md:text-3xl font-black tracking-wide bg-clip-text text-transparent bg-gradient-to-r from-cyan-300 via-sky-200 to-purple-300">
          光的偏振综合光学实验室 3.0
        </h2>
        <p className="text-[11px] md:text-xs text-slate-400 font-mono mt-1.5 tracking-wider">
          POLARIZATION OPTICS LAB · 2D/3D SYNTHESIS · WAVEPLATES · STOKES–MUELLER · BIREFRINGENCE
        </p>
      </div>

      {/* 顶栏模块导航 */}
      <div className="flex justify-center mb-8 relative z-10">
        <div className="flex p-1.5 bg-slate-900/80 border border-white/10 rounded-2xl flex-wrap justify-center gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-200 flex flex-col items-center ${
                activeTab === tab.id
                  ? `${tab.activeClass} shadow-lg`
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`text-[9px] font-mono mt-0.5 ${activeTab === tab.id ? 'opacity-80' : 'text-slate-500'}`}>
                {tab.sub}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 主实验区 */}
      <div className="relative z-10">
        {isSynthesis && (
          <div className="flex flex-col lg:flex-row gap-8 items-start">
            {/* 左侧 2D/3D 共享物理控制台 */}
            <div className="w-full lg:w-5/12 space-y-5">
              <GlassCard className="p-5 space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-black text-white">偏振态合成控制台</h3>
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                      2D / 3D 实时联动
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {Object.entries(presets).map(([key, item]) => (
                      <button
                        key={key}
                        onClick={() => applyPreset(key)}
                        className={`py-1.5 px-2 text-[11px] font-bold rounded-lg border transition-all ${
                          mode === key
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow'
                            : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 pt-2 border-t border-white/10">
                  <Slider
                    label="X 轴分量振幅 (E_x)"
                    value={Ex}
                    onChange={(v) => {
                      setEx(v);
                      setMode('custom');
                    }}
                    min={0}
                    max={2}
                    step={0.1}
                    accent="rose"
                  />
                  <Slider
                    label="Y 轴分量振幅 (E_y)"
                    value={Ey}
                    onChange={(v) => {
                      setEy(v);
                      setMode('custom');
                    }}
                    min={0}
                    max={2}
                    step={0.1}
                    accent="emerald"
                  />
                  <Slider
                    label="正交相位差 (Δφ = φ_y − φ_x)"
                    value={phaseDiff}
                    onChange={(v) => {
                      setPhaseDiff(v);
                      setMode('custom');
                    }}
                    min={-180}
                    max={180}
                    step={5}
                    unit="°"
                    accent="cyan"
                  />
                  <Slider
                    label="偏振度 P = (I_max−I_min)/(I_max+I_min)"
                    value={Number((1 - noise).toFixed(2))}
                    onChange={(v) => {
                      setNoise(Number((1 - v).toFixed(2)));
                      setMode('custom');
                    }}
                    min={0}
                    max={1}
                    step={0.05}
                    accent="amber"
                  />
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center gap-3">
                  <button
                    onClick={() => setIsRunning((r) => !r)}
                    className={`px-4 py-2 text-xs font-bold font-mono rounded-xl border transition-colors ${
                      isRunning
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : 'bg-emerald-500 text-slate-950 border-emerald-400'
                    }`}
                  >
                    {isRunning ? '⏸ 暂停' : '▶ 播放'}
                  </button>
                  <div className="flex-1">
                    <Slider label="演示波速" value={speed} onChange={setSpeed} min={0.2} max={2.5} step={0.1} unit="x" />
                  </div>
                </div>
              </GlassCard>

              {/* 实时波形与斯托克斯诊断卡片 */}
              <div className="p-4 bg-slate-900/75 border-l-4 border-cyan-400 rounded-xl space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] text-cyan-400 font-mono font-bold uppercase tracking-wider">
                    波形诊断 · {polarization.handedness}
                  </span>
                  <span className="text-[11px] font-mono text-amber-300 font-bold">
                    P = {(polarization.dop * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="text-lg font-black text-white">{polarization.type}</div>
                <p className="text-xs text-slate-400 leading-relaxed">{polarization.desc}</p>
                <div className="pt-2 border-t border-white/10 font-mono text-[11px] text-slate-300 flex justify-between">
                  <span className="text-slate-500">归一化斯托克斯矢量 S:</span>
                  <span>
                    ({polarization.stokes.map((v) => v.toFixed(2)).join(', ')})
                  </span>
                </div>
              </div>
            </div>

            {/* 右侧 2D / 3D 视图切换区 */}
            <div className="w-full lg:w-7/12 flex items-center justify-center">
              {activeTab === 'synth2d' ? (
                <Canvas2DView Ex={Ex} Ey={Ey} phaseDiff={phaseDiff} noise={noise} isRunning={isRunning} speed={speed} />
              ) : (
                <Canvas3DView Ex={Ex} Ey={Ey} phaseDiff={phaseDiff} noise={noise} isRunning={isRunning} speed={speed} />
              )}
            </div>
          </div>
        )}

        {activeTab === 'elliptical' && <EllipticalPolarizationLab />}
        {activeTab === 'inspector' && <PolarizationInspector />}
        {activeTab === 'biref' && <BirefringenceSimulator />}
      </div>
    </div>
  );
}