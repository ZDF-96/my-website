'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';

/* ============================================================================
 * 光的本质历史实验室 (Light: Particle vs. Wave Debate Interactive Lab)
 * 模块 1: 折射机制对决 (牛顿微粒说 v2 = n*v1 vs 惠更斯波动说 v2 = v1/n)
 * 模块 2: 傅科旋转镜判决实验 (1850 测定水中光速 2δφ = 4ωL/v)
 * 模块 3: 3D 电磁波与伽利略变换危机 (可拖拽 3D 视角 + 追光悖论)
 * 模块 4: 二十世纪回响：单光子双缝累积与波粒二象性 (E = hν, I ∝ cos²)
 * ========================================================================== */

const C_LIGHT = 2.99792458e8; // m/s
const H_PLANCK = 6.62607015e-34; // J·s
const EV_TO_J = 1.602176634e-19;

// 连续物理可见光谱波长转 RGB (380nm - 780nm)
function wavelengthToRGB(wl) {
  let r = 0;
  let g = 0;
  let b = 0;
  if (wl >= 380 && wl < 440) {
    r = -(wl - 440) / 60;
    b = 1.0;
  } else if (wl >= 440 && wl < 490) {
    g = (wl - 440) / 50;
    b = 1.0;
  } else if (wl >= 490 && wl < 510) {
    g = 1.0;
    b = -(wl - 510) / 20;
  } else if (wl >= 510 && wl < 580) {
    r = (wl - 510) / 70;
    g = 1.0;
  } else if (wl >= 580 && wl < 645) {
    r = 1.0;
    g = -(wl - 645) / 65;
  } else if (wl >= 645 && wl <= 780) {
    r = 1.0;
  }
  let factor = 1.0;
  if (wl >= 380 && wl < 420) factor = 0.35 + (0.65 * (wl - 380)) / 40;
  else if (wl > 700 && wl <= 780) factor = 0.35 + (0.65 * (780 - wl)) / 80;

  return [
    Math.round(Math.pow(r * factor, 0.82) * 255),
    Math.round(Math.pow(g * factor, 0.82) * 255),
    Math.round(Math.pow(b * factor, 0.82) * 255),
  ];
}

// 通用矢量箭头绘制函数
function drawArrow(ctx, x1, y1, x2, y2, color, lineWidth = 2, headLen = 8) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(ang - 0.45), y2 - headLen * Math.sin(ang - 0.45));
  ctx.lineTo(x2 - headLen * Math.cos(ang + 0.45), y2 - headLen * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ============================================================================
 * 模块 1：核心对决 — 牛顿微粒说 vs 惠更斯波动说折射动画
 * ========================================================================== */
function RefractionDuelModule() {
  const [theta1Deg, setTheta1Deg] = useState(48);
  const [n21, setN21] = useState(1.5);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showGuides, setShowGuides] = useState(true);

  const canvasRef = useRef(null);
  const timeRef = useRef(0);

  const theta1Rad = (theta1Deg * Math.PI) / 180;
  const theta2Rad = Math.asin(Math.min(0.999, Math.sin(theta1Rad) / n21));
  const theta2Deg = (theta2Rad * 180) / Math.PI;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 860;
    const H = 460;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId;
    let lastTs = performance.now();

    const drawFrame = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      if (isPlaying) timeRef.current += dt;
      const t = timeRef.current;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, W, H);

      const midX = W / 2; // 430
      const y0 = 225; // 介质分界面
      const sin1 = Math.sin(theta1Rad);
      const cos1 = Math.cos(theta1Rad);
      const sin2 = Math.sin(theta2Rad);
      const cos2 = Math.cos(theta2Rad);

      /* ====================================================================
       * 左半画布：(a) 牛顿微粒说力学图景 (v2 = n * v1 > v1)
       * ================================================================== */
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, midX - 1, H);
      ctx.clip();

      // 介质背景渐变
      const airGradL = ctx.createLinearGradient(0, 0, 0, y0);
      airGradL.addColorStop(0, '#040812');
      airGradL.addColorStop(1, '#091529');
      ctx.fillStyle = airGradL;
      ctx.fillRect(0, 0, midX, y0);

      const watGradL = ctx.createLinearGradient(0, y0, 0, H);
      watGradL.addColorStop(0, '#0e2444');
      watGradL.addColorStop(1, '#061124');
      ctx.fillStyle = watGradL;
      ctx.fillRect(0, y0, midX, H - y0);

      // 短程引力薄层
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(0, y0 - 11, midX, 22);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y0 - 11);
      ctx.lineTo(midX, y0 - 11);
      ctx.moveTo(0, y0 + 11);
      ctx.lineTo(midX, y0 + 11);
      ctx.stroke();
      ctx.setLineDash([]);

      // 分界面与法线
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(midX, y0);
      ctx.stroke();

      const O1x = 215;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(O1x, 52);
      ctx.lineTo(O1x, H - 30);
      ctx.stroke();
      ctx.setLineDash([]);

      // 原入射延伸虚线
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(O1x, y0);
      ctx.lineTo(O1x + 210 * sin1, y0 + 210 * cos1);
      ctx.stroke();
      ctx.setLineDash([]);

      // 主光路轨迹
      const incLen = 220;
      const refLen = 240;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(O1x - incLen * sin1, y0 - incLen * cos1);
      ctx.lineTo(O1x, y0);
      ctx.lineTo(O1x + refLen * sin2, y0 + refLen * cos2);
      ctx.stroke();

      // 动态发射光微粒：介质 1 中速率 v1 = 92 px/s，介质 2 中速率 v2 = n21 * v1（明显加速且间距拉大）
      const v1Px = 92;
      const v2Px = v1Px * n21;
      const emitPeriod = 0.42;
      const travelTimeAir = incLen / v1Px;
      const travelTimeWat = refLen / v2Px;
      const totalLife = travelTimeAir + travelTimeWat;
      const numParticles = Math.ceil(totalLife / emitPeriod) + 1;
      const basePhase = t % emitPeriod;

      for (let i = 0; i < numParticles; i++) {
        const age = i * emitPeriod + basePhase;
        if (age > totalLife) continue;
        let px;
        let py;
        let inWater = false;

        if (age <= travelTimeAir) {
          const distFromImpact = (travelTimeAir - age) * v1Px;
          px = O1x - distFromImpact * sin1;
          py = y0 - distFromImpact * cos1;
        } else {
          inWater = true;
          const distAfterImpact = (age - travelTimeAir) * v2Px;
          px = O1x + distAfterImpact * sin2;
          py = y0 + distAfterImpact * cos2;
        }

        // 拖尾速度流光
        const tailLen = inWater ? 14 * n21 : 11;
        const dirX = inWater ? sin2 : sin1;
        const dirY = inWater ? cos2 : cos1;
        const gradTail = ctx.createLinearGradient(px, py, px - tailLen * dirX, py - tailLen * dirY);
        gradTail.addColorStop(0, inWater ? 'rgba(251, 113, 133, 0.9)' : 'rgba(244, 63, 94, 0.75)');
        gradTail.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.strokeStyle = gradTail;
        ctx.lineWidth = inWater ? 4.2 : 3.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - tailLen * dirX, py - tailLen * dirY);
        ctx.stroke();

        // 弹性光微粒本体
        ctx.save();
        ctx.shadowColor = inWater ? '#fb7185' : '#f43f5e';
        ctx.shadowBlur = inWater ? 12 : 8;
        ctx.fillStyle = inWater ? '#ffe4e6' : '#fda4af';
        ctx.beginPath();
        ctx.arc(px, py, inWater ? 4.2 : 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 速度矢量分解与界面法向引力标注
      if (showGuides) {
        // 介质 1 中速度矢量分解
        const p1x = O1x - 108 * sin1;
        const p1y = y0 - 108 * cos1;
        const vScale = 46;
        const v1x = vScale * sin1;
        const v1y = vScale * cos1;
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(p1x + v1x, p1y);
        ctx.lineTo(p1x + v1x, p1y + v1y);
        ctx.lineTo(p1x, p1y + v1y);
        ctx.stroke();
        ctx.setLineDash([]);
        drawArrow(ctx, p1x, p1y, p1x + v1x, p1y, '#2dd4bf', 1.7, 6);
        drawArrow(ctx, p1x, p1y, p1x, p1y + v1y, '#2dd4bf', 1.7, 6);
        drawArrow(ctx, p1x, p1y, p1x + v1x, p1y + v1y, '#f43f5e', 2.2, 7);
        ctx.fillStyle = '#5eead4';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.fillText('v₁ₓ', p1x + v1x * 0.5 - 6, p1y - 6);
        ctx.fillText('v₁ᵧ', p1x - 24, p1y + v1y * 0.5 + 4);

        // 介质 2 中速度矢量分解 (v2x = v1x, v2y = n * v1 * cos2 > v1y)
        const p2x = O1x + 76 * sin2;
        const p2y = y0 + 76 * cos2;
        const v2x = vScale * n21 * sin2; // 严格等于 v1x
        const v2y = vScale * n21 * cos2;
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(p2x + v2x, p2y);
        ctx.lineTo(p2x + v2x, p2y + v2y);
        ctx.lineTo(p2x, p2y + v2y);
        ctx.stroke();
        ctx.setLineDash([]);
        drawArrow(ctx, p2x, p2y, p2x + v2x, p2y, '#2dd4bf', 1.7, 6);
        drawArrow(ctx, p2x, p2y, p2x, p2y + v2y, '#2dd4bf', 1.7, 6);
        drawArrow(ctx, p2x, p2y, p2x + v2x, p2y + v2y, '#fb7185', 2.2, 7);
        ctx.fillStyle = '#5eead4';
        ctx.fillText('v₂ₓ = v₁ₓ', p2x + v2x + 6, p2y + 4);
        ctx.fillText('v₂ᵧ > v₁ᵧ', p2x - 56, p2y + v2y * 0.5 + 4);

        // 短程法向引力箭头
        drawArrow(ctx, O1x + 52, y0 - 12, O1x + 52, y0 + 26, '#f59e0b', 2.4, 8);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('F_引力', O1x + 60, y0 + 18);

        // 角度弧线 θ1, θ2
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(O1x, y0, 34, -Math.PI / 2 - theta1Rad, -Math.PI / 2);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '11px ui-monospace, monospace';
        ctx.fillText('θ₁', O1x - 36 * Math.sin(theta1Rad / 2) - 10, y0 - 38 * Math.cos(theta1Rad / 2));

        ctx.beginPath();
        ctx.arc(O1x, y0, 38, Math.PI / 2 - theta2Rad, Math.PI / 2);
        ctx.stroke();
        ctx.fillText('θ₂', O1x + 42 * Math.sin(theta2Rad / 2) - 3, y0 + 44 * Math.cos(theta2Rad / 2));
      }

      // 左侧文字标签
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(14, 12, 275, 28);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.strokeRect(14, 12, 275, 28);
      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('(a) 牛顿微粒说：短程引力加速 (v₂ > v₁)', 24, 30);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('空气: v₁ = 1.00 c', midX - 14, 60);
      ctx.fillStyle = '#fb7185';
      ctx.fillText(`水/介质: v₂ = ${n21.toFixed(2)} c (变快!)`, midX - 14, H - 18);
      ctx.textAlign = 'left';
      ctx.restore();

      /* ====================================================================
       * 右半画布：(b) 惠更斯波动说 — 次级球面子波包络 (v2 = v1 / n < v1)
       * ================================================================== */
      ctx.save();
      ctx.beginPath();
      ctx.rect(midX + 1, 0, midX - 1, H);
      ctx.clip();

      const airGradR = ctx.createLinearGradient(0, 0, 0, y0);
      airGradR.addColorStop(0, '#040812');
      airGradR.addColorStop(1, '#071c26');
      ctx.fillStyle = airGradR;
      ctx.fillRect(midX, 0, midX, y0);

      const watGradR = ctx.createLinearGradient(0, y0, 0, H);
      watGradR.addColorStop(0, '#092e36');
      watGradR.addColorStop(1, '#04141c');
      ctx.fillStyle = watGradR;
      ctx.fillRect(midX, y0, midX, H - y0);

      // 分界面
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(midX, y0);
      ctx.lineTo(W, y0);
      ctx.stroke();

      // 严格几何点 A -> C (在界面上，宽度 segW = 136)
      const segW = 136;
      const Ax = midX + 148; // 578
      const Cx = Ax + segW; // 714
      const Bx = Ax + segW * cos1 * cos1;
      const By = y0 - segW * sin1 * cos1;
      const Dx = Ax + segW * sin2 * sin2;
      const Dy = y0 + segW * sin2 * cos2;

      // 光束边界坐标
      const incTopX = Ax - 190 * sin1;
      const incTopY = y0 - 190 * cos1;
      const incTopRX = Bx - 190 * sin1;
      const incTopRY = By - 190 * cos1;
      const refBotLX = Ax + 215 * sin2;
      const refBotLY = y0 + 215 * cos2;
      const refBotRX = Cx + 215 * sin2;
      const refBotRY = y0 + 215 * cos2;

      // 1) 连续流动的等间距平面波阵面 (展示 λ2 = λ1 / n 波长压缩)
      const lambda1 = 26;
      const lambda2 = lambda1 / n21;
      const waveSpeed1 = 56; // px/s
      const phaseShift = (t * waveSpeed1) % lambda1;

      // 空气光束内部波阵面
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(incTopX, incTopY);
      ctx.lineTo(incTopRX, incTopRY);
      ctx.lineTo(Cx, y0);
      ctx.lineTo(Ax, y0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.06)';
      ctx.fill();
      ctx.clip();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.6;
      for (let s = -240; s <= 180; s += lambda1) {
        const dist = s + phaseShift;
        // 过点 (Ax + dist*sin1, y0 + dist*cos1) 平行于波前方向 (cos1, -sin1)
        const px = Ax + dist * sin1;
        const py = y0 + dist * cos1;
        ctx.beginPath();
        ctx.moveTo(px - 220 * cos1, py + 220 * sin1);
        ctx.lineTo(px + 220 * cos1, py - 220 * sin1);
        ctx.stroke();
      }
      ctx.restore();

      // 水中光束内部波阵面 (严格在界面处与空气波阵面相位连续！)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(Ax, y0);
      ctx.lineTo(Cx, y0);
      ctx.lineTo(refBotRX, refBotRY);
      ctx.lineTo(refBotLX, refBotLY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.08)';
      ctx.fill();
      ctx.clip();

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
      ctx.lineWidth = 1.6;
      for (let s = -180; s <= 280; s += lambda2) {
        const dist = s + phaseShift / n21;
        const px = Ax + dist * sin2;
        const py = y0 + dist * cos2;
        ctx.beginPath();
        ctx.moveTo(px - 220 * cos2, py + 220 * sin2);
        ctx.lineTo(px + 220 * cos2, py - 220 * sin2);
        ctx.stroke();
      }
      ctx.restore();

      // 2) 法线与两条主波线边界
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(Ax, 52);
      ctx.lineTo(Ax, H - 30);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(incTopX, incTopY);
      ctx.lineTo(Ax, y0);
      ctx.lineTo(refBotLX, refBotLY);
      ctx.moveTo(incTopRX, incTopRY);
      ctx.lineTo(Cx, y0);
      ctx.lineTo(refBotRX, refBotRY);
      ctx.stroke();

      // 3) 动态惠更斯子波包络循环动画 (τ ∈ [0, 1] 演示 AB 扫过 AC 形成包络 CD)
      const cycleDur = 3.2;
      const rawPhase = (t % cycleDur) / cycleDur;
      // 前 78% 时间线性推进 τ: 0 -> 1，后 22% 停顿高亮完整包络 CD 便于观察
      const tau = Math.min(1.0, rawPhase / 0.78);

      if (showGuides) {
        // 静态基准入射波阵面 AB (t = 0)
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.5)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(Ax, y0);
        ctx.lineTo(Bx, By);
        ctx.stroke();
        ctx.setLineDash([]);

        // 当前时刻波阵面在空气中的剩余段 Q(τ) -> B'(τ)
        const Qx = Ax + tau * segW;
        const BcurX = Bx + tau * segW * sin1 * sin1;
        const BcurY = By + tau * segW * sin1 * cos1;

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(Qx, y0);
        ctx.lineTo(BcurX, BcurY);
        ctx.stroke();

        // 界面波源 A, P1, P2, P3 发出的次级球面子波半圆
        const fractions = [0, 0.25, 0.5, 0.75];
        fractions.forEach((xi, idx) => {
          const px = Ax + xi * segW;
          if (tau > xi) {
            const rk = (tau - xi) * segW * sin2;
            ctx.strokeStyle = idx === 0 ? 'rgba(45, 212, 191, 0.9)' : 'rgba(45, 212, 191, 0.55)';
            ctx.setLineDash([4, 3]);
            ctx.lineWidth = idx === 0 ? 1.8 : 1.2;
            ctx.beginPath();
            ctx.arc(px, y0, rk, 0, Math.PI);
            ctx.stroke();
            ctx.setLineDash([]);

            // 严格切点 D_k
            const dkx = px + rk * sin2;
            const dky = y0 + rk * cos2;
            ctx.fillStyle = '#2dd4bf';
            ctx.beginPath();
            ctx.arc(dkx, dky, idx === 0 ? 3.2 : 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
          // 界面波源点
          ctx.fillStyle = idx === 0 ? '#f8fafc' : '#2dd4bf';
          ctx.beginPath();
          ctx.arc(px, y0, idx === 0 ? 3.5 : 2.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // 当前折射包络波阵面 D(τ) -> Q(τ)
        const DcurX = Ax + tau * segW * sin2 * sin2;
        const DcurY = y0 + tau * segW * sin2 * cos2;
        ctx.save();
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(DcurX, DcurY);
        ctx.lineTo(Qx, y0);
        ctx.stroke();
        ctx.restore();

        // 顶点 A, B, C, D 标注
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.fillText('A', Ax - 13, y0 - 6);
        ctx.fillText('B', Bx + 4, By - 6);
        ctx.fillText('C', Cx + 6, y0 - 6);
        if (tau > 0.7) {
          ctx.fillStyle = '#67e8f9';
          ctx.fillText('D', Dx - 14, Dy + 14);
        }
      }

      // 右侧文字标签
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(midX + 14, 12, 290, 28);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.strokeRect(midX + 14, 12, 290, 28);
      ctx.fillStyle = '#67e8f9';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('(b) 惠更斯波动说：子波包络减速 (v₂ < v₁)', midX + 24, 30);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('空气: v₁ = 1.00 c, λ₁', W - 14, 60);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillText(
        `水/介质: v₂ = ${(1 / n21).toFixed(2)} c, λ₂ = ${(1 / n21).toFixed(2)} λ₁ (变慢!)`,
        W - 14,
        H - 18
      );
      ctx.textAlign = 'left';
      ctx.restore();

      // 中央分割线
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(midX, 0);
      ctx.lineTo(midX, H);
      ctx.stroke();

      // 中央 VS 徽章
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(midX, 26, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('VS', midX, 30);
      ctx.textAlign = 'left';

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [theta1Rad, theta2Rad, n21, isPlaying, showGuides]);

  return (
    <div className="space-y-4">
      {/* 控制面板 */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800/90 bg-[#071122] p-4 md:grid-cols-12 md:items-center">
        <div className="md:col-span-4">
          <SliderControl
            label="入射角 θ₁"
            value={theta1Deg}
            min={15}
            max={72}
            step={1}
            unit="°"
            accent="accent-cyan-400"
            onChange={setTheta1Deg}
          />
        </div>
        <div className="md:col-span-4">
          <SliderControl
            label="相对折射率 n₂₁"
            value={n21}
            min={1.05}
            max={2.0}
            step={0.01}
            unit=""
            accent="accent-emerald-400"
            onChange={setN21}
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-4">
          <button
            onClick={() => setN21(1.33)}
            className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-cyan-500/40"
          >
            纯水 (1.33)
          </button>
          <button
            onClick={() => setN21(1.52)}
            className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-cyan-500/40"
          >
            玻璃 (1.52)
          </button>
          <button
            onClick={() => setShowGuides((s) => !s)}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              showGuides
                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-700 bg-slate-900/80 text-slate-400'
            }`}
          >
            {showGuides ? '隐藏辅助线' : '显示子波/矢量'}
          </button>
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-cyan-300 hover:bg-cyan-500/25"
          >
            {isPlaying ? '暂停' : '播放'}
          </button>
        </div>
      </div>

      {/* 主画布 */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#040812] shadow-inner">
        <canvas
          ref={canvasRef}
          className="block w-full"
          style={{ aspectRatio: '860 / 460' }}
        />
      </div>

      {/* 遥测与原理对比 */}
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <TelemetryCard label="共同折射角 θ₂" value={`${theta2Deg.toFixed(1)}°`} sub="sinθ₁ / sinθ₂ = n₂₁" tone="text-slate-100" />
        <TelemetryCard label="微粒说预言水中光速" value={`${n21.toFixed(2)} c`} sub="被 1850 傅科实验证伪" tone="text-rose-400" />
        <TelemetryCard label="波动说预言水中光速" value={`${(1 / n21).toFixed(2)} c`} sub="被 1850 傅科实验证实" tone="text-emerald-400" />
        <TelemetryCard label="水中波长压缩比 λ₂/λ₁" value={`${(1 / n21).toFixed(3)}`} sub="跨界面频率 ν 保持不变" tone="text-cyan-300" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 模块 2：1850 傅科高速旋转镜判决实验
 * ========================================================================== */
function FoucaultExperimentModule() {
  const [rotFreq, setRotFreq] = useState(800); // 转/秒 (rev/s)
  const [nMedium, setNMedium] = useState(1.333); // 纯水折射率
  const [tubeLen, setTubeLen] = useState(4.0); // 介质管长度 L (m)
  const [isPlaying, setIsPlaying] = useState(true);

  const canvasRef = useRef(null);
  const pulseRef = useRef(0);

  // 严格物理角偏转计算：2δφ = 4ωL / v
  const omegaRad = 2 * Math.PI * rotFreq;
  const shiftAirRad = (4 * omegaRad * tubeLen) / C_LIGHT;
  const shiftWaveRad = shiftAirRad * nMedium;
  const shiftNewtonRad = shiftAirRad / nMedium;
  const toArcsec = (rad) => (rad * 180 * 3600) / Math.PI;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 860;
    const H = 460;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId;
    let lastTs = performance.now();

    const drawFrame = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      if (isPlaying) pulseRef.current = (pulseRef.current + dt * 0.42) % 1.0;
      const p = pulseRef.current; // 0 -> 1 完整脉冲往返周期

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, W, H);

      /* ====================================================================
       * 左侧：傅科旋转镜光学平台 (x ∈ [0, 560])
       * ================================================================== */
      const benchW = 560;
      // 细微实验台网格
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 20; gx < benchW; gx += 30) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 20; gy < H; gy += 30) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(benchW, gy);
        ctx.stroke();
      }

      const Sx = 52;
      const Sy = 248;
      const LensX = 114;
      const BSx = 225;
      const Mx = 410;
      const My = 248;
      const R_mc = 206; // 球面镜半径 (球心在 M)
      const McTopY = My - R_mc; // 42
      const EyepieceY = 410;

      // 1. 盛水介质管 (长度随 tubeLen 视觉微调)
      const tubeH = 72 + (tubeLen - 2) * 8.5;
      const tubeTop = My - 34 - tubeH;
      const tubeGrad = ctx.createLinearGradient(Mx - 28, tubeTop, Mx + 28, tubeTop);
      tubeGrad.addColorStop(0, 'rgba(14, 165, 233, 0.16)');
      tubeGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
      tubeGrad.addColorStop(1, 'rgba(14, 165, 233, 0.16)');
      ctx.fillStyle = tubeGrad;
      ctx.fillRect(Mx - 26, tubeTop, 52, tubeH);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(Mx - 26, tubeTop, 52, tubeH);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`介质管 (n=${nMedium.toFixed(2)})`, Mx + 34, tubeTop + tubeH * 0.45);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(`L = ${tubeLen.toFixed(1)} m`, Mx + 34, tubeTop + tubeH * 0.45 + 16);

      // 2. 凹球面反射镜 Mc (球心在 M)
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(Mx, My, R_mc, -Math.PI / 2 - 0.24, -Math.PI / 2 + 0.24);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Mx, My, R_mc - 2.5, -Math.PI / 2 - 0.24, -Math.PI / 2 + 0.24);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('凹球面反射镜 M_c（球心位于 M）', Mx, 26);
      ctx.textAlign = 'left';

      // 3. 静态入射主光路与往返光路
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Sx, Sy);
      ctx.lineTo(Mx, My);
      ctx.lineTo(Mx, McTopY + 3);
      ctx.stroke();

      // 返回光路偏转夸张系数（便于肉眼在平台上分辨 4 条光线）
      const visualScale = (rotFreq / 800) * (tubeLen / 4.0) * 44;
      const dxAir = visualScale;
      const dxWater = visualScale * nMedium;
      const dxNewton = visualScale / nMedium;

      // 静态基准线 (ω = 0)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(BSx, Sy);
      ctx.lineTo(BSx, EyepieceY);
      ctx.stroke();

      // 微粒说错误预言光线 (偏转更小)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.setLineDash([2, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(BSx, Sy);
      ctx.lineTo(BSx - dxNewton, EyepieceY);
      ctx.stroke();

      // 空气光路基准光线
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(BSx, Sy);
      ctx.lineTo(BSx - dxAir, EyepieceY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 介质实测返回光线 (v = c/n => 偏转最大)
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(BSx, Sy);
      ctx.lineTo(BSx - dxWater, EyepieceY);
      ctx.stroke();

      // 4. 光学元件：光源 S、准直透镜、半透分束镜 BS
      // 光源 S
      ctx.save();
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(Sx, Sy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('单色光源 S', Sx - 24, Sy + 24);

      // 准直透镜
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(LensX, Sy, 7, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '10px sans-serif';
      ctx.fillText('准直透镜', LensX - 20, Sy - 36);

      // 半透分束镜 BS (45度倾斜)
      ctx.save();
      ctx.translate(BSx, Sy);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-28, -3.5, 56, 7);
      ctx.strokeRect(-28, -3.5, 56, 7);
      ctx.restore();
      ctx.fillStyle = '#5eead4';
      ctx.font = '10px sans-serif';
      ctx.fillText('半透分束镜 BS', BSx - 42, Sy - 32);

      // 5. 高速旋转平面镜 M (在光脉冲往返期间实时转动 δφ 展示偏转机理!)
      const mirrorExtraRot = p > 0.22 && p < 0.78 ? ((p - 0.22) / 0.56) * 0.22 * (rotFreq / 800) : 0;
      ctx.save();
      ctx.translate(Mx, My);
      ctx.rotate(-Math.PI / 4 - mirrorExtraRot);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(-26, -4, 52, 8);
      ctx.strokeRect(-26, -4, 52, 8);
      ctx.restore();

      // 转轴中心与角速度 ω 弧线
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(Mx, My, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(Mx, My, 36, 0.25, 1.35);
      ctx.stroke();
      drawArrow(
        ctx,
        Mx + 36 * Math.cos(1.25),
        My + 36 * Math.sin(1.25),
        Mx + 36 * Math.cos(1.42),
        My + 36 * Math.sin(1.42),
        '#f59e0b',
        1.8,
        6
      );
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText(`ω = ${rotFreq} r/s`, Mx + 26, My + 46);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('旋转镜 M', Mx + 38, My + 6);

      // 6. 动态光脉冲竞赛：空气脉冲 (蓝) vs 水中实测脉冲 (红)
      // 阶段：0~0.22 S->M；0.22~0.72 M->Mc->M (水中耗时更长)；0.72~1.0 M->BS->目镜
      const drawPulse = (prog, isWater) => {
        let x;
        let y;
        const speedFactor = isWater ? 1.0 : nMedium; // 空气中速度是水中的 n 倍
        if (prog < 0.22) {
          const u = prog / 0.22;
          x = Sx + (Mx - Sx) * u;
          y = Sy;
        } else {
          const tripDur = 0.5 / speedFactor;
          const tTrip = prog - 0.22;
          if (tTrip < tripDur * 0.5) {
            const u = tTrip / (tripDur * 0.5);
            x = Mx + (isWater ? -5 : 5);
            y = My - (R_mc - 4) * u;
          } else if (tTrip < tripDur) {
            const u = (tTrip - tripDur * 0.5) / (tripDur * 0.5);
            x = Mx + (isWater ? -5 : 5);
            y = McTopY + 4 + (R_mc - 4) * u;
          } else {
            const retDur = 0.28;
            const tRet = tTrip - tripDur;
            if (tRet > retDur) return;
            const u = tRet / retDur;
            if (u < 0.5) {
              const v = u / 0.5;
              x = Mx - (Mx - BSx) * v;
              y = My;
            } else {
              const v = (u - 0.5) / 0.5;
              const targetX = BSx - (isWater ? dxWater : dxAir);
              x = BSx + (targetX - BSx) * v;
              y = Sy + (EyepieceY - Sy) * v;
            }
          }
        }
        ctx.save();
        ctx.shadowColor = isWater ? '#f43f5e' : '#38bdf8';
        ctx.shadowBlur = 14;
        ctx.fillStyle = isWater ? '#fda4af' : '#7dd3fc';
        ctx.beginPath();
        ctx.arc(x, y, isWater ? 4.8 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawPulse(p, false);
      drawPulse(p, true);

      // 7. 平台下方测微目镜分划板
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(68, EyepieceY);
      ctx.lineTo(270, EyepieceY);
      ctx.stroke();
      for (let tx = 75; tx <= 265; tx += 10) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx, EyepieceY);
        ctx.lineTo(tx, EyepieceY + (tx === BSx ? 9 : 5));
        ctx.stroke();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px sans-serif';
      ctx.fillText('测微目镜分划板', 120, EyepieceY + 26);

      // 分划板上的落点
      const spots = [
        { x: BSx, col: '#94a3b8', r: 3 },
        { x: BSx - dxNewton, col: '#64748b', r: 3.2 },
        { x: BSx - dxAir, col: '#38bdf8', r: 4 },
        { x: BSx - dxWater, col: '#f43f5e', r: 4.8 },
      ];
      spots.forEach((s) => {
        ctx.fillStyle = s.col;
        ctx.beginPath();
        ctx.arc(s.x, EyepieceY, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      /* ====================================================================
       * 右侧：高倍测微目镜实测视场 (x ∈ [560, 860])
       * ================================================================== */
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(benchW, 0);
      ctx.lineTo(benchW, H);
      ctx.stroke();

      const scopeCx = 710;
      const scopeCy = 175;
      const scopeR = 112;

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('测微目镜放大视场（角偏转 2δφ）', scopeCx, 36);

      // 圆形目镜深黑视场
      ctx.save();
      ctx.beginPath();
      ctx.arc(scopeCx, scopeCy, scopeR, 0, Math.PI * 2);
      ctx.fillStyle = '#02060f';
      ctx.fill();
      ctx.clip();

      // 标尺刻线 (静态零点设在右侧 scopeCx + 76，向左偏转)
      const zeroX = scopeCx + 74;
      const pxPerArcsec = 1.05;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      for (let arc = 0; arc <= 200; arc += 20) {
        const lx = zeroX - arc * pxPerArcsec;
        ctx.beginPath();
        ctx.moveTo(lx, scopeCy - scopeR);
        ctx.lineTo(lx, scopeCy + scopeR);
        ctx.stroke();
      }
      // 水平十字准线
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.beginPath();
      ctx.moveTo(scopeCx - scopeR, scopeCy);
      ctx.lineTo(scopeCx + scopeR, scopeCy);
      ctx.stroke();

      // 静态零线
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(zeroX, scopeCy - scopeR);
      ctx.lineTo(zeroX, scopeCy + scopeR);
      ctx.stroke();
      ctx.setLineDash([]);

      const airShiftPx = Math.min(155, toArcsec(shiftAirRad) * pxPerArcsec);
      const waterShiftPx = Math.min(176, toArcsec(shiftWaveRad) * pxPerArcsec);
      const newtonShiftPx = Math.min(140, toArcsec(shiftNewtonRad) * pxPerArcsec);

      // 1) 微粒说预言（空心虚线圆，未观测到）
      ctx.strokeStyle = '#94a3b8';
      ctx.setLineDash([3, 2]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(zeroX - newtonShiftPx, scopeCy - 36, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.fillText('× 微粒说预言', zeroX - newtonShiftPx, scopeCy - 50);

      // 2) 空气基准亮斑
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(zeroX - airShiftPx, scopeCy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3) 水/介质实测亮斑 (显著偏左!)
      ctx.save();
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(zeroX - waterShiftPx, scopeCy + 36, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(zeroX - waterShiftPx, scopeCy + 36, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();

      // 目镜外框
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(scopeCx, scopeCy, scopeR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(scopeCx, scopeCy, scopeR + 4, 0, Math.PI * 2);
      ctx.stroke();

      // 右侧下方图例与判决结论
      ctx.textAlign = 'left';
      const lx = 584;
      const ly = 324;
      const legendItems = [
        { col: '#94a3b8', text: `微粒说预言: ${toArcsec(shiftNewtonRad).toFixed(1)}" (未观测到)` },
        { col: '#38bdf8', text: `空气基准斑: ${toArcsec(shiftAirRad).toFixed(1)}" (v = c)` },
        { col: '#fb7185', text: `介质实测斑: ${toArcsec(shiftWaveRad).toFixed(1)}" (v = c/n)` },
      ];
      legendItems.forEach((item, idx) => {
        ctx.fillStyle = item.col;
        ctx.beginPath();
        ctx.arc(lx + 6, ly + idx * 24, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '11px ui-monospace, monospace';
        ctx.fillText(item.text, lx + 18, ly + idx * 24 + 4);
      });

      ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
      ctx.fillRect(580, 402, 260, 40);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.strokeRect(580, 402, 260, 40);
      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('判决结论：实测偏转角更大 ⇒ 光在水中更慢', 592, 420);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(`v_介质 = ${(1 / nMedium).toFixed(3)} c < c (牛顿经典微粒说破产)`, 592, 435);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [rotFreq, nMedium, tubeLen, isPlaying, shiftAirRad, shiftWaveRad, shiftNewtonRad]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800/90 bg-[#071122] p-4 md:grid-cols-12 md:items-center">
        <div className="md:col-span-3">
          <SliderControl
            label="旋转镜转速 f"
            value={rotFreq}
            min={200}
            max={1200}
            step={20}
            unit="r/s"
            accent="accent-amber-400"
            onChange={setRotFreq}
          />
        </div>
        <div className="md:col-span-3">
          <SliderControl
            label="介质管长度 L"
            value={tubeLen}
            min={2.0}
            max={8.0}
            step={0.5}
            unit="m"
            accent="accent-cyan-400"
            onChange={setTubeLen}
          />
        </div>
        <div className="md:col-span-3">
          <SliderControl
            label="介质折射率 n"
            value={nMedium}
            min={1.1}
            max={1.8}
            step={0.01}
            unit=""
            accent="accent-rose-400"
            onChange={setNMedium}
          />
        </div>
        <div className="flex items-center justify-end gap-2 md:col-span-3">
          <button
            onClick={() => {
              setRotFreq(800);
              setTubeLen(4.0);
              setNMedium(1.333);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-cyan-500/40"
          >
            纯水经典参数
          </button>
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-cyan-300"
          >
            {isPlaying ? '暂停' : '播放'}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#040812]">
        <canvas ref={canvasRef} className="block w-full" style={{ aspectRatio: '860 / 460' }} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <TelemetryCard label="往返飞行时间 δt (介质)" value={`${((2 * nMedium * tubeLen) / C_LIGHT * 1e9).toFixed(2)} ns`} sub="δt = 2nL / c" tone="text-cyan-300" />
        <TelemetryCard label="空气基准角偏转" value={`${toArcsec(shiftAirRad).toFixed(1)}"`} sub="2δφ₀ = 4ωL / c" tone="text-sky-300" />
        <TelemetryCard label="介质实测角偏转" value={`${toArcsec(shiftWaveRad).toFixed(1)}"`} sub="2δφ = n · 2δφ₀" tone="text-rose-400" />
        <TelemetryCard label="微粒说预言偏转 (证伪)" value={`${toArcsec(shiftNewtonRad).toFixed(1)}"`} sub="2δφ_牛顿 = 2δφ₀ / n" tone="text-slate-400" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 模块 3：3D 电磁波与伽利略变换下的参考系危机
 * ========================================================================== */
function MaxwellGalileanModule() {
  const [beta, setBeta] = useState(0.0); // 观察者/参考系速度 v/c
  const [frameMode, setFrameMode] = useState('galilean'); // 'galilean' | 'einstein'
  const [showPoynting, setShowPoynting] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);

  const canvasRef = useRef(null);
  const rotRef = useRef({ yaw: -0.46, pitch: 0.34 });
  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0 });
  const phaseRef = useRef(0);

  // 鼠标与触屏拖拽旋转 3D 视角
  const handlePointerDown = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragRef.current = { dragging: true, lastX: clientX, lastY: clientY };
  };
  const handlePointerMove = (e) => {
    if (!dragRef.current.dragging) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = clientX - dragRef.current.lastX;
    const dy = clientY - dragRef.current.lastY;
    rotRef.current.yaw += dx * 0.008;
    rotRef.current.pitch = Math.max(-1.15, Math.min(1.15, rotRef.current.pitch + dy * 0.008));
    dragRef.current.lastX = clientX;
    dragRef.current.lastY = clientY;
  };
  const handlePointerUp = () => {
    dragRef.current.dragging = false;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 860;
    const H = 460;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId;
    let lastTs = performance.now();

    const project = (x, y, z) => {
      const { yaw, pitch } = rotRef.current;
      // 绕 Y 轴旋转 (yaw)
      const x1 = x * Math.cos(yaw) - z * Math.sin(yaw);
      const z1 = x * Math.sin(yaw) + z * Math.cos(yaw);
      // 绕 X 轴旋转 (pitch)
      const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
      const fov = 760;
      const scale = fov / (fov + z2 + 240);
      return {
        sx: W * 0.5 + x1 * scale,
        sy: H * 0.55 - y2 * scale,
        depth: z2,
      };
    };

    const drawFrame = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      // 关键物理差异：
      // 伽利略变换：波长不变 k'=k，相速 u' = c(1 - β) => ω' = ω(1 - β)
      // 狭义相对论：相速恒为 c！波长按相对论多普勒拉伸 λ' = λ * sqrt((1+β)/(1-β))
      const clampedBeta = Math.min(0.95, Math.max(-0.8, beta));
      const dopplerFactor = Math.sqrt((1 + clampedBeta) / (1 - clampedBeta));
      const kScale = frameMode === 'galilean' ? 1.0 : 1.0 / dopplerFactor;
      const omegaScale = frameMode === 'galilean' ? 1.0 - beta : 1.0 / dopplerFactor;

      if (isPlaying) {
        phaseRef.current += dt * 3.4 * omegaScale;
      }
      const phi0 = phaseRef.current;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, W, H);

      // 相对论模式下的多普勒光谱色
      const apparentWl = frameMode === 'einstein' ? Math.max(390, Math.min(760, 520 * dopplerFactor)) : 490;
      const [er, eg, eb] = frameMode === 'einstein' ? wavelengthToRGB(apparentWl) : [56, 189, 248];
      const eColor = `rgb(${er}, ${eg}, ${eb})`;
      const eFill = `rgba(${er}, ${eg}, ${eb}, 0.14)`;

      // 1. 绘制三维右手正交坐标轴 (x: 传播方向, y: 电场 E, z: 磁场 B)
      const xStart = -270;
      const xEnd = 290;
      const O = project(xStart, 0, 0);
      const Xtip = project(xEnd, 0, 0);
      const Yneg = project(xStart, -120, 0);
      const Ypos = project(xStart, 130, 0);
      const Zneg = project(xStart, 0, -120);
      const Zpos = project(xStart, 0, 130);

      drawArrow(ctx, O.sx, O.sy, Xtip.sx, Xtip.sy, '#94a3b8', 2, 9);
      drawArrow(ctx, Yneg.sx, Yneg.sy, Ypos.sx, Ypos.sy, eColor, 1.8, 8);
      drawArrow(ctx, Zneg.sx, Zneg.sy, Zpos.sx, Zpos.sy, '#fb7185', 1.8, 8);

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText("x' (波矢 k)", Xtip.sx + 6, Xtip.sy + 4);
      ctx.fillStyle = eColor;
      ctx.fillText('y (电场 E)', Ypos.sx - 24, Ypos.sy - 10);
      ctx.fillStyle = '#fda4af';
      ctx.fillText('z (磁场 B)', Zpos.sx - 24, Zpos.sy + 18);

      // 2. 采样绘制电磁波包络带与矢量箭头
      const samples = 130;
      const waveLenBase = 175;
      const ampE = 92;
      const ampB = 92;

      const ptsAxis = [];
      const ptsE = [];
      const ptsB = [];

      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const x = xStart + 10 + u * (xEnd - xStart - 35);
        const phase = ((x - xStart) / waveLenBase) * Math.PI * 2 * kScale - phi0;
        const s = Math.sin(phase);
        ptsAxis.push(project(x, 0, 0));
        ptsE.push(project(x, ampE * s, 0));
        ptsB.push(project(x, 0, ampB * s));
      }

      // 磁场 B 平面填充 (x-z)
      ctx.beginPath();
      ctx.moveTo(ptsAxis[0].sx, ptsAxis[0].sy);
      ptsB.forEach((p) => ctx.lineTo(p.sx, p.sy));
      ctx.lineTo(ptsAxis[samples].sx, ptsAxis[samples].sy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.13)';
      ctx.fill();

      // 电场 E 平面填充 (x-y)
      ctx.beginPath();
      ctx.moveTo(ptsAxis[0].sx, ptsAxis[0].sy);
      ptsE.forEach((p) => ctx.lineTo(p.sx, p.sy));
      ctx.lineTo(ptsAxis[samples].sx, ptsAxis[samples].sy);
      ctx.closePath();
      ctx.fillStyle = eFill;
      ctx.fill();

      // 离散场矢量箭头 (每 4 个点画一对)
      for (let i = 2; i < samples; i += 4) {
        drawArrow(ctx, ptsAxis[i].sx, ptsAxis[i].sy, ptsB[i].sx, ptsB[i].sy, 'rgba(251, 113, 133, 0.72)', 1.2, 5);
        drawArrow(ctx, ptsAxis[i].sx, ptsAxis[i].sy, ptsE[i].sx, ptsE[i].sy, eColor, 1.2, 5);
      }

      // 磁场 B 轮廓线
      ctx.beginPath();
      ptsB.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // 电场 E 轮廓线
      ctx.beginPath();
      ptsE.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.strokeStyle = eColor;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // 3. 坡印廷矢量 S = (1/μ0) E × B
      if (showPoynting) {
        const sStart = project(10, 0, 0);
        const sEnd = project(115, 0, 0);
        drawArrow(ctx, sStart.sx, sStart.sy, sEnd.sx, sEnd.sy, '#10b981', 3.4, 11);
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.fillText('S = (1/μ₀) E × B', sEnd.sx - 18, sEnd.sy - 12);
      }

      // 4. 顶部物理方程 HUD 浮窗
      ctx.fillStyle = 'rgba(7, 17, 34, 0.9)';
      ctx.fillRect(16, 14, 498, 66);
      ctx.strokeStyle =
        frameMode === 'galilean' && Math.abs(beta) > 0.01
          ? 'rgba(244, 63, 94, 0.6)'
          : 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(16, 14, 498, 66);

      ctx.font = 'bold 11px sans-serif';
      if (frameMode === 'galilean') {
        const crossTerm = (2 * beta).toFixed(2);
        const x2Coeff = (1 - beta * beta).toFixed(2);
        ctx.fillStyle = Math.abs(beta) > 0.01 ? '#fda4af' : '#67e8f9';
        ctx.fillText(
          Math.abs(beta) > 0.01
            ? '⚠ 伽利略变换破坏了波动方程的协变性（出现交叉偏导项）:'
            : '✓ 静止以太参考系 (v = 0) 下的标准麦克斯韦波动方程:',
          28,
          34
        );
        ctx.font = 'bold 12.5px ui-monospace, monospace';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(
          `(${x2Coeff}) ∂²ψ/∂x'²  ${beta >= 0 ? '+' : '−'} (${Math.abs(Number(crossTerm)).toFixed(2)}/c) ∂²ψ/∂x'∂t'  − (1/c²) ∂²ψ/∂t'² = 0`,
          28,
          56
        );
        ctx.font = '10.5px ui-monospace, monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`特征波速: u' = c − v = ${(1 - beta).toFixed(2)} c`, 28, 72);
      } else {
        ctx.fillStyle = '#34d399';
        ctx.fillText('✓ 狭义相对论（洛伦兹变换预告）：麦克斯韦波动方程严格协变！', 28, 34);
        ctx.font = 'bold 12.5px ui-monospace, monospace';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText("∂²ψ/∂x'²  −  (1/c²) ∂²ψ/∂t'²  =  0   (光速恒为 c)", 28, 56);
        ctx.font = '10.5px ui-monospace, monospace';
        ctx.fillStyle = '#5eead4';
        ctx.fillText(
          `相对论多普勒效应: λ' = ${dopplerFactor.toFixed(2)} λ₀ (${beta > 0.02 ? '红移' : beta < -0.02 ? '蓝移' : '无频移'})`,
          28,
          72
        );
      }

      // 追光冻结警示徽章
      if (frameMode === 'galilean' && beta >= 0.98) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
        ctx.fillRect(W - 322, 16, 306, 48);
        ctx.strokeStyle = '#f43f5e';
        ctx.strokeRect(W - 322, 16, 306, 48);
        ctx.fillStyle = '#fda4af';
        ctx.font = 'bold 11.5px sans-serif';
        ctx.fillText('⚡ 爱因斯坦 16 岁追光悖论 (v = c)', W - 310, 36);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '10.5px sans-serif';
        ctx.fillText('电磁波在空间中彻底冻结，违背电磁场定律！', W - 310, 54);
      }

      // 操作提示
      ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.font = '10.5px ui-monospace, monospace';
      ctx.fillText('🖱 鼠标拖拽旋转 3D 视角 · 双击重置', 18, H - 14);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [beta, frameMode, showPoynting, isPlaying]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800/90 bg-[#071122] p-4 md:grid-cols-12 md:items-center">
        <div className="md:col-span-5">
          <SliderControl
            label="观察者参考系速度 v / c"
            value={beta}
            min={-0.6}
            max={1.0}
            step={0.02}
            unit="c"
            accent={frameMode === 'galilean' ? 'accent-rose-400' : 'accent-emerald-400'}
            onChange={setBeta}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-7">
          <div className="flex rounded-lg border border-slate-700 bg-black/50 p-0.5 text-[11px]">
            <button
              onClick={() => setFrameMode('galilean')}
              className={`rounded-md px-2.5 py-1 font-semibold transition-all ${
                frameMode === 'galilean'
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              伽利略变换 (危机)
            </button>
            <button
              onClick={() => setFrameMode('einstein')}
              className={`rounded-md px-2.5 py-1 font-semibold transition-all ${
                frameMode === 'einstein'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              相对论预告 (光速不变)
            </button>
          </div>

          <button
            onClick={() => {
              setFrameMode('galilean');
              setBeta(1.0);
            }}
            className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            追光实验 v=c
          </button>

          <button
            onClick={() => setShowPoynting((s) => !s)}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
              showPoynting
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 text-slate-400'
            }`}
          >
            坡印廷矢量 S
          </button>

          <button
            onClick={() => setIsPlaying((p) => !p)}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-cyan-300"
          >
            {isPlaying ? '暂停' : '播放'}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#040812]">
        <canvas
          ref={canvasRef}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onMouseLeave={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
          onDoubleClick={() => {
            rotRef.current = { yaw: -0.46, pitch: 0.34 };
          }}
          className="block w-full cursor-grab active:cursor-grabbing touch-none"
          style={{ aspectRatio: '860 / 460' }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <TelemetryCard label="真空光速常量 c" value="1 / √(ε₀μ₀)" sub="≈ 2.998 × 10⁸ m/s" tone="text-cyan-300" />
        <TelemetryCard
          label="当前系内观测波速 u'"
          value={frameMode === 'galilean' ? `${(1 - beta).toFixed(2)} c` : '1.00 c (严格不变)'}
          sub={frameMode === 'galilean' ? '伽利略速度叠加 u\' = c − v' : '洛伦兹协变性保证'}
          tone={frameMode === 'galilean' && Math.abs(beta) > 0.01 ? 'text-rose-400' : 'text-emerald-400'}
        />
        <TelemetryCard
          label="交叉畸变项系数 2v/c²"
          value={frameMode === 'galilean' ? `${(2 * beta).toFixed(2)} / c` : '0.00 (严格消除)'}
          sub="非零则破坏方程协变性"
          tone={frameMode === 'galilean' && Math.abs(beta) > 0.01 ? 'text-amber-300' : 'text-emerald-300'}
        />
        <TelemetryCard label="电磁波横波关系" value="E ⊥ B ⊥ k" sub="B₀ = E₀ / c，右手螺旋" tone="text-sky-300" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 模块 4：二十世纪回响 — 单光子双缝累积与波粒二象性
 * ========================================================================== */
function WaveParticleDualityModule() {
  const [wavelength, setWavelength] = useState(520); // nm
  const [slitD, setSlitD] = useState(0.28); // mm
  const [emitRate, setEmitRate] = useState(25); // 光子/秒
  const [isAuto, setIsAuto] = useState(true);
  const [showTheory, setShowTheory] = useState(true);
  const [photonCount, setPhotonCount] = useState(0);

  const canvasRef = useRef(null);
  const filmCanvasRef = useRef(null);
  const binsRef = useRef(new Float32Array(120));
  const countRef = useRef(0);
  const activePhotonRef = useRef(null); // 当前正在飞行并坍缩的单个光子动画

  const BINS = 120;
  const SCREEN_W_MM = 12.0; // 观测屏物理视宽 [-6mm, +6mm]
  const SCREEN_L_M = 1.5; // 屏距 L = 1.5 m

  // 根据精确干涉概率密度 P(x) ∝ cos²(π d x / λ L) * exp(-x² / 2σ²) 拒绝采样单个光子落点
  const samplePhotonX = useCallback(() => {
    const wlM = wavelength * 1e-9;
    const dM = slitD * 1e-3;
    const sigma = 4.6; // 光束柔和包络 (mm)
    for (let attempt = 0; attempt < 100; attempt++) {
      const xMm = (Math.random() - 0.5) * SCREEN_W_MM;
      const phase = (Math.PI * dM * (xMm * 1e-3)) / (wlM * SCREEN_L_M);
      const prob = Math.pow(Math.cos(phase), 2) * Math.exp(-(xMm * xMm) / (2 * sigma * sigma));
      if (Math.random() < prob) return xMm;
    }
    return 0;
  }, [wavelength, slitD]);

  // 在离屏底片上印下一个分立光子闪点
  const depositPhotons = useCallback(
    (n, animateLast = false) => {
      const film = filmCanvasRef.current;
      if (!film) return;
      const fctx = film.getContext('2d');
      const [r, g, b] = wavelengthToRGB(wavelength);

      let lastXNorm = 0.5;
      for (let i = 0; i < n; i++) {
        const xMm = samplePhotonX();
        const xNorm = xMm / SCREEN_W_MM + 0.5; // [0, 1]
        lastXNorm = xNorm;

        const binIdx = Math.max(0, Math.min(BINS - 1, Math.floor(xNorm * BINS)));
        binsRef.current[binIdx] += 1;
        countRef.current += 1;

        const px = xNorm * film.width;
        const py = (0.1 + Math.random() * 0.8) * film.height;
        fctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.88)`;
        fctx.fillRect(px - 1, py - 1, 2.2, 2.2);
        fctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        fctx.fillRect(px - 0.4, py - 0.4, 0.9, 0.9);
      }

      if (animateLast) {
        activePhotonRef.current = { targetXNorm: lastXNorm, progress: 0 };
      }
      setPhotonCount(countRef.current);
    },
    [wavelength, samplePhotonX]
  );

  // 清空底片（切换波长或缝距时自动重置，避免不同条纹叠加混杂）
  const clearFilm = useCallback(() => {
    binsRef.current.fill(0);
    countRef.current = 0;
    setPhotonCount(0);
    activePhotonRef.current = null;
    const film = filmCanvasRef.current;
    if (film) {
      const fctx = film.getContext('2d');
      fctx.fillStyle = '#02060f';
      fctx.fillRect(0, 0, film.width, film.height);
    }
  }, []);

  useEffect(() => {
    if (!filmCanvasRef.current) {
      const off = document.createElement('canvas');
      off.width = 760;
      off.height = 96;
      filmCanvasRef.current = off;
    }
    clearFilm();
  }, [wavelength, slitD, clearFilm]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 860;
    const H = 460;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId;
    let lastTs = performance.now();
    let emitAcc = 0;

    const drawFrame = (ts) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      if (isAuto && countRef.current < 15000) {
        emitAcc += dt * emitRate;
        const toEmit = Math.floor(emitAcc);
        if (toEmit > 0) {
          emitAcc -= toEmit;
          depositPhotons(toEmit, emitRate <= 40);
        }
      }

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, W, H);

      const padX = 50;
      const plotW = W - padX * 2; // 760
      const [sr, sg, sb] = wavelengthToRGB(wavelength);
      const specCol = `rgb(${sr}, ${sg}, ${sb})`;

      /* --------------------------------------------------------------------
       * 1. 上半区：单光子概率波传播与局域坍缩示意 (y ∈ [14, 152])
       * ------------------------------------------------------------------ */
      const srcX = W / 2;
      const srcY = 26;
      const slitY = 82;
      const detY = 148;
      const slitGapPx = 18 + (slitD - 0.15) * 65;

      // 单光子发射器
      ctx.fillStyle = specCol;
      ctx.shadowColor = specCol;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(srcX, srcY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px sans-serif';
      ctx.fillText('单光子弱光源 (E = hν)', srcX + 14, srcY + 4);

      // 双缝挡板
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      const sLeft = srcX - slitGapPx / 2;
      const sRight = srcX + slitGapPx / 2;
      ctx.fillRect(padX, slitY - 3, sLeft - 4 - padX, 6);
      ctx.fillRect(sLeft + 4, slitY - 3, slitGapPx - 8, 6);
      ctx.fillRect(sRight + 4, slitY - 3, padX + plotW - (sRight + 4), 6);

      ctx.fillStyle = '#64748b';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(`双缝间距 d = ${slitD.toFixed(2)} mm`, padX + 4, slitY - 9);

      // 飞行中的单光子概率波动画
      if (activePhotonRef.current) {
        activePhotonRef.current.progress += dt * 2.8;
        const ap = activePhotonRef.current.progress;
        const hitX = padX + activePhotonRef.current.targetXNorm * plotW;

        if (ap < 0.45) {
          const r = (ap / 0.45) * (slitY - srcY + 8);
          ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, 0.55)`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(srcX, srcY, r, 0.25 * Math.PI, 0.75 * Math.PI);
          ctx.stroke();
        } else if (ap < 0.9) {
          const r = ((ap - 0.45) / 0.45) * (detY - slitY + 12);
          ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, 0.5)`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sLeft, slitY, r, 0.1 * Math.PI, 0.9 * Math.PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(sRight, slitY, r, 0.1 * Math.PI, 0.9 * Math.PI);
          ctx.stroke();
        } else if (ap < 1.15) {
          // 屏幕上的局域坍缩闪光！
          ctx.save();
          ctx.shadowColor = specCol;
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(hitX, detY, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          activePhotonRef.current = null;
        }
      }

      /* --------------------------------------------------------------------
       * 2. 中间区：CCD / 感光底片光子落点累积 (y ∈ [154, 250])
       * ------------------------------------------------------------------ */
      const filmY = 154;
      const filmH = 96;
      if (filmCanvasRef.current) {
        ctx.drawImage(filmCanvasRef.current, padX, filmY, plotW, filmH);
      }
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padX, filmY, plotW, filmH);

      ctx.fillStyle = 'rgba(2, 6, 15, 0.78)';
      ctx.fillRect(padX + 8, filmY + 6, 218, 22);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 10.5px ui-monospace, monospace';
      ctx.fillText(`CCD 感光屏累积光子数 N = ${countRef.current}`, padX + 15, filmY + 21);

      /* --------------------------------------------------------------------
       * 3. 下半区：光子计数统计直方图 + 理论波动光强包络 I(x) (y ∈ [274, 434])
       * ------------------------------------------------------------------ */
      const histTop = 278;
      const histH = 152;
      const histBot = histTop + histH;

      ctx.fillStyle = '#060d1b';
      ctx.fillRect(padX, histTop, plotW, histH);
      ctx.strokeStyle = '#1e293b';
      ctx.strokeRect(padX, histTop, plotW, histH);

      // 寻找当前最大计数用于自适应归一化直方图高度
      const bins = binsRef.current;
      let maxBin = 1;
      for (let i = 0; i < BINS; i++) {
        if (bins[i] > maxBin) maxBin = bins[i];
      }

      const barW = plotW / BINS;
      for (let i = 0; i < BINS; i++) {
        const bh = (bins[i] / maxBin) * (histH - 18);
        if (bh > 0.5) {
          ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, 0.58)`;
          ctx.fillRect(padX + i * barW + 0.5, histBot - bh, Math.max(1, barW - 1), bh);
        }
      }

      // 理论波动干涉包络曲线 I(x) ∝ cos²(π d x / λ L)
      if (showTheory) {
        const wlM = wavelength * 1e-9;
        const dM = slitD * 1e-3;
        const sigma = 4.6;
        ctx.beginPath();
        for (let px = 0; px <= plotW; px += 2) {
          const xMm = (px / plotW - 0.5) * SCREEN_W_MM;
          const phase = (Math.PI * dM * (xMm * 1e-3)) / (wlM * SCREEN_L_M);
          const val = Math.pow(Math.cos(phase), 2) * Math.exp(-(xMm * xMm) / (2 * sigma * sigma));
          const py = histBot - val * (histH - 18);
          if (px === 0) ctx.moveTo(padX + px, py);
          else ctx.lineTo(padX + px, py);
        }
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 底部坐标标注
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText('-6 mm', padX, histBot + 15);
      ctx.textAlign = 'center';
      ctx.fillText('x = 0 (中央主极大 k=0)', padX + plotW / 2, histBot + 15);
      ctx.textAlign = 'right';
      ctx.fillText('+6 mm', padX + plotW, histBot + 15);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.fillText('粒子统计直方图 vs 理论波动光强 I(x) = 4I₀ cos²(πdx / λL)', padX + 8, histTop + 16);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [wavelength, slitD, emitRate, isAuto, showTheory, depositPhotons]);

  const photonEnergyEv = (H_PLANCK * C_LIGHT) / (wavelength * 1e-9) / EV_TO_J;
  const fringeSpacingMm = ((wavelength * 1e-9 * SCREEN_L_M) / (slitD * 1e-3)) * 1e3;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800/90 bg-[#071122] p-4 md:grid-cols-12 md:items-center">
        <div className="md:col-span-3">
          <SliderControl
            label="光子波长 λ"
            value={wavelength}
            min={400}
            max={700}
            step={5}
            unit="nm"
            accent="accent-cyan-400"
            onChange={setWavelength}
          />
        </div>
        <div className="md:col-span-3">
          <SliderControl
            label="双缝间距 d"
            value={slitD}
            min={0.15}
            max={0.55}
            step={0.01}
            unit="mm"
            accent="accent-purple-400"
            onChange={setSlitD}
          />
        </div>
        <div className="md:col-span-2">
          <SliderControl
            label="发射速率"
            value={emitRate}
            min={2}
            max={240}
            step={2}
            unit="/s"
            accent="accent-emerald-400"
            onChange={setEmitRate}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 md:col-span-4">
          <button
            onClick={() => depositPhotons(1, true)}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25"
          >
            +1 光子
          </button>
          <button
            onClick={() => depositPhotons(300, false)}
            className="rounded-lg border border-purple-500/40 bg-purple-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-purple-300 hover:bg-purple-500/25"
          >
            +300 光子
          </button>
          <button
            onClick={() => setIsAuto((a) => !a)}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
              isAuto
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {isAuto ? '暂停发射' : '自动发射'}
          </button>
          <button
            onClick={() => setShowTheory((s) => !s)}
            className={`rounded-lg border px-2 py-1.5 text-[11px] ${
              showTheory
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-700 text-slate-400'
            }`}
          >
            理论曲线
          </button>
          <button
            onClick={clearFilm}
            className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
          >
            清空底片
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#040812]">
        <canvas ref={canvasRef} className="block w-full" style={{ aspectRatio: '860 / 460' }} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <TelemetryCard label="单光子能量 E = hν" value={`${photonEnergyEv.toFixed(2)} eV`} sub="粒子性：能量分立交换" tone="text-amber-300" />
        <TelemetryCard label="单光子动量 p = h/λ" value={`${((H_PLANCK / (wavelength * 1e-9)) * 1e27).toFixed(2)}×10⁻²⁷`} sub="kg·m/s (静止质量 m₀ = 0)" tone="text-purple-300" />
        <TelemetryCard label="干涉明纹间距 Δx" value={`${fringeSpacingMm.toFixed(2)} mm`} sub="Δx = λL / d (波动性)" tone="text-cyan-300" />
        <TelemetryCard label="已探测光子总数 N" value={`${photonCount}`} sub="N 越大，概率波条纹越清晰" tone="text-emerald-400" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 通用 UI 辅助组件
 * ========================================================================== */
function SliderControl({ label, value, min, max, step, unit, accent, onChange }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono font-bold text-cyan-300">
          {Number.isInteger(step) ? value : value.toFixed(2)} {unit}
        </span>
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
    </div>
  );
}

function TelemetryCard({ label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#071122] px-3.5 py-2.5">
      <div className="truncate text-[10px] text-slate-400">{label}</div>
      <div className={`mt-0.5 truncate font-mono text-sm font-bold ${tone}`}>{value}</div>
      <div className="mt-0.5 truncate text-[10px] text-slate-500">{sub}</div>
    </div>
  );
}

/* ============================================================================
 * 主实验室容器 (默认导出组件)
 * ========================================================================== */
const TABS = [
  {
    id: 'refraction',
    title: '01 · 折射对决',
    sub: '牛顿微粒说 vs 惠更斯波动说',
  },
  {
    id: 'foucault',
    title: '02 · 傅科旋转镜',
    sub: '1850 水中光速判决实验',
  },
  {
    id: 'maxwell',
    title: '03 · 3D 电磁波',
    sub: '麦克斯韦统一与伽利略危机',
  },
  {
    id: 'duality',
    title: '04 · 波粒二象性',
    sub: '单光子双缝累积实验',
  },
];

export default function LightParticleOrWaveLab() {
  const [isMounted, setIsMounted] = useState(false);
  const [activeTab, setActiveTab] = useState('refraction');

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="my-10 flex h-[540px] w-full items-center justify-center rounded-3xl border border-slate-800 bg-[#050b16] font-mono text-sm text-cyan-400 animate-pulse">
        ⚡ 正在初始化“光是粒子还是波”物理光学实验室...
      </div>
    );
  }

  return (
    <section className="relative my-10 w-full max-w-6xl mx-auto overflow-hidden rounded-3xl border border-slate-800/90 bg-[#050b16] font-sans text-slate-200 shadow-[0_24px_80px_rgba(2,8,23,0.75)]">
      {/* 顶部标题栏与四模块导航 */}
      <div className="border-b border-slate-800/90 bg-[#081224] px-5 py-5 md:px-7">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/35 bg-gradient-to-br from-cyan-500/20 via-blue-600/20 to-rose-500/20 shadow-lg">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12c2.5-5 5-5 7.5 0s5 5 7.5 0 4.5-5 5-5" />
                <circle cx="19" cy="7" r="2.2" fill="#fb7185" stroke="#fb7185" />
              </svg>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg md:text-xl font-bold tracking-wide text-white">
                  光是粒子还是波 · 交互式历史实验室
                </h2>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                  OPTICS &amp; RELATIVITY PRELUDE
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                1690 惠更斯子波 · 1704 牛顿微粒 · 1850 傅科测速 · 1865 麦克斯韦电磁波 · 1905 光量子
              </p>
            </div>
          </div>
        </div>

        {/* 选项卡导航 */}
        <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                  active
                    ? 'border-cyan-500/50 bg-cyan-500/15 shadow-[0_0_20px_rgba(34,211,238,0.16)]'
                    : 'border-slate-800 bg-[#050c18] hover:border-slate-700 hover:bg-slate-900/60'
                }`}
              >
                <span className={`text-xs font-bold ${active ? 'text-cyan-300' : 'text-slate-200'}`}>
                  {tab.title}
                </span>
                <span className="mt-0.5 text-[10px] text-slate-400">{tab.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 动态仿真主舞台 */}
      <div className="p-5 md:p-6">
        {activeTab === 'refraction' && <RefractionDuelModule />}
        {activeTab === 'foucault' && <FoucaultExperimentModule />}
        {activeTab === 'maxwell' && <MaxwellGalileanModule />}
        {activeTab === 'duality' && <WaveParticleDualityModule />}
      </div>
    </section>
  );
}