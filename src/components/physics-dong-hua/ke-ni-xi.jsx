 'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Atom,
  Layers,
  Activity,
  Compass,
  Zap,
  ArrowLeftRight,
  Sparkles,
  Crosshair,
  SlidersHorizontal,
  Eye,
  EyeOff,
  BookmarkCheck,
} from 'lucide-react';

/* ============================================================================
 * 柯尼希定理 · 大学力学级全模型交互仿真实验室 (V3.1 Fixed-Camera Edition)
 * 完整覆盖讲义 6 大典例：
 *   1. 板块模型 (摩擦耗散)          4. 等距双杆电磁感应 (指数阻尼)
 *   2. 弹簧双滑块 (弹性势能与反演)   5. 孤立双星系统 (维里定理与引力波负热容)
 *   3. 光滑可动弧形槽 (RK4 拉格朗日) 6. 恒力拉弹簧双滑块 (非惯性系截断弹簧法)
 * ========================================================================== */

const DEFAULT_PARAMS = {
  plank: { m1: 1, m2: 3, v0: 8, muF: 0.2 },
  spring: { m1: 2, m2: 4, v1: 9, v2: -3, k: 150 },
  arc: { m1: 1, m2: 3, v0: 4 },
  rods: { m1: 1, m2: 2, R1: 1, R2: 2, v0: 6, BL: 1.0 },
  binary: { m1: 3, m2: 1, L0: 2.0 },
  forced: { m1: 2, m2: 6, F: 24, k: 150, pullTarget: 'm2' },
};

const MODEL_TABS = [
  { id: 'plank', title: '板块模型', tag: '典例 1 · 摩擦耗散' },
  { id: 'spring', title: '弹簧双滑块', tag: '典例 2 · 速度反演' },
  { id: 'arc', title: '可动弧形槽', tag: '典例 3 · RK4 碰撞同构' },
  { id: 'rods', title: '等距双杆感应', tag: '典例 4 · 电磁阻尼' },
  { id: 'binary', title: '孤立双星系统', tag: '典例 5 · 引力负热容' },
  { id: 'forced', title: '恒力拉弹簧', tag: '典例 6 · 非惯性解耦' },
];

/* ============================================================================
 * 典例 3 专用：光滑可动弧形槽 四阶龙格-库塔 (RK4) 拉格朗日求解器
 * 约化运动方程: (1 - α cos²θ) θ'' + α sinθ cosθ (θ')² + (g/R) sinθ = 0
 * 其中 α = m / (m + M)，严格保证水平动量与总机械能双守恒
 * ========================================================================== */
function buildArcTrajectory(m, M, v0) {
  const g = 10;
  const totalM = m + M;
  const alpha = m / totalM;
  const mu = (m * M) / totalM;
  const vcx = (m * v0) / totalM;
  const hMax = (0.5 * mu * v0 * v0) / (m * g);

  const R = Math.max(1.2, hMax * 1.45);
  const leadDist = 1.65;
  const tContact = v0 > 0.05 ? leadDist / v0 : 0;

  const dt = 0.002;
  const samples = [];
  let theta = 0;
  let omega = v0 / R;
  let X = 0;
  let tLocal = 0;
  let peakTime = tContact;
  let peakTheta = 0;
  let prevOmega = omega;

  const deriv = (th, om) => {
    const c = Math.cos(th);
    const s = Math.sin(th);
    const denom = 1 - alpha * c * c;
    const dOmega = (-alpha * s * c * om * om - (g / R) * s) / denom;
    const dX = vcx - alpha * R * c * om;
    return { dTheta: om, dOmega, dX };
  };

  samples.push({ t: 0, theta: 0, omega, X: 0, vX: 0 });

  for (let i = 0; i < 6000; i++) {
    const k1 = deriv(theta, omega);
    const k2 = deriv(theta + 0.5 * dt * k1.dTheta, omega + 0.5 * dt * k1.dOmega);
    const k3 = deriv(theta + 0.5 * dt * k2.dTheta, omega + 0.5 * dt * k2.dOmega);
    const k4 = deriv(theta + dt * k3.dTheta, omega + dt * k3.dOmega);

    const nextTheta = theta + (dt / 6) * (k1.dTheta + 2 * k2.dTheta + 2 * k3.dTheta + k4.dTheta);
    const nextOmega = omega + (dt / 6) * (k1.dOmega + 2 * k2.dOmega + 2 * k3.dOmega + k4.dOmega);
    const nextX = X + (dt / 6) * (k1.dX + 2 * k2.dX + 2 * k3.dX + k4.dX);
    tLocal += dt;

    if (prevOmega >= 0 && nextOmega < 0) {
      peakTime = tContact + tLocal;
      peakTheta = Math.max(theta, nextTheta);
    }
    prevOmega = nextOmega;

    if (nextTheta <= 0 && nextOmega < 0 && i > 5) {
      const frac = theta / Math.max(theta - nextTheta, 1e-9);
      const tExitLocal = tLocal - dt + frac * dt;
      const XExit = X + frac * (nextX - X);
      const omegaExit = omega + frac * (nextOmega - omega);
      samples.push({
        t: tExitLocal,
        theta: 0,
        omega: omegaExit,
        X: XExit,
        vX: vcx - alpha * R * omegaExit,
      });
      return {
        R,
        leadDist,
        tContact,
        tPeak: peakTime,
        tExit: tContact + tExitLocal,
        XExit,
        hMax,
        peakTheta,
        samples,
      };
    }

    theta = nextTheta;
    omega = nextOmega;
    X = nextX;

    if (i % 2 === 0) {
      samples.push({
        t: tLocal,
        theta,
        omega,
        X,
        vX: vcx - alpha * R * Math.cos(theta) * omega,
      });
    }
  }

  return {
    R,
    leadDist,
    tContact,
    tPeak: peakTime,
    tExit: tContact + tLocal,
    XExit: X,
    hMax,
    peakTheta,
    samples,
  };
}

function sampleArcCurve(traj, tLocal) {
  const arr = traj.samples;
  if (tLocal <= 0) return arr[0];
  const last = arr[arr.length - 1];
  if (tLocal >= last.t) return last;

  let lo = 0;
  let hi = arr.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].t <= tLocal) lo = mid;
    else hi = mid;
  }
  const a = arr[lo];
  const b = arr[hi];
  const f = (tLocal - a.t) / Math.max(b.t - a.t, 1e-9);
  return {
    theta: a.theta + (b.theta - a.theta) * f,
    omega: a.omega + (b.omega - a.omega) * f,
    X: a.X + (b.X - a.X) * f,
    vX: a.vX + (b.vX - a.vX) * f,
  };
}

export default function KonigTheoremLab() {
  const [model, setModel] = useState('plank');
  const [viewMode, setViewMode] = useState('dual'); // 'dual' | 'ground' | 'cm'
  const [instrumentTab, setInstrumentTab] = useState('energy'); // 'energy' | 'phase'
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedScale, setSpeedScale] = useState(0.5);
  const [showVectors, setShowVectors] = useState(true);
  const [showForces, setShowForces] = useState(true);
  const [gwShrink, setGwShrink] = useState(false);

  const [plankP, setPlankP] = useState(DEFAULT_PARAMS.plank);
  const [springP, setSpringP] = useState(DEFAULT_PARAMS.spring);
  const [arcP, setArcP] = useState(DEFAULT_PARAMS.arc);
  const [rodsP, setRodsP] = useState(DEFAULT_PARAMS.rods);
  const [binaryP, setBinaryP] = useState(DEFAULT_PARAMS.binary);
  const [forcedP, setForcedP] = useState(DEFAULT_PARAMS.forced);

  const arcTrajectory = useMemo(
    () => buildArcTrajectory(arcP.m1, arcP.m2, arcP.v0),
    [arcP.m1, arcP.m2, arcP.v0]
  );

  const [hud, setHud] = useState({
    t: 0,
    mu: 0.75,
    vc: 2,
    vRel: 8,
    Ekc: 8,
    EkInt: 24,
    EConv: 0,
    ETot: 32,
    status: '初始化中',
    k1Label: '约化质量 μ',
    k1Val: '0.750 kg',
    k2Label: '质心速度 v_c',
    k2Val: '2.00 m/s',
    k3Label: '相对速度 v_rel',
    k3Val: '8.00 m/s',
    k4Label: '临界物理量',
    k4Val: 'L_min = 12.00 m',
    v1: 8,
    v2: 0,
    u1: 6,
    u2: -2,
    Feff: 6,
    period: 0.628,
    xMax: 0.08,
    chargeQ: 0,
    chargeQMax: 4,
    Qa: 0,
  });

  const sceneCanvasRef = useRef(null);
  const instCanvasRef = useRef(null);
  const rafRef = useRef(null);
  const simTimeRef = useRef(0);
  const lastFrameTsRef = useRef(null);
  const lastHudTsRef = useRef(0);
  const historyRef = useRef([]);
  const sparksRef = useRef([]);
  const starTrailsRef = useRef({ s1: [], s2: [] });

  const cfgRef = useRef({});
  cfgRef.current = {
    model,
    viewMode,
    instrumentTab,
    isPlaying,
    speedScale,
    showVectors,
    showForces,
    gwShrink,
    plankP,
    springP,
    arcP,
    rodsP,
    binaryP,
    forcedP,
    arcTrajectory,
  };

  /* ==========================================================================
   * 全模型精确解析 / RK4 物理内核
   * ======================================================================== */
  const evaluatePhysics = (t, cfg) => {
    const g = 10;

    // ------------------------------------------------------------------------
    // 典例 1：板块模型
    // ------------------------------------------------------------------------
    if (cfg.model === 'plank') {
      const { m1, m2, v0, muF } = cfg.plankP;
      const M = m1 + m2;
      const mu = (m1 * m2) / M;
      const vc = (m1 * v0) / M;
      const f = muF * m1 * g;
      const a1 = -f / m1;
      const a2 = f / m2;
      const tSync = v0 / Math.max(Math.abs(a1 - a2), 1e-6);
      const isSynced = t >= tSync;
      const tEff = Math.min(t, tSync);

      let x1, x2, v1, v2;
      if (!isSynced) {
        v1 = v0 + a1 * tEff;
        v2 = a2 * tEff;
        x1 = v0 * tEff + 0.5 * a1 * tEff * tEff;
        x2 = 0.5 * a2 * tEff * tEff;
      } else {
        const dtA = t - tSync;
        x1 = v0 * tSync + 0.5 * a1 * tSync * tSync + vc * dtA;
        x2 = 0.5 * a2 * tSync * tSync + vc * dtA;
        v1 = vc;
        v2 = vc;
      }

      const xc = (m1 * x1 + m2 * x2) / M;
      const vRel = v1 - v2;
      const slip = Math.max(0, x1 - x2);
      const Ekc = 0.5 * M * vc * vc;
      const EkInt = 0.5 * mu * vRel * vRel;
      const Q = f * slip;
      const Lmin = (0.5 * mu * v0 * v0) / Math.max(f, 1e-6);

      return {
        t,
        mu,
        vc,
        vRel,
        x1,
        x2,
        xc,
        v1,
        v2,
        u1: v1 - vc,
        u2: v2 - vc,
        Ekc,
        EkInt,
        EConv: Q,
        ETot: Ekc + EkInt + Q,
        convLabel: '摩擦内能 Q',
        status: isSynced ? '共速锁定 · 整体向右匀速平动' : '相对滑动 · 内动能转化为内能',
        k4Label: '滑行距离 / 临界板长',
        k4Val: `${slip.toFixed(2)} / ${Lmin.toFixed(2)} m`,
        slip,
        Lmin,
        tSync,
        isSynced,
        fVal: isSynced ? 0 : f,
        maxTime: tSync + 1.8,
      };
    }

    // ------------------------------------------------------------------------
    // 典例 2：弹簧—双滑块模型
    // ------------------------------------------------------------------------
    if (cfg.model === 'spring') {
      const { m1, m2, v1: v10, v2: v20, k } = cfg.springP;
      const M = m1 + m2;
      const mu = (m1 * m2) / M;
      const vc = (m1 * v10 + m2 * v20) / M;
      const vRel0 = v10 - v20;
      const omega = Math.sqrt(k / mu);
      const L0 = 2.4;
      const gap = 1.5;

      let x1, x2, v1, v2, comp = 0;
      let tContact = 0, tPeak = 0, tSep = 0;
      let status = '相向接近';

      if (vRel0 <= 0.05) {
        x1 = -L0 / 2 - gap / 2 + v10 * t;
        x2 = L0 / 2 + gap / 2 + v20 * t;
        v1 = v10;
        v2 = v20;
        status = '无相互作用 (v₁ ≤ v₂)';
      } else {
        tContact = gap / vRel0;
        const halfT = Math.PI / omega;
        tPeak = tContact + halfT * 0.5;
        tSep = tContact + halfT;

        const x1Init = -L0 / 2 - gap / 2;
        const x2Init = L0 / 2 + gap / 2;
        const xc0 = (m1 * x1Init + m2 * x2Init) / M;

        if (t < tContact) {
          x1 = x1Init + v10 * t;
          x2 = x2Init + v20 * t;
          v1 = v10;
          v2 = v20;
          status = '自由接近 · 弹簧处于原长';
        } else if (t <= tSep) {
          const tau = t - tContact;
          const xcNow = xc0 + vc * t;
          comp = (vRel0 / omega) * Math.sin(omega * tau);
          const vRelNow = vRel0 * Math.cos(omega * tau);
          const dist = L0 - comp;
          x1 = xcNow - (m2 / M) * dist;
          x2 = xcNow + (m1 / M) * dist;
          v1 = vc + (m2 / M) * vRelNow;
          v2 = vc - (m1 / M) * vRelNow;
          status =
            Math.abs(tau - halfT * 0.5) < 0.035
              ? '共速临界态 · 势能极大 (E_k\'=0)'
              : tau < halfT * 0.5
                ? '压缩蓄能阶段 · 内动能 → 势能'
                : '弹性反弹阶段 · 势能 → 内动能';
        } else {
          const dtA = t - tSep;
          const xcSep = xc0 + vc * tSep;
          v1 = 2 * vc - v10;
          v2 = 2 * vc - v20;
          x1 = xcSep - (m2 / M) * L0 + v1 * dtA;
          x2 = xcSep + (m1 / M) * L0 + v2 * dtA;
          status = '恢复原长 · 质心系严格速度反演';
        }
      }

      const xc = (m1 * x1 + m2 * x2) / M;
      const vRel = v1 - v2;
      const Ekc = 0.5 * M * vc * vc;
      const EkInt = 0.5 * mu * vRel * vRel;
      const Ep = 0.5 * k * comp * comp;

      return {
        t,
        mu,
        vc,
        vRel,
        x1,
        x2,
        xc,
        v1,
        v2,
        u1: v1 - vc,
        u2: v2 - vc,
        Ekc,
        EkInt,
        EConv: Ep,
        ETot: Ekc + EkInt + Ep,
        convLabel: '弹性势能 E_p',
        status,
        k4Label: '原长末速 (v₁\', v₂\')',
        k4Val: `${(2 * vc - v10).toFixed(1)}, ${(2 * vc - v20).toFixed(1)} m/s`,
        L0,
        comp,
        springF: k * comp,
        v10,
        v20,
        tContact,
        tPeak,
        tSep,
        maxTime: Math.max(0.85, tSep + 0.35),
      };
    }

    // ------------------------------------------------------------------------
    // 典例 3：光滑可动弧形槽 (RK4 拉格朗日精确求解)
    // ------------------------------------------------------------------------
    if (cfg.model === 'arc') {
      const { m1: m, m2: M, v0 } = cfg.arcP;
      const traj = cfg.arcTrajectory;
      const totalM = m + M;
      const mu = (m * M) / totalM;
      const vcx = (m * v0) / totalM;

      let x1, y1, x2, v1x, v1y, v2x, theta = 0;
      let status = '水平入射';

      if (t < traj.tContact) {
        x2 = 0;
        v2x = 0;
        x1 = -traj.leadDist + v0 * t;
        y1 = 0;
        v1x = v0;
        v1y = 0;
        status = '水平入射 · 尚未接触弧形槽';
      } else if (t <= traj.tExit) {
        const s = sampleArcCurve(traj, t - traj.tContact);
        theta = s.theta;
        x2 = s.X;
        v2x = s.vX;
        x1 = x2 + traj.R * Math.sin(theta);
        y1 = traj.R * (1 - Math.cos(theta));
        v1x = v2x + traj.R * Math.cos(theta) * s.omega;
        v1y = traj.R * Math.sin(theta) * s.omega;

        if (Math.abs(t - traj.tPeak) < 0.04) {
          status = '最高点临界态 · 水平共速 (v_y=0)';
        } else if (t < traj.tPeak) {
          status = '沿弧槽爬升 · 水平内动能 → 重力势能';
        } else {
          status = '沿弧槽下滑 · 重力势能 → 水平内动能';
        }
      } else {
        const dtA = t - traj.tExit;
        v2x = 2 * vcx;
        v1x = 2 * vcx - v0;
        v1y = 0;
        x2 = traj.XExit + v2x * dtA;
        x1 = traj.XExit + v1x * dtA;
        y1 = 0;
        status = '平滑脱离 · 严格同构于弹性正碰';
      }

      const xc = (m * x1 + M * x2) / totalM;
      const vRelX = v1x - v2x;
      const Ekc = 0.5 * totalM * vcx * vcx;
      const EkInt = 0.5 * mu * vRelX * vRelX + 0.5 * m * v1y * v1y;
      const Ep = m * g * y1;

      return {
        t,
        mu,
        vc: vcx,
        vRel: vRelX,
        x1,
        y1,
        x2,
        xc,
        v1: v1x,
        v1y,
        v2: v2x,
        u1: v1x - vcx,
        u2: v2x - vcx,
        theta,
        R: traj.R,
        hMax: traj.hMax,
        Ekc,
        EkInt,
        EConv: Ep,
        ETot: Ekc + EkInt + Ep,
        convLabel: '重力势能 mgh',
        status,
        k4Label: '最大高度 / 脱离末速',
        k4Val: `${traj.hMax.toFixed(2)}m · (${(2 * vcx - v0).toFixed(1)}, ${(2 * vcx).toFixed(1)})`,
        tPeak: traj.tPeak,
        tExit: traj.tExit,
        maxTime: traj.tExit + 0.75,
      };
    }

    // ------------------------------------------------------------------------
    // 典例 4：等距双杆电磁感应 (精确指数解析解)
    // ------------------------------------------------------------------------
    if (cfg.model === 'rods') {
      const { m1: ma, m2: mb, R1: Ra, R2: Rb, v0, BL } = cfg.rodsP;
      const M = ma + mb;
      const mu = (ma * mb) / M;
      const vc = (ma * v0) / M;
      const Rtot = Ra + Rb;
      const tau = (mu * Rtot) / Math.max(BL * BL, 0.05);

      const expTerm = Math.exp(-t / tau);
      const vRel = v0 * expTerm;
      const v1 = vc + (mb / M) * vRel;
      const v2 = vc - (ma / M) * vRel;

      const maxDeltaX = v0 * tau;
      const initSep = maxDeltaX + 2.8;
      const deltaX = maxDeltaX * (1 - expTerm);

      const xc = vc * t;
      const sepNow = initSep - deltaX;
      const x1 = xc - (mb / M) * sepNow;
      const x2 = xc + (ma / M) * sepNow;

      const currentI = (BL * vRel) / Rtot;
      const fAmp = BL * currentI;
      const chargeQ = (mu * (v0 - vRel)) / Math.max(BL, 0.05);
      const chargeQMax = (mu * v0) / Math.max(BL, 0.05);

      const Ekc = 0.5 * M * vc * vc;
      const EkInt = 0.5 * mu * vRel * vRel;
      const QJoule = 0.5 * mu * (v0 * v0 - vRel * vRel);
      const Qa = (Ra / Rtot) * QJoule;
      const Qb = (Rb / Rtot) * QJoule;

      return {
        t,
        mu,
        vc,
        vRel,
        x1,
        x2,
        xc,
        v1,
        v2,
        u1: v1 - vc,
        u2: v2 - vc,
        Ekc,
        EkInt,
        EConv: QJoule,
        ETot: Ekc + EkInt + QJoule,
        convLabel: '回路焦耳热 Q_总',
        status: vRel / v0 < 0.04 ? '渐近共速 · 双棒向右匀速前行' : '电磁阻尼 · 指数趋近共速',
        k4Label: '迁移电荷 q / 棒a发热量',
        k4Val: `${chargeQ.toFixed(2)} C · Q_a=${Qa.toFixed(1)} J`,
        tau,
        currentI,
        fAmp,
        chargeQ,
        chargeQMax,
        Qa,
        Qb,
        deltaX,
        maxDeltaX,
        initSep,
        maxTime: Math.min(10, tau * 3.5),
      };
    }

    // ------------------------------------------------------------------------
    // 典例 5：孤立双星系统 (维里定理与引力波辐射收缩)
    // ------------------------------------------------------------------------
    if (cfg.model === 'binary') {
      const { m1, m2, L0 } = cfg.binaryP;
      const G = 12;
      const M = m1 + m2;
      const mu = (m1 * m2) / M;

      const shrinkDur = 7.5;
      const progress = cfg.gwShrink ? Math.min(1, t / shrinkDur) : 0;
      const currentL = L0 * (1 - 0.5 * progress);
      const r1 = (m2 / M) * currentL;
      const r2 = (m1 / M) * currentL;
      const omega = Math.sqrt((G * M) / Math.pow(currentL, 3));

      let theta;
      if (!cfg.gwShrink) {
        theta = omega * t;
      } else {
        const omega0 = Math.sqrt((G * M) / Math.pow(L0, 3));
        const tS = Math.min(t, shrinkDur);
        const s = 1 - 0.5 * (tS / shrinkDur);
        const thetaS = omega0 * 4 * shrinkDur * (1 / Math.sqrt(s) - 1);
        const omegaEnd = Math.sqrt((G * M) / Math.pow(L0 * 0.5, 3));
        theta = thetaS + omegaEnd * Math.max(0, t - shrinkDur);
      }

      const vRel = omega * currentL;
      const EkInt = 0.5 * mu * vRel * vRel;
      const EpBinary = -(G * m1 * m2) / currentL;
      const ETotBinary = EkInt + EpBinary;
      const EInit = -(G * m1 * m2) / (2 * L0);
      const radEnergy = Math.max(0, EInit - ETotBinary);

      return {
        t,
        mu,
        vc: 0,
        vRel,
        r1,
        r2,
        theta,
        omega,
        currentL,
        L0,
        Ekc: 0,
        EkInt,
        EConv: radEnergy,
        ETot: EkInt + radEnergy,
        EpBinary,
        ETotBinary,
        radEnergy,
        convLabel: '辐射引力波 ΔE',
        status: cfg.gwShrink
          ? progress < 1
            ? '引力波旋进 · 轨道收缩且公转加速'
            : '收缩至 L₀/2 · 辐射能量 = Gm₁m₂/2L₀'
          : '稳定绕转 · 质心静止 (E_k = -½E_p)',
        k4Label: '角速度 ω / 间距 L',
        k4Val: `${omega.toFixed(2)} rad/s · ${currentL.toFixed(2)}`,
        progress,
        maxTime: 999,
      };
    }

    // ------------------------------------------------------------------------
    // 典例 6：恒力拉动弹簧—双滑块耦合系统
    // ------------------------------------------------------------------------
    const { m1, m2, F, k, pullTarget } = cfg.forcedP;
    const M = m1 + m2;
    const mu = (m1 * m2) / M;
    const omega = Math.sqrt(k / mu);
    const period = (2 * Math.PI) / omega;
    const isPullRight = pullTarget === 'm2';

    const ac = isPullRight ? F / M : -F / M;
    const Feff = isPullRight ? (m1 / M) * F : (m2 / M) * F;
    const x0 = Feff / k;
    const xMax = 2 * x0;

    const xc = 0.5 * ac * t * t;
    const vc = ac * t;

    const xExt = x0 * (1 - Math.cos(omega * t));
    const vExt = x0 * omega * Math.sin(omega * t);
    const L0 = 1.65;

    const dist = L0 + xExt;
    const x1 = xc - (m2 / M) * dist;
    const x2 = xc + (m1 / M) * dist;
    const v1 = vc - (m2 / M) * vExt;
    const v2 = vc + (m1 / M) * vExt;

    const Ekc = 0.5 * M * vc * vc;
    const EkInt = 0.5 * mu * vExt * vExt;
    const Ep = 0.5 * k * xExt * xExt;

    const phase = (omega * t) % (2 * Math.PI);
    let status = '相对拉伸 · 整体加速平动 + 弹簧伸长';
    if (Math.abs(phase - Math.PI) < 0.16) status = '首次共速临界 · 达到最大伸长 x_max';
    else if (Math.abs(phase - Math.PI * 0.5) < 0.16) status = '共加速平衡位 · 相对速率极大';
    else if (phase > Math.PI) status = '相对回缩 · 整体加速 + 弹簧收缩';

    return {
      t,
      mu,
      vc,
      ac,
      vRel: v2 - v1,
      x1,
      x2,
      xc,
      v1,
      v2,
      u1: v1 - vc,
      u2: v2 - vc,
      Ekc,
      EkInt,
      EConv: Ep,
      ETot: Ekc + EkInt + Ep,
      convLabel: '弹性势能 E_p',
      status,
      k4Label: '最大伸长 / 半周期',
      k4Val: `${xMax.toFixed(3)} m · ${(period / 2).toFixed(3)} s`,
      Feff,
      xExt,
      vExt,
      x0,
      xMax,
      period,
      L0,
      isPullRight,
      k1: (k * M) / m2,
      k2: (k * M) / m1,
      maxTime: period * 2.2,
    };
  };

  /* ==========================================================================
   * 相机视图解耦核心：
   *   - 实验室地面惯性系 (!isCM)：绝对静止机位，提前包络整个运动周期 [minX, maxX]
   *   - 质心参考系 (isCM)：相机严格锁定于质心 phys.xc，聚焦内部相对运动
   * ======================================================================== */
  const computeCameraTransform = (w, h, groundY, oy, phys, cfg, isCM) => {
    const usableW = Math.max(120, w - 56);
    const usableHAboveGround = Math.max(60, groundY - oy - 48);

    // 1. 质心参考系：相机中心永远跟随 phys.xc，按相对运动幅度自动匹配最佳缩放
    if (isCM) {
      let halfSpanM = 4.0;
      if (cfg.model === 'plank') {
        // t=0 时木板向右延伸 Lmin+1.6；共速后物块和木板分布在质心两侧
        halfSpanM = Math.max(phys.Lmin + 2.4, 7.0);
      } else if (cfg.model === 'spring') {
        const p0 = evaluatePhysics(0, cfg);
        const pEnd = evaluatePhysics(phys.maxTime, cfg);
        halfSpanM = Math.max(
          Math.abs(p0.x1 - p0.xc),
          Math.abs(p0.x2 - p0.xc),
          Math.abs(pEnd.x1 - pEnd.xc),
          Math.abs(pEnd.x2 - pEnd.xc),
          3.2
        ) + 1.0;
      } else if (cfg.model === 'arc') {
        const p0 = evaluatePhysics(0, cfg);
        const pEnd = evaluatePhysics(phys.maxTime, cfg);
        halfSpanM = Math.max(
          Math.abs(p0.x1 - p0.xc),
          Math.abs(p0.x2 + phys.R + 0.5 - p0.xc),
          Math.abs(pEnd.x1 - pEnd.xc),
          Math.abs(pEnd.x2 + phys.R + 0.5 - pEnd.xc),
          2.6
        ) + 0.7;
      } else if (cfg.model === 'rods') {
        const M = cfg.rodsP.m1 + cfg.rodsP.m2;
        const maxSide = Math.max(cfg.rodsP.m1, cfg.rodsP.m2) / M;
        halfSpanM = phys.initSep * maxSide + 2.2;
      } else if (cfg.model === 'forced') {
        const M = cfg.forcedP.m1 + cfg.forcedP.m2;
        const visMaxDist = phys.L0 + phys.xMax * 4.2;
        halfSpanM = visMaxDist * (Math.max(cfg.forcedP.m1, cfg.forcedP.m2) / M) + 1.4;
      }

      let ppm = (usableW * 0.48) / Math.max(halfSpanM, 1);
      if (cfg.model === 'arc') {
        ppm = Math.min(ppm, (usableHAboveGround * 0.88) / Math.max(phys.R, 0.8));
      }
      return { cameraX: phys.xc, ppm };
    }

    // 2. 实验室地面惯性系：静态固定机位，cameraX 恒为常量，绝不随时间漂移！
    const p0 = evaluatePhysics(0, cfg);
    const pEnd = evaluatePhysics(phys.maxTime, cfg);
    let minX = -2;
    let maxX = 10;

    if (cfg.model === 'plank') {
      minX = -1.6;
      maxX = pEnd.x2 + phys.Lmin + 2.2;
    } else if (cfg.model === 'spring') {
      minX = Math.min(p0.x1, pEnd.x1) - 1.3;
      maxX = Math.max(p0.x2, pEnd.x2) + 1.3;
    } else if (cfg.model === 'arc') {
      minX = Math.min(p0.x1, pEnd.x1, p0.x2) - 0.8;
      maxX = Math.max(p0.x2, pEnd.x2) + phys.R + 1.1;
    } else if (cfg.model === 'rods') {
      minX = Math.min(p0.x1, pEnd.x1) - 2.0;
      maxX = Math.max(p0.x2, pEnd.x2) + 2.0;
    } else if (cfg.model === 'forced') {
      const M = cfg.forcedP.m1 + cfg.forcedP.m2;
      const visMaxDist = phys.L0 + phys.xMax * 4.2;
      const x1Start = p0.xc - (cfg.forcedP.m2 / M) * phys.L0;
      const x2Start = p0.xc + (cfg.forcedP.m1 / M) * phys.L0;
      const x1End = pEnd.xc - (cfg.forcedP.m2 / M) * visMaxDist;
      const x2End = pEnd.xc + (cfg.forcedP.m1 / M) * visMaxDist;
      minX = Math.min(x1Start, x1End) - 1.2;
      maxX = Math.max(x2Start, x2End) + 1.2;
    }

    const span = Math.max(maxX - minX, 4.0);
    let ppm = usableW / span;
    if (cfg.model === 'arc') {
      ppm = Math.min(ppm, (usableHAboveGround * 0.88) / Math.max(phys.R, 0.8));
    }
    const fixedCenterX = (minX + maxX) * 0.5;
    return { cameraX: fixedCenterX, ppm };
  };

  /* ==========================================================================
   * 重置、步进与关键临界态跳转
   * ======================================================================== */
  const resetSim = (autoPlay = true) => {
    simTimeRef.current = 0;
    lastFrameTsRef.current = null;
    historyRef.current = [];
    sparksRef.current = [];
    starTrailsRef.current = { s1: [], s2: [] };
    setIsPlaying(autoPlay);
  };

  const handleSelectModel = (next) => {
    setModel(next);
    setGwShrink(false);
    if (next === 'spring' || next === 'forced') setSpeedScale(0.25);
    else if (next === 'arc') setSpeedScale(0.55);
    else setSpeedScale(0.6);
    resetSim(true);
  };

  const jumpToTime = (targetT) => {
    const cfg = cfgRef.current;
    simTimeRef.current = Math.max(0, targetT);
    lastFrameTsRef.current = null;
    setIsPlaying(false);

    const rebuilt = [];
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const ti = (targetT * i) / steps;
      const p = evaluatePhysics(ti, cfg);
      rebuilt.push(makeHistoryPoint(p));
    }
    historyRef.current = rebuilt;
  };

  const stepForward = () => {
    setIsPlaying(false);
    const stepDt = model === 'spring' || model === 'forced' ? 0.015 : 0.04;
    simTimeRef.current += stepDt;
    const p = evaluatePhysics(simTimeRef.current, cfgRef.current);
    historyRef.current.push(makeHistoryPoint(p));
    if (historyRef.current.length > 320) historyRef.current.shift();
  };

  const makeHistoryPoint = (p) => ({
    t: p.t,
    Ekc: p.Ekc,
    EkInt: p.EkInt,
    EConv: p.EConv,
    v1: p.v1 || 0,
    v2: p.v2 || 0,
    xExt: p.xExt || 0,
    vExt: p.vExt || 0,
    EpBinary: p.EpBinary || 0,
    ETotBinary: p.ETotBinary || 0,
    currentL: p.currentL || 2,
    currentI: p.currentI || 0,
  });

  const getKeyMoments = () => {
    const p0 = evaluatePhysics(0, cfgRef.current);
    if (model === 'plank') {
      return [
        { label: '初态 t=0', t: 0 },
        { label: '半程滑动', t: p0.tSync * 0.5 },
        { label: '共速临界态', t: p0.tSync },
      ];
    }
    if (model === 'spring') {
      return [
        { label: '即将接触', t: Math.max(0, p0.tContact - 0.02) },
        { label: '压缩最短 (共速)', t: p0.tPeak },
        { label: '恢复原长 (反演)', t: p0.tSep + 0.02 },
      ];
    }
    if (model === 'arc') {
      return [
        { label: '底端入射', t: arcTrajectory.tContact },
        { label: '最高点 (共速)', t: arcTrajectory.tPeak },
        { label: '底端脱离 (反演)', t: arcTrajectory.tExit + 0.05 },
      ];
    }
    if (model === 'rods') {
      return [
        { label: '初态 t=0', t: 0 },
        { label: '1 倍时间常数 τ', t: p0.tau },
        { label: '渐近稳定态 (3τ)', t: p0.tau * 3 },
      ];
    }
    if (model === 'forced') {
      return [
        { label: '初态 t=0', t: 0 },
        { label: '共加速平衡 (T/4)', t: p0.period * 0.25 },
        { label: '最大伸长 (T/2)', t: p0.period * 0.5 },
      ];
    }
    return [];
  };

  useEffect(() => {
    simTimeRef.current = 0;
    historyRef.current = [];
    sparksRef.current = [];
    starTrailsRef.current = { s1: [], s2: [] };
  }, [plankP, springP, arcP, rodsP, binaryP, forcedP]);

  /* ==========================================================================
   * 60fps 高清 Retina 渲染主循环
   * ======================================================================== */
  useEffect(() => {
    const sCanvas = sceneCanvasRef.current;
    const iCanvas = instCanvasRef.current;
    if (!sCanvas || !iCanvas) return;

    const sCtx = sCanvas.getContext('2d');
    const iCtx = iCanvas.getContext('2d');

    const syncCanvasDpr = (canvas, ctx) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

    const ro = new ResizeObserver(() => {
      syncCanvasDpr(sCanvas, sCtx);
      syncCanvasDpr(iCanvas, iCtx);
    });
    ro.observe(sCanvas);
    ro.observe(iCanvas);
    syncCanvasDpr(sCanvas, sCtx);
    syncCanvasDpr(iCanvas, iCtx);

    const tick = (ts) => {
      if (lastFrameTsRef.current === null) lastFrameTsRef.current = ts;
      const rawDt = Math.min((ts - lastFrameTsRef.current) / 1000, 0.05);
      lastFrameTsRef.current = ts;

      const cfg = cfgRef.current;
      const simDt = cfg.isPlaying ? rawDt * cfg.speedScale : 0;

      if (cfg.isPlaying) {
        simTimeRef.current += simDt;
      }

      let phys = evaluatePhysics(simTimeRef.current, cfg);

      if (cfg.isPlaying && cfg.model !== 'binary' && simTimeRef.current > phys.maxTime) {
        simTimeRef.current = 0;
        historyRef.current = [];
        sparksRef.current = [];
        phys = evaluatePhysics(0, cfg);
      }

      if (cfg.isPlaying || historyRef.current.length === 0) {
        const lastH = historyRef.current[historyRef.current.length - 1];
        if (!lastH || Math.abs(phys.t - lastH.t) > 0.004) {
          historyRef.current.push(makeHistoryPoint(phys));
          if (historyRef.current.length > 320) historyRef.current.shift();
        }
      }

      if (cfg.model === 'plank' && cfg.isPlaying) {
        updateFrictionSparks(sparksRef.current, phys, rawDt);
      }

      if (cfg.model === 'binary' && cfg.isPlaying) {
        const tr = starTrailsRef.current;
        tr.s1.push({ x: -phys.r1 * Math.cos(phys.theta), y: -phys.r1 * Math.sin(phys.theta) });
        tr.s2.push({ x: phys.r2 * Math.cos(phys.theta), y: phys.r2 * Math.sin(phys.theta) });
        if (tr.s1.length > 75) tr.s1.shift();
        if (tr.s2.length > 75) tr.s2.shift();
      }

      syncCanvasDpr(sCanvas, sCtx);
      syncCanvasDpr(iCanvas, iCtx);
      renderPhysicsViewport(sCtx, sCanvas.clientWidth, sCanvas.clientHeight, phys, cfg);
      renderInstrumentViewport(
        iCtx,
        iCanvas.clientWidth,
        iCanvas.clientHeight,
        phys,
        historyRef.current,
        cfg
      );

      if (ts - lastHudTsRef.current > 60) {
        setHud({
          t: phys.t,
          mu: phys.mu,
          vc: phys.vc,
          vRel: phys.vRel,
          Ekc: phys.Ekc,
          EkInt: phys.EkInt,
          EConv: phys.EConv,
          ETot: phys.ETot,
          status: phys.status,
          k1Label: '约化质量 μ',
          k1Val: `${phys.mu.toFixed(3)} kg`,
          k2Label: cfg.model === 'arc' ? '水平质心速 v_cx' : '质心速度 v_c',
          k2Val: `${phys.vc.toFixed(2)} m/s`,
          k3Label: '相对速度 v_rel',
          k3Val: `${phys.vRel.toFixed(2)} m/s`,
          k4Label: phys.k4Label,
          k4Val: phys.k4Val,
          v1: phys.v1 || 0,
          v2: phys.v2 || 0,
          u1: phys.u1 || 0,
          u2: phys.u2 || 0,
          Feff: phys.Feff || 0,
          period: phys.period || 0,
          xMax: phys.xMax || 0,
          chargeQ: phys.chargeQ || 0,
          chargeQMax: phys.chargeQMax || 0,
          Qa: phys.Qa || 0,
        });
        lastHudTsRef.current = ts;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, []);

  /* ==========================================================================
   * 摩擦火花粒子系统（基于真实世界坐标，双参考系自动同步）
   * ======================================================================== */
  const updateFrictionSparks = (sparks, phys, dt) => {
    if (!phys.isSynced && Math.abs(phys.vRel) > 0.25) {
      const count = Math.ceil(Math.abs(phys.vRel) * 0.4);
      for (let i = 0; i < count; i++) {
        sparks.push({
          wx: phys.x1 + (Math.random() - 0.5) * 0.4,
          vxW: phys.v2 - (1.2 + Math.random() * 2.8),
          oy: 0,
          vyPx: -(30 + Math.random() * 50),
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
        });
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.wx += s.vxW * dt;
      s.oy += s.vyPx * dt;
      s.vyPx += 170 * dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }
  };

  /* ==========================================================================
   * 左侧主物理视窗：上屏固定地面惯性系 + 下屏锁定质心参考系
   * ======================================================================== */
  const renderPhysicsViewport = (ctx, w, h, phys, cfg) => {
    ctx.clearRect(0, 0, w, h);

    if (cfg.model === 'binary') {
      drawBinaryViewport(ctx, 0, 0, w, h, phys, cfg);
      return;
    }

    if (cfg.viewMode === 'dual') {
      const halfH = Math.floor(h / 2);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, halfH);
      ctx.clip();
      drawFramePane(ctx, 0, 0, w, halfH, phys, cfg, false);
      ctx.restore();

      ctx.fillStyle = '#0f1d33';
      ctx.fillRect(0, halfH - 1, w, 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.4)';
      ctx.fillRect(w * 0.5 - 65, halfH - 1, 130, 2);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, halfH, w, h - halfH);
      ctx.clip();
      drawFramePane(ctx, 0, halfH, w, h - halfH, phys, cfg, true);
      ctx.restore();
    } else {
      drawFramePane(ctx, 0, 0, w, h, phys, cfg, cfg.viewMode === 'cm');
    }
  };

  const drawFramePane = (ctx, ox, oy, w, h, phys, cfg, isCM) => {
    const grad = ctx.createLinearGradient(ox, oy, ox, oy + h);
    if (!isCM) {
      grad.addColorStop(0, '#040914');
      grad.addColorStop(1, '#081326');
    } else {
      grad.addColorStop(0, '#090b17');
      grad.addColorStop(1, '#111428');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, w, h);

    const groundY = oy + h * (cfg.model === 'arc' ? 0.78 : cfg.model === 'rods' ? 0.54 : 0.72);
    const { cameraX, ppm } = computeCameraTransform(w, h, groundY, oy, phys, cfg, isCM);
    const toX = (wx) => ox + w * 0.5 + (wx - cameraX) * ppm;

    // 背景科研网格：
    // - 地面惯性系：绝对静止不动（固定机位）
    // - 质心参考系：同样锁定于质心坐标系（相对原点不动）
    ctx.save();
    ctx.strokeStyle = isCM ? 'rgba(245, 158, 11, 0.055)' : 'rgba(56, 189, 248, 0.055)';
    ctx.lineWidth = 1;
    const gridPx = 36;
    for (let gx = ox; gx < ox + w + gridPx; gx += gridPx) {
      ctx.beginPath();
      ctx.moveTo(gx, oy);
      ctx.lineTo(gx, oy + h);
      ctx.stroke();
    }
    for (let gy = oy; gy < oy + h; gy += gridPx) {
      ctx.beginPath();
      ctx.moveTo(ox, gy);
      ctx.lineTo(ox + w, gy);
      ctx.stroke();
    }
    ctx.restore();

    if (cfg.model !== 'rods') {
      drawLabTrack(ctx, ox, w, groundY, cameraX, phys.xc, ppm, isCM, cfg.model);
    }

    if (cfg.model === 'plank') {
      drawPlankEntities(ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM);
    } else if (cfg.model === 'spring') {
      drawSpringEntities(ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM);
    } else if (cfg.model === 'arc') {
      drawArcEntities(ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM);
    } else if (cfg.model === 'rods') {
      drawRodsEntities(ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM);
    } else if (cfg.model === 'forced') {
      drawForcedEntities(ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM);
    }

    // 统一绘制质心基准轴 CM（地面系中真实随物体移动，质心系中钉死在正中央）
    const cmX = toX(phys.xc);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cmX, oy + 32);
    ctx.lineTo(cmX, oy + h - 10);
    ctx.stroke();
    ctx.setLineDash([]);

    const cmDotY = cfg.model === 'rods' ? groundY : groundY - 11;
    ctx.fillStyle = '#f43f5e';
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cmX, cmDotY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (!isCM && cfg.showVectors && Math.abs(phys.vc) > 0.08) {
      const vcLen = Math.max(-72, Math.min(72, phys.vc * 9));
      drawVectorArrow(
        ctx,
        cmX,
        oy + 42,
        cmX + vcLen,
        oy + 42,
        '#fb7185',
        `v_c=${phys.vc.toFixed(1)}`,
        -7
      );
    } else if (isCM) {
      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('CM (u_c ≡ 0)', cmX + 6, oy + 44);
    }
    ctx.restore();

    drawPillBadge(
      ctx,
      ox + 12,
      oy + 10,
      isCM
        ? cfg.model === 'forced'
          ? '非惯性质心系 · 质心固定中央 (引入惯性力 -mᵢa_c)'
          : '质心参考系 · 质心固定中央 (Σmᵢuᵢ ≡ 0，纯内部对称运动)'
        : '实验室地面惯性系 · 地面静止，观察物体与质心真实平动',
      isCM ? '#f59e0b' : '#38bdf8'
    );
  };

  /* --------------------------------------------------------------------------
   * 导轨与刻度标尺：
   *   - 地面惯性系：标尺 100% 静态固定不动
   *   - 质心参考系：CM 相对标尺静止，导轨内部以极淡斜纹示意地面以 -v_c 退行
   * ------------------------------------------------------------------------ */
  const drawLabTrack = (ctx, ox, w, groundY, cameraX, xc, ppm, isCM, modelId) => {
    ctx.save();
    const railGrad = ctx.createLinearGradient(0, groundY, 0, groundY + 12);
    railGrad.addColorStop(0, '#1e293b');
    railGrad.addColorStop(1, '#090f1d');
    ctx.fillStyle = railGrad;
    ctx.fillRect(ox, groundY, w, 12);

    // 仅在质心参考系中，于导轨夹层内绘制随地面退行的微小暗纹，传达“参考系在随质心移动”
    if (isCM) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, groundY + 1, w, 10);
      ctx.clip();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.lineWidth = 1.2;
      const stripeStep = 22;
      const shift = -((xc * ppm) % stripeStep);
      for (let sx = ox + shift - stripeStep; sx < ox + w + stripeStep; sx += stripeStep) {
        ctx.beginPath();
        ctx.moveTo(sx, groundY + 11);
        ctx.lineTo(sx + 6, groundY + 1);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.strokeStyle = isCM ? 'rgba(245, 158, 11, 0.5)' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, groundY);
    ctx.lineTo(ox + w, groundY);
    ctx.stroke();

    // 根据缩放比例自动挑选舒适的刻度步长（避免文字重叠）
    const rawStep = 58 / Math.max(ppm, 1);
    const niceSteps = [0.5, 1, 2, 5, 10];
    const stepM = niceSteps.find((s) => s >= rawStep) || 10;

    ctx.font = '9.5px ui-monospace, SFMono-Regular, monospace';

    if (!isCM) {
      // 固定世界坐标刻度（完全静止）
      const startM = Math.floor((cameraX - w / (2 * ppm)) / stepM) * stepM;
      const endM = Math.ceil((cameraX + w / (2 * ppm)) / stepM) * stepM;
      for (let m = startM; m <= endM + 1e-6; m += stepM) {
        const sx = ox + w * 0.5 + (m - cameraX) * ppm;
        const isOrigin = Math.abs(m) < 1e-6;
        ctx.strokeStyle = isOrigin ? 'rgba(56, 189, 248, 0.75)' : 'rgba(148, 163, 184, 0.35)';
        ctx.beginPath();
        ctx.moveTo(sx, groundY);
        ctx.lineTo(sx, groundY + (isOrigin ? 10 : 6));
        ctx.stroke();
        ctx.fillStyle = isOrigin ? '#7dd3fc' : 'rgba(148, 163, 184, 0.55)';
        const txt = isOrigin ? '0m' : `${Number.isInteger(m) ? m : m.toFixed(1)}m`;
        ctx.fillText(txt, sx - 9, groundY + 21);
      }
    } else {
      // 固定于质心原点的相对坐标刻度
      const halfSpan = Math.ceil(w / (2 * ppm) / stepM) * stepM;
      for (let rm = -halfSpan; rm <= halfSpan + 1e-6; rm += stepM) {
        const sx = ox + w * 0.5 + rm * ppm;
        const isZero = Math.abs(rm) < 1e-6;
        ctx.strokeStyle = isZero ? 'rgba(244, 63, 94, 0.8)' : 'rgba(245, 158, 11, 0.3)';
        ctx.beginPath();
        ctx.moveTo(sx, groundY);
        ctx.lineTo(sx, groundY + (isZero ? 10 : 6));
        ctx.stroke();
        ctx.fillStyle = isZero ? '#fda4af' : 'rgba(251, 191, 36, 0.5)';
        const lbl = isZero ? 'O(CM)' : `${rm > 0 ? '+' : ''}${Number.isInteger(rm) ? rm : rm.toFixed(1)}m`;
        ctx.fillText(lbl, sx - (isZero ? 15 : 10), groundY + 21);
      }
    }
    ctx.restore();
  };

  /* --------------------------------------------------------------------------
   * 典例 1：板块模型实体渲染
   * ------------------------------------------------------------------------ */
  const drawPlankEntities = (ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM) => {
    const plankH = 22;
    const blockW = 36;
    const blockH = 26;
    const plankLenPx = Math.max(120, phys.Lmin * ppm + blockW + 14);

    // 物块中心精确在 toX(phys.x1)，木板左缘精确对齐 t=0 时物块左缘 toX(phys.x2) - blockW/2
    const plankLeft = toX(phys.x2) - blockW * 0.5;
    const blockCenterX = toX(phys.x1);

    ctx.save();
    const pGrad = ctx.createLinearGradient(0, groundY - plankH, 0, groundY);
    pGrad.addColorStop(0, '#1e4e79');
    pGrad.addColorStop(0.5, '#0f2f4f');
    pGrad.addColorStop(1, '#091c30');
    drawRoundedRect(ctx, plankLeft, groundY - plankH, plankLenPx, plankH, 4);
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 摩擦灼痕
    const heatStartX = plankLeft + blockW * 0.5;
    if (phys.slip > 0.05) {
      const heatGrad = ctx.createLinearGradient(heatStartX, 0, blockCenterX, 0);
      heatGrad.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
      heatGrad.addColorStop(1, phys.isSynced ? 'rgba(245, 158, 11, 0.38)' : 'rgba(249, 115, 22, 0.9)');
      ctx.strokeStyle = heatGrad;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(heatStartX, groundY - plankH + 1);
      ctx.lineTo(blockCenterX, groundY - plankH + 1);
      ctx.stroke();
    }

    // 摩擦火花
    sparksRef.current.forEach((sp) => {
      const alpha = Math.max(0, sp.life / sp.maxLife);
      const sx = toX(sp.wx);
      const sy = groundY - plankH + sp.oy * 0.35;
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(`木板 M=${cfg.plankP.m2}kg`, plankLeft + plankLenPx * 0.5 - 32, groundY - 7);

    // 小物块 m
    const bx = blockCenterX - blockW * 0.5;
    const by = groundY - plankH - blockH;
    const bGrad = ctx.createLinearGradient(bx, by, bx, by + blockH);
    bGrad.addColorStop(0, '#10b981');
    bGrad.addColorStop(0.45, '#047857');
    bGrad.addColorStop(1, '#064e3b');
    drawRoundedRect(ctx, bx, by, blockW, blockH, 4);
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ecfdf5';
    ctx.font = 'bold 10.5px monospace';
    ctx.fillText(`m=${cfg.plankP.m1}`, bx + 4, by + 17);

    if (cfg.showVectors) {
      const v1s = isCM ? phys.u1 : phys.v1;
      const v2s = isCM ? phys.u2 : phys.v2;
      const pfx = isCM ? 'u' : 'v';
      if (Math.abs(v1s) > 0.08) {
        drawVectorArrow(
          ctx,
          blockCenterX,
          by - 12,
          blockCenterX + Math.max(-75, Math.min(75, v1s * 9)),
          by - 12,
          '#34d399',
          `${pfx}₁=${v1s.toFixed(1)}`,
          -7
        );
      }
      if (Math.abs(v2s) > 0.08) {
        drawVectorArrow(
          ctx,
          plankLeft + plankLenPx * 0.5,
          groundY + 32,
          plankLeft + plankLenPx * 0.5 + Math.max(-75, Math.min(75, v2s * 12)),
          groundY + 32,
          '#38bdf8',
          `${pfx}₂=${v2s.toFixed(1)}`,
          12
        );
      }
    }

    if (cfg.showForces && !phys.isSynced) {
      drawVectorArrow(ctx, bx, by + blockH - 5, bx - 30, by + blockH - 5, '#f59e0b', 'f', -5);
      drawVectorArrow(ctx, bx + blockW, groundY - plankH + 7, bx + blockW + 30, groundY - plankH + 7, '#f59e0b', "f'", 12);
    }
    ctx.restore();
  };

  /* --------------------------------------------------------------------------
   * 典例 2：弹簧—双滑块实体渲染
   * ------------------------------------------------------------------------ */
  const drawSpringEntities = (ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM) => {
    const bw1 = 44, bh1 = 36;
    const bw2 = 52, bh2 = 42;
    const x1C = toX(phys.x1);
    const x2C = toX(phys.x2);

    const naturalPx = Math.max(24, phys.L0 * ppm - (bw1 + bw2) / 2);
    const sRight = x2C - bw2 / 2;
    const sLeft = Math.max(x1C + bw1 / 2, sRight - naturalPx);
    const compRatio = Math.min(1, phys.comp / 0.8);

    draw3DSpring(
      ctx,
      sLeft,
      groundY - bh1 * 0.5,
      sRight,
      groundY - bh1 * 0.5,
      10,
      9,
      compRatio > 0.03 ? '#f59e0b' : '#22d3ee',
      compRatio > 0.03 ? '#78350f' : '#0e7490'
    );

    drawMetallicBlock(ctx, x1C - bw1 / 2, groundY - bh1, bw1, bh1, `A(${cfg.springP.m1})`, '#10b981', '#065f46', '#6ee7b7');
    drawMetallicBlock(ctx, x2C - bw2 / 2, groundY - bh2, bw2, bh2, `B(${cfg.springP.m2})`, '#0ea5e9', '#075985', '#7dd3fc');

    if (cfg.showVectors) {
      const v1s = isCM ? phys.u1 : phys.v1;
      const v2s = isCM ? phys.u2 : phys.v2;
      const pfx = isCM ? 'u' : 'v';
      if (Math.abs(v1s) > 0.08) {
        drawVectorArrow(
          ctx,
          x1C,
          groundY - bh1 - 14,
          x1C + Math.max(-78, Math.min(78, v1s * 7.5)),
          groundY - bh1 - 14,
          '#34d399',
          `${pfx}₁=${v1s.toFixed(1)}`,
          -7
        );
      }
      if (Math.abs(v2s) > 0.08) {
        drawVectorArrow(
          ctx,
          x2C,
          groundY - bh2 - 14,
          x2C + Math.max(-78, Math.min(78, v2s * 7.5)),
          groundY - bh2 - 14,
          '#38bdf8',
          `${pfx}₂=${v2s.toFixed(1)}`,
          -7
        );
      }
    }

    if (cfg.showForces && phys.comp > 0.02) {
      const fLen = Math.min(44, 15 + phys.springF * 0.13);
      drawVectorArrow(ctx, x1C - bw1 / 2, groundY - bh1 * 0.5, x1C - bw1 / 2 - fLen, groundY - bh1 * 0.5, '#f59e0b', 'F_弹', -6);
      drawVectorArrow(ctx, x2C + bw2 / 2, groundY - bh2 * 0.5, x2C + bw2 / 2 + fLen, groundY - bh2 * 0.5, '#f59e0b', 'F_弹', -6);
    }
  };

  /* --------------------------------------------------------------------------
   * 典例 3：光滑可动弧形槽实体渲染
   * ------------------------------------------------------------------------ */
  const drawArcEntities = (ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM) => {
    const Rpx = phys.R * ppm;
    const tipX = toX(phys.x2);
    const arcCenterX = tipX;
    const arcCenterY = groundY - Rpx;
    const bodyRight = tipX + Rpx + 22;
    const ballR = 8.5;

    ctx.save();
    const slotGrad = ctx.createLinearGradient(tipX, groundY - Rpx, bodyRight, groundY);
    slotGrad.addColorStop(0, 'rgba(30, 64, 115, 0.82)');
    slotGrad.addColorStop(1, 'rgba(11, 27, 52, 0.95)');

    ctx.beginPath();
    ctx.moveTo(tipX, groundY);
    ctx.arc(arcCenterX, arcCenterY, Rpx, Math.PI * 0.5, 0, true);
    ctx.lineTo(bodyRight, groundY - Rpx);
    ctx.lineTo(bodyRight, groundY);
    ctx.closePath();
    ctx.fillStyle = slotGrad;
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(arcCenterX, arcCenterY, Rpx, Math.PI * 0.5, 0, true);
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 7;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(`槽 M=${cfg.arcP.m2}`, tipX + Rpx * 0.55, groundY - 10);

    // 理论最高点标尺 h_max
    const hMaxY = groundY - phys.hMax * ppm - ballR;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(tipX + Rpx * 0.25, hMaxY);
    ctx.lineTo(bodyRight + 26, hMaxY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '9.5px monospace';
    ctx.fillText(`h_max=${phys.hMax.toFixed(2)}m`, bodyRight + 4, hMaxY - 4);

    // 金属小球 m
    const bx = toX(phys.x1);
    const by = groundY - phys.y1 * ppm - ballR;
    const ballGrad = ctx.createRadialGradient(bx - 2.5, by - 2.5, 1.5, bx, by, ballR);
    ballGrad.addColorStop(0, '#ecfdf5');
    ballGrad.addColorStop(0.45, '#10b981');
    ballGrad.addColorStop(1, '#065f46');

    ctx.fillStyle = ballGrad;
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(bx, by, ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (cfg.showVectors) {
      const vxShow = isCM ? phys.u1 : phys.v1;
      const vyShow = phys.v1y;
      const vSlotShow = isCM ? phys.u2 : phys.v2;
      const pfx = isCM ? 'u' : 'v';

      if (Math.hypot(vxShow, vyShow) > 0.12) {
        drawVectorArrow(ctx, bx, by, bx + vxShow * 13, by - vyShow * 13, '#34d399', `${pfx}_m`, -8);
      }
      if (Math.abs(vSlotShow) > 0.08) {
        drawVectorArrow(
          ctx,
          bodyRight - 28,
          groundY + 26,
          bodyRight - 28 + vSlotShow * 17,
          groundY + 26,
          '#38bdf8',
          `${pfx}_M=${vSlotShow.toFixed(1)}`,
          12
        );
      }
    }
    ctx.restore();
  };

  /* --------------------------------------------------------------------------
   * 典例 4：等距双杆电磁感应实体渲染
   * ------------------------------------------------------------------------ */
  const drawRodsEntities = (ctx, ox, oy, w, h, centerY, phys, cfg, toX, ppm, isCM) => {
    const railHalfH = Math.min(46, h * 0.27);
    const yTop = centerY - railHalfH;
    const yBot = centerY + railHalfH;

    // 1. 匀强磁场 × 阵列（地面惯性系绝对静止；质心系中随导轨退行）
    ctx.save();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.font = '13px monospace';
    const bStep = 38;
    const shiftX = isCM ? -((phys.xc * ppm) % bStep) : 0;
    for (let bx = ox + shiftX - bStep; bx < ox + w + bStep; bx += bStep) {
      for (let by = yTop + 16; by < yBot - 6; by += 26) {
        ctx.fillText('×', bx, by);
      }
    }

    // 2. 平行光滑金属导轨
    const drawRail = (ry) => {
      const rg = ctx.createLinearGradient(0, ry - 3, 0, ry + 3);
      rg.addColorStop(0, '#94a3b8');
      rg.addColorStop(0.5, '#334155');
      rg.addColorStop(1, '#0f172a');
      ctx.fillStyle = rg;
      ctx.fillRect(ox, ry - 3, w, 6);
    };
    drawRail(yTop);
    drawRail(yBot);

    const x1 = toX(phys.x1);
    const x2 = toX(phys.x2);

    // 3. 闭合感应回路荧光与流动电流粒子
    const iNorm = Math.min(
      1,
      phys.currentI / Math.max((cfg.rodsP.BL * cfg.rodsP.v0) / (cfg.rodsP.R1 + cfg.rodsP.R2), 0.1)
    );
    if (iNorm > 0.02) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.15 + iNorm * 0.55})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(x1, yTop, x2 - x1, yBot - yTop);

      const perim = 2 * ((x2 - x1) + (yBot - yTop));
      const numDots = 16;
      const phaseShift = (phys.t * (1.2 + iNorm * 3.5)) % 1;
      ctx.fillStyle = `rgba(253, 224, 71, ${0.35 + iNorm * 0.65})`;
      for (let k = 0; k < numDots; k++) {
        const d = (((k / numDots) + phaseShift) % 1) * perim;
        let px, py;
        const dx = Math.max(2, x2 - x1);
        const dy = yBot - yTop;
        if (d < dy) {
          px = x1;
          py = yBot - d;
        } else if (d < dy + dx) {
          px = x1 + (d - dy);
          py = yTop;
        } else if (d < 2 * dy + dx) {
          px = x2;
          py = yTop + (d - dy - dx);
        } else {
          px = x2 - (d - 2 * dy - dx);
          py = yBot;
        }
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const drawRod = (rx, label, sub, color, heatGlow) => {
      ctx.save();
      ctx.shadowColor = heatGlow > 0.05 ? '#f59e0b' : color;
      ctx.shadowBlur = 6 + heatGlow * 14;
      ctx.fillStyle = color;
      drawRoundedRect(ctx, rx - 4.5, yTop - 10, 9, yBot - yTop + 20, 4);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 10.5px monospace';
      ctx.fillText(label, rx - 22, yTop - 15);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9.5px monospace';
      ctx.fillText(sub, rx - 18, yBot + 21);
      ctx.restore();
    };

    drawRod(
      x1,
      `棒a(${cfg.rodsP.m1})`,
      `${cfg.rodsP.R1}Ω`,
      '#10b981',
      iNorm * (cfg.rodsP.R1 / (cfg.rodsP.R1 + cfg.rodsP.R2))
    );
    drawRod(
      x2,
      `棒b(${cfg.rodsP.m2})`,
      `${cfg.rodsP.R2}Ω`,
      '#38bdf8',
      iNorm * (cfg.rodsP.R2 / (cfg.rodsP.R1 + cfg.rodsP.R2))
    );

    if (cfg.showVectors) {
      const v1s = isCM ? phys.u1 : phys.v1;
      const v2s = isCM ? phys.u2 : phys.v2;
      const pfx = isCM ? 'u' : 'v';
      if (Math.abs(v1s) > 0.08) {
        drawVectorArrow(ctx, x1, centerY - 12, x1 + v1s * 10, centerY - 12, '#34d399', `${pfx}_a=${v1s.toFixed(1)}`, -7);
      }
      if (Math.abs(v2s) > 0.08) {
        drawVectorArrow(ctx, x2, centerY - 12, x2 + v2s * 10, centerY - 12, '#38bdf8', `${pfx}_b=${v2s.toFixed(1)}`, -7);
      }
    }
    if (cfg.showForces && phys.fAmp > 0.08) {
      const fLen = Math.min(48, 14 + phys.fAmp * 11);
      drawVectorArrow(ctx, x1 - 5, centerY + 14, x1 - 5 - fLen, centerY + 14, '#f43f5e', 'F_安', 13);
      drawVectorArrow(ctx, x2 + 5, centerY + 14, x2 + 5 + fLen, centerY + 14, '#f43f5e', 'F_安', 13);
    }

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`感应电流 I = ${phys.currentI.toFixed(2)} A  (B ⊗ 向里)`, ox + w - 215, oy + 22);
    ctx.restore();
  };

  /* --------------------------------------------------------------------------
   * 典例 5：孤立双星系统
   * ------------------------------------------------------------------------ */
  const drawBinaryViewport = (ctx, ox, oy, w, h, phys, cfg) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    grad.addColorStop(0, '#0a162c');
    grad.addColorStop(0.55, '#050b18');
    grad.addColorStop(1, '#02050c');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, w, h);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const scalePx = Math.min(w, h) * 0.175;

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    for (let r = 42; r < Math.min(w, h) * 0.48; r += 42) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (cfg.gwShrink) {
      for (let arm = 0; arm < 2; arm++) {
        ctx.beginPath();
        const maxR = Math.min(w, h) * 0.48;
        for (let r = 24; r < maxR; r += 4) {
          const ang = phys.theta + arm * Math.PI - r * 0.032;
          const sx = cx + r * Math.cos(ang);
          const sy = cy + r * Math.sin(ang);
          if (r === 24) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.28)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      for (let k = 0; k < 5; k++) {
        const wr = ((phys.t * 62 + k * 48) % 240) + 18;
        const alpha = Math.max(0, 0.32 * (1 - wr / 258));
        ctx.strokeStyle = `rgba(168, 85, 247, ${alpha})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, wr, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const r1Px = phys.r1 * scalePx;
    const r2Px = phys.r2 * scalePx;

    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, r1Px, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, r2Px, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const drawTrail = (pts, rgb) => {
      if (pts.length < 2) return;
      for (let i = 1; i < pts.length; i++) {
        const alpha = (i / pts.length) * 0.7;
        ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
        ctx.lineWidth = 1.5 + (i / pts.length) * 2.5;
        ctx.beginPath();
        ctx.moveTo(cx + pts[i - 1].x * scalePx, cy + pts[i - 1].y * scalePx);
        ctx.lineTo(cx + pts[i].x * scalePx, cy + pts[i].y * scalePx);
        ctx.stroke();
      }
    };
    drawTrail(starTrailsRef.current.s1, '56, 189, 248');
    drawTrail(starTrailsRef.current.s2, '16, 185, 129');

    const x1 = cx - r1Px * Math.cos(phys.theta);
    const y1 = cy - r1Px * Math.sin(phys.theta);
    const x2 = cx + r2Px * Math.cos(phys.theta);
    const y2 = cy + r2Px * Math.sin(phys.theta);

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.3)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.fillStyle = '#f43f5e';
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('CM (v_c = 0)', cx + 8, cy + 4);

    if (cfg.showVectors) {
      const tx = Math.sin(phys.theta);
      const ty = -Math.cos(phys.theta);
      const v1Len = Math.min(72, phys.omega * phys.r1 * 13);
      const v2Len = Math.min(86, phys.omega * phys.r2 * 13);
      drawVectorArrow(ctx, x1, y1, x1 + tx * v1Len, y1 + ty * v1Len, '#38bdf8', 'v₁', -7);
      drawVectorArrow(ctx, x2, y2, x2 - tx * v2Len, y2 - ty * v2Len, '#34d399', 'v₂', -7);
    }
    if (cfg.showForces) {
      const ux = Math.cos(phys.theta);
      const uy = Math.sin(phys.theta);
      drawVectorArrow(ctx, x1, y1, x1 + ux * 36, y1 + uy * 36, '#f43f5e', 'F_G', -6);
      drawVectorArrow(ctx, x2, y2, x2 - ux * 36, y2 - uy * 36, '#f43f5e', 'F_G', -6);
    }

    const drawStar = (sx, sy, mass, coreColor, glowColor, label) => {
      const rad = 8 + mass * 2.1;
      const gHalo = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad * 2.4);
      gHalo.addColorStop(0, '#ffffff');
      gHalo.addColorStop(0.28, coreColor);
      gHalo.addColorStop(0.6, glowColor);
      gHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gHalo;
      ctx.beginPath();
      ctx.arc(sx, sy, rad * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(label, sx - 16, sy - rad - 10);
    };

    drawStar(x1, y1, cfg.binaryP.m1, '#7dd3fc', 'rgba(56,189,248,0.35)', `m₁=${cfg.binaryP.m1}`);
    drawStar(x2, y2, cfg.binaryP.m2, '#6ee7b7', 'rgba(16,185,129,0.35)', `m₂=${cfg.binaryP.m2}`);

    drawPillBadge(ctx, 14, 12, '孤立双星质心系 · 引力维里定理 E_k = ½μ(ωL)² = -½E_p', '#c084fc');

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.fillText(
      `间距 L = ${phys.currentL.toFixed(2)}  |  总动能 E_k = +${phys.EkInt.toFixed(2)}  |  引力势能 E_p = ${phys.EpBinary.toFixed(2)}  |  机械能 E = ${phys.ETotBinary.toFixed(2)}`,
      16,
      h - 14
    );
    ctx.restore();
  };

  /* --------------------------------------------------------------------------
   * 典例 6：恒力拉弹簧双滑块
   * ------------------------------------------------------------------------ */
  const drawForcedEntities = (ctx, ox, oy, w, h, groundY, phys, cfg, toX, ppm, isCM) => {
    const bw1 = 44, bh1 = 36;
    const bw2 = 52, bh2 = 42;
    const visDist = phys.L0 + phys.xExt * 4.2;
    const M = cfg.forcedP.m1 + cfg.forcedP.m2;
    const x1Vis = phys.xc - (cfg.forcedP.m2 / M) * visDist;
    const x2Vis = phys.xc + (cfg.forcedP.m1 / M) * visDist;

    const x1C = toX(x1Vis);
    const x2C = toX(x2Vis);
    const cmX = toX(phys.xc);
    const springY = groundY - bh1 * 0.5;

    if (!isCM) {
      draw3DSpring(ctx, x1C + bw1 / 2, springY, x2C - bw2 / 2, springY, 11, 9, '#22d3ee', '#0e7490');
    } else {
      draw3DSpring(ctx, x1C + bw1 / 2, springY, cmX, springY, 7, 9, '#34d399', '#065f46');
      draw3DSpring(ctx, cmX, springY, x2C - bw2 / 2, springY, 5, 9, '#38bdf8', '#075985');

      ctx.save();
      ctx.fillStyle = '#f59e0b';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cmX, springY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#fde68a';
      ctx.font = '10px monospace';
      ctx.fillText(
        `截断钉死点: k₁=${phys.k1.toFixed(0)} | k₂=${phys.k2.toFixed(0)} N/m`,
        cmX - 96,
        groundY - bh2 - 20
      );
      ctx.restore();
    }

    drawMetallicBlock(ctx, x1C - bw1 / 2, groundY - bh1, bw1, bh1, `m₁=${cfg.forcedP.m1}`, '#10b981', '#065f46', '#6ee7b7');
    drawMetallicBlock(ctx, x2C - bw2 / 2, groundY - bh2, bw2, bh2, `m₂=${cfg.forcedP.m2}`, '#0ea5e9', '#075985', '#7dd3fc');

    if (cfg.showForces) {
      if (!isCM) {
        if (phys.isPullRight) {
          drawVectorArrow(ctx, x2C + bw2 / 2, springY, x2C + bw2 / 2 + 52, springY, '#f43f5e', `F=${cfg.forcedP.F}N`, -8);
        } else {
          drawVectorArrow(ctx, x1C - bw1 / 2, springY, x1C - bw1 / 2 - 52, springY, '#f43f5e', `F=${cfg.forcedP.F}N`, -8);
        }
      } else {
        const effLen = Math.min(60, 22 + phys.Feff * 2.1);
        drawVectorArrow(ctx, x1C - bw1 / 2, springY, x1C - bw1 / 2 - effLen, springY, '#c084fc', `F_eff=${phys.Feff.toFixed(1)}N`, -8);
        drawVectorArrow(ctx, x2C + bw2 / 2, springY, x2C + bw2 / 2 + effLen, springY, '#c084fc', `F_eff=${phys.Feff.toFixed(1)}N`, -8);
      }
    }

    if (cfg.showVectors) {
      const v1s = isCM ? phys.u1 : phys.v1;
      const v2s = isCM ? phys.u2 : phys.v2;
      const pfx = isCM ? 'u' : 'v';
      if (Math.abs(v1s) > 0.08) {
        drawVectorArrow(
          ctx,
          x1C,
          groundY - bh1 - 12,
          x1C + Math.max(-68, Math.min(68, v1s * 11)),
          groundY - bh1 - 12,
          '#34d399',
          `${pfx}₁`,
          -6
        );
      }
      if (Math.abs(v2s) > 0.08) {
        drawVectorArrow(
          ctx,
          x2C,
          groundY - bh2 - 12,
          x2C + Math.max(-68, Math.min(68, v2s * 11)),
          groundY - bh2 - 12,
          '#38bdf8',
          `${pfx}₂`,
          -6
        );
      }
    }
  };

  /* ==========================================================================
   * 右侧科学仪器视窗：能量解耦账本 & 分析力学相空间映射
   * ======================================================================== */
  const renderInstrumentViewport = (ctx, w, h, phys, history, cfg) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#050c18';
    ctx.fillRect(0, 0, w, h);

    if (cfg.instrumentTab === 'energy') {
      drawEnergyInstrument(ctx, w, h, phys, history, cfg);
    } else {
      drawPhaseSpaceInstrument(ctx, w, h, phys, history, cfg);
    }
  };

  const drawEnergyInstrument = (ctx, w, h, phys, history, cfg) => {
    const padX = 16;
    const barW = w - padX * 2;

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(
      cfg.model === 'binary' ? '双星维里能量账本 (负热容验证)' : '柯尼希定理实时能量账本',
      padX,
      24
    );

    const refMax = Math.max(
      1,
      cfg.model === 'forced'
        ? Math.max(phys.ETot, 45)
        : cfg.model === 'binary'
          ? Math.max(Math.abs(phys.EpBinary) * 1.05, 20)
          : phys.ETot
    );

    const bars =
      cfg.model === 'binary'
        ? [
            { name: '总动能 E_k = ½μ(ωL)²', val: phys.EkInt, color: '#10b981' },
            { name: '引力波辐射总能量 ΔE', val: phys.radEnergy, color: '#c084fc' },
            { name: '引力势能绝对值 |E_p|', val: Math.abs(phys.EpBinary), color: '#38bdf8' },
          ]
        : [
            {
              name: cfg.model === 'forced' ? '质心平动动能 E_kc (外力做功)' : '质心平动动能 E_kc (动量守恒锁定)',
              val: phys.Ekc,
              color: '#38bdf8',
            },
            { name: "相对质心内动能 E_k' = ½μv_rel²", val: phys.EkInt, color: '#10b981' },
            { name: phys.convLabel, val: phys.EConv, color: '#f59e0b' },
          ];

    bars.forEach((b, i) => {
      const y = 46 + i * 38;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10.5px sans-serif';
      ctx.fillText(b.name, padX, y);

      const pct =
        cfg.model !== 'forced' && cfg.model !== 'binary' && phys.ETot > 0
          ? ` (${((b.val / phys.ETot) * 100).toFixed(0)}%)`
          : '';
      const txt = `${b.val.toFixed(2)} J${pct}`;
      ctx.fillStyle = b.color;
      ctx.font = 'bold 10.5px monospace';
      ctx.fillText(txt, w - padX - ctx.measureText(txt).width, y);

      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      drawRoundedRect(ctx, padX, y + 7, barW, 10, 4);
      ctx.fill();

      const ratio = Math.min(1, Math.max(0, b.val / refMax));
      if (ratio > 0.002) {
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 8;
        drawRoundedRect(ctx, padX, y + 7, Math.max(4, barW * ratio), 10, 4);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    });

    const pLeft = 44;
    const pRight = w - 16;
    const pTop = 188;
    const pBot = h - 30;
    const pW = Math.max(20, pRight - pLeft);
    const pH = Math.max(20, pBot - pTop);

    drawPlotAxes(
      ctx,
      pLeft,
      pTop,
      pW,
      pH,
      'E / J',
      cfg.model === 'forced' ? "内部解耦能量时域演化 (E_k' ↔ E_p)" : '系统各分项能量时域示波器 E(t)'
    );

    const yMax =
      cfg.model === 'forced'
        ? Math.max(1, phys.Feff * phys.xMax * 1.25)
        : cfg.model === 'binary'
          ? Math.max(10, phys.EkInt * 1.35, phys.radEnergy * 1.35)
          : Math.max(1, phys.ETot * 1.15);

    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px monospace';
    ctx.fillText(yMax.toFixed(0), 10, pTop + 6);
    ctx.fillText((yMax * 0.5).toFixed(0), 10, pTop + pH * 0.5 + 3);
    ctx.fillText('0', 24, pBot + 3);

    if (history.length > 1) {
      const dx = pW / Math.max(history.length - 1, 1);
      const plotLine = (fn, color, dashed = false) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.shadowColor = color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        history.forEach((pt, idx) => {
          const x = pLeft + idx * dx;
          const y = pBot - (Math.min(yMax, Math.max(0, fn(pt))) / yMax) * pH;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      };

      if (cfg.model === 'binary') {
        plotLine((p) => p.EkInt, '#10b981');
        plotLine((p) => p.EConv, '#c084fc');
      } else if (cfg.model === 'forced') {
        plotLine((p) => p.EkInt, '#10b981');
        plotLine((p) => p.EConv, '#f59e0b');
      } else {
        plotLine((p) => p.Ekc, '#38bdf8', true);
        plotLine((p) => p.EkInt, '#10b981');
        plotLine((p) => p.EConv, '#f59e0b');
      }
    }
  };

  const drawPhaseSpaceInstrument = (ctx, w, h, phys, history, cfg) => {
    const pLeft = 48;
    const pRight = w - 20;
    const pTop = 52;
    const pBot = h - 42;
    const pW = Math.max(20, pRight - pLeft);
    const pH = Math.max(20, pBot - pTop);

    if (cfg.model === 'spring' || cfg.model === 'arc' || cfg.model === 'plank') {
      const m1 = cfg.model === 'spring' ? cfg.springP.m1 : cfg.model === 'arc' ? cfg.arcP.m1 : cfg.plankP.m1;
      const m2 = cfg.model === 'spring' ? cfg.springP.m2 : cfg.model === 'arc' ? cfg.arcP.m2 : cfg.plankP.m2;
      const v10 = cfg.model === 'spring' ? cfg.springP.v1 : cfg.model === 'arc' ? cfg.arcP.v0 : cfg.plankP.v0;
      const v20 = cfg.model === 'spring' ? cfg.springP.v2 : 0;

      const vMaxAbs = Math.max(Math.abs(v10), Math.abs(v20), Math.abs(2 * phys.vc - v10), 6) * 1.28;
      const toVx = (v) => pLeft + ((v + vMaxAbs) / (2 * vMaxAbs)) * pW;
      const toVy = (v) => pBot - ((v + vMaxAbs) / (2 * vMaxAbs)) * pH;

      drawPlotAxes(ctx, pLeft, pTop, pW, pH, 'v₂', '速度相空间 (v₁, v₂)：动量直线与能量椭圆交点');

      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(toVx(0), pTop);
      ctx.lineTo(toVx(0), pBot);
      ctx.moveTo(pLeft, toVy(0));
      ctx.lineTo(pRight, toVy(0));
      ctx.stroke();

      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.beginPath();
      ctx.moveTo(toVx(-vMaxAbs), toVy(-vMaxAbs));
      ctx.lineTo(toVx(vMaxAbs), toVy(vMaxAbs));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fda4af';
      ctx.font = '9.5px monospace';
      ctx.fillText('共速线 v₁=v₂', pRight - 72, pTop + 14);

      const E0 = 0.5 * m1 * v10 * v10 + 0.5 * m2 * v20 * v20;
      const rx = Math.sqrt((2 * E0) / m1);
      const ry = Math.sqrt((2 * E0) / m2);
      ctx.strokeStyle = cfg.model === 'plank' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.05) {
        const sx = toVx(rx * Math.cos(a));
        const sy = toVy(ry * Math.sin(a));
        if (a === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      const P = m1 * v10 + m2 * v20;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (let v = -vMaxAbs; v <= vMaxAbs; v += vMaxAbs / 40) {
        const v2Line = (P - m1 * v) / m2;
        if (Math.abs(v2Line) <= vMaxAbs) {
          const sx = toVx(v);
          const sy = toVy(v2Line);
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else {
            ctx.lineTo(sx, sy);
          }
        }
      }
      ctx.stroke();

      const drawStateDot = (vx, vy, col, lbl, dx = 6, dy = -6) => {
        const sx = toVx(vx);
        const sy = toVy(vy);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '9.5px monospace';
        ctx.fillText(lbl, sx + dx, sy + dy);
      };

      drawStateDot(v10, v20, '#94a3b8', '初态', 6, -6);
      drawStateDot(phys.vc, phys.vc, '#f43f5e', `CM(${phys.vc.toFixed(1)},${phys.vc.toFixed(1)})`, 6, 12);
      if (cfg.model !== 'plank') {
        drawStateDot(2 * phys.vc - v10, 2 * phys.vc - v20, '#10b981', '镜像末态', -54, -8);
      }

      const curX = toVx(phys.v1);
      const curY = toVy(phys.v2);
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(curX, curY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.fillText(
        cfg.model === 'plank'
          ? '说明：耗散使相点沿动量直线向内滑落并止步于共速点 CM'
          : '说明：相点沿动量直线穿过椭圆内部，到达另一交点完成速度反演',
        pLeft,
        h - 14
      );
      ctx.restore();
      return;
    }

    if (cfg.model === 'forced') {
      const xLim = Math.max(0.1, phys.xMax * 1.25);
      const vLim = Math.max(0.5, phys.x0 * Math.sqrt(cfg.forcedP.k / phys.mu) * 1.35);
      const toPx = (x) => pLeft + (x / xLim) * pW;
      const toPy = (v) => pTop + pH * 0.5 - (v / vLim) * (pH * 0.45);

      drawPlotAxes(ctx, pLeft, pTop, pW, pH, 'v_rel', '相对坐标相平面 (x, v_rel)：围绕平衡位 x₀ 的简谐相椭圆');

      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.beginPath();
      ctx.moveTo(pLeft, toPy(0));
      ctx.lineTo(pRight, toPy(0));
      ctx.stroke();

      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.6)';
      ctx.beginPath();
      ctx.moveTo(toPx(phys.x0), pTop);
      ctx.lineTo(toPx(phys.x0), pBot);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d8b4fe';
      ctx.font = '9.5px monospace';
      ctx.fillText(`平衡 x₀=${phys.x0.toFixed(3)}m`, toPx(phys.x0) - 38, pTop + 14);

      const omega = Math.sqrt(cfg.forcedP.k / phys.mu);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let phi = 0; phi <= Math.PI * 2 + 0.05; phi += 0.05) {
        const xe = phys.x0 * (1 - Math.cos(phi));
        const ve = phys.x0 * omega * Math.sin(phi);
        if (phi === 0) ctx.moveTo(toPx(xe), toPy(ve));
        else ctx.lineTo(toPx(xe), toPy(ve));
      }
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(toPx(phys.xExt), toPy(phys.vExt), 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.fillText(`左端(0,0) → 右端(x_max=${phys.xMax.toFixed(3)}m, 0) 恰好历经半周期 T/2`, pLeft, h - 14);
      ctx.restore();
      return;
    }

    if (cfg.model === 'rods') {
      const vMax = Math.max(2, cfg.rodsP.v0 * 1.12);
      const tMax = Math.max(1, phys.maxTime);
      const toTx = (ti) => pLeft + (Math.min(ti, tMax) / tMax) * pW;
      const toVy = (v) => pBot - (v / vMax) * pH;

      drawPlotAxes(ctx, pLeft, pTop, pW, pH, 'v (m/s)', '双棒速度指数收敛 v(t) 与相对位移/电荷量积分面积');

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.7)';
      ctx.beginPath();
      ctx.moveTo(pLeft, toVy(phys.vc));
      ctx.lineTo(pRight, toVy(phys.vc));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fda4af';
      ctx.font = '9.5px monospace';
      ctx.fillText(`渐近共速 v_c=${phys.vc.toFixed(2)}`, pRight - 96, toVy(phys.vc) - 5);

      if (history.length > 1) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.beginPath();
        history.forEach((pt, idx) => {
          const sx = toTx(pt.t);
          const sy = toVy(pt.v1);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        for (let idx = history.length - 1; idx >= 0; idx--) {
          ctx.lineTo(toTx(history[idx].t), toVy(history[idx].v2));
        }
        ctx.closePath();
        ctx.fill();

        const traceV = (key, color) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          history.forEach((pt, idx) => {
            const sx = toTx(pt.t);
            const sy = toVy(pt[key]);
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
        };
        traceV('v1', '#10b981');
        traceV('v2', '#38bdf8');
      }

      ctx.fillStyle = '#fde047';
      ctx.font = '10px sans-serif';
      ctx.fillText(`阴影面积 = 相对逼近距离 Δx = ${phys.deltaX.toFixed(2)}m ∝ 电荷 q = ${phys.chargeQ.toFixed(2)}C`, pLeft, h - 14);
      ctx.restore();
      return;
    }

    const G = 12;
    const { m1, m2, L0 } = cfg.binaryP;
    const Lmin = L0 * 0.45;
    const Lmax = L0 * 1.1;
    const EScale = (G * m1 * m2) / Lmin;

    const toLx = (L) => pLeft + ((L - Lmin) / (Lmax - Lmin)) * pW;
    const toEy = (E) => pTop + pH * 0.42 - (E / EScale) * (pH * 0.52);

    drawPlotAxes(ctx, pLeft, pTop, pW, pH, 'E', '双星能量-间距曲线 E(L)：引力系统的负热容机制');

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.beginPath();
    ctx.moveTo(pLeft, toEy(0));
    ctx.lineTo(pRight, toEy(0));
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px monospace';
    ctx.fillText('0', pLeft - 14, toEy(0) + 3);

    const drawCurveL = (fn, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const L = Lmin + ((Lmax - Lmin) * i) / 80;
        const x = toLx(L);
        const y = Math.max(pTop, Math.min(pBot, toEy(fn(L))));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawCurveL((L) => (G * m1 * m2) / (2 * L), '#10b981');
    drawCurveL((L) => -(G * m1 * m2) / (2 * L), '#c084fc');
    drawCurveL((L) => -(G * m1 * m2) / L, '#38bdf8');

    const curLx = toLx(phys.currentL);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(curLx, pTop);
    ctx.lineTo(curLx, pBot);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#10b981';
    ctx.font = '9.5px monospace';
    ctx.fillText('E_k = +Gm₁m₂/2L', pRight - 96, pTop + 14);
    ctx.fillStyle = '#c084fc';
    ctx.fillText('E = -Gm₁m₂/2L', pRight - 96, toEy(phys.ETotBinary) - 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('E_p = -Gm₁m₂/L', pRight - 96, pBot - 8);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px sans-serif';
    ctx.fillText('L 左移收缩时：总机械能 E 下降，但动能 E_k 反而陡增！', pLeft, h - 14);
    ctx.restore();
  };

  /* ==========================================================================
   * 底层高精度 Canvas 绘图原语
   * ======================================================================== */
  const drawPlotAxes = (ctx, x, y, w, h, yLbl, title) => {
    ctx.save();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(title, x, y - 12);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const gx = x + (w * i) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
      ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const gy = y + (h * i) / 4;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px monospace';
    ctx.fillText(yLbl, 8, y + 6);
    ctx.restore();
  };

  const drawMetallicBlock = (ctx, x, y, w, h, text, topCol, botCol, borderCol) => {
    ctx.save();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    drawRoundedRect(ctx, x, y, w, h, 5);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 4, y + 2, w - 8, 3);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10.5px monospace';
    const tw = ctx.measureText(text).width;
    ctx.fillText(text, x + (w - tw) / 2, y + h / 2 + 4);
    ctx.restore();
  };

  const draw3DSpring = (ctx, x1, y1, x2, y2, coils, radius, frontCol, backCol) => {
    const len = x2 - x1;
    if (len < 10) return;
    const lead = Math.min(10, len * 0.1);
    const body = len - lead * 2;
    const steps = coils * 16;

    ctx.save();
    ctx.strokeStyle = frontCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + lead, y1);
    ctx.moveTo(x2 - lead, y2);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    [false, true].forEach((isFront) => {
      ctx.strokeStyle = isFront ? frontCol : backCol;
      ctx.lineWidth = isFront ? 2.4 : 1.6;
      if (isFront) {
        ctx.shadowColor = frontCol;
        ctx.shadowBlur = 5;
      } else {
        ctx.shadowBlur = 0;
      }

      for (let i = 0; i < steps; i++) {
        const tA = i / steps;
        const tB = (i + 1) / steps;
        const angA = tA * coils * Math.PI * 2;
        const angB = tB * coils * Math.PI * 2;
        const zMid = Math.cos((angA + angB) * 0.5);
        if ((isFront && zMid < 0) || (!isFront && zMid >= 0)) continue;

        const pxA = x1 + lead + tA * body + Math.cos(angA) * 2.0;
        const pyA = y1 + Math.sin(angA) * radius;
        const pxB = x1 + lead + tB * body + Math.cos(angB) * 2.0;
        const pyB = y1 + Math.sin(angB) * radius;

        ctx.beginPath();
        ctx.moveTo(pxA, pyA);
        ctx.lineTo(pxB, pyB);
        ctx.stroke();
      }
    });
    ctx.restore();
  };

  const drawVectorArrow = (ctx, x1, y1, x2, y2, color, label, dy = -6) => {
    const dx = x2 - x1;
    const dyVec = y2 - y1;
    const len = Math.hypot(dx, dyVec);
    if (len < 5) return;
    const ang = Math.atan2(dyVec, dx);
    const head = 7.5;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6), y2 - head * Math.sin(ang - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6), y2 - head * Math.sin(ang + Math.PI / 6));
    ctx.closePath();
    ctx.fill();

    if (label) {
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      const tw = ctx.measureText(label).width;
      const mx = (x1 + x2) * 0.5 - tw * 0.5;
      const my = (y1 + y2) * 0.5 + dy;
      ctx.fillStyle = 'rgba(4, 9, 20, 0.72)';
      ctx.fillRect(mx - 3, my - 10, tw + 6, 13);
      ctx.fillStyle = color;
      ctx.fillText(label, mx, my);
    }
    ctx.restore();
  };

  const drawPillBadge = (ctx, x, y, text, accent) => {
    ctx.save();
    ctx.font = 'bold 10.5px sans-serif';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
    ctx.strokeStyle = `${accent}55`;
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, x, y, tw + 18, 21, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x + 9, y + 10.5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(text, x + 16, y + 14);
    ctx.restore();
  };

  const drawRoundedRect = (ctx, x, y, w, h, r) => {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  const keyMoments = getKeyMoments();

  /* ==========================================================================
   * 学术级实验室 UI 渲染
   * ======================================================================== */
  return (
    <div className="w-full max-w-6xl mx-auto overflow-hidden rounded-2xl border border-slate-800/90 bg-[#050b16] shadow-[0_24px_70px_rgba(2,8,23,0.65)] font-sans text-slate-100">
      <div className="border-b border-slate-800/90 bg-[#081224] px-5 py-4 md:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.12)]">
              <Atom size={23} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base md:text-lg font-bold tracking-wide text-slate-100">
                  柯尼希定理 · 两体动力学与相空间虚拟实验室
                </h2>
                <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                  全 6 典例 · RK4 求解引擎
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                E_k = ½(m₁ + m₂)v_c² + ½μv_rel² · 静态地面惯性系 / 质心参考系同步对照
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start lg:self-auto rounded-full border border-cyan-500/25 bg-cyan-950/40 px-3.5 py-1.5 text-xs text-cyan-200">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            <span>{hud.status}</span>
            <span className="ml-1 font-mono text-[11px] text-slate-400">t = {hud.t.toFixed(2)}s</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {MODEL_TABS.map((tab) => {
            const active = model === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSelectModel(tab.id)}
                className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all ${
                  active
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.12)]'
                    : 'border-slate-800 bg-[#050c18] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <span className="text-xs font-bold">{tab.title}</span>
                <span className="mt-0.5 text-[10px] opacity-70">{tab.tag}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 视窗工具条 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#060f1e] px-5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {model !== 'binary' ? (
            <div className="flex rounded-lg border border-slate-700/80 bg-[#040914] p-0.5 text-xs">
              {[
                { id: 'dual', label: '双系同步对照' },
                { id: 'ground', label: '仅地面惯性系' },
                { id: 'cm', label: '仅质心参考系' },
              ].map((v) => (
                <button
                  key={v.id}
                  onClick={() => setViewMode(v.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-all ${
                    viewMode === v.id
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          ) : (
            <button
              onClick={() => {
                setGwShrink((prev) => !prev);
                resetSim(true);
              }}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-all ${
                gwShrink
                  ? 'border-purple-400/50 bg-purple-500/20 text-purple-200 shadow-[0_0_15px_rgba(168,85,247,0.28)]'
                  : 'border-slate-700 bg-[#040914] text-slate-300 hover:border-purple-400/40'
              }`}
            >
              <Sparkles size={13} />
              {gwShrink ? '引力波辐射收缩中 (L → L₀/2)' : '开启引力波辐射轨道收缩'}
            </button>
          )}

          <button
            onClick={() => setShowVectors((s) => !s)}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
              showVectors
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-800 bg-transparent text-slate-500'
            }`}
          >
            {showVectors ? <Eye size={12} /> : <EyeOff size={12} />} 速度矢量
          </button>
          <button
            onClick={() => setShowForces((s) => !s)}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
              showForces
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                : 'border-slate-800 bg-transparent text-slate-500'
            }`}
          >
            {showForces ? <Eye size={12} /> : <EyeOff size={12} />} 受力/惯性力
          </button>
        </div>

        <div className="flex rounded-lg border border-slate-700/80 bg-[#040914] p-0.5 text-xs">
          <button
            onClick={() => setInstrumentTab('energy')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-all ${
              instrumentTab === 'energy'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity size={13} /> 能量解耦示波器
          </button>
          <button
            onClick={() => setInstrumentTab('phase')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-all ${
              instrumentTab === 'phase'
                ? 'bg-purple-500/20 text-purple-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass size={13} /> 相空间与动力学图谱
          </button>
        </div>
      </div>

      {/* 主分屏画布区 */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="relative border-b border-slate-800 lg:border-b-0 lg:border-r bg-[#040914]">
          <canvas ref={sceneCanvasRef} className="block h-[450px] w-full" />
        </div>
        <div className="relative bg-[#050c18]">
          <canvas ref={instCanvasRef} className="block h-[450px] w-full" />
        </div>
      </div>

      {/* 遥测物理数据带 */}
      <div className="grid grid-cols-2 border-t border-slate-800 bg-[#081224] md:grid-cols-4">
        <TelemetryCard icon={<Atom size={15} />} label={hud.k1Label} value={hud.k1Val} />
        <TelemetryCard icon={<Layers size={15} />} label={hud.k2Label} value={hud.k2Val} />
        <TelemetryCard icon={<Crosshair size={15} />} label={hud.k3Label} value={hud.k3Val} />
        <TelemetryCard icon={<Zap size={15} />} label={hud.k4Label} value={hud.k4Val} />
      </div>

      {/* 底部控制台 */}
      <div className="border-t border-slate-800 bg-[#050b16] px-5 py-5 md:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsPlaying((p) => !p)}
              className={`flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition-all ${
                isPlaying
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
              }`}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              {isPlaying ? '暂停' : '运行'}
            </button>

            <button
              onClick={stepForward}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-white"
              title="逐帧步进分析"
            >
              <StepForward size={14} /> 单步
            </button>

            <button
              onClick={() => resetSim(true)}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <RotateCcw size={13} /> 重播
            </button>

            {model === 'forced' && (
              <button
                onClick={() =>
                  setForcedP((p) => ({
                    ...p,
                    pullTarget: p.pullTarget === 'm2' ? 'm1' : 'm2',
                  }))
                }
                className="flex items-center gap-1.5 rounded-lg border border-purple-500/45 bg-purple-500/15 px-3 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
              >
                <ArrowLeftRight size={13} />
                {forcedP.pullTarget === 'm2'
                  ? '当前向右拉重块 m₂ → 点击改拉轻块 m₁'
                  : '当前向左拉轻块 m₁ (x_max 增至 3 倍!)'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {keyMoments.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#081224] p-1">
                <span className="flex items-center gap-1 px-2 text-[10px] text-slate-400">
                  <BookmarkCheck size={12} className="text-cyan-400" /> 定位临界态
                </span>
                {keyMoments.map((km, idx) => (
                  <button
                    key={idx}
                    onClick={() => jumpToTime(km.t)}
                    className="rounded px-2 py-1 text-[11px] text-slate-300 transition-colors hover:bg-cyan-500/20 hover:text-cyan-200"
                  >
                    {km.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#081224] p-1 font-mono text-[11px]">
              {[0.15, 0.4, 0.8, 1.2].map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpeedScale(sp)}
                  className={`rounded px-2 py-1 transition-all ${
                    Math.abs(speedScale - sp) < 0.08
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 物理参数滑块区 */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800/80 bg-[#081224]/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {model === 'plank' && (
            <>
              <ParamControl label="物块质量 m" value={plankP.m1} min={0.5} max={5} step={0.5} unit="kg" onChange={(v) => setPlankP((p) => ({ ...p, m1: v }))} />
              <ParamControl label="木板质量 M" value={plankP.m2} min={1} max={10} step={0.5} unit="kg" onChange={(v) => setPlankP((p) => ({ ...p, m2: v }))} />
              <ParamControl label="初速度 v₀" value={plankP.v0} min={2} max={14} step={1} unit="m/s" onChange={(v) => setPlankP((p) => ({ ...p, v0: v }))} />
              <ParamControl label="动摩擦因数 μ_f" value={plankP.muF} min={0.1} max={0.6} step={0.05} unit="" onChange={(v) => setPlankP((p) => ({ ...p, muF: v }))} />
            </>
          )}

          {model === 'spring' && (
            <>
              <ParamControl label="滑块 A 质量 m₁" value={springP.m1} min={1} max={8} step={0.5} unit="kg" onChange={(v) => setSpringP((p) => ({ ...p, m1: v }))} />
              <ParamControl label="滑块 B 质量 m₂" value={springP.m2} min={1} max={8} step={0.5} unit="kg" onChange={(v) => setSpringP((p) => ({ ...p, m2: v }))} />
              <ParamControl label="A 初速度 v₁" value={springP.v1} min={2} max={12} step={1} unit="m/s" onChange={(v) => setSpringP((p) => ({ ...p, v1: v }))} />
              <ParamControl label="B 初速度 v₂" value={springP.v2} min={-8} max={4} step={1} unit="m/s" onChange={(v) => setSpringP((p) => ({ ...p, v2: v }))} />
            </>
          )}

          {model === 'arc' && (
            <>
              <ParamControl label="小球质量 m" value={arcP.m1} min={0.5} max={5} step={0.5} unit="kg" onChange={(v) => setArcP((p) => ({ ...p, m1: v }))} />
              <ParamControl label="弧形槽质量 M" value={arcP.m2} min={1} max={10} step={0.5} unit="kg" onChange={(v) => setArcP((p) => ({ ...p, m2: v }))} />
              <ParamControl label="入射初速 v₀" value={arcP.v0} min={2} max={8} step={0.5} unit="m/s" onChange={(v) => setArcP((p) => ({ ...p, v0: v }))} />
              <div className="flex flex-col justify-center rounded-lg border border-slate-800 bg-[#050b16] px-3 py-2 text-[11px] text-slate-400">
                <span className="font-mono text-cyan-300">RK4 拉格朗日精确求解</span>
                <span className="mt-1 text-[10px]">底端平滑相切 ⇒ 脱离末态严格同构于弹性正碰</span>
              </div>
            </>
          )}

          {model === 'rods' && (
            <>
              <ParamControl label="棒 a 质量 m_a" value={rodsP.m1} min={0.5} max={5} step={0.5} unit="kg" onChange={(v) => setRodsP((p) => ({ ...p, m1: v }))} />
              <ParamControl label="棒 b 质量 m_b" value={rodsP.m2} min={0.5} max={6} step={0.5} unit="kg" onChange={(v) => setRodsP((p) => ({ ...p, m2: v }))} />
              <ParamControl label="棒 a 电阻 R_a" value={rodsP.R1} min={0.5} max={5} step={0.5} unit="Ω" onChange={(v) => setRodsP((p) => ({ ...p, R1: v }))} />
              <ParamControl label="磁通因子 BL" value={rodsP.BL} min={0.5} max={2.5} step={0.1} unit="T·m" onChange={(v) => setRodsP((p) => ({ ...p, BL: v }))} />
            </>
          )}

          {model === 'binary' && (
            <>
              <ParamControl label="主星质量 m₁" value={binaryP.m1} min={1} max={6} step={0.5} unit="M☉" onChange={(v) => setBinaryP((p) => ({ ...p, m1: v }))} />
              <ParamControl label="伴星质量 m₂" value={binaryP.m2} min={0.5} max={6} step={0.5} unit="M☉" onChange={(v) => setBinaryP((p) => ({ ...p, m2: v }))} />
              <ParamControl label="初始间距 L₀" value={binaryP.L0} min={1.4} max={2.6} step={0.1} unit="AU" onChange={(v) => setBinaryP((p) => ({ ...p, L0: v }))} />
              <div className="flex flex-col justify-center rounded-lg border border-slate-800 bg-[#050b16] px-3 py-2 text-[11px] text-slate-400">
                <span className="font-mono text-purple-300">负热容效应 (维里定理)</span>
                <span className="mt-1 text-[10px]">势能减少量的一半辐射为引力波，另一半反哺动能</span>
              </div>
            </>
          )}

          {model === 'forced' && (
            <>
              <ParamControl label="左滑块 m₁" value={forcedP.m1} min={1} max={8} step={1} unit="kg" onChange={(v) => setForcedP((p) => ({ ...p, m1: v }))} />
              <ParamControl label="右滑块 m₂" value={forcedP.m2} min={1} max={8} step={1} unit="kg" onChange={(v) => setForcedP((p) => ({ ...p, m2: v }))} />
              <ParamControl label="恒定外力 F" value={forcedP.F} min={8} max={48} step={4} unit="N" onChange={(v) => setForcedP((p) => ({ ...p, F: v }))} />
              <ParamControl label="劲度系数 k" value={forcedP.k} min={50} max={300} step={10} unit="N/m" onChange={(v) => setForcedP((p) => ({ ...p, k: v }))} />
            </>
          )}
        </div>

        {/* 底部理论洞察 */}
        <div className="rounded-xl border border-slate-800/90 bg-[#081224] px-4 py-3 text-xs leading-relaxed text-slate-300">
          <span className="mr-2 rounded bg-cyan-500/15 px-1.5 py-0.5 font-semibold text-cyan-300">
            分析力学洞察
          </span>
          {model === 'plank' &&
            `对比上下两屏：上屏地面静止，红色质心 CM 始终以恒速 v_c = ${hud.vc.toFixed(2)} m/s 向右匀速移动，锁定平动动能 E_kc = ${hud.Ekc.toFixed(1)} J；下屏质心钉死在中央，两物体相向减速并同时静止，内动能 ½μv₀² 100% 耗散为热能。`}
          {model === 'spring' &&
            `上屏地面固定，两滑块碰撞同时整体向右平动；下屏锁定质心于中央，两滑块严格对称相向压缩、同时瞬时静止（势能极大），恢复原长后速度发生完美反演 uᵢ' = -uᵢ。`}
          {model === 'arc' &&
            `上屏地面静止，小球滚入静止弧槽并将其推着向右移动，最高点水平共速，滑回底端后向左反弹、弧槽向右滑走；下屏质心系清晰展示其与一维弹性正碰的严格同构性。`}
          {model === 'rods' &&
            `上屏导轨与磁场静止，棒 a 减速向右、棒 b 从静止加速向右，最终共同向右匀速运动；下屏质心系中两棒相向减速直至相对静止，安培力总冲量 BLq = μv₀。`}
          {model === 'binary' &&
            `孤立双星质心静止，总动能全部归入相对质心内动能 ½μ(ωL)² = Gm₁m₂/2L。开启引力波辐射收缩并切换右侧「相空间图谱」，观察随着 L 减小、总能量 E 降低而动能 E_k 反而翻倍的负热容效应。`}
          {model === 'forced' &&
            `上屏地面静止，整个连接体呈“尺蠖式”边呼吸伸缩边向右匀加速前进；下屏非惯性质心系中，弹簧于质心处虚拟钉死（截断弹簧法），两端受对称等效拉力 F_eff 简谐振动。点击上方按钮切换拉轻块 m₁，体验 x_max 飙升至 3 倍。`}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 辅助 UI 组件
 * ========================================================================== */
function TelemetryCard({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3 border-r border-slate-800 px-4 py-3 last:border-r-0">
      <div className="shrink-0 text-cyan-400">{icon}</div>
      <div className="min-w-0">
        <div className="truncate text-[10px] text-slate-400">{label}</div>
        <div className="mt-0.5 truncate font-mono text-xs font-bold text-slate-100">{value}</div>
      </div>
    </div>
  );
}

function ParamControl({ label, value, min, max, step, unit, onChange }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1 text-slate-300">
          <SlidersHorizontal size={11} className="text-slate-500" />
          {label}
        </span>
        <span className="font-mono font-semibold text-cyan-300">
          {value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)} {unit}
        </span>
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
      <div className="mt-1 flex justify-between font-mono text-[9px] text-slate-500">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}