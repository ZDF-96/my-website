'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  CircleDot,
  Disc,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Activity,
  Palette,
  Sun,
  Crosshair,
} from 'lucide-react';

/* ============================================================================
 * 菲涅耳衍射精密光学实验室 (Fresnel Diffraction & Babinet Optical Lab)
 * 物理内核：u = (r/a)² 变换 + 自适应复化辛普森积分 + 严格巴比涅原理 U_ob = 1 - U_ap
 * 渲染引擎：八分圆对称 LUT + 离屏缓冲画布 + 2D/1D 双向联动光学探针
 * ========================================================================== */

const PROFILE_POINTS = 480; // 1D 径向采样点（高精插值）
const CANVAS_2D_SIZE = 800; // 800x800 适配 400px Retina 2x 视网膜画质

// 高速高精度零阶第一类贝塞尔函数 J0(x) (Abramowitz & Stegun 9.4.1 / 9.4.3, 误差 < 1.6e-8)
function besselJ0(x) {
  const ax = Math.abs(x);
  if (ax <= 3.0) {
    const t = ax / 3.0;
    const t2 = t * t;
    return (
      1.0 +
      t2 *
        (-2.2499997 +
          t2 *
            (1.2656208 +
              t2 * (-0.3163866 + t2 * (0.0444479 + t2 * (-0.0039444 + t2 * 0.00021)))))
    );
  }
  const t = 3.0 / ax;
  const f0 =
    0.79788456 +
    t *
      (-0.00000077 +
        t *
          (-0.0055274 +
            t * (-0.00009512 + t * (0.00137237 + t * (-0.00072805 + t * 0.00014476)))));
  const theta0 =
    ax -
    0.78539816 +
    t *
      (-0.04166397 +
        t *
          (-0.00003954 +
            t * (0.00262573 + t * (-0.00054125 + t * (-0.00029333 + t * 0.00013558)))));
  return (f0 / Math.sqrt(ax)) * Math.cos(theta0);
}

// 连续物理可见光谱波长转 RGB (380nm - 780nm)
function wavelengthToRGB(wl) {
  let r = 0;
  let g = 0;
  let b = 0;
  if (wl >= 380 && wl < 440) {
    r = -(wl - 440) / (440 - 380);
    b = 1.0;
  } else if (wl >= 440 && wl < 490) {
    g = (wl - 440) / (490 - 440);
    b = 1.0;
  } else if (wl >= 490 && wl < 510) {
    g = 1.0;
    b = -(wl - 510) / (510 - 490);
  } else if (wl >= 510 && wl < 580) {
    r = (wl - 510) / (580 - 510);
    g = 1.0;
  } else if (wl >= 580 && wl < 645) {
    r = 1.0;
    g = -(wl - 645) / (645 - 580);
  } else if (wl >= 645 && wl <= 780) {
    r = 1.0;
  }

  let factor = 1.0;
  if (wl >= 380 && wl < 420) factor = 0.35 + (0.65 * (wl - 380)) / 40;
  else if (wl > 700 && wl <= 780) factor = 0.35 + (0.65 * (780 - wl)) / 80;

  return [
    Math.round(Math.pow(r * factor, 0.85) * 255),
    Math.round(Math.pow(g * factor, 0.85) * 255),
    Math.round(Math.pow(b * factor, 0.85) * 255),
  ];
}

// 科研伪彩色映射 (Inferno 5段平滑插值)
const INFERNO_STOPS = [
  [0.0, 4, 4, 12],
  [0.25, 66, 15, 117],
  [0.52, 182, 54, 121],
  [0.78, 251, 136, 97],
  [1.0, 252, 253, 191],
];

function infernoRGB(t) {
  const v = Math.max(0, Math.min(1, t));
  for (let i = 0; i < INFERNO_STOPS.length - 1; i++) {
    const [t0, r0, g0, b0] = INFERNO_STOPS[i];
    const [t1, r1, g1, b1] = INFERNO_STOPS[i + 1];
    if (v <= t1) {
      const f = (v - t0) / (t1 - t0);
      return [
        Math.round(r0 + (r1 - r0) * f),
        Math.round(g0 + (g1 - g0) * f),
        Math.round(b0 + (b1 - b0) * f),
      ];
    }
  }
  return [252, 253, 191];
}

const PRESETS = [
  {
    id: 'k1',
    label: '单半波带 k=1',
    sub: '中心 4I₀ 极亮',
    mode: 'aperture',
    wavelength: 532,
    radius: 0.73,
    distance: 1000,
    fov: 3.0,
  },
  {
    id: 'k2',
    label: '双半波带 k=2',
    sub: '中心相消暗斑',
    mode: 'aperture',
    wavelength: 532,
    radius: 1.03,
    distance: 1000,
    fov: 3.0,
  },
  {
    id: 'k3',
    label: '三半波带 k=3',
    sub: '亮心多环结构',
    mode: 'aperture',
    wavelength: 532,
    radius: 1.26,
    distance: 1000,
    fov: 3.0,
  },
  {
    id: 'poisson',
    label: '泊松亮斑',
    sub: '圆屏阴影亮心',
    mode: 'obstacle',
    wavelength: 633,
    radius: 1.1,
    distance: 700,
    fov: 2.8,
  },
  {
    id: 'near',
    label: '高菲涅耳近场',
    sub: 'k ≈ 6 锐利边缘',
    mode: 'aperture',
    wavelength: 488,
    radius: 1.71,
    distance: 1000,
    fov: 3.5,
  },
  {
    id: 'airy',
    label: '夫琅禾费远场',
    sub: '艾里斑极限',
    mode: 'aperture',
    wavelength: 550,
    radius: 0.25,
    distance: 2500,
    fov: 5.0,
  },
];

const FresnelDiffractionLab = () => {
  const [isMounted, setIsMounted] = useState(false);

  // 核心光学参数
  const [mode, setMode] = useState('aperture'); // 'aperture' | 'obstacle'
  const [wavelength, setWavelength] = useState(532); // nm (默认经典绿光激光)
  const [radius, setRadius] = useState(1.03); // mm (默认 k≈2 展示震撼的中心暗斑)
  const [distance, setDistance] = useState(1000); // mm
  const [fov, setFov] = useState(3.0); // 视场半径 R_max (mm)

  // 可视化与交互选项
  const [colorMap, setColorMap] = useState('spectral'); // 'spectral' | 'inferno'
  const [logScale, setLogScale] = useState(false);
  const [showShadowRing, setShowShadowRing] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [hoverRho, setHoverRho] = useState(null); // 2D 与 1D 联动探针半径 (mm)

  const canvas2DRef = useRef(null);
  const patternBufferRef = useRef(null); // 离屏像素缓存，鼠标悬停时不重算像素
  const canvas1DRef = useRef(null);
  const canvasZoneRef = useRef(null);
  const scanDirRef = useRef(1);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // 菲涅耳数 Nf = a² / (λz)
  const fresnelNumber = useMemo(() => {
    const lambdaMm = wavelength * 1e-6;
    return (radius * radius) / Math.max(lambdaMm * distance, 1e-9);
  }, [wavelength, radius, distance]);

  // 自动推进观测屏 z（在 1/z 空间等速步进，让半波带数 k 均匀节奏呼吸闪烁）
  useEffect(() => {
    if (!isScanning) return;
    let rafId;
    let lastTs = performance.now();

    const stepScan = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      setDistance((prevZ) => {
        const lambdaMm = wavelength * 1e-6;
        const currNf = (radius * radius) / (lambdaMm * prevZ);
        let nextNf = currNf + scanDirRef.current * 0.55 * dt;
        const minNf = Math.max(0.25, (radius * radius) / (lambdaMm * 3200));
        const maxNf = Math.min(7.5, (radius * radius) / (lambdaMm * 140));

        if (nextNf >= maxNf) {
          nextNf = maxNf;
          scanDirRef.current = -1;
        } else if (nextNf <= minNf) {
          nextNf = minNf;
          scanDirRef.current = 1;
        }
        const nextZ = (radius * radius) / (lambdaMm * nextNf);
        return Math.round(Math.max(100, Math.min(3500, nextZ)));
      });

      rafId = requestAnimationFrame(stepScan);
    };

    rafId = requestAnimationFrame(stepScan);
    return () => cancelAnimationFrame(rafId);
  }, [isScanning, wavelength, radius]);

  /* ==========================================================================
   * 高速精确菲涅耳-基尔霍夫复数积分内核 (u = r²/a² 代换 + 复化辛普森法则)
   * 返回真实的相对物理光强 I(ρ) / I₀，保留 4I₀ 聚焦峰值与 1.0I₀ 泊松亮斑真值
   * ======================================================================== */
  const { profile, maxI } = useMemo(() => {
    const Nf = fresnelNumber;
    const piNf = Math.PI * Nf;
    const maxBeta = 2 * Math.PI * Nf * (fov / Math.max(radius, 0.01));

    // 自适应偶数步数，确保高频震荡区绝对无混叠，同时保持极速计算
    const rawSteps = Math.ceil(Math.max(Nf * 16, maxBeta * 2.4, 80));
    const steps = Math.min(360, rawSteps + (rawSteps % 2)); // 强制偶数适配辛普森法则
    const du = 1.0 / steps;

    // 预计算 u 网格上的权重、相位与 sqrt(u)，大幅削减内层循环计算量
    const cosU = new Float64Array(steps + 1);
    const sinU = new Float64Array(steps + 1);
    const sqrtU = new Float64Array(steps + 1);
    const simpsonW = new Float64Array(steps + 1);

    for (let j = 0; j <= steps; j++) {
      const u = j * du;
      const phase = piNf * u;
      const w = j === 0 || j === steps ? 1 : j % 2 === 1 ? 4 : 2;
      simpsonW[j] = (w * du) / 3.0;
      cosU[j] = Math.cos(phase) * simpsonW[j];
      sinU[j] = Math.sin(phase) * simpsonW[j];
      sqrtU[j] = Math.sqrt(u);
    }

    const out = new Float32Array(PROFILE_POINTS);
    let peak = 0;

    for (let i = 0; i < PROFILE_POINTS; i++) {
      const rho = (i / (PROFILE_POINTS - 1)) * fov;
      const ratio = rho / radius;
      const beta = 2 * piNf * ratio;

      let reInt = 0;
      let imInt = 0;

      if (i === 0) {
        // 轴上解析精确解：U_ap(0) = 1 - exp(i π Nf)
        const apRe = 1 - Math.cos(piNf);
        const apIm = -Math.sin(piNf);
        const intensity =
          mode === 'aperture'
            ? apRe * apRe + apIm * apIm
            : (1 - apRe) * (1 - apRe) + apIm * apIm; // 恒等于 1.0 (泊松亮斑)
        out[0] = intensity;
        if (intensity > peak) peak = intensity;
        continue;
      }

      for (let j = 0; j <= steps; j++) {
        const j0 = besselJ0(beta * sqrtU[j]);
        reInt += cosU[j] * j0;
        imInt += sinU[j] * j0;
      }

      const rhoPhase = piNf * ratio * ratio;
      const cosR = Math.cos(rhoPhase);
      const sinR = Math.sin(rhoPhase);

      // U_ap(ρ) = -i π Nf exp(i π Nf (ρ/a)²) (reInt + i imInt)
      const apRe = piNf * (imInt * cosR + reInt * sinR);
      const apIm = piNf * (imInt * sinR - reInt * cosR);

      let intensity;
      if (mode === 'aperture') {
        intensity = apRe * apRe + apIm * apIm;
      } else {
        // 严格巴比涅原理：U_obstacle(ρ) = U_plane_wave(ρ) - U_aperture(ρ) = 1 - U_ap(ρ)
        const obRe = 1.0 - apRe;
        const obIm = -apIm;
        intensity = obRe * obRe + obIm * obIm;
      }

      out[i] = intensity;
      if (intensity > peak) peak = intensity;
    }

    return { profile: out, maxI: Math.max(peak, 1e-6) };
  }, [fresnelNumber, mode, radius, fov]);

  /* ==========================================================================
   * 1. 离屏 2D 衍射图样计算（八分圆对称 + 预计算 LUT，约 1.5ms 完成 800×800）
   * ======================================================================== */
  const render2DOverlay = useCallback(() => {
    const canvas = canvas2DRef.current;
    const buffer = patternBufferRef.current;
    if (!canvas || !buffer) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const half = size / 2;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(buffer, 0, 0);

    // 1. 几何孔径 / 几何影界虚线圆 (r = a)
    const rGeoPx = (radius / fov) * half;
    if (showShadowRing && rGeoPx < half * 0.98) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(half, half, rGeoPx, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.setLineDash([12, 10]);
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.setLineDash([]);

      // 影界文字标注
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.font = 'bold 20px ui-monospace, SFMono-Regular, monospace';
      const labelAngle = -Math.PI / 4;
      ctx.fillText(
        mode === 'aperture' ? `r = a (${radius.toFixed(2)}mm)` : `几何影界 a=${radius.toFixed(2)}mm`,
        half + (rGeoPx + 10) * Math.cos(labelAngle),
        half + (rGeoPx + 10) * Math.sin(labelAngle)
      );
      ctx.restore();
    }

    // 2. 右下角精密物理比例尺 (1.0 mm)
    const scaleBarMm = fov <= 2.0 ? 0.5 : 1.0;
    const scaleBarPx = (scaleBarMm / fov) * half;
    const barX2 = size - 28;
    const barX1 = barX2 - scaleBarPx;
    const barY = size - 28;
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(barX1, barY - 6);
    ctx.lineTo(barX1, barY);
    ctx.lineTo(barX2, barY);
    ctx.lineTo(barX2, barY - 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.font = 'bold 20px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${scaleBarMm.toFixed(1)} mm`, (barX1 + barX2) / 2, barY - 12);
    ctx.restore();

    // 3. 联动光学探针圆环
    if (hoverRho !== null && hoverRho <= fov) {
      const hrPx = (hoverRho / fov) * half;
      ctx.save();
      ctx.beginPath();
      ctx.arc(half, half, hrPx, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // 中心细十字准星
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(half - 16, half);
      ctx.lineTo(half + 16, half);
      ctx.moveTo(half, half - 16);
      ctx.lineTo(half, half + 16);
      ctx.stroke();
      ctx.restore();
    }
  }, [radius, fov, showShadowRing, mode, hoverRho]);

  useEffect(() => {
    if (!isMounted) return;
    if (!patternBufferRef.current) {
      const off = document.createElement('canvas');
      off.width = CANVAS_2D_SIZE;
      off.height = CANVAS_2D_SIZE;
      patternBufferRef.current = off;
    }

    const off = patternBufferRef.current;
    const ctx = off.getContext('2d');
    const size = CANVAS_2D_SIZE;
    const half = size / 2;
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    // 曝光参考峰值：圆孔模式自动曝光适应 4I₀ 或艾里斑；圆屏模式锁定 1.35 I₀ 保持自然背景与高亮泊松亮斑
    const exposureRef = mode === 'aperture' ? maxI : Math.max(1.35, maxI * 0.92);
    const [baseR, baseG, baseB] = wavelengthToRGB(wavelength);

    // 预构建 1024 级径向 RGB 查找表
    const LUT_N = 1024;
    const lutR = new Uint8ClampedArray(LUT_N);
    const lutG = new Uint8ClampedArray(LUT_N);
    const lutB = new Uint8ClampedArray(LUT_N);

    for (let k = 0; k < LUT_N; k++) {
      const fIdx = (k / (LUT_N - 1)) * (PROFILE_POINTS - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(i0 + 1, PROFILE_POINTS - 1);
      const w = fIdx - i0;
      const rawI = profile[i0] * (1 - w) + profile[i1] * w;

      const norm = Math.min(1.0, rawI / exposureRef);
      const mapped = logScale
        ? Math.log1p(norm * 18) / Math.log1p(18)
        : Math.pow(norm, 0.78);

      if (colorMap === 'inferno') {
        const [cr, cg, cb] = infernoRGB(mapped);
        lutR[k] = cr;
        lutG[k] = cg;
        lutB[k] = cb;
      } else {
        // 真实光谱色 + 高光中心轻微泛白模拟真实激光过曝质感
        const whiteCore = Math.pow(mapped, 4.2) * 110;
        lutR[k] = Math.min(255, baseR * mapped + whiteCore);
        lutG[k] = Math.min(255, baseG * mapped + whiteCore);
        lutB[k] = Math.min(255, baseB * mapped + whiteCore);
      }
    }

    // 预设黑色圆形外框底色 (Alpha = 255)
    for (let i = 3; i < data.length; i += 4) {
      data[i] = 255;
    }

    const invHalf = (LUT_N - 1) / half;
    const maxR2 = half * half;

    // 仅遍历 1/8 扇区，镜像填充 8 个对称像素
    const setPx = (px, py, r, g, b) => {
      if (px < 0 || px >= size || py < 0 || py >= size) return;
      const idx = (py * size + px) << 2;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
    };

    for (let dy = 0; dy < half; dy++) {
      const dy2 = dy * dy;
      for (let dx = 0; dx <= dy; dx++) {
        const d2 = dx * dx + dy2;
        if (d2 > maxR2) break;
        const lutIdx = Math.min(LUT_N - 1, Math.round(Math.sqrt(d2) * invHalf));
        const r = lutR[lutIdx];
        const g = lutG[lutIdx];
        const b = lutB[lutIdx];

        setPx(half + dx, half + dy, r, g, b);
        setPx(half - dx, half + dy, r, g, b);
        setPx(half + dx, half - dy, r, g, b);
        setPx(half - dx, half - dy, r, g, b);
        if (dx !== dy) {
          setPx(half + dy, half + dx, r, g, b);
          setPx(half - dy, half + dx, r, g, b);
          setPx(half + dy, half - dx, r, g, b);
          setPx(half - dy, half - dx, r, g, b);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    render2DOverlay();
  }, [isMounted, profile, maxI, wavelength, mode, colorMap, logScale, render2DOverlay]);

  // 悬停或开关影界时仅重绘矢量叠加层（零像素重算）
  useEffect(() => {
    if (isMounted) render2DOverlay();
  }, [isMounted, render2DOverlay]);

  /* ==========================================================================
   * 2. 1D 径向相对光强曲线 I(ρ) / I₀ (高分屏 DPR 锐利绘制)
   * ======================================================================== */
  useEffect(() => {
    if (!isMounted) return;
    const canvas = canvas1DRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(300, rect.width || 440);
    const ch = Math.max(150, rect.height || 176);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#050b16';
    ctx.fillRect(0, 0, cw, ch);

    const padL = 42;
    const padR = 14;
    const padT = 18;
    const padB = 26;
    const pw = cw - padL - padR;
    const ph = ch - padT - padB;

    const plotMaxY =
      mode === 'aperture'
        ? Math.max(1.2, maxI * 1.12)
        : Math.max(1.6, maxI * 1.15);

    const toX = (rho) => padL + (rho / fov) * pw;
    const toY = (val) => {
      if (logScale) {
        const n = Math.log1p((val / plotMaxY) * 18) / Math.log1p(18);
        return padT + ph * (1 - n);
      }
      return padT + ph * (1 - val / plotMaxY);
    };

    // 网格线
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const gx = padL + (pw * i) / 5;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + ph);
      ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const gy = padT + (ph * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + pw, gy);
      ctx.stroke();
    }

    // I = 1.0 I₀ 入射平面波基准参考线
    if (1.0 <= plotMaxY) {
      const yI0 = toY(1.0);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.beginPath();
      ctx.moveTo(padL, yI0);
      ctx.lineTo(padL + pw, yI0);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9.5px ui-monospace, monospace';
      ctx.fillText('1.0 I₀', 4, yI0 + 3);
      ctx.restore();
    }

    // 几何边界竖线 r = a
    if (radius <= fov) {
      const rx = toX(radius);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx, padT);
      ctx.lineTo(rx, padT + ph);
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillText(`a=${radius.toFixed(2)}`, Math.min(rx + 4, padL + pw - 50), padT + 11);
      ctx.restore();
    }

    // 坐标轴与刻度
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px ui-monospace, monospace';
    ctx.fillText(`${plotMaxY.toFixed(1)}`, 6, padT + 6);
    ctx.fillText('0', 22, padT + ph + 3);
    for (let i = 0; i <= 4; i++) {
      const rhoTick = (fov * i) / 4;
      ctx.fillText(`${rhoTick.toFixed(1)}`, toX(rhoTick) - 8, padT + ph + 15);
    }
    ctx.fillText('ρ(mm)', padL + pw - 32, padT + ph + 15);

    // 曲线主色与渐变填充（随真实光谱色同步）
    const [sr, sg, sb] = colorMap === 'inferno' ? [251, 136, 97] : wavelengthToRGB(wavelength);
    const strokeCol = `rgb(${Math.max(sr, 70)}, ${Math.max(sg, 90)}, ${Math.max(sb, 110)})`;

    const fillGrad = ctx.createLinearGradient(0, padT, 0, padT + ph);
    fillGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.42)`);
    fillGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0.02)`);

    ctx.beginPath();
    ctx.moveTo(padL, padT + ph);
    for (let i = 0; i < PROFILE_POINTS; i++) {
      const rho = (i / (PROFILE_POINTS - 1)) * fov;
      ctx.lineTo(toX(rho), toY(profile[i]));
    }
    ctx.lineTo(padL + pw, padT + ph);
    ctx.closePath();
    ctx.fillStyle = fillGrad;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < PROFILE_POINTS; i++) {
      const rho = (i / (PROFILE_POINTS - 1)) * fov;
      const px = toX(rho);
      const py = toY(profile[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 悬停同步探针垂线与亮点
    if (hoverRho !== null && hoverRho <= fov) {
      const fIdx = (hoverRho / fov) * (PROFILE_POINTS - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(i0 + 1, PROFILE_POINTS - 1);
      const val = profile[i0] * (1 - (fIdx - i0)) + profile[i1] * (fIdx - i0);
      const hx = toX(hoverRho);
      const hy = toY(val);

      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, padT + ph);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }, [isMounted, profile, maxI, wavelength, mode, radius, fov, logScale, colorMap, hoverRho]);

  /* ==========================================================================
   * 3. 菲涅耳半波带波阵面 + 轴上复振幅相量圆 (教科书级原理可视化)
   * ======================================================================== */
  useEffect(() => {
    if (!isMounted) return;
    const canvas = canvasZoneRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(280, rect.width || 360);
    const h = 152;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#050b16';
    ctx.fillRect(0, 0, w, h);

    // --- 左半区：菲涅耳半波带同心圆 ---
    const zcx = w * 0.26;
    const zcy = h * 0.56;
    const maxR = Math.min(w * 0.2, 48);
    const [sr, sg, sb] = wavelengthToRGB(wavelength);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('波阵面半波带划分', zcx, 16);

    const Nf = fresnelNumber;
    const maxZonesDraw = Math.min(Math.ceil(Nf) + 3, 18);

    if (mode === 'aperture') {
      // 从外向内绘制暴露在圆孔内的半波带
      const apertureR = maxR;
      ctx.save();
      ctx.beginPath();
      ctx.arc(zcx, zcy, apertureR, 0, Math.PI * 2);
      ctx.clip();

      const totalVisible = Math.min(Math.ceil(Nf), 24);
      for (let m = totalVisible; m >= 1; m--) {
        const rm = apertureR * Math.sqrt(Math.min(m, Nf) / Math.max(Nf, 0.01));
        ctx.beginPath();
        ctx.arc(zcx, zcy, rm, 0, Math.PI * 2);
        const isOdd = m % 2 === 1;
        ctx.fillStyle = isOdd
          ? `rgba(${sr}, ${sg}, ${sb}, 0.65)`
          : 'rgba(15, 23, 42, 0.92)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(zcx, zcy, apertureR, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // 圆屏模式：外部半波带开放，内部半径 r=a 被黑色不透明圆屏遮挡
      const outerScaleR = maxR;
      const diskR = maxR * 0.58;
      const maxNfDisplay = Math.max(Nf * 2.8, 3);

      for (let m = maxZonesDraw + 5; m >= 1; m--) {
        const rm = outerScaleR * Math.sqrt(m / maxNfDisplay);
        if (rm > outerScaleR) continue;
        ctx.beginPath();
        ctx.arc(zcx, zcy, rm, 0, Math.PI * 2);
        ctx.fillStyle =
          m % 2 === 1 ? `rgba(${sr}, ${sg}, ${sb}, 0.5)` : 'rgba(15, 23, 42, 0.92)';
        ctx.fill();
      }
      // 中心遮挡圆屏
      ctx.beginPath();
      ctx.arc(zcx, zcy, diskR, 0, Math.PI * 2);
      ctx.fillStyle = '#020617';
      ctx.fill();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#c084fc';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.fillText('不透明屏', zcx, zcy + 3);
    }

    // 中间分割线
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.5)';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 10);
    ctx.lineTo(w * 0.5, h - 10);
    ctx.stroke();

    // --- 右半区：轴上复振幅相量圆 (U_ap + U_ob = 1) ---
    const pcx = w * 0.74;
    const pcy = h * 0.58;
    const pRad = 36; // 单位圆半径 = 1.0 (对应自由平面波振幅 1)
    const originX = pcx - pRad; // 复平面原点 O(0,0) 在圆最左侧
    const originY = pcy;

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('轴上复振幅相量图 (U_孔 + U_屏 = 1)', w * 0.75, 16);

    // 参考相量圆
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pcx, pcy, pRad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 自由平面波矢量 U0 = 1 (从左端 O 指向圆心 C)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(pcx, pcy);
    ctx.stroke();

    // 当前圆孔振幅终点：U_ap(0) = 1 - exp(i π Nf)
    const phi = Math.PI * Nf;
    const tipX = pcx - pRad * Math.cos(phi);
    const tipY = pcy + pRad * Math.sin(phi);

    // 沿圆弧描绘累积相位轨迹
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const arcEnd = Math.min(phi, Math.PI * 2);
    ctx.arc(pcx, pcy, pRad, Math.PI, Math.PI - arcEnd, true);
    ctx.stroke();

    // 绘制当前激活模式的主矢量
    if (mode === 'aperture') {
      // U_ap: O -> tip (长度 2|sin(πNf/2)|，最大 2 => I = 4 I₀)
      drawMiniArrow(ctx, originX, originY, tipX, tipY, '#22d3ee');
      // 淡色显示互补矢量 U_ob
      drawMiniArrow(ctx, tipX, tipY, pcx, pcy, 'rgba(192, 132, 252, 0.35)');
    } else {
      // 淡色显示被截断的 U_ap
      drawMiniArrow(ctx, originX, originY, tipX, tipY, 'rgba(34, 211, 238, 0.3)');
      // U_ob: tip -> center (长度恒为圆半径 1.0 => 泊松亮斑恒为 1.0 I₀!)
      drawMiniArrow(ctx, tipX, tipY, pcx, pcy, '#c084fc');
    }

    // 原点与中心标记
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px monospace';
    ctx.fillText('O', originX - 8, originY + 3);
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(pcx, pcy, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('1', pcx + 7, pcy + 3);

    const onAxisAmp = mode === 'aperture' ? 2 * Math.abs(Math.sin(phi / 2)) : 1.0;
    ctx.fillStyle = mode === 'aperture' ? '#22d3ee' : '#c084fc';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(
      `|U(0)| = ${onAxisAmp.toFixed(2)}  ⇒  I(0) = ${(onAxisAmp * onAxisAmp).toFixed(2)} I₀`,
      w * 0.75,
      h - 10
    );
  }, [isMounted, fresnelNumber, mode, wavelength]);

  const drawMiniArrow = (ctx, x1, y1, x2, y2, color) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 2) return;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 6 * Math.cos(ang - 0.5), y2 - 6 * Math.sin(ang - 0.5));
    ctx.lineTo(x2 - 6 * Math.cos(ang + 0.5), y2 - 6 * Math.sin(ang + 0.5));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // 鼠标探针事件处理（2D 图样 & 1D 曲线双向联动）
  const handle2DMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const rRatio = Math.hypot(nx, ny) * 2;
    if (rRatio <= 1.0) setHoverRho(rRatio * fov);
    else setHoverRho(null);
  };

  const handle1DMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const padL = 42;
    const padR = 14;
    const relX = (e.clientX - rect.left - padL) / Math.max(1, rect.width - padL - padR);
    if (relX >= 0 && relX <= 1) setHoverRho(relX * fov);
    else setHoverRho(null);
  };

  // 获取探针处实时光强读数
  const probeIntensity = useMemo(() => {
    if (hoverRho === null || hoverRho > fov) return null;
    const fIdx = (hoverRho / fov) * (PROFILE_POINTS - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(i0 + 1, PROFILE_POINTS - 1);
    return profile[i0] * (1 - (fIdx - i0)) + profile[i1] * (fIdx - i0);
  }, [hoverRho, fov, profile]);

  const applyPreset = (p) => {
    setIsScanning(false);
    setMode(p.mode);
    setWavelength(p.wavelength);
    setRadius(p.radius);
    setDistance(p.distance);
    setFov(p.fov);
    setLogScale(p.id === 'airy');
  };

  const onAxisI =
    mode === 'aperture'
      ? 4 * Math.pow(Math.sin((Math.PI * fresnelNumber) / 2), 2)
      : 1.0;

  const regimeLabel =
    fresnelNumber < 0.25
      ? '夫琅禾费远场 (艾里斑)'
      : fresnelNumber < 1.2
        ? '菲涅耳—夫琅禾费过渡区'
        : '菲涅耳近场衍射区';

  const [swatchR, swatchG, swatchB] = wavelengthToRGB(wavelength);

  if (!isMounted) {
    return (
      <div className="my-10 flex h-[540px] w-full items-center justify-center rounded-3xl border border-slate-800 bg-[#050b16] font-mono text-sm text-cyan-400 animate-pulse">
        正在初始化菲涅耳复数衍射光学引擎...
      </div>
    );
  }

  return (
    <div className="relative my-10 w-full max-w-6xl mx-auto overflow-hidden rounded-3xl border border-slate-800/90 bg-[#050b16] font-sans text-slate-200 shadow-[0_24px_80px_rgba(2,8,23,0.7)]">
      {/* 顶部标题栏与教学预设 */}
      <div className="border-b border-slate-800/90 bg-[#081224] px-5 py-4 md:px-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 shadow-lg"
              style={{
                background: `radial-gradient(circle, rgba(${swatchR},${swatchG},${swatchB},0.35), rgba(8,18,36,0.9))`,
              }}
            >
              <Sparkles size={21} style={{ color: `rgb(${swatchR},${swatchG},${swatchB})` }} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg md:text-xl font-bold tracking-wide text-white">
                  菲涅耳衍射精密光学实验室
                </h3>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                  FRESNEL · BABINET LAB
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                精确基尔霍夫复数积分 · 实时半波带相量演化 · 2D/1D 同步光学探针
              </p>
            </div>
          </div>

          {/* 孔 / 屏 核心切换 */}
          <div className="flex rounded-xl border border-slate-700/80 bg-[#040914] p-1">
            <button
              onClick={() => setMode('aperture')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                mode === 'aperture'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_16px_rgba(34,211,238,0.18)]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <CircleDot size={14} /> 圆孔衍射
            </button>
            <button
              onClick={() => setMode('obstacle')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                mode === 'obstacle'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-[0_0_16px_rgba(168,85,247,0.18)]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Disc size={14} /> 圆屏衍射 (泊松亮斑)
            </button>
          </div>
        </div>

        {/* 一键经典物理情景预设 */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p)}
              className="flex flex-col items-start rounded-xl border border-slate-800 bg-[#050c18] px-3 py-1.5 text-left transition-all hover:border-cyan-500/40 hover:bg-cyan-500/10"
            >
              <span className="text-xs font-semibold text-slate-200">{p.label}</span>
              <span className="text-[10px] text-slate-500">{p.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 主体两栏布局 */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* 左侧：光学控制台 + 半波带相量原理图 */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-[#060e1c] p-5 md:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* 1. 入射波长 λ + 连续光谱预览条 */}
            <div className="rounded-2xl border border-slate-800/80 bg-[#040914]/80 p-4 space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
                    <span
                      className="inline-block h-3 w-3 rounded-full shadow-sm"
                      style={{
                        backgroundColor: `rgb(${swatchR},${swatchG},${swatchB})`,
                        boxShadow: `0 0 10px rgb(${swatchR},${swatchG},${swatchB})`,
                      }}
                    />
                    入射单色光波长 λ
                  </span>
                  <div className="flex items-center gap-1 rounded-md border border-slate-700 bg-black/50 px-2 py-0.5">
                    <input
                      type="number"
                      min={380}
                      max={780}
                      value={wavelength}
                      onChange={(e) =>
                        setWavelength(Math.max(380, Math.min(780, Number(e.target.value) || 532)))
                      }
                      className="w-12 bg-transparent text-right font-mono text-xs text-cyan-300 focus:outline-none"
                    />
                    <span className="font-mono text-[10px] text-slate-500">nm</span>
                  </div>
                </div>
                <div
                  className="relative flex h-3 items-center rounded-full px-0.5"
                  style={{
                    background:
                      'linear-gradient(to right, #6b21a8, #2563eb, #06b6d4, #22c55e, #eab308, #f97316, #dc2626)',
                  }}
                >
                  <input
                    type="range"
                    min={380}
                    max={780}
                    step={1}
                    value={wavelength}
                    onChange={(e) => setWavelength(Number(e.target.value))}
                    className="h-3 w-full cursor-pointer appearance-none bg-transparent accent-white"
                  />
                </div>
              </div>

              {/* 2. 圆孔 / 圆屏半径 a */}
              <OpticalSlider
                label={mode === 'aperture' ? '圆孔半径 a' : '圆屏半径 a'}
                value={radius}
                min={0.1}
                max={2.6}
                step={0.01}
                unit="mm"
                onChange={(v) => setRadius(v)}
              />

              {/* 3. 观测距离 z + 自动扫描推进按钮 */}
              <div>
                <OpticalSlider
                  label="接收屏观测距离 z"
                  value={distance}
                  min={100}
                  max={3500}
                  step={10}
                  unit="mm"
                  onChange={(v) => {
                    setIsScanning(false);
                    setDistance(v);
                  }}
                />
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    onClick={() => setIsScanning((s) => !s)}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-semibold transition-all ${
                      isScanning
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                    }`}
                  >
                    {isScanning ? <Pause size={13} /> : <Play size={13} />}
                    {isScanning ? '暂停接收屏扫描' : '自动推进接收屏 z (观察中心明暗交替)'}
                  </button>
                  <button
                    onClick={() => applyPreset(PRESETS[1])}
                    className="rounded-lg border border-slate-700 bg-slate-900/70 p-1.5 text-slate-400 hover:text-white"
                    title="重置默认参数"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>

              {/* 4. 视场半径 R_max */}
              <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
                <span className="text-xs text-slate-400">观测视场半径 R_max</span>
                <div className="flex gap-1 rounded-lg border border-slate-800 bg-black/50 p-0.5 font-mono text-[11px]">
                  {[2.0, 3.0, 4.0, 5.0].map((v) => (
                    <button
                      key={v}
                      onClick={() => setFov(v)}
                      className={`rounded px-2 py-0.5 transition-colors ${
                        fov === v
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {v}mm
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 菲涅耳半波带 & 轴上复振幅相量图 */}
            <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#050b16]">
              <canvas ref={canvasZoneRef} className="block h-[152px] w-full" />
            </div>
          </div>

          {/* 物理诊断日志 */}
          <div className="rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-950/25 to-slate-950/80 p-4 text-xs leading-relaxed text-slate-300">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px]">
              <span className="font-semibold text-cyan-400">OPTICAL DIAGNOSTICS · 物理解读</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                {regimeLabel}
              </span>
            </div>
            {mode === 'aperture' ? (
              <p>
                当前圆孔暴露出{' '}
                <span className="font-mono font-bold text-cyan-300">
                  k = {fresnelNumber.toFixed(2)}
                </span>{' '}
                个菲涅耳半波带。轴上光强理论值{' '}
                <span className="font-mono font-bold text-emerald-300">
                  I(0) = 4I₀·sin²(πk/2) = {onAxisI.toFixed(2)} I₀
                </span>
                。
                {fresnelNumber < 0.3
                  ? '已进入夫琅禾费远场，衍射图样退化为经典的中央艾里亮斑。'
                  : Math.abs(fresnelNumber - Math.round(fresnelNumber)) < 0.2
                    ? Math.round(fresnelNumber) % 2 === 1
                      ? '奇数半波带相长叠加，中心亮斑强度最高可达入射光的 4 倍！'
                      : '偶数半波带两两完全相消，孔中心呈现极暗黑心。'
                    : '处于明暗过渡态，可点击上方“自动推进接收屏 z”观察中心明暗周期性呼吸。'}
              </p>
            ) : (
              <p>
                不透明圆屏恰好遮蔽了前{' '}
                <span className="font-mono font-bold text-purple-300">
                  k = {fresnelNumber.toFixed(2)}
                </span>{' '}
                个半波带。由巴比涅原理{' '}
                <span className="font-mono text-slate-200">U_屏 = 1 − U_孔</span>
                ，绕过圆屏边缘的所有次波在几何阴影正中心同相叠加，恒定形成光强等于无遮挡入射光（
                <span className="font-mono font-bold text-purple-300">1.00 I₀</span>
                ）的<strong className="text-white">泊松亮斑（Arago Spot）</strong>。
              </p>
            )}
          </div>
        </div>

        {/* 右侧：2D 高清衍射场 + 1D 相对光强包络 */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4 bg-[#040812] p-5 md:p-6">
          {/* 显示选项工具栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setColorMap((c) => (c === 'spectral' ? 'inferno' : 'spectral'))}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#081224] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-cyan-500/40"
              >
                <Palette size={13} className="text-cyan-400" />
                {colorMap === 'spectral' ? '真实光谱色' : '科研伪彩色'}
              </button>
              <button
                onClick={() => setLogScale((l) => !l)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  logScale
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700/80 bg-[#081224] text-slate-300 hover:border-slate-600'
                }`}
              >
                <Sun size={13} />
                {logScale ? '对数增强 (Log)' : '线性光强'}
              </button>
              <button
                onClick={() => setShowShadowRing((s) => !s)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  showShadowRing
                    ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300'
                    : 'border-slate-800 bg-transparent text-slate-500'
                }`}
              >
                {showShadowRing ? <Eye size={13} /> : <EyeOff size={13} />}
                几何影界 (r=a)
              </button>
            </div>

            {/* 探针实时坐标与光强读数 */}
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#081224] px-3 py-1.5 font-mono text-[11px]">
              <Crosshair size={12} className="text-cyan-400" />
              {hoverRho !== null && probeIntensity !== null ? (
                <span className="text-cyan-300">
                  ρ = {hoverRho.toFixed(2)} mm · I = {probeIntensity.toFixed(2)} I₀
                </span>
              ) : (
                <span className="text-slate-500">悬停画布以探测光强 I(ρ)</span>
              )}
            </div>
          </div>

          {/* 2D 衍射光场画布 */}
          <div className="flex justify-center">
            <div className="relative w-full max-w-[390px] rounded-2xl border border-slate-700/80 bg-black p-2 shadow-[0_0_50px_rgba(0,0,0,0.9)]">
              <canvas
                ref={canvas2DRef}
                width={CANVAS_2D_SIZE}
                height={CANVAS_2D_SIZE}
                onMouseMove={handle2DMouseMove}
                onMouseLeave={() => setHoverRho(null)}
                className="block aspect-square w-full cursor-crosshair rounded-xl"
              />
              <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/70 px-2.5 py-1 font-mono text-[10px] text-slate-200 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                2D 衍射光场 · 800×800
              </div>
            </div>
          </div>

          {/* 1D 径向光强包络曲线 */}
          <div className="rounded-2xl border border-slate-800/90 bg-[#050b16] p-3">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-cyan-400">
                <Activity size={13} /> 径向相对光强分布 I(ρ) / I₀
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                峰值 {maxI.toFixed(2)} I₀ · 视场 [0, {fov.toFixed(1)} mm]
              </span>
            </div>
            <canvas
              ref={canvas1DRef}
              onMouseMove={handle1DMouseMove}
              onMouseLeave={() => setHoverRho(null)}
              className="block h-[168px] w-full cursor-crosshair rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* 底部四项关键光学遥测带 */}
      <div className="grid grid-cols-2 border-t border-slate-800/90 bg-[#081224] md:grid-cols-4">
        <MetricCell label="菲涅耳数 N_F = a²/(λz)" value={fresnelNumber.toFixed(3)} accent="text-cyan-300" />
        <MetricCell label="中心轴上相对光强 I(0)" value={`${onAxisI.toFixed(3)} I₀`} accent="text-emerald-300" />
        <MetricCell
          label="孔径 / 影界半径 a"
          value={`${radius.toFixed(2)} mm`}
          accent="text-slate-100"
        />
        <MetricCell
          label={mode === 'aperture' ? '艾里斑一级暗环 (远场参考)' : '巴比涅互补关系'}
          value={
            mode === 'aperture'
              ? `${((1.22 * wavelength * 1e-6 * distance) / radius).toFixed(2)} mm`
              : 'U_屏(ρ) = 1 − U_孔(ρ)'
          }
          accent="text-purple-300"
        />
      </div>
    </div>
  );
};

/* ============================================================================
 * 辅助子组件
 * ========================================================================== */
function OpticalSlider({ label, value, min, max, step, unit, onChange }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <SlidersHorizontal size={11} className="text-slate-500" />
          {label}
        </span>
        <div className="flex items-center gap-1 rounded-md border border-slate-700 bg-black/50 px-2 py-0.5">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => {
              const num = parseFloat(e.target.value);
              if (!Number.isNaN(num)) onChange(Math.max(min, Math.min(max, num)));
            }}
            className="w-14 bg-transparent text-right font-mono text-xs text-cyan-300 focus:outline-none"
          />
          <span className="font-mono text-[10px] text-slate-500">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-cyan-400"
      />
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

export default FresnelDiffractionLab;