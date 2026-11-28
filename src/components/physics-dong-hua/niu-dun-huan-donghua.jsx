 'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';

/* ============================================================================
1. 底层物理常数与高精度 CIE 1931 光谱-sRGB 映射引擎
============================================================================ */
const FOV_RADIUS_M = 3.8e-3; // 固定显微镜观察视场半径：±3.8 mm (直径 7.6 mm)

// Wyman-Sloan-Shirley (2013) 分段高斯拟合 CIE 1931 标准色匹配函数
const asymGaussian = (x, mu, s1, s2) => {
  const t = (x - mu) / (x < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
};

const cie1931XYZ = (wl) => ({
  x:
    1.056 * asymGaussian(wl, 599.8, 37.9, 31.0) +
    0.362 * asymGaussian(wl, 442.0, 16.0, 26.7) -
    0.065 * asymGaussian(wl, 501.1, 20.4, 26.2),
  y:
    0.821 * asymGaussian(wl, 568.8, 46.9, 40.5) +
    0.286 * asymGaussian(wl, 530.9, 16.3, 31.1),
  z:
    1.217 * asymGaussian(wl, 437.0, 11.8, 36.0) +
    0.681 * asymGaussian(wl, 459.0, 26.0, 13.8),
});

const linearToSrgbByte = (c) => {
  const clamped = Math.max(0, Math.min(1, c));
  const encoded =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(encoded * 255);
};

// 单色光可视色彩映射（用于单色条纹与 UI 主题色）
const wavelengthToRgb = (wl) => {
  let r = 0;
  let g = 0;
  let b = 0;
  if (wl >= 380 && wl < 440) {
    r = -(wl - 440) / 60;
    b = 1;
  } else if (wl >= 440 && wl < 490) {
    g = (wl - 440) / 50;
    b = 1;
  } else if (wl >= 490 && wl < 510) {
    g = 1;
    b = -(wl - 510) / 20;
  } else if (wl >= 510 && wl < 580) {
    r = (wl - 510) / 70;
    g = 1;
  } else if (wl >= 580 && wl < 645) {
    r = 1;
    g = -(wl - 645) / 65;
  } else if (wl >= 645 && wl <= 780) {
    r = 1;
  }

  let factor = 1.0;
  if (wl >= 380 && wl < 420) factor = 0.35 + (0.65 * (wl - 380)) / 40;
  else if (wl > 700 && wl <= 780) factor = 0.35 + (0.65 * (780 - wl)) / 80;

  const gamma = 0.82;
  return {
    r: Math.round(255 * Math.pow(Math.max(0, r * factor), gamma)),
    g: Math.round(255 * Math.pow(Math.max(0, g * factor), gamma)),
    b: Math.round(255 * Math.pow(Math.max(0, b * factor), gamma)),
  };
};

// 预计算 41 通道白光光谱（380~700 nm，步长 8 nm，归一化至 D65 白点）
const WHITE_SPECTRUM = (() => {
  const bands = [];
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (let wl = 380; wl <= 700; wl += 8) {
    const xyz = cie1931XYZ(wl);
    bands.push({ invWl: 1 / (wl * 1e-9), x: xyz.x, y: xyz.y, z: xyz.z });
    sumX += xyz.x;
    sumY += xyz.y;
    sumZ += xyz.z;
  }
  const sx = 0.95047 / sumX;
  const sy = 1.0 / sumY;
  const sz = 1.08883 / sumZ;
  return bands.map((b) => ({
    invWl: b.invWl,
    x: b.x * sx,
    y: b.y * sy,
    z: b.z * sz,
  }));
})();

/* ============================================================================
2. 三层介质菲涅耳系数与精确艾里 (Airy) 薄膜干涉引擎
============================================================================ */
const analyzeTriLayerOptics = (n1, n2, n3, obsMode) => {
  const r1 = (n1 - n2) / (n1 + n2); // 界面① (n1 -> n2) 正入射振幅反射系数
  const r2 = (n2 - n3) / (n2 + n3); // 界面② (n2 -> n3) 正入射振幅反射系数
  const prod = r1 * r2;
  const absR1 = Math.abs(r1);
  const absR2 = Math.abs(r2);
  const absProd = absR1 * absR2;

  const rMin = Math.pow((absR1 - absR2) / (1 - absProd), 2);
  const rMax = Math.pow((absR1 + absR2) / (1 + absProd), 2);
  const tMax = 1 - rMin;
  const tMin = 1 - rMax;

  const hasInterference = absProd >= 1e-6;
  const matchTop = Math.abs(n1 - n2) < 1e-4;
  const matchBottom = Math.abs(n2 - n3) < 1e-4;

  // 各反射界面的半波损失严格由折射率大小决定（光疏 -> 光密 产生 +π）
  const reflTopHalfWave = n1 < n2 - 1e-4; // 反射光①：n1 -> n2
  const reflBottomHalfWave = n2 < n3 - 1e-4; // 反射光②：n2 -> n3
  const transInternalTopHalfWave = n2 < n1 - 1e-4; // 透射二次反射在顶面：n2 -> n1
  const transInternalBottomHalfWave = n2 < n3 - 1e-4; // 透射二次反射在底面：n2 -> n3

  // 净附加半波损失（自动由 r1*r2 符号决定，绝不硬编码）
  const hasReflNetHalfWave = hasInterference && prod < 0;
  const hasTransNetHalfWave = hasInterference && prod > 0;
  const hasNetHalfWave =
    obsMode === 'reflection' ? hasReflNetHalfWave : hasTransNetHalfWave;

  // 真实物理条纹可见度 V = (I_max - I_min) / (I_max + I_min)
  const reflVisibility = rMax + rMin > 1e-10 ? (rMax - rMin) / (rMax + rMin) : 0;
  const transVisibility = tMax + tMin > 1e-10 ? (tMax - tMin) / (tMax + tMin) : 0;
  const realVisibility = obsMode === 'reflection' ? reflVisibility : transVisibility;

  return {
    r1,
    r2,
    prod,
    r1Sq: r1 * r1,
    r2Sq: r2 * r2,
    r1SqR2Sq: r1 * r1 * r2 * r2,
    twoR1R2: 2 * prod,
    rMin,
    rMax,
    tMin,
    tMax,
    hasInterference,
    matchTop,
    matchBottom,
    reflTopHalfWave,
    reflBottomHalfWave,
    transInternalTopHalfWave,
    transInternalBottomHalfWave,
    hasNetHalfWave,
    realVisibility,
    displayFloorRatio: rMax > 1e-10 ? rMin / rMax : 0,
  };
};

// 精确计算单波长下的反射率 R、透射率 T、归一化可视化强度与干涉调制位置 modulation ∈ [0, 1]
const evaluateAiryAtPhase = (delta, optics, obsMode) => {
  if (optics.rMax < 1e-10) {
    // 三层折射率完全相等 (n1 = n2 = n3)：零反射、全透射、无干涉
    const val = obsMode === 'reflection' ? 0 : 1;
    return { exactRatio: val, displayIntensity: val, modulation: 0.5 };
  }

  const cosD = Math.cos(delta);
  const exactR =
    (optics.r1Sq + optics.r2Sq + optics.twoR1R2 * cosD) /
    (1 + optics.r1SqR2Sq + optics.twoR1R2 * cosD);

  const range = optics.rMax - optics.rMin;
  const reflMod = range > 1e-12 ? (exactR - optics.rMin) / range : 0.5;
  const modulation = Math.max(
    0,
    Math.min(1, obsMode === 'reflection' ? reflMod : 1 - reflMod)
  );

  if (obsMode === 'reflection') {
    return {
      exactRatio: exactR,
      displayIntensity: Math.max(0, Math.min(1, exactR / optics.rMax)),
      modulation,
    };
  }

  // 透射模式：保留真实透射率 T = 1 - R；可视化通道做相对调制归一化，使透射环清晰可见，
  // 且当折射率趋于匹配 (rMin -> rMax) 时平滑收敛至 1.0（无跳变）
  const exactT = 1 - exactR;
  const displayT = 1 - (exactR - optics.rMin) / optics.rMax;
  return {
    exactRatio: exactT,
    displayIntensity: Math.max(0, Math.min(1, displayT)),
    modulation,
  };
};

// 计算单色光或白光在给定膜厚 d 下的可视化强度、精确能量比、调制位置及 sRGB
const computeInterferenceAtD = (dMeters, n2, optics, lambdaM, obsMode, lightMode, monoRgb) => {
  const fourPiN2D = 4 * Math.PI * n2 * dMeters;

  if (lightMode === 'mono') {
    const delta = fourPiN2D / lambdaM;
    const { exactRatio, displayIntensity, modulation } = evaluateAiryAtPhase(
      delta,
      optics,
      obsMode
    );
    const vis = displayIntensity <= 0 ? 0 : Math.pow(0.02 + 0.98 * displayIntensity, 0.78);
    return {
      intensity: displayIntensity,
      exactRatio,
      modulation,
      r: Math.round(monoRgb.r * vis),
      g: Math.round(monoRgb.g * vis),
      b: Math.round(monoRgb.b * vis),
    };
  }

  let X = 0;
  let Y = 0;
  let Z = 0;
  let exactY = 0;
  let modY = 0;
  for (let i = 0; i < WHITE_SPECTRUM.length; i++) {
    const band = WHITE_SPECTRUM[i];
    const delta = fourPiN2D * band.invWl;
    const { exactRatio, displayIntensity, modulation } = evaluateAiryAtPhase(
      delta,
      optics,
      obsMode
    );
    X += band.x * displayIntensity;
    Y += band.y * displayIntensity;
    Z += band.z * displayIntensity;
    exactY += band.y * exactRatio;
    modY += band.y * modulation;
  }

  const rLin = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  const gLin = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  const bLin = 0.0557 * X - 0.204 * Y + 1.057 * Z;

  return {
    intensity: Math.max(0, Math.min(1, Y)),
    exactRatio: Math.max(0, Math.min(1, exactY)),
    modulation: Math.max(0, Math.min(1, modY)),
    r: linearToSrgbByte(rLin),
    g: linearToSrgbByte(gLin),
    b: linearToSrgbByte(bLin),
  };
};

// 高分屏 Canvas 同步工具
const setupRetinaCanvas = (canvas, cssW, cssH) => {
  if (!canvas || cssW <= 0 || cssH <= 0) return null;
  const dpr = Math.max(
    1,
    Math.min(2.5, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
  );
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: cssW, h: cssH, dpr };
};

// 绘制光线矢量箭头
const drawArrowHead = (ctx, fromX, fromY, toX, toY, size = 5.2) => {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - size * Math.cos(angle - Math.PI / 6),
    toY - size * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    toX - size * Math.cos(angle + Math.PI / 6),
    toY - size * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
};

const SPECTRAL_PRESETS = [
  { name: '汞紫', wl: 436 },
  { name: '氩蓝', wl: 488 },
  { name: '汞绿', wl: 546 },
  { name: '钠黄', wl: 589 },
  { name: '氦氖红', wl: 633 },
];

const OPTICAL_SYSTEM_PRESETS = [
  { name: '经典空气膜', desc: 'n₁>n₂<n₃', n1: 1.52, n2: 1.0, n3: 1.52 },
  { name: '纯水膜', desc: '环纹收密', n1: 1.52, n2: 1.33, n3: 1.52 },
  { name: '冕牌-CS₂-火石', desc: 'n₁<n₂<n₃', n1: 1.52, n2: 1.63, n3: 1.75 },
  { name: '高折递减膜', desc: 'n₁>n₂>n₃', n1: 1.75, n2: 1.52, n3: 1.33 },
  { name: '折射率匹配', desc: 'n₁=n₂', n1: 1.52, n2: 1.52, n3: 1.75 },
];

/* ============================================================================
3. 主组件：牛顿环等厚干涉实验室（菲涅耳三层折射率严格版）
============================================================================ */
const NewtonRingsSimulator = () => {
  const [isMounted, setIsMounted] = useState(false);

  // 光源与观察位置（只控制物理装置，不人为设定中心明暗）
  const [lightMode, setLightMode] = useState('mono'); // 'mono' | 'white'
  const [obsMode, setObsMode] = useState('reflection'); // 'reflection' | 'transmission'
  const [wavelength, setWavelength] = useState(550); // nm (400 ~ 700)
  const [radius, setRadius] = useState(2.0); // 透镜曲率半径 R (m)
  const [liftNm, setLiftNm] = useState(0); // 透镜微抬高度 h₀ (nm)
  const [isAnimatingLift, setIsAnimatingLift] = useState(false);
  const [showOrders, setShowOrders] = useState(true);

  // 三层介质折射率（决定半波损失与中心明暗的核心物理量）
  const [nLens, setNLens] = useState(1.52); // 透镜 n₁
  const [nFilm, setNFilm] = useState(1.0); // 薄膜 n₂
  const [nPlate, setNPlate] = useState(1.52); // 基板 n₃

  // 探针物理位置（单位：米，范围 [-FOV_RADIUS_M, +FOV_RADIUS_M]）
  const [probeR, setProbeR] = useState(1.48e-3);

  // DOM 与离屏缓存引用
  const containerRef = useRef(null);
  const ringsCanvasRef = useRef(null);
  const ringsOffscreenRef = useRef({ canvas: null, key: '' });
  const sideCanvasRef = useRef(null);
  const profileCanvasRef = useRef(null);

  const [resizeTick, setResizeTick] = useState(0);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // 使用 ResizeObserver 监听容器宽度变化
  useEffect(() => {
    if (!isMounted || !containerRef.current) return;
    const ro = new ResizeObserver(() => setResizeTick((t) => t + 1));
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [isMounted]);

  // 自动“吞环”平滑动画
  useEffect(() => {
    if (!isAnimatingLift) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      setLiftNm((prev) => {
        const next = prev + dt * 150;
        if (next >= 1200) {
          setIsAnimatingLift(false);
          return 1200;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAnimatingLift]);

  const handleToggleLiftAnim = () => {
    if (!isAnimatingLift && liftNm >= 1195) {
      setLiftNm(0);
    }
    setIsAnimatingLift((v) => !v);
  };

  const handleApplyOpticalPreset = (preset) => {
    setNLens(preset.n1);
    setNFilm(preset.n2);
    setNPlate(preset.n3);
  };

  const handleReset = () => {
    setIsAnimatingLift(false);
    setLightMode('mono');
    setObsMode('reflection');
    setWavelength(550);
    setRadius(2.0);
    setNLens(1.52);
    setNFilm(1.0);
    setNPlate(1.52);
    setLiftNm(0);
    setProbeR(1.48e-3);
  };

  const lambda = wavelength * 1e-9;
  const liftM = liftNm * 1e-9;
  const monoRgb = useMemo(() => wavelengthToRgb(wavelength), [wavelength]);
  const accentColor =
    lightMode === 'white'
      ? '#e2e8f0'
      : `rgb(${monoRgb.r}, ${monoRgb.g}, ${monoRgb.b})`;

  // 三层菲涅耳光学分析（自动导出半波损失与可见度）
  const optics = useMemo(
    () => analyzeTriLayerOptics(nLens, nFilm, nPlate, obsMode),
    [nLens, nFilm, nPlate, obsMode]
  );

  // 严格计算中心处 (r = 0, d = h₀) 的干涉结果
  const centerResult = useMemo(() => {
    const res = computeInterferenceAtD(liftM, nFilm, optics, lambda, obsMode, lightMode, monoRgb);

    let verdict = '中心过渡态';
    let tone = 'amber';
    if (!optics.hasInterference) {
      if (optics.matchTop && optics.matchBottom) {
        verdict = '无干涉（三层折射率全匹配）';
      } else if (optics.matchTop) {
        verdict = '无干涉（透镜与薄膜匹配 n₁=n₂）';
      } else {
        verdict = '无干涉（薄膜与基板匹配 n₂=n₃）';
      }
      tone = 'slate';
    } else if (lightMode === 'white') {
      const centerOpdNm = 2 * nFilm * liftNm;
      if (centerOpdNm < 45) {
        if (optics.hasNetHalfWave) {
          verdict =
            obsMode === 'reflection' && optics.displayFloorRatio >= 0.05
              ? '中心暗斑（极小）'
              : '中心暗斑';
          tone = 'cyan';
        } else {
          verdict = '中心白亮斑';
          tone = 'amber';
        }
      } else if (centerOpdNm > 2200) {
        verdict = '中心高阶白光';
        tone = 'slate';
      } else {
        verdict = '中心复色彩斑';
        tone = 'amber';
      }
    } else if (res.modulation <= 0.12) {
      verdict =
        obsMode === 'reflection' && optics.displayFloorRatio >= 0.05
          ? '中心暗斑（极小）'
          : '中心暗斑';
      tone = 'cyan';
    } else if (res.modulation >= 0.88) {
      verdict = '中心亮斑';
      tone = 'amber';
    }

    return { ...res, verdict, tone };
  }, [liftM, liftNm, nFilm, optics, lambda, obsMode, lightMode, monoRgb]);

  // 净半波损失原理解释文本（全部由折射率实时推导）
  const phaseReasonText = useMemo(() => {
    if (!optics.hasInterference) {
      return '至少一个界面折射率匹配（r₁·r₂ = 0），无法形成双光束干涉';
    }
    if (obsMode === 'reflection') {
      if (optics.reflTopHalfWave && optics.reflBottomHalfWave) {
        return '界面①(n₁<n₂)与界面②(n₂<n₃)均有 +π，相减抵消 → 净附加相位 0';
      }
      if (!optics.reflTopHalfWave && !optics.reflBottomHalfWave) {
        return '界面①(n₁>n₂)与界面②(n₂>n₃)均无半波损失 → 净附加相位 0';
      }
      return optics.reflBottomHalfWave
        ? '仅界面②(n₂<n₃)产生 +π 半波损失 → 净附加相位 +π'
        : '仅界面①(n₁<n₂)产生 +π 半波损失 → 净附加相位 +π';
    }
    if (optics.transInternalTopHalfWave && optics.transInternalBottomHalfWave) {
      return '膜内上下两次反射均有 +π，合计 +2π 等价 0 → 净附加相位 0';
    }
    if (!optics.transInternalTopHalfWave && !optics.transInternalBottomHalfWave) {
      return '膜内上下两次反射均无半波损失 → 净附加相位 0';
    }
    return optics.transInternalBottomHalfWave
      ? '膜内仅底面(n₂<n₃)反射产生 +π → 净附加相位 +π'
      : '膜内仅顶面(n₂<n₁)反射产生 +π → 净附加相位 +π';
  }, [optics, obsMode]);

  /* -------------------------------------------------------------------------
     前 5 级可见亮/暗环纹半径计算（完全由计算出的净半波损失决定，不写死）
  ------------------------------------------------------------------------- */
  const ringData = useMemo(() => {
    if (!optics.hasInterference) return [];

    const baseM = (2 * nFilm * liftM) / lambda;
    const firstIntK = Math.max(1, Math.floor(baseM + 1e-9) + 1);
    const firstHalfK = Math.max(1, Math.floor(baseM + 0.5 + 1e-9) + 1);

    const calcRadius = (orderVal) => {
      const term = (radius / nFilm) * (orderVal * lambda - 2 * nFilm * liftM);
      return term > 0 ? Math.sqrt(term) : null;
    };

    return Array.from({ length: 5 }, (_, idx) => {
      const kInt = firstIntK + idx;
      const kHalf = firstHalfK + idx;
      const rInt = calcRadius(kInt);
      const rHalf = calcRadius(kHalf - 0.5);

      if (optics.hasNetHalfWave) {
        // 净附加相位为 π：2n₂d = kλ 为暗纹，2n₂d = (k-0.5)λ 为亮纹
        return {
          row: idx + 1,
          darkOrder: kInt,
          darkM: rInt,
          brightOrder: kHalf,
          brightM: rHalf,
        };
      }
      // 净附加相位为 0：2n₂d = kλ 为亮纹，2n₂d = (k-0.5)λ 为暗纹
      return {
        row: idx + 1,
        darkOrder: kHalf,
        darkM: rHalf,
        brightOrder: kInt,
        brightM: rInt,
      };
    });
  }, [radius, lambda, nFilm, liftM, optics.hasInterference, optics.hasNetHalfWave]);

  /* -------------------------------------------------------------------------
     渲染 A：2D 牛顿环俯视干涉图（1D LUT + 5× 超采样 + 线性插值 + 真四象限对称）
  ------------------------------------------------------------------------- */
  const drawRings = useCallback(() => {
    const canvas = ringsCanvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth;
    if (width <= 0) return;
    const height = width;

    const setup = setupRetinaCanvas(canvas, width, height);
    if (!setup) return;
    const { ctx, dpr } = setup;

    const bufScale = Math.min(dpr, 1.6);
    const bufSize = Math.max(120, Math.round((width * bufScale) / 2) * 2);
    const liftKey = liftNm.toFixed(1);
    const cacheKey = `${bufSize}-${lightMode}-${obsMode}-${wavelength}-${radius}-${nLens}-${nFilm}-${nPlate}-${liftKey}`;

    if (ringsOffscreenRef.current.key !== cacheKey || !ringsOffscreenRef.current.canvas) {
      const off =
        ringsOffscreenRef.current.canvas ||
        (typeof document !== 'undefined' ? document.createElement('canvas') : null);
      if (off) {
        if (off.width !== bufSize || off.height !== bufSize) {
          off.width = bufSize;
          off.height = bufSize;
        }
        const octx = off.getContext('2d');
        if (octx) {
          const img = octx.createImageData(bufSize, bufSize);
          const data = img.data;

          const half = bufSize / 2;
          const lensEdgePx = bufSize * 0.455;
          const maxPixR = Math.ceil(Math.hypot(half, half)) + 3;

          const lutR = new Float32Array(maxPixR);
          const lutG = new Float32Array(maxPixR);
          const lutB = new Float32Array(maxPixR);
          const offsets = [-0.4, -0.2, 0, 0.2, 0.4];

          for (let pr = 0; pr < maxPixR; pr++) {
            const edgeFade = Math.exp(-Math.pow(pr / (lensEdgePx * 1.03), 10));
            if (edgeFade < 0.004) {
              lutR[pr] = 3;
              lutG[pr] = 6;
              lutB[pr] = 14;
              continue;
            }
            let rAcc = 0;
            let gAcc = 0;
            let bAcc = 0;
            for (let s = 0; s < 5; s++) {
              const samplePx = Math.max(0, pr + offsets[s]);
              const rM = (samplePx / lensEdgePx) * FOV_RADIUS_M;
              const dM = liftM + (rM * rM) / (2 * radius);
              const c = computeInterferenceAtD(dM, nFilm, optics, lambda, obsMode, lightMode, monoRgb);
              rAcc += c.r;
              gAcc += c.g;
              bAcc += c.b;
            }
            const coherence = 1 - 0.1 * Math.min(1, pr / lensEdgePx);
            const mult = (edgeFade * coherence) / 5;
            lutR[pr] = rAcc * mult;
            lutG[pr] = gAcc * mult;
            lutB[pr] = bAcc * mult;
          }

          // 真·四象限对称填充 + 径向线性插值
          for (let y = 0; y < half; y++) {
            const dy = y - half + 0.5;
            const dy2 = dy * dy;
            const mirY = bufSize - 1 - y;
            const rowTop = y * bufSize;
            const rowBot = mirY * bufSize;

            for (let x = 0; x < half; x++) {
              const dx = x - half + 0.5;
              const rFloat = Math.sqrt(dx * dx + dy2);
              const r0 = Math.min(maxPixR - 1, rFloat | 0);
              const r1 = Math.min(maxPixR - 1, r0 + 1);
              const frac = rFloat - r0;

              const cr = (lutR[r0] + (lutR[r1] - lutR[r0]) * frac) | 0;
              const cg = (lutG[r0] + (lutG[r1] - lutG[r0]) * frac) | 0;
              const cb = (lutB[r0] + (lutB[r1] - lutB[r0]) * frac) | 0;

              const mirX = bufSize - 1 - x;
              const i1 = (rowTop + x) * 4;
              const i2 = (rowTop + mirX) * 4;
              const i3 = (rowBot + x) * 4;
              const i4 = (rowBot + mirX) * 4;

              data[i1] = data[i2] = data[i3] = data[i4] = cr;
              data[i1 + 1] = data[i2 + 1] = data[i3 + 1] = data[i4 + 1] = cg;
              data[i1 + 2] = data[i2 + 2] = data[i3 + 2] = data[i4 + 2] = cb;
              data[i1 + 3] = data[i2 + 3] = data[i3 + 3] = data[i4 + 3] = 255;
            }
          }

          octx.putImageData(img, 0, 0);
          ringsOffscreenRef.current = { canvas: off, key: cacheKey };
        }
      }
    }

    ctx.fillStyle = '#03060e';
    ctx.fillRect(0, 0, width, height);
    if (ringsOffscreenRef.current.canvas) {
      ctx.drawImage(ringsOffscreenRef.current.canvas, 0, 0, width, height);
    }

    const cx = width / 2;
    const cy = height / 2;
    const lensEdgeCss = width * 0.455;
    const mToPx = lensEdgeCss / FOV_RADIUS_M;

    // 十字准星（中心留空 6px，完整暴露中心斑）
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    const centerGap = 6;
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.lineTo(cx - centerGap, cy);
    ctx.moveTo(cx + centerGap, cy);
    ctx.lineTo(width - 14, cy);
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx, cy - centerGap);
    ctx.moveTo(cx, cy + centerGap);
    ctx.lineTo(cx, height - 14);
    ctx.stroke();

    // 毫米标尺刻度
    ctx.fillStyle = 'rgba(203, 213, 225, 0.62)';
    ctx.font = '9px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let mm = 1; mm <= 3; mm++) {
      const px = mm * 1e-3 * mToPx;
      ctx.beginPath();
      ctx.moveTo(cx + px, cy - 3);
      ctx.lineTo(cx + px, cy + 3);
      ctx.moveTo(cx - px, cy - 3);
      ctx.lineTo(cx - px, cy + 3);
      ctx.stroke();
      ctx.fillText(`${mm}mm`, cx + px, cy + 14);
    }

    // 镜筒外圈
    ctx.beginPath();
    ctx.arc(cx, cy, lensEdgeCss + 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 级次微标（根据计算结果标注对应整数级，带碰撞避让）
    if (showOrders && lightMode === 'mono' && optics.hasInterference) {
      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      let lastLabelR = -20;

      ringData.slice(0, 5).forEach((row) => {
        const targetM = optics.hasNetHalfWave ? row.darkM : row.brightM;
        const orderNum = optics.hasNetHalfWave ? row.darkOrder : row.brightOrder;
        if (!targetM || targetM > FOV_RADIUS_M * 0.94) return;
        const rPx = targetM * mToPx;
        if (rPx - lastLabelR < 20) return;
        lastLabelR = rPx;

        const lx = cx + rPx * Math.cos(-Math.PI / 4);
        const ly = cy + rPx * Math.sin(-Math.PI / 4);
        const text = `k${orderNum}`;
        const bw = text.length * 6 + 6;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
        ctx.fillRect(lx - bw / 2, ly - 7, bw, 13);
        ctx.strokeStyle = optics.hasNetHalfWave
          ? 'rgba(148, 163, 184, 0.45)'
          : 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(lx - bw / 2, ly - 7, bw, 13);
        ctx.fillStyle = optics.hasNetHalfWave ? '#cbd5e1' : '#fde047';
        ctx.fillText(text, lx, ly + 2.5);
      });
    }

    // 探针等厚圆与定位光点
    const probePxR = Math.abs(probeR) * mToPx;
    const probeSign = probeR >= 0 ? 1 : -1;
    const dotX = cx + probeSign * probePxR;

    if (probePxR > 2) {
      ctx.beginPath();
      ctx.arc(cx, cy, probePxR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.88)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(244, 63, 94, 0.75)';
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
    }

    ctx.beginPath();
    ctx.arc(dotX, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fb7185';
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#f43f5e';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }, [
    lightMode,
    obsMode,
    wavelength,
    radius,
    nLens,
    nFilm,
    nPlate,
    liftNm,
    liftM,
    lambda,
    monoRgb,
    optics,
    probeR,
    showOrders,
    ringData,
  ]);

  /* -------------------------------------------------------------------------
     渲染 B：三层介质侧剖面（动态标出实际发生 +π 半波损失的界面）
  ------------------------------------------------------------------------- */
  const drawSideView = useCallback(() => {
    const canvas = sideCanvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth;
    if (width <= 0) return;
    const height = 228;

    const setup = setupRetinaCanvas(canvas, width, height);
    if (!setup) return;
    const { ctx } = setup;

    ctx.fillStyle = '#040812';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const halfSpan = width * 0.43; // 与光强分布曲线严格对齐
    const baseY = 166;
    const plateH = 24;

    const liftPx = (liftNm / 1200) * 26;
    const edgeSag = Math.min(72, Math.max(16, 66 / Math.pow(radius, 0.65)));
    const lensTopY = 38;

    const yLensAtU = (u) => baseY - liftPx - edgeSag * u * u;

    // 根据折射率深浅动态呈现三层介质光密程度
    const filmTint = Math.min(0.45, Math.max(0.04, (nFilm - 1.0) * 0.48));
    const lensTint = Math.min(0.42, Math.max(0.1, (nLens - 1.0) * 0.4));
    const plateTint = Math.min(0.55, Math.max(0.15, (nPlate - 1.0) * 0.46));

    // 1. 薄膜介质区 (n₂)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - halfSpan, baseY);
    for (let i = 0; i <= 64; i++) {
      const u = -1 + (2 * i) / 64;
      ctx.lineTo(cx + u * halfSpan, yLensAtU(u));
    }
    ctx.lineTo(cx + halfSpan, baseY);
    ctx.closePath();
    ctx.fillStyle =
      nFilm > 1.01
        ? `rgba(14, 165, 233, ${filmTint.toFixed(2)})`
        : 'rgba(148, 163, 184, 0.045)';
    ctx.fill();
    ctx.restore();

    // 2. 平面基板 (n₃)
    const plateGrad = ctx.createLinearGradient(0, baseY, 0, baseY + plateH);
    plateGrad.addColorStop(0, `rgba(99, 102, 241, ${(plateTint * 0.65).toFixed(2)})`);
    plateGrad.addColorStop(0.35, '#1e293b');
    plateGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = plateGrad;
    ctx.fillRect(cx - halfSpan - 12, baseY, (halfSpan + 12) * 2, plateH);
    ctx.strokeStyle = optics.matchBottom
      ? 'rgba(148, 163, 184, 0.2)'
      : 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - halfSpan - 12, baseY);
    ctx.lineTo(cx + halfSpan + 12, baseY);
    ctx.stroke();

    // 3. 平凸透镜本体 (n₁)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - halfSpan, lensTopY);
    ctx.lineTo(cx + halfSpan, lensTopY);
    for (let i = 64; i >= 0; i--) {
      const u = -1 + (2 * i) / 64;
      ctx.lineTo(cx + u * halfSpan, yLensAtU(u));
    }
    ctx.closePath();

    const lensGrad = ctx.createLinearGradient(0, lensTopY, 0, baseY);
    lensGrad.addColorStop(0, `rgba(56, 189, 248, ${(lensTint * 0.35).toFixed(2)})`);
    lensGrad.addColorStop(0.65, `rgba(34, 211, 238, ${(lensTint * 0.65).toFixed(2)})`);
    lensGrad.addColorStop(1, `rgba(14, 116, 144, ${lensTint.toFixed(2)})`);
    ctx.fillStyle = lensGrad;
    ctx.fill();

    ctx.strokeStyle = optics.matchTop
      ? 'rgba(56, 189, 248, 0.32)'
      : 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 透镜下表面高光弧线
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const u = -1 + (2 * i) / 64;
      const lx = cx + u * halfSpan;
      const ly = yLensAtU(u);
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.strokeStyle = optics.matchTop
      ? 'rgba(186, 230, 253, 0.35)'
      : 'rgba(224, 242, 254, 0.92)';
    ctx.lineWidth = 2;
    ctx.shadowBlur = optics.matchTop ? 0 : 8;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.75)';
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    // 中心对称轴
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.lineTo(cx, height - 8);
    ctx.stroke();
    ctx.setLineDash([]);

    const uProbe = Math.max(-1, Math.min(1, probeR / FOV_RADIUS_M));
    const px = cx + uProbe * halfSpan;
    const pyLens = yLensAtU(uProbe);
    const localThicknessNm = (liftM + (probeR * probeR) / (2 * radius)) * 1e9;

    // 中心接触点 / 抬高量 h₀ 标尺
    if (liftNm < 1) {
      ctx.beginPath();
      ctx.arc(cx, baseY, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
    } else {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 5, baseY - liftPx);
      ctx.lineTo(cx + 5, baseY - liftPx);
      ctx.moveTo(cx, baseY - liftPx);
      ctx.lineTo(cx, baseY);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '10px ui-monospace, monospace';
      const putLeft = px > cx - 10 && px < cx + 85;
      ctx.textAlign = putLeft ? 'right' : 'left';
      ctx.fillText(`h₀=${Math.round(liftNm)}nm`, putLeft ? cx - 8 : cx + 8, baseY - liftPx * 0.45 + 3);
      ctx.textAlign = 'left';
    }

    // 4. 探针处干涉光路与动态半波损失标记
    const rayColor = lightMode === 'white' ? '#f8fafc' : accentColor;
    const dir = uProbe > 0.62 ? -1 : 1;
    const spread = 11 * dir;

    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(px, pyLens);
    ctx.lineTo(px, height);
    ctx.stroke();
    ctx.setLineDash([]);

    const gapPx = baseY - pyLens;
    if (gapPx > 5) {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, pyLens);
      ctx.lineTo(px, baseY);
      ctx.stroke();

      if (gapPx > 14) {
        const dText = `d=${localThicknessNm.toFixed(0)}nm`;
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        const tw = ctx.measureText(dText).width;
        const badgeOnRight = dir < 0;
        let bx = badgeOnRight ? px + 7 : px - tw - 11;
        bx = Math.max(10, Math.min(width - tw - 14, bx));
        const by = pyLens + gapPx * 0.5;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(bx - 3, by - 7, tw + 6, 14);
        ctx.fillStyle = '#fda4af';
        ctx.fillText(dText, bx, by + 3);
      }
    }

    // 入射光线
    ctx.strokeStyle = rayColor;
    ctx.fillStyle = rayColor;
    ctx.lineWidth = 1.8;
    ctx.shadowBlur = 7;
    ctx.shadowColor = rayColor;

    const inTopX = px - spread * 0.45;
    ctx.beginPath();
    ctx.moveTo(inTopX, 8);
    ctx.lineTo(px, pyLens);
    ctx.stroke();
    drawArrowHead(ctx, inTopX, 8, inTopX + (px - inTopX) * 0.55, 8 + (pyLens - 8) * 0.55, 5);

    const drawPhaseDot = (dotX, dotY, label, yOffset) => {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(dotX, dotY, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 9.5px ui-monospace, monospace';
      const pw = ctx.measureText(label).width;
      const plx = Math.max(10, Math.min(width - pw - 10, dir > 0 ? dotX + 8 : dotX - pw - 8));
      ctx.textAlign = 'left';
      ctx.fillText(label, plx, dotY + yOffset);
      ctx.restore();
    };

    if (obsMode === 'reflection') {
      // 光束 ①：界面①反射 (n1 -> n2)
      const r1TopX = px + spread * 0.85;
      ctx.save();
      if (optics.matchTop) {
        ctx.setLineDash([3, 3]);
        ctx.globalAlpha = 0.25;
      }
      ctx.beginPath();
      ctx.moveTo(px, pyLens);
      ctx.lineTo(r1TopX, 10);
      ctx.stroke();
      drawArrowHead(ctx, px, pyLens, r1TopX, 10, 5);
      ctx.restore();

      // 光束 ②：界面②反射 (n2 -> n3)
      const botHitX = px + spread * 0.48;
      const r2TopX = px + spread * 2.05;
      ctx.save();
      if (optics.matchBottom) {
        ctx.setLineDash([3, 3]);
        ctx.globalAlpha = 0.25;
      }
      ctx.beginPath();
      ctx.moveTo(px, pyLens);
      ctx.lineTo(botHitX, baseY);
      ctx.lineTo(r2TopX, 10);
      ctx.stroke();
      drawArrowHead(ctx, botHitX, baseY, r2TopX, 10, 5);
      ctx.restore();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#f1f5f9';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(optics.matchTop ? '①(r₁=0)' : '①', r1TopX + (dir > 0 ? -2 : 2), 26);
      ctx.fillText(optics.matchBottom ? '②(r₂=0)' : '②', r2TopX + (dir > 0 ? 8 : -8), 26);

      // 动态标出实际发生半波损失的界面
      if (optics.reflTopHalfWave) {
        drawPhaseDot(px, pyLens, '+π (n₁<n₂)', -11);
      }
      if (optics.reflBottomHalfWave) {
        drawPhaseDot(botHitX, baseY, '+π (n₂<n₃)', 15);
      }
    } else {
      // 透射光束 ①（直透）与 ②（膜内两次反射后透射）
      const t1BotX = px + spread * 0.25;
      const t2MidX = px + spread * 0.55;
      const t2TopX = px + spread * 0.9;
      const t2BotX = px + spread * 1.35;

      ctx.beginPath();
      ctx.moveTo(px, pyLens);
      ctx.lineTo(t1BotX, height - 8);
      ctx.stroke();
      drawArrowHead(ctx, px, pyLens, t1BotX, height - 8, 5);

      ctx.save();
      if (!optics.hasInterference) {
        ctx.setLineDash([3, 3]);
        ctx.globalAlpha = 0.25;
      }
      ctx.beginPath();
      ctx.moveTo(px, pyLens);
      ctx.lineTo(t2MidX, baseY);
      ctx.lineTo(t2TopX, pyLens);
      ctx.lineTo(t2BotX, height - 8);
      ctx.stroke();
      drawArrowHead(ctx, t2TopX, pyLens, t2BotX, height - 8, 5);
      ctx.restore();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#f1f5f9';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('①', t1BotX + (dir > 0 ? -7 : 7), height - 10);
      ctx.fillText('②', t2BotX + (dir > 0 ? 8 : -8), height - 10);

      if (optics.transInternalBottomHalfWave) {
        drawPhaseDot(t2MidX, baseY, '+π (n₂<n₃)', 15);
      }
      if (optics.transInternalTopHalfWave) {
        drawPhaseDot(t2TopX, pyLens, '+π (n₂<n₁)', -11);
      }
    }

    // 5. 探针光晕圆点
    ctx.beginPath();
    ctx.arc(px, pyLens, 11.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(px, pyLens, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#f43f5e';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 6. 动态避让的三层材质标注
    const legendOnRight = px < 200;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = legendOnRight ? 'right' : 'left';
    const lx = legendOnRight ? width - 12 : 12;

    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.fillText(`透镜 n₁ = ${nLens.toFixed(2)} (R=${radius.toFixed(1)}m)`, lx, 20);

    ctx.fillStyle = nFilm > 1.01 ? 'rgba(56, 189, 248, 0.95)' : 'rgba(148, 163, 184, 0.78)';
    ctx.fillText(`薄膜 n₂ = ${nFilm.toFixed(2)}`, lx, baseY - 7);

    const plateOnRight = px < width * 0.45;
    ctx.textAlign = plateOnRight ? 'right' : 'left';
    ctx.fillStyle = 'rgba(199, 210, 254, 0.78)';
    ctx.fillText(`平面基板 n₃ = ${nPlate.toFixed(2)}`, plateOnRight ? width - 12 : 12, baseY + 15);
    ctx.restore();
  }, [radius, liftNm, liftM, nLens, nFilm, nPlate, optics, probeR, lightMode, obsMode, accentColor]);

  /* -------------------------------------------------------------------------
     渲染 C：光强分布曲线 I(r)（与侧剖面 X 轴 100% 垂直对齐）
  ------------------------------------------------------------------------- */
  const drawProfile = useCallback(() => {
    const canvas = profileCanvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth;
    if (width <= 0) return;
    const height = 196;

    const setup = setupRetinaCanvas(canvas, width, height);
    if (!setup) return;
    const { ctx } = setup;

    ctx.fillStyle = '#040812';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const halfSpan = width * 0.43;
    const topY = 24;
    const botY = height - 28;
    const plotH = botY - topY;
    const mToPx = halfSpan / FOV_RADIUS_M;

    // 背景参考网格
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach((lvl) => {
      const y = botY - lvl * plotH;
      ctx.beginPath();
      ctx.moveTo(cx - halfSpan, y);
      ctx.lineTo(cx + halfSpan, y);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx, topY - 6);
    ctx.lineTo(cx, botY);
    ctx.stroke();

    // 理论级次参考虚线（带水平间距防重叠）
    if (showOrders && lightMode === 'mono' && optics.hasInterference) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.font = '9px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
      ctx.textAlign = 'center';

      let lastDx = -30;
      ringData.slice(0, 5).forEach((row) => {
        const targetM = optics.hasNetHalfWave ? row.darkM : row.brightM;
        const kNum = optics.hasNetHalfWave ? row.darkOrder : row.brightOrder;
        if (!targetM || targetM > FOV_RADIUS_M) return;
        const dx = targetM * mToPx;

        [-dx, dx].forEach((offset) => {
          ctx.beginPath();
          ctx.moveTo(cx + offset, topY);
          ctx.lineTo(cx + offset, botY);
          ctx.stroke();
        });

        if (dx >= 14 && dx - lastDx >= 26) {
          ctx.fillText(`k=${kNum}`, cx + dx, topY - 7);
          lastDx = dx;
        }
      });
      ctx.restore();
    }

    // 绘制光强分布曲线
    const xStart = Math.floor(cx - halfSpan);
    const xEnd = Math.ceil(cx + halfSpan);

    ctx.save();
    if (lightMode === 'mono') {
      ctx.beginPath();
      for (let x = xStart; x <= xEnd; x++) {
        const rM = Math.abs(x - cx) / mToPx;
        const dM = liftM + (rM * rM) / (2 * radius);
        const { intensity } = computeInterferenceAtD(dM, nFilm, optics, lambda, obsMode, 'mono', monoRgb);
        const y = botY - intensity * plotH;
        if (x === xStart) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.save();
      ctx.lineTo(xEnd, botY);
      ctx.lineTo(xStart, botY);
      ctx.closePath();
      const fillGrad = ctx.createLinearGradient(0, topY, 0, botY);
      fillGrad.addColorStop(0, `rgba(${monoRgb.r}, ${monoRgb.g}, ${monoRgb.b}, 0.28)`);
      fillGrad.addColorStop(1, `rgba(${monoRgb.r}, ${monoRgb.g}, ${monoRgb.b}, 0.01)`);
      ctx.fillStyle = fillGrad;
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.1;
      ctx.shadowBlur = 10;
      ctx.shadowColor = accentColor;
      ctx.stroke();
    } else {
      ctx.lineWidth = 2.3;
      let prevX = null;
      let prevY = null;
      for (let x = xStart; x <= xEnd; x += 1) {
        const rM = Math.abs(x - cx) / mToPx;
        const dM = liftM + (rM * rM) / (2 * radius);
        const res = computeInterferenceAtD(dM, nFilm, optics, lambda, obsMode, 'white', monoRgb);
        const y = botY - res.intensity * plotH;

        ctx.fillStyle = `rgba(${res.r}, ${res.g}, ${res.b}, 0.16)`;
        ctx.fillRect(x, y, 1.2, botY - y);

        if (prevX !== null) {
          ctx.strokeStyle = `rgb(${res.r}, ${res.g}, ${res.b})`;
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        prevX = x;
        prevY = y;
      }
    }
    ctx.restore();

    // 坐标轴刻度标签
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillText('1.0', 6, topY + 4);
    ctx.fillText('0', 14, botY + 3);
    ctx.textAlign = 'center';
    [-3, -2, -1, 0, 1, 2, 3].forEach((mm) => {
      const px = cx + mm * 1e-3 * mToPx;
      ctx.fillText(mm === 0 ? '0' : `${mm > 0 ? '+' : ''}${mm}`, px, height - 9);
    });
    ctx.textAlign = 'right';
    ctx.fillText('r (mm)', width - 10, height - 9);
    ctx.textAlign = 'left';

    // 探针竖线与光强红点
    const uProbe = Math.max(-1, Math.min(1, probeR / FOV_RADIUS_M));
    const px = cx + uProbe * halfSpan;
    const dProbe = liftM + (probeR * probeR) / (2 * radius);
    const { intensity: probeI } = computeInterferenceAtD(
      dProbe,
      nFilm,
      optics,
      lambda,
      obsMode,
      lightMode,
      monoRgb
    );
    const py = botY - probeI * plotH;

    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, botY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#f43f5e';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }, [radius, nFilm, optics, liftM, lambda, obsMode, lightMode, monoRgb, accentColor, probeR, showOrders, ringData]);

  // 同步重绘三块画布
  useEffect(() => {
    if (!isMounted) return;
    drawRings();
    drawSideView();
    drawProfile();
  }, [isMounted, resizeTick, drawRings, drawSideView, drawProfile]);

  /* -------------------------------------------------------------------------
     统一 Pointer Capture 拖拽交互（拖出画布边界依然平滑跟手）
  ------------------------------------------------------------------------- */
  const updateProbeFromPointer = useCallback((clientX, clientY, source) => {
    if (source === 'rings') {
      const canvas = ringsCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      const lensEdgeCss = rect.width * 0.455;
      const dist = Math.min(lensEdgeCss, Math.hypot(dx, dy));
      const sign = dx >= 0 ? 1 : -1;
      setProbeR(sign * (dist / lensEdgeCss) * FOV_RADIUS_M);
    } else {
      const canvas = source === 'side' ? sideCanvasRef.current : profileCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const halfSpan = rect.width * 0.43;
      const dx = clientX - (rect.left + rect.width / 2);
      const clampedU = Math.max(-1, Math.min(1, dx / halfSpan));
      setProbeR(clampedU * FOV_RADIUS_M);
    }
  }, []);

  const makePointerHandlers = (source) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      updateProbeFromPointer(e.clientX, e.clientY, source);
    },
    onPointerMove: (e) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      e.preventDefault();
      updateProbeFromPointer(e.clientX, e.clientY, source);
    },
    onPointerUp: (e) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    },
    onPointerCancel: (e) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    },
  });

  /* -------------------------------------------------------------------------
     实时探针物理遥测值
  ------------------------------------------------------------------------- */
  const absR = Math.abs(probeR);
  const thicknessM = liftM + (absR * absR) / (2 * radius);
  const thicknessNm = thicknessM * 1e9;
  const geomOpdM = 2 * nFilm * thicknessM;
  const halfWaveM = optics.hasNetHalfWave ? lambda * 0.5 : 0;
  const totalOpdM = geomOpdM + halfWaveM;
  const totalOpdInLambda = totalOpdM / lambda;

  const probeResult = useMemo(
    () => computeInterferenceAtD(thicknessM, nFilm, optics, lambda, obsMode, lightMode, monoRgb),
    [thicknessM, nFilm, optics, lambda, obsMode, lightMode, monoRgb]
  );

  // 智能条纹级次判定（完全基于计算出的净半波损失与真实光路模式）
  const interferenceStatus = useMemo(() => {
    if (!optics.hasInterference) {
      return '折射率匹配导致反射相干项 r₁·r₂ = 0，当前无干涉条纹';
    }
    if (lightMode === 'white') {
      const geomOpdNm = geomOpdM * 1e9;
      if (geomOpdNm < 45) {
        return optics.hasNetHalfWave
          ? '零级中心暗斑（各波长均因净半波损失处于极小）'
          : '零级中心白亮斑（各波长均同相相长）';
      }
      if (geomOpdNm > 2200) {
        return '高阶色散重叠区（多级光谱叠加趋近白光）';
      }
      return `复色干涉彩环区（2n₂d = ${geomOpdNm.toFixed(0)} nm）`;
    }

    const nearestInt = Math.round(totalOpdInLambda);
    const nearestHalf = Math.floor(totalOpdInLambda) + 0.5;
    const isReflFullCancel = obsMode === 'reflection' && optics.displayFloorRatio < 0.03;

    if (Math.abs(totalOpdInLambda - nearestInt) < 0.08) {
      return nearestInt === 0
        ? '零级中心亮斑（无净半波损失致相长）'
        : `极大相长干涉 · 第 ${nearestInt} 级亮纹中心`;
    }
    if (Math.abs(totalOpdInLambda - nearestHalf) < 0.08) {
      const darkOrder = optics.hasNetHalfWave
        ? Math.round(geomOpdM / lambda)
        : Math.round(totalOpdInLambda + 0.5);
      if (obsMode === 'transmission') {
        return darkOrder === 0
          ? '零级透射极小暗斑（含直透底光）'
          : `透射极小干涉 · 第 ${darkOrder} 级暗纹中心（含直透底光）`;
      }
      if (darkOrder === 0) {
        return isReflFullCancel
          ? '零级中心暗斑（净半波损失致完全相消）'
          : '零级中心极小暗斑（|r₁|≠|r₂|，存在非零底光）';
      }
      return isReflFullCancel
        ? `完全相消干涉 · 第 ${darkOrder} 级暗纹中心`
        : `极小相消干涉 · 第 ${darkOrder} 级暗纹中心（|r₁|≠|r₂|）`;
    }

    return probeResult.modulation >= 0.5 ? '偏相长干涉区（亮纹过渡带）' : '偏相消干涉区（暗纹过渡带）';
  }, [optics, obsMode, lightMode, geomOpdM, totalOpdInLambda, lambda, probeResult.modulation]);

  if (!isMounted) {
    return (
      <div className="my-8 flex h-[560px] w-full max-w-6xl mx-auto items-center justify-center rounded-3xl border border-slate-800 bg-[#03050a] font-mono text-sm text-cyan-400 animate-pulse">
        正在初始化牛顿环等厚干涉高精度实验室...
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative my-8 w-full max-w-6xl mx-auto rounded-3xl border border-slate-800/90 bg-[#03050a] p-5 md:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.72)] overflow-hidden font-sans text-slate-200"
    >
      {/* 动态微光氛围层 */}
      <div
        className="pointer-events-none absolute -top-28 -left-28 w-80 h-80 rounded-full blur-[120px] opacity-20 transition-colors duration-500"
        style={{ backgroundColor: accentColor }}
      />
      <div className="pointer-events-none absolute -bottom-32 -right-28 w-96 h-96 bg-cyan-600/10 rounded-full blur-[130px]" />

      {/* 顶栏抬头与物理光路模式切换（只选观察位置，不预设中心明暗） */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 mb-5 border-b border-white/10">
        <div>
          <h2 className="text-2xl md:text-3xl font-black tracking-wide bg-clip-text text-transparent bg-gradient-to-r from-white via-sky-200 to-cyan-400">
            牛顿环等厚干涉实验室
          </h2>
          <p className="text-[11px] md:text-xs font-mono text-slate-400 mt-1 tracking-wider">
            NEWTON&apos;S RINGS · FRESNEL AIRY SOLVER · TRI-LAYER (n₁, n₂, n₃) · FOV ±3.8 mm
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 光源类型 */}
          <div className="flex bg-slate-900/90 border border-white/10 rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setLightMode('mono')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                lightMode === 'mono' ? 'bg-cyan-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              单色光
            </button>
            <button
              type="button"
              onClick={() => setLightMode('white')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                lightMode === 'white'
                  ? 'bg-gradient-to-r from-rose-400 via-amber-300 to-sky-400 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              白光复色
            </button>
          </div>

          {/* 观察位置（仅切换上方反射 / 下方透射，中心明暗由下方实时计算输出） */}
          <div className="flex bg-slate-900/90 border border-white/10 rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setObsMode('reflection')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                obsMode === 'reflection' ? 'bg-slate-200 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              反射观察（上方）
            </button>
            <button
              type="button"
              onClick={() => setObsMode('transmission')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                obsMode === 'transmission' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              透射观察（下方）
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-xl text-xs font-mono text-slate-400 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-white/10 transition-colors"
            title="恢复默认实验参数"
          >
            重置
          </button>
        </div>
      </div>

      {/* 实时物理计算结果条（中心明暗与半波损失全部为计算输出量） */}
      <div className="relative z-10 mb-6 rounded-2xl border border-cyan-500/25 bg-slate-900/70 px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-block w-4 h-4 rounded-full border border-white/35 shadow-inner shrink-0"
            style={{
              backgroundColor: `rgb(${centerResult.r}, ${centerResult.g}, ${centerResult.b})`,
            }}
            title="计算得出的中心斑实际色彩与亮度"
          />
          <span className="text-slate-400">中心计算结果 (r=0)：</span>
          <span
            className={`px-2 py-0.5 rounded-md font-bold border ${
              centerResult.tone === 'cyan'
                ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                : centerResult.tone === 'amber'
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-200'
                  : 'bg-slate-800 border-slate-600 text-slate-300'
            }`}
          >
            {centerResult.verdict}
          </span>
          <span className="tabular-nums text-slate-300">
            I(0)/I<sub>max</sub> = {(centerResult.intensity * 100).toFixed(1)}%
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-400">
          <span>
            r<sub>1</sub>={optics.r1 >= 0 ? '+' : ''}
            {optics.r1.toFixed(3)}, r<sub>2</sub>={optics.r2 >= 0 ? '+' : ''}
            {optics.r2.toFixed(3)}
          </span>
          <span className="text-sky-300">{phaseReasonText}</span>
          <span>真实可见度 V = {(optics.realVisibility * 100).toFixed(1)}%</span>
        </div>
      </div>

      {/* 参数控制台：第一行（波长 / 半径 / 抬高 / 经典介质组合预设） */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
        {/* 1. 光源波长 λ */}
        <div
          className={`p-4 rounded-2xl bg-slate-900/55 border border-white/10 flex flex-col justify-between gap-3 transition-opacity ${
            lightMode === 'white' ? 'opacity-45 pointer-events-none' : ''
          }`}
        >
          <div>
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="text-slate-300 font-medium">光源波长 (λ)</span>
              <span
                className="font-mono tabular-nums font-bold px-2 py-0.5 rounded bg-slate-950 border border-slate-800"
                style={{ color: accentColor }}
              >
                {wavelength} nm
              </span>
            </div>
            <input
              type="range"
              min={400}
              max={700}
              step={1}
              value={wavelength}
              onChange={(e) => setWavelength(Number(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background:
                  'linear-gradient(90deg, #6d28d9 0%, #2563eb 20%, #06b6d4 35%, #22c55e 52%, #eab308 68%, #f97316 82%, #ef4444 100%)',
                accentColor,
              }}
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {SPECTRAL_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setWavelength(p.wl)}
                className={`px-2 py-0.5 text-[10px] font-mono rounded border transition-colors ${
                  wavelength === p.wl
                    ? 'bg-white/15 border-white/40 text-white font-bold'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* 2. 透镜曲率半径 R */}
        <div className="p-4 rounded-2xl bg-slate-900/55 border border-white/10 flex flex-col justify-between gap-3">
          <div>
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="text-slate-300 font-medium">透镜曲率半径 (R)</span>
              <span className="font-mono tabular-nums font-bold text-cyan-400 px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                {radius.toFixed(1)} m
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5.0}
              step={0.1}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-400">
            <span>R 越大 → 环越宽疏</span>
            <span>
              r<sub>k</sub> ∝ √R
            </span>
          </div>
        </div>

        {/* 3. 透镜微抬高度 h₀（吞环实验 + 自动演示） */}
        <div className="p-4 rounded-2xl bg-slate-900/55 border border-white/10 flex flex-col justify-between gap-3">
          <div>
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="text-slate-300 font-medium">
                透镜抬高 (h<sub>0</sub>)
              </span>
              <span className="font-mono tabular-nums font-bold text-amber-400 px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                {Math.round(liftNm)} nm
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1200}
              step={1}
              value={liftNm}
              onChange={(e) => {
                setIsAnimatingLift(false);
                setLiftNm(Number(e.target.value));
              }}
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
            />
          </div>
          <div className="flex justify-between items-center text-[10px] font-mono">
            <button
              type="button"
              onClick={handleToggleLiftAnim}
              className={`px-2 py-0.5 rounded border font-bold transition-colors ${
                isAnimatingLift
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-slate-950/80 border-slate-700 text-amber-300 hover:border-amber-400'
              }`}
            >
              {isAnimatingLift ? '⏸ 暂停吞环' : '▶ 自动吞环演示'}
            </button>
            {liftNm > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setIsAnimatingLift(false);
                  setLiftNm(0);
                }}
                className="text-slate-300 hover:text-amber-300 hover:underline font-bold"
              >
                归零贴合
              </button>
            ) : (
              <span className="text-slate-500">增高观察“吞环”</span>
            )}
          </div>
        </div>

        {/* 4. 经典三层介质组合预设 */}
        <div className="p-4 rounded-2xl bg-slate-900/55 border border-white/10 flex flex-col justify-between gap-2.5">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-300 font-medium">经典三层介质组合</span>
            <span className="text-[10px] font-mono text-slate-500">一键切换</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {OPTICAL_SYSTEM_PRESETS.map((p) => {
              const active =
                Math.abs(nLens - p.n1) < 0.005 &&
                Math.abs(nFilm - p.n2) < 0.005 &&
                Math.abs(nPlate - p.n3) < 0.005;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => handleApplyOpticalPreset(p)}
                  className={`px-2 py-1 text-[10px] font-mono rounded-lg border transition-colors ${
                    active
                      ? 'bg-sky-500/25 border-sky-400 text-sky-100 font-bold'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                  title={`${p.desc} (n₁=${p.n1}, n₂=${p.n2}, n₃=${p.n3})`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 参数控制台：第二行（独立调节三层介质折射率 n₁, n₂, n₃） */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 mb-7">
        <div className="px-4 py-3 rounded-2xl bg-slate-900/55 border border-white/10">
          <div className="flex justify-between items-center text-xs mb-1.5">
            <span className="text-slate-300 font-medium">
              平凸透镜折射率 (n<sub>1</sub>)
            </span>
            <span className="font-mono tabular-nums font-bold text-cyan-300">
              {nLens.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={1.0}
            max={2.0}
            step={0.01}
            value={nLens}
            onChange={(e) => setNLens(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
        </div>

        <div className="px-4 py-3 rounded-2xl bg-slate-900/55 border border-white/10">
          <div className="flex justify-between items-center text-xs mb-1.5">
            <span className="text-slate-300 font-medium">
              薄膜介质折射率 (n<sub>2</sub>)
            </span>
            <span className="font-mono tabular-nums font-bold text-sky-300">
              {nFilm.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={1.0}
            max={2.0}
            step={0.01}
            value={nFilm}
            onChange={(e) => setNFilm(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
          />
        </div>

        <div className="px-4 py-3 rounded-2xl bg-slate-900/55 border border-white/10">
          <div className="flex justify-between items-center text-xs mb-1.5">
            <span className="text-slate-300 font-medium">
              平面基板折射率 (n<sub>3</sub>)
            </span>
            <span className="font-mono tabular-nums font-bold text-indigo-300">
              {nPlate.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={1.0}
            max={2.0}
            step={0.01}
            value={nPlate}
            onChange={(e) => setNPlate(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-400"
          />
        </div>
      </div>

      {/* 主视觉实验区：左侧 2D 显微镜视场 + 右侧垂直对齐的剖面与光强曲线 */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 左侧：牛顿环俯视干涉图 */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex justify-between items-center mb-2.5 px-1">
            <span className="text-xs font-bold text-slate-300 font-mono">
              俯视干涉图样（拖拽定位探针）
            </span>
            <button
              type="button"
              onClick={() => setShowOrders((s) => !s)}
              className={`px-2 py-0.5 text-[10px] font-mono rounded border transition-colors ${
                showOrders
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-500'
              }`}
            >
              {showOrders ? '级次标示: 开' : '级次标示: 关'}
            </button>
          </div>
          <div className="relative flex-1 bg-[#03060e] rounded-2xl border border-slate-700/80 p-2 shadow-2xl flex items-center justify-center">
            <canvas
              ref={ringsCanvasRef}
              className="w-full aspect-square rounded-xl cursor-crosshair touch-none block select-none"
              {...makePointerHandlers('rings')}
            />
          </div>
        </div>

        {/* 右侧：严格垂直对齐的 侧剖面光路图 + 光强分布曲线 */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div>
            <div className="flex justify-between items-center mb-2 px-1 gap-2">
              <span className="text-xs font-bold text-slate-300 font-mono">
                三层介质侧剖面（左右拖动扫描厚度 d）
              </span>
              <span className="text-[10px] font-mono text-amber-300/90 text-right">
                {optics.hasInterference
                  ? optics.hasNetHalfWave
                    ? '计算得净附加相位：+π（半波损失生效）'
                    : '计算得净附加相位：0（无净半波损失）'
                  : '折射率匹配（无双光束干涉）'}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-700/80 bg-[#040812] overflow-hidden shadow-xl">
              <canvas
                ref={sideCanvasRef}
                className="w-full block cursor-ew-resize touch-none select-none"
                style={{ height: '228px' }}
                {...makePointerHandlers('side')}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2 px-1 gap-2">
              <span className="text-xs font-bold text-slate-300 font-mono">
                径向光强分布 I(r) / I<sub>max</sub> · 与上方剖面垂直对齐
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {obsMode === 'reflection'
                  ? 'Airy R(δ) 归一化分布'
                  : 'Airy T(δ) = 1−R(δ) 对比增强分布'}
              </span>
            </div>
            <div className="rounded-2xl border border-slate-700/80 bg-[#040812] overflow-hidden shadow-xl">
              <canvas
                ref={profileCanvasRef}
                className="w-full block cursor-ew-resize touch-none select-none"
                style={{ height: '196px' }}
                {...makePointerHandlers('profile')}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 底部数据面板：探针实时遥测 + 可点击吸附的环纹级次表 */}
      <div className="relative z-10 mt-7 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 探针物理遥测卡片 */}
        <div className="lg:col-span-6 rounded-2xl border border-cyan-500/25 bg-slate-900/65 p-5 flex flex-col justify-between font-mono">
          <div>
            <div className="flex flex-wrap justify-between items-center gap-2 border-b border-white/10 pb-3 mb-4">
              <span className="text-sm font-bold text-cyan-300">当前探针光学遥测</span>
              <div className="flex items-center gap-2 text-[11px] tabular-nums">
                <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300">
                  {obsMode === 'reflection' ? '真实 R' : '真实 T'} = {(probeResult.exactRatio * 100).toFixed(2)}%
                </span>
                <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/35 text-rose-300 font-bold">
                  I / I<sub>max</sub> = {(probeResult.intensity * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="bg-slate-950/75 p-3 rounded-xl border border-slate-800">
                <div className="text-slate-500 text-[10px]">径向位置 r</div>
                <div className="text-white font-bold text-sm mt-0.5">{(absR * 1000).toFixed(3)} mm</div>
              </div>
              <div className="bg-slate-950/75 p-3 rounded-xl border border-slate-800">
                <div className="text-slate-500 text-[10px]">
                  局部膜厚 d = h<sub>0</sub> + r<sup>2</sup>/(2R)
                </div>
                <div className="text-cyan-300 font-bold text-sm mt-0.5">{thicknessNm.toFixed(1)} nm</div>
              </div>
              <div className="bg-slate-950/75 p-3 rounded-xl border border-slate-800">
                <div className="text-slate-500 text-[10px]">
                  几何光程差 2n<sub>2</sub>d
                </div>
                <div className="text-slate-200 font-bold text-sm mt-0.5">
                  {(geomOpdM / lambda).toFixed(2)} λ ({(geomOpdM * 1e9).toFixed(0)} nm)
                </div>
              </div>
              <div className="bg-slate-950/75 p-3 rounded-xl border border-slate-800">
                <div className="text-slate-500 text-[10px]">
                  总光程差 Δ {optics.hasNetHalfWave ? '= 2n₂d + λ/2' : '= 2n₂d'}
                </div>
                <div className="text-amber-300 font-bold text-sm mt-0.5">
                  {totalOpdInLambda.toFixed(2)} λ ({(totalOpdM * 1e9).toFixed(0)} nm)
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-slate-950/80 border-l-4 border-rose-400 text-xs text-slate-200 font-sans">
            <span className="text-rose-400 font-bold mr-2">干涉判定：</span>
            {interferenceStatus}
          </div>
        </div>

        {/* 可点击吸附的前五级可见环纹半径表 */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-700/80 bg-slate-900/65 p-5 font-mono flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center border-b border-white/10 pb-3 mb-3 gap-2">
              <span className="text-sm font-bold text-white">
                前五级可见环纹半径 {lightMode === 'white' ? '（按参考 λ）' : ''}
              </span>
              <span className="text-[10px] text-cyan-400">点击视场内半径可精准吸附探针</span>
            </div>

            {!optics.hasInterference ? (
              <div className="py-12 text-center text-xs text-slate-400 bg-slate-950/50 rounded-xl border border-slate-800/80">
                当前存在折射率匹配（r<sub>1</sub>·r<sub>2</sub> = 0），无干涉环纹形成。
                <br />
                <span className="text-slate-500 mt-1 inline-block">
                  请调整 n<sub>1</sub>、n<sub>2</sub>、n<sub>3</sub> 使两界面均存在折射率差。
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs tabular-nums">
                  <thead className="text-slate-400 text-[11px]">
                    <tr>
                      <th className="py-2 text-left pl-2">可见序号</th>
                      <th className="py-2 text-center">暗纹级次与半径 (mm)</th>
                      <th className="py-2 text-center">亮纹级次与半径 (mm)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ringData.map((row) => {
                      const darkInFov = row.darkM !== null && row.darkM <= FOV_RADIUS_M;
                      const brightInFov = row.brightM !== null && row.brightM <= FOV_RADIUS_M;
                      const darkActive = darkInFov && Math.abs(absR - row.darkM) < 0.025e-3;
                      const brightActive = brightInFov && Math.abs(absR - row.brightM) < 0.025e-3;

                      return (
                        <tr key={row.row} className="border-t border-slate-800/90 hover:bg-white/[0.02]">
                          <td className="py-2 pl-2 text-slate-500">第 {row.row} 环</td>
                          <td className="py-1.5 text-center">
                            {row.darkM ? (
                              <button
                                type="button"
                                disabled={!darkInFov}
                                onClick={() => darkInFov && setProbeR(row.darkM)}
                                className={`px-2.5 py-1 rounded-lg border transition-colors ${
                                  !darkInFov
                                    ? 'bg-slate-950/40 border-slate-800/60 text-slate-600 cursor-not-allowed'
                                    : darkActive
                                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                                      : 'bg-slate-950/90 hover:bg-slate-800 border-slate-700 hover:border-cyan-400 text-slate-200'
                                }`}
                                title={darkInFov ? '点击吸附探针至该暗环' : '超出 ±3.8 mm 视场范围'}
                              >
                                <span className="text-slate-500 mr-1.5">k={row.darkOrder}</span>
                                <span className="font-bold">{(row.darkM * 1000).toFixed(3)}</span>
                                {!darkInFov && <span className="ml-1 text-[9px]">超视场</span>}
                              </button>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-1.5 text-center">
                            {row.brightM ? (
                              <button
                                type="button"
                                disabled={!brightInFov}
                                onClick={() => brightInFov && setProbeR(row.brightM)}
                                className={`px-2.5 py-1 rounded-lg border transition-colors ${
                                  !brightInFov
                                    ? 'bg-slate-950/40 border-slate-800/60 text-slate-600 cursor-not-allowed'
                                    : brightActive
                                      ? 'bg-amber-400/20 border-amber-400 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                                      : 'bg-slate-950/90 hover:bg-slate-800 border-slate-700 hover:border-amber-400 text-amber-200'
                                }`}
                                title={brightInFov ? '点击吸附探针至该亮环' : '超出 ±3.8 mm 视场范围'}
                              >
                                <span className="text-amber-500/80 mr-1.5">k={row.brightOrder}</span>
                                <span className="font-bold">{(row.brightM * 1000).toFixed(3)}</span>
                                {!brightInFov && <span className="ml-1 text-[9px]">超视场</span>}
                              </button>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-3 text-[10px] text-slate-500 flex flex-wrap justify-between gap-2">
            <span>
              {optics.hasInterference
                ? optics.hasNetHalfWave
                  ? '当前贴合公式：r_暗 = √(kRλ/n₂) · r_亮 = √[(k−½)Rλ/n₂]'
                  : '当前贴合公式：r_亮 = √(kRλ/n₂) · r_暗 = √[(k−½)Rλ/n₂]'
                : '需满足 n₁ ≠ n₂ 且 n₂ ≠ n₃'}
            </span>
            <span>环纹特征：内疏外密</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NewtonRingsSimulator;