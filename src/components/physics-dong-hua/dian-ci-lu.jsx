"use client";

import React, { useState, useEffect, useRef } from "react";

// 独立 CSS 动画与响应式布局表（通过客户端 useEffect 注入 head，避免 React 19 内联 <style> 提升与水合冲突）
const KEYFRAMES_STYLE_ID = "ic-teardown-keyframes-v5";
const KEYFRAMES_CSS = `
  @keyframes icSpinFan {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  @keyframes icMagFlowUp {
    from { stroke-dashoffset: 36; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes icMagFlowDown {
    from { stroke-dashoffset: 0; }
    to { stroke-dashoffset: 36; }
  }
  @keyframes icCurrFlowFwd {
    from { stroke-dashoffset: 32; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes icCurrFlowRev {
    from { stroke-dashoffset: 0; }
    to { stroke-dashoffset: 32; }
  }
  @keyframes icBulbRayPulse {
    0%, 100% { opacity: 0.72; transform: scale(0.97); }
    50% { opacity: 1; transform: scale(1.04); }
  }
  @keyframes icProbePulse {
    0%, 100% { opacity: 0.08; }
    14% { opacity: 0.9; }
    28% { opacity: 0.08; }
  }
  @keyframes icEddyRotate {
    from { stroke-dashoffset: 40; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes icAirflowMove {
    from { stroke-dashoffset: 30; opacity: 0.25; }
    50% { opacity: 0.9; }
    to { stroke-dashoffset: 0; opacity: 0.25; }
  }
  @keyframes icRiseSteam {
    0% { transform: translateY(0px) scale(0.85); opacity: 0; }
    30% { opacity: 0.65; }
    100% { transform: translateY(-40px) scale(1.22); opacity: 0; }
  }
  @keyframes icBubblePop {
    0% { transform: translateY(5px) scale(0.45); opacity: 0; }
    40% { opacity: 0.9; }
    100% { transform: translateY(-9px) scale(1.1); opacity: 0; }
  }
  @keyframes icCoilPulse {
    0%, 100% { filter: brightness(0.95); }
    50% { filter: brightness(1.28); }
  }
  @keyframes icBlinkWarn {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.25; }
  }
  .ic-action-btn:hover { filter: brightness(1.15); }
  .ic-part-row:hover { background-color: rgba(56, 189, 248, 0.1) !important; }
  .ic-workspace {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) 390px;
    gap: 16px;
    align-items: start;
  }
  @media (max-width: 960px) {
    .ic-workspace {
      grid-template-columns: 1fr;
    }
  }
`;

// 真实电磁炉 8 大核心可拆解总成定义
const PARTS_CATALOG = [
  {
    id: "pot",
    name: "测试锅具总成",
    enName: "Cookware Vessel",
    layerOrder: 8,
    explodeY: -158,
    material: "430 导磁不锈钢 / 纯铝 / 陶瓷",
    spec: "底径 Ø200mm · 导磁复合底",
    role: "作为电磁感应的“次级负载”。只有铁磁性锅底才能将交变磁通量转化为闭合涡流，并通过高频表面等效电阻直接发热。",
    failureTip: "锅底直径小于 12cm 或使用陶瓷、纯铝等非导磁锅具，检锅电路会发出间歇试探脉冲并触发 E0 报警。",
  },
  {
    id: "glass",
    name: "微晶玻璃面板",
    enName: "Microcrystalline Ceramic Glass",
    layerOrder: 7,
    explodeY: -86,
    material: "锂铝硅微晶玻璃 (耐热 700°C)",
    spec: "厚度 4mm · 低热膨胀系数",
    role: "承载锅具并实现电气隔离。本身不导磁、不导电，让 20–45kHz 磁场无损耗穿透，同时隔绝锅底热量向下传导。",
    failureTip: "面板本身不产生涡流发热，仅受锅底逆向热传导产生余温；若发生碎裂切勿通电以防进水短路。",
  },
  {
    id: "ntc",
    name: "中心 NTC 热敏电阻",
    enName: "Center NTC Thermistor",
    layerOrder: 6,
    explodeY: -22,
    material: "玻璃封装负温度系数半导体 + 导热硅胶座",
    spec: "常温阻值 100kΩ (25°C)",
    role: "紧贴微晶面板背面正中心，实时监测锅底温度，实现空锅防干烧保护 (E6)、定温烹饪及面板余温警示。",
    failureTip: "导热硅脂干涸会导致测温滞后；引线断路或拆除此探头后，主控立即报错 E3 停止加热。",
  },
  {
    id: "coil",
    name: "励磁线圈盘与铁氧体磁条",
    enName: "Litz Copper Coil & Ferrite Bars",
    layerOrder: 5,
    explodeY: 26,
    material: "多股漆包利兹线 + 8 条放射状铁氧体磁芯",
    spec: "电感量 ~100µH · 线盘直径 Ø180mm",
    role: "通入高频交变电流产生强交变磁场；底部放射状铁氧体磁条屏蔽向下漏磁，将磁感线集中引导至锅底。",
    failureTip: "多股细铜丝绞合的利兹线用于抑制高频趋肤损耗；拆除或开路将触发 E1 主回路故障。",
  },
  {
    id: "touch_pcb",
    name: "前置触控与数码管板",
    enName: "Capacitive Touch & LED Display PCB",
    layerOrder: 4,
    explodeY: 88,
    material: "FR-4 玻纤板 + 镀金电容弹簧 + 4 位 LED",
    spec: "5V 直流供电 · 串行通信",
    role: "通过弹簧触点隔着微晶玻璃感应人体电容变化，向主控 MCU 发送火力指令，并透过视窗显示功率与故障码。",
    failureTip: "拆除此板后无法向主板发送开机/调功信号，也无法显示当前工况代码。",
  },
  {
    id: "pcb",
    name: "主控功率逆变板 (核心)",
    enName: "Main Power & IGBT Inverter PCB",
    layerOrder: 3,
    explodeY: 122,
    material: "IGBT (H20R1203) + 铝散热片 + MKPH 谐振电容",
    spec: "220V AC → 310V 脉动 DC → 20–45kHz PWM",
    role: "整流桥将市电转为脉动直流，IGBT 与 0.33µF 谐振电容组成 LC 振荡回路，高频开关向线圈泵送能量。",
    failureTip: "电磁炉 80% 的故障集中在此板：散热不足会导致 IGBT 触发 E5 过热保护，严重时直接击穿烧毁保险管。",
  },
  {
    id: "fan",
    name: "直流涡轮散热风扇",
    enName: "18V DC Brushless Cooling Fan",
    layerOrder: 2,
    explodeY: 162,
    material: "PBT 阻燃扇叶 + 无刷直流电机",
    spec: "DC 18V / 0.15A · 2600 RPM",
    role: "从底壳吸入冷空气，强制吹过 IGBT 铝制多鳍片散热器和线圈背面，将功率器件损耗热量排出机外。",
    failureTip: "拆下风扇或进风口堵塞后，高功率下 IGBT 温度将在数秒内突破 95°C 并触发 E5 过热停机！",
  },
  {
    id: "chassis",
    name: "底部风道外壳总成",
    enName: "ABS Bottom Housing & Air Duct",
    layerOrder: 1,
    explodeY: 222,
    material: "阻燃 ABS / PP 工程塑料",
    spec: "底部蜂窝进风口 + 后置散热栅格",
    role: "承托内部全部电子部件，通过导流隔板形成独立冷热风道，避免排出的热风回流进风扇。",
    failureTip: "使用时底部切勿垫桌布或纸张，堵塞进风口会直接导致散热失效。",
  },
];

// 隔空点灯模式下的第 8 层百科详情
const BULB_PART_OVERRIDE = {
  name: "闭合感应线圈与灯泡",
  enName: "Wireless Pickup Coil & Bulb",
  material: "多匝漆包铜线 + E27 陶瓷灯座 + 钨丝白炽灯",
  spec: "N = 15 匝 · 额定 24V / 48W (12Ω)",
  role: "闭合线圈耦合下方励磁线圈盘的高频交变磁场，由法拉第电磁感应定律 ε = -N dΦ/dt 产生感应电动势与交变电流 I(t)，隔空点亮灯泡。",
  failureTip: "拖动“拆解展开度”拉高线圈可观察磁通量 Φ 衰减导致灯光变暗；拆下微晶玻璃面板灯泡依然亮，直观验证非接触电磁耦合！",
};

// 严格 C1 平滑对称闭合磁路（正半周均沿中心向上穿过锅底/感应线圈，外侧向下并经铁氧体磁条回流）
const MAGNETIC_LOOPS = [
  {
    id: "left-inner",
    d: "M 328 356 C 355 356, 366 344, 366 286 C 366 232, 352 216, 328 216 C 304 216, 290 232, 290 286 C 290 344, 301 356, 328 356",
    strokeWidth: 2.1,
    opacity: 0.95,
    speedFactor: 1,
    probe: true,
  },
  {
    id: "right-inner",
    d: "M 452 356 C 425 356, 414 344, 414 286 C 414 232, 428 216, 452 216 C 476 216, 490 232, 490 286 C 490 344, 479 356, 452 356",
    strokeWidth: 2.1,
    opacity: 0.95,
    speedFactor: 1,
    probe: true,
  },
  {
    id: "left-outer",
    d: "M 322 368 C 362 368, 379 352, 379 277 C 379 208, 360 186, 322 186 C 284 186, 264 208, 264 277 C 264 352, 282 368, 322 368",
    strokeWidth: 1.7,
    opacity: 0.68,
    speedFactor: 1.15,
    probe: false,
  },
  {
    id: "right-outer",
    d: "M 458 368 C 418 368, 401 352, 401 277 C 401 208, 420 186, 458 186 C 496 186, 516 208, 516 277 C 516 352, 498 368, 458 368",
    strokeWidth: 1.7,
    opacity: 0.68,
    speedFactor: 1.15,
    probe: false,
  },
];

// 闭合感应灯泡电路拓扑路径（线圈主体 + 上下引出导线，严格 C1 平滑，环流方向完全一致）
const BULB_COIL_CURRENT_PATH =
  "M 463 329 A 75 31 0 0 1 390 353 A 75 31 0 0 1 315 322 A 75 31 0 0 1 390 291 A 75 31 0 0 1 463 315";
const BULB_TOP_LEAD_PATH = "M 463 315 Q 480 315 496 303 Q 512 291 528 291";
const BULB_BOTTOM_LEAD_PATH = "M 548 294 Q 548 329 508 329 L 463 329";

// 灯泡光芒射线角度（8 方向均匀分布）
const BULB_RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

// 实时高频逆变波形示波器子组件（通过 ref 直接更新 SVG path，零 React 帧重渲染开销）
const OscilloscopeWidget = ({ scopeMode, power, faultCode }) => {
  const pathRef = useRef(null);

  const ratio = power / 2200;
  const freqHz = Math.round(21 + (1 - ratio) * 19);
  const dutyCycle = Math.round(22 + ratio * 52);

  useEffect(() => {
    const pathEl = pathRef.current;
    if (!pathEl) return undefined;

    const width = 220;
    const midY = 34;

    if (scopeMode !== "heating" && scopeMode !== "probe") {
      pathEl.setAttribute("d", `M 0 ${midY} L ${width} ${midY}`);
      return undefined;
    }

    let rafId = 0;
    let phase = 0;
    const startTime = performance.now();

    const tick = (now) => {
      phase = (phase + 0.18) % (Math.PI * 20);
      const pts = [];

      if (scopeMode === "heating") {
        const amp = 8 + ratio * 16;
        const cycles = 3.5 + (1 - ratio) * 4.5;
        for (let x = 0; x <= width; x += 2) {
          const val = Math.sin((x / width) * Math.PI * 2 * cycles - phase);
          const y = midY - val * amp;
          pts.push(`${x === 0 ? "M" : "L"} ${x} ${y.toFixed(1)}`);
        }
      } else {
        // E0 间歇检锅模式：每 1.4 秒发送一次短促的 LC 阻尼衰减试探脉冲
        const cyclePos = ((now - startTime) % 1400) / 1400;
        if (cyclePos < 0.34) {
          const burstEnv = Math.sin((cyclePos / 0.34) * Math.PI);
          for (let x = 0; x <= width; x += 2) {
            if (x < 18) {
              pts.push(`${x === 0 ? "M" : "L"} ${x} ${midY}`);
            } else {
              const dx = x - 18;
              const ringDecay = Math.exp(-dx / 58);
              const val = Math.sin(dx * 0.38 - phase * 1.35) * ringDecay * burstEnv;
              const y = midY - val * 20;
              pts.push(`L ${x} ${y.toFixed(1)}`);
            }
          }
        } else {
          pts.push(`M 0 ${midY} L ${width} ${midY}`);
        }
      }

      pathEl.setAttribute("d", pts.join(" "));
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [scopeMode, ratio]);

  const scopeStatusText =
    scopeMode === "heating"
      ? `${freqHz}.2 kHz | 占空比 ${dutyCycle}%`
      : scopeMode === "probe"
      ? "E0 间歇检锅脉冲 (~0.7 Hz)"
      : faultCode
      ? `保护中断 (${faultCode})`
      : "0 kHz (待机)";

  const strokeColor =
    scopeMode === "heating"
      ? "#38bdf8"
      : scopeMode === "probe"
      ? "#fbbf24"
      : faultCode
      ? "#ef4444"
      : "#475569";

  return (
    <div style={styles.scopeBox}>
      <div style={styles.scopeHeader}>
        <span style={styles.scopeTitle}>IGBT 线圈励磁波形 (示波器)</span>
        <span
          style={{
            color:
              scopeMode === "heating"
                ? "#34d399"
                : scopeMode === "probe"
                ? "#fbbf24"
                : faultCode
                ? "#f87171"
                : "#64748b",
            fontFamily: "monospace",
            fontSize: "11px",
          }}
        >
          {scopeStatusText}
        </span>
      </div>
      <svg viewBox="0 0 220 68" style={{ width: "100%", height: "64px", display: "block" }}>
        <g stroke="#1e293b" strokeWidth="0.8">
          {[17, 34, 51].map((y) => (
            <line key={y} x1="0" y1={y} x2="220" y2={y} />
          ))}
          {[44, 88, 132, 176].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="68" />
          ))}
        </g>
        <line x1="0" y1="34" x2="220" y2="34" stroke="#334155" strokeDasharray="3 3" strokeWidth="1" />
        <path
          ref={pathRef}
          d="M 0 34 L 220 34"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

const InductionCookerTeardown = () => {
  const [isMounted, setIsMounted] = useState(false);

  const [isOn, setIsOn] = useState(true);
  const [power, setPower] = useState(1600);
  const [potMaterial, setPotMaterial] = useState("iron"); // "iron" | "aluminum" | "ceramic" | "bulb"
  const [potLoad, setPotLoad] = useState("water"); // "water" (100°C 沸腾钳制) | "dry" (空锅干烧，可触发 E6)

  const [explodeLevel, setExplodeLevel] = useState(0.55);
  const [xrayMode, setXrayMode] = useState(false);
  const [showFields, setShowFields] = useState(true);
  const [showAxisLines, setShowAxisLines] = useState(true);
  const [selectedPartId, setSelectedPartId] = useState("coil");
  const [hoveredPartId, setHoveredPartId] = useState(null);

  const [installed, setInstalled] = useState({
    pot: true,
    glass: true,
    ntc: true,
    coil: true,
    touch_pcb: true,
    pcb: true,
    fan: true,
    chassis: true,
  });

  const [telemetry, setTelemetry] = useState({
    potTemp: 26,
    glassTemp: 25,
    igbtTemp: 30,
    overheatLatched: false,
    dryBurnLatched: false,
    fieldTick: 0,
  });

  useEffect(() => {
    setIsMounted(true);
    if (typeof document !== "undefined") {
      let styleEl = document.getElementById(KEYFRAMES_STYLE_ID);
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = KEYFRAMES_STYLE_ID;
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = KEYFRAMES_CSS;
    }
  }, []);

  const isBulbMode = potMaterial === "bulb";
  const isBoardPowered = isOn && installed.pcb && installed.touch_pcb;
  let faultCode = null;
  let faultMessage = "";

  if (!installed.pcb) {
    faultMessage = "主控功率板已拆除 · 整机断电";
  } else if (!installed.touch_pcb) {
    faultMessage = "触控显示板已拆除 · 无法控制";
  } else if (!isOn) {
    faultMessage = "整机待机中";
  } else if (!installed.coil) {
    faultCode = "E1";
    faultMessage = "E1 故障：励磁线圈盘已拆除 / 主回路开路";
  } else if (!installed.ntc) {
    faultCode = "E3";
    faultMessage = "E3 故障：中心 NTC 热敏电阻断路保护";
  } else if (telemetry.overheatLatched) {
    faultCode = "E5";
    faultMessage = "E5 保护：IGBT 散热片过热 (>95°C)，请装回散热风扇！";
  } else if (!isBulbMode && telemetry.dryBurnLatched) {
    faultCode = "E6";
    faultMessage = "E6 保护：中心 NTC 检测到空锅干烧 (>220°C)，已切断输出！";
  } else if (!installed.pot) {
    faultCode = "E0";
    faultMessage = "E0 检锅报警：未检测到锅具或感应负载（发出间歇试探脉冲）";
  } else if (potMaterial === "ceramic") {
    faultCode = "E0";
    faultMessage = "E0 检锅报警：陶瓷/玻璃为非导磁体，无法产生涡流";
  } else if (potMaterial === "aluminum") {
    faultCode = "E0";
    faultMessage = "E0 检锅报警：纯铝锅等效电阻过低，触发过流检锅保护";
  }

  const isHardFault =
    !installed.coil || !installed.ntc || telemetry.overheatLatched || (!isBulbMode && telemetry.dryBurnLatched);
  const isMagneticPot = installed.pot && potMaterial === "iron";
  const isValidInductiveLoad = installed.pot && (potMaterial === "iron" || potMaterial === "bulb");
  const isPanDetectMode = isBoardPowered && !isHardFault && faultCode === "E0";
  const isHeating = isBoardPowered && !isHardFault && !faultCode && isValidInductiveLoad;
  const isBulbLit = isHeating && isBulbMode;
  const isFanRunning = installed.fan && installed.pcb && (isOn || telemetry.igbtTemp > 42);

  // 交变磁场与感应电流慢放极性（+1：正半周中心向上 ↑；-1：负半周中心向下 ↓）
  const fieldDir = telemetry.fieldTick < 8 ? 1 : -1;
  const magColor = fieldDir === 1 ? "#38bdf8" : "#2dd4bf";
  const magMarkerUrl = fieldDir === 1 ? "url(#ic-magArrowFwd)" : "url(#ic-magArrowRev)";
  const magFlowAnimName = fieldDir === 1 ? "icMagFlowUp" : "icMagFlowDown";

  const currColor = fieldDir === 1 ? "#fde047" : "#fb923c";
  const currMarkerUrl = fieldDir === 1 ? "url(#ic-currArrowFwd)" : "url(#ic-currArrowRev)";
  const currFlowAnimName = fieldDir === 1 ? "icCurrFlowFwd" : "icCurrFlowRev";

  // 感应灯泡距离耦合衰减模型（随拆解展开度拉高，磁通 Φ 与互感系数平滑衰减）
  const powerRatio = power / 2200;
  const couplingFactor = 1 / (1 + 0.72 * explodeLevel * explodeLevel);
  const bulbBrightness = isBulbLit ? Math.min(1, (0.3 + 0.7 * powerRatio) * couplingFactor) : 0;
  const inducedVoltage = isBulbLit ? (6.4 + 17.6 * powerRatio) * couplingFactor : 0;
  const inducedCurrent = inducedVoltage / 12; // 12Ω 额定钨丝负载

  const scopeMode = isHeating
    ? "heating"
    : isPanDetectMode
    ? "probe"
    : faultCode
    ? "fault"
    : "standby";

  const simRef = useRef({
    isHeating,
    isBulbMode,
    isFanRunning,
    power,
    installed,
    potLoad,
  });
  simRef.current = { isHeating, isBulbMode, isFanRunning, power, installed, potLoad };

  useEffect(() => {
    if (!isMounted) return undefined;
    const timer = window.setInterval(() => {
      const {
        isHeating: heat,
        isBulbMode: bulbOn,
        isFanRunning: fanOn,
        power: pwr,
        installed: inst,
        potLoad: load,
      } = simRef.current;

      setTelemetry((prev) => {
        const pwrRatio = pwr / 2200;

        let nextPot = prev.potTemp;
        if (heat && !bulbOn) {
          if (load === "water") {
            // 盛水模式：常压下水沸腾恒温吸热，锅底温度钳制在 100°C
            if (nextPot < 100) {
              nextPot = Math.min(100, nextPot + 0.7 + pwrRatio * 2.8);
            } else if (nextPot > 100) {
              nextPot = Math.max(100, nextPot - 6.5);
            }
          } else {
            // 空锅干烧模式：温度持续飙升，达到 220°C 触发中心 NTC 防干烧保护 (E6)
            const targetDry = 80 + pwrRatio * 170;
            nextPot =
              nextPot < targetDry
                ? Math.min(targetDry, nextPot + 1.1 + pwrRatio * 4.2)
                : Math.max(targetDry, nextPot - 0.7);
          }
        } else {
          nextPot = Math.max(25, nextPot - (load === "water" && nextPot > 100 ? 5.5 : 1.8));
        }

        let nextGlass = prev.glassTemp;
        if (inst.glass && inst.pot && !bulbOn && nextPot > nextGlass) {
          const targetGlass = Math.min(95, 25 + (nextPot - 25) * 0.34);
          nextGlass = nextGlass < targetGlass ? nextGlass + 0.45 : Math.max(targetGlass, nextGlass - 0.35);
        } else if (inst.glass && bulbOn && heat) {
          // 隔空点灯模式下微晶玻璃本身不发热，仅受线圈微弱温升影响
          const targetGlassBulb = 28 + pwrRatio * 5;
          nextGlass =
            nextGlass < targetGlassBulb
              ? Math.min(targetGlassBulb, nextGlass + 0.3)
              : Math.max(targetGlassBulb, nextGlass - 0.6);
        } else {
          nextGlass = Math.max(25, nextGlass - 0.8);
        }

        let nextIgbt = prev.igbtTemp;
        if (heat) {
          if (fanOn) {
            const targetIgbt = 40 + pwrRatio * 28;
            nextIgbt = nextIgbt < targetIgbt ? nextIgbt + 0.7 : Math.max(targetIgbt, nextIgbt - 0.9);
          } else {
            nextIgbt = Math.min(115, nextIgbt + 1.4 + pwrRatio * 3.2);
          }
        } else {
          nextIgbt = Math.max(26, nextIgbt - (fanOn ? 2.4 : 0.6));
        }

        let nextOverheat = prev.overheatLatched;
        if (nextIgbt >= 95) nextOverheat = true;
        if (nextIgbt <= 68) nextOverheat = false;

        let nextDryBurn = prev.dryBurnLatched;
        if (load === "water" || bulbOn) {
          nextDryBurn = false;
        } else {
          if (inst.ntc && nextPot >= 220) nextDryBurn = true;
          if (nextPot <= 145) nextDryBurn = false;
        }

        return {
          potTemp: nextPot,
          glassTemp: nextGlass,
          igbtTemp: nextIgbt,
          overheatLatched: nextOverheat,
          dryBurnLatched: nextDryBurn,
          fieldTick: heat ? (prev.fieldTick + 1) % 16 : prev.fieldTick,
        };
      });
    }, 180);

    return () => window.clearInterval(timer);
  }, [isMounted]);

  if (!isMounted) {
    return (
      <div style={styles.ssrSkeleton} translate="no" className="notranslate">
        <div style={styles.ssrBadge}>INDUCTION PHYSICS LAB · 2.5D CAD ENGINE</div>
        <div style={styles.ssrText}>正在初始化电磁炉 8 总成拆解与高频涡流仿真引擎...</div>
      </div>
    );
  }

  const toggleInstall = (id) => {
    setInstalled((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // 一键放置 / 切回闭合电路感应灯泡演示
  const handleToggleBulbDemo = () => {
    if (isBulbMode && installed.pot) {
      setPotMaterial("iron");
      return;
    }
    setPotMaterial("bulb");
    setIsOn(true);
    setShowFields(true);
    setXrayMode(false);
    setSelectedPartId("pot");
    setInstalled((prev) => ({
      ...prev,
      pot: true,
      coil: true,
      ntc: true,
      pcb: true,
      touch_pcb: true,
    }));
    setTelemetry((prev) => ({
      ...prev,
      dryBurnLatched: false,
    }));
  };

  const reassembleAll = () => {
    setInstalled({
      pot: true,
      glass: true,
      ntc: true,
      coil: true,
      touch_pcb: true,
      pcb: true,
      fan: true,
      chassis: true,
    });
    setExplodeLevel(0);
    setXrayMode(false);
    setPotLoad("water");
    setTelemetry((prev) => ({
      ...prev,
      overheatLatched: false,
      dryBurnLatched: false,
      potTemp: Math.min(prev.potTemp, 100),
    }));
  };

  const getLayerY = (id) => {
    const part = PARTS_CATALOG.find((p) => p.id === id);
    const base = part ? part.explodeY * explodeLevel : 0;
    const hoverLift = hoveredPartId === id && explodeLevel > 0.15 ? -5 : 0;
    return base + hoverLift;
  };

  const animSpeed = Math.max(0.32, 1.5 - powerRatio * 1.15);
  const currAnimDuration = Math.max(0.28, (1.15 - powerRatio * 0.72) / Math.max(0.55, couplingFactor));
  const boilFactor =
    potLoad === "water" && telemetry.potTemp >= 96 ? Math.max(0.55, 1.05 - powerRatio * 0.5) : 1.15;
  const heatGlowOpacity = isMagneticPot
    ? Math.min(0.95, Math.max(0, (telemetry.potTemp - 42) / (potLoad === "water" ? 85 : 160)))
    : 0;
  const igbtHeatOpacity = Math.min(0.9, Math.max(0, (telemetry.igbtTemp - 58) / 45));

  const catalogView = PARTS_CATALOG.map((p) =>
    p.id === "pot" && isBulbMode ? { ...p, ...BULB_PART_OVERRIDE } : p
  );
  const selectedPart = catalogView.find((p) => p.id === selectedPartId) || catalogView[3];
  const installedCount = Object.values(installed).filter(Boolean).length;
  const ledText = !isBoardPowered ? "" : faultCode ? faultCode : `${power}`;
  const statusBannerText = isBulbLit
    ? `隔空点灯中 · 感应电动势 ${inducedVoltage.toFixed(1)}V · 回路电流 ${inducedCurrent.toFixed(2)}A`
    : isHeating
    ? potLoad === "water" && telemetry.potTemp >= 99.5
      ? `沸腾恒温吸热中 (100°C · ${power}W)`
      : `正常运行 · 锅底涡流加热中 (${power}W)`
    : faultMessage || "待机状态";

  // X-Ray 透视模式下，玻璃面板（及未展开时的锅具/灯泡）开启点击穿透，避免遮挡内部零件
  const isPassThroughLayer = (id) =>
    xrayMode && (id === "glass" || (id === "pot" && explodeLevel < 0.35));

  const bindPartProps = (id) => ({
    onClick: (e) => {
      e.stopPropagation();
      setSelectedPartId(id);
    },
    onMouseEnter: () => setHoveredPartId(id),
    onMouseLeave: () => setHoveredPartId(null),
    style: {
      cursor: "pointer",
      transition: "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease",
      transform: `translateY(${getLayerY(id)}px)`,
      opacity: installed[id] ? 1 : 0,
      pointerEvents: installed[id] && !isPassThroughLayer(id) ? "auto" : "none",
    },
  });

  const getHighlightFilter = (id) =>
    selectedPartId === id
      ? "url(#ic-selectGlow)"
      : hoveredPartId === id
      ? "url(#ic-hoverGlow)"
      : undefined;

  return (
    <div style={styles.root} translate="no" className="notranslate">
      {/* 顶部工程导航栏 */}
      <header style={styles.header}>
        <div>
          <div style={styles.badgeRow}>
            <span style={styles.badge}>2.5D CAD 爆炸拆解引擎</span>
            <span style={{ ...styles.badge, backgroundColor: "rgba(245, 158, 11, 0.16)", color: "#fbbf24" }}>
              8 大独立总成 · 隔空点灯 · 故障联锁
            </span>
          </div>
          <h2 style={styles.title}>真实电磁炉结构解剖与电磁感应仿真</h2>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            className="ic-action-btn"
            onClick={handleToggleBulbDemo}
            style={{
              ...styles.bulbQuickBtn,
              ...(isBulbMode && installed.pot ? styles.bulbQuickBtnActive : {}),
            }}
          >
            <span>{isBulbMode && installed.pot ? "💡 感应灯泡：已开启（切回铁锅）" : "💡 一键隔空点灯"}</span>
          </button>
          <button type="button" className="ic-action-btn" onClick={() => setExplodeLevel(0)} style={styles.presetBtn}>
            <span>整机装配</span>
          </button>
          <button
            type="button"
            className="ic-action-btn"
            onClick={() => {
              setExplodeLevel(0.12);
              setXrayMode((v) => !v);
            }}
            style={{
              ...styles.presetBtn,
              borderColor: xrayMode ? "#38bdf8" : "#334155",
              color: xrayMode ? "#38bdf8" : "#cbd5e1",
            }}
          >
            <span>{xrayMode ? "关闭透视" : "X-Ray 透视"}</span>
          </button>
          <button type="button" className="ic-action-btn" onClick={() => setExplodeLevel(1)} style={styles.presetBtn}>
            <span>完全爆炸拆解</span>
          </button>
          <button type="button" className="ic-action-btn" onClick={reassembleAll} style={styles.resetBtn}>
            <span>一键复原</span>
          </button>
          <button
            type="button"
            className="ic-action-btn"
            onClick={() => setIsOn((v) => !v)}
            style={{
              ...styles.powerBtn,
              backgroundColor: isOn ? "#dc2626" : "#059669",
            }}
          >
            <span>{isOn ? "电源：开启 (ON)" : "电源：关闭 (OFF)"}</span>
          </button>
        </div>
      </header>

      {/* 主工作区 */}
      <div className="ic-workspace">
        {/* 左侧：2.5D 可拆解视口 */}
        <section style={styles.viewportCard}>
          <div style={styles.viewportToolbar}>
            <div style={styles.statusPill}>
              <span
                style={{
                  ...styles.statusDot,
                  backgroundColor: isBulbLit ? "#facc15" : isHeating ? "#10b981" : faultCode ? "#ef4444" : "#64748b",
                  animationName: faultCode ? "icBlinkWarn" : "none",
                  animationDuration: "1s",
                  animationIterationCount: "infinite",
                }}
              />
              <span
                style={{
                  fontSize: "12px",
                  color: isBulbLit ? "#fef08a" : isHeating ? "#a7f3d0" : faultCode ? "#fca5a5" : "#94a3b8",
                }}
              >
                {statusBannerText}
              </span>
            </div>

            <div style={styles.explodeControl}>
              <span style={{ fontSize: "12px", color: "#94a3b8", whiteSpace: "nowrap" }}>
                <span>拆解展开度 </span>
                <strong style={{ color: "#38bdf8" }}>{`${Math.round(explodeLevel * 100)}%`}</strong>
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={explodeLevel}
                onChange={(e) => setExplodeLevel(parseFloat(e.target.value))}
                style={{ width: "130px", cursor: "pointer", accentColor: "#38bdf8" }}
              />
            </div>
          </div>

          <div style={styles.overlayToggles}>
            <label style={styles.checkLabel}>
              <input type="checkbox" checked={showFields} onChange={(e) => setShowFields(e.target.checked)} />
              <span>显示交变磁场矢量 / 感应电流 / 散热风道</span>
            </label>
            <label style={styles.checkLabel}>
              <input type="checkbox" checked={showAxisLines} onChange={(e) => setShowAxisLines(e.target.checked)} />
              <span>显示装配中心轴线</span>
            </label>
            <span style={{ fontSize: "11px", color: xrayMode ? "#38bdf8" : "#64748b", marginLeft: "auto" }}>
              {xrayMode
                ? "X-Ray 穿透已开启：可直接点击内部零件（面板请在右侧清单选中）"
                : isBulbMode
                ? "提示：拉动“拆解展开度”可观察线圈远离后灯光变暗"
                : "提示：点击任意零件查看内部结构与故障逻辑"}
            </span>
          </div>

          {/* 扩展 viewBox 上边界至 -50，防止完全拆解时蒸汽或灯泡光晕顶部裁切 */}
          <svg viewBox="0 -50 780 760" style={styles.svgCanvas}>
            <defs>
              <pattern id="ic-cadGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#1e293b" strokeWidth="0.6" strokeOpacity="0.45" />
              </pattern>

              {/* 磁场矢量箭头 Marker */}
              <marker
                id="ic-magArrowFwd"
                viewBox="0 0 12 10"
                refX="6"
                refY="5"
                markerWidth="10.5"
                markerHeight="9"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M 1 1.4 L 11 5 L 1 8.6 L 3.4 5 Z" fill="#38bdf8" />
              </marker>
              <marker
                id="ic-magArrowRev"
                viewBox="0 0 12 10"
                refX="6"
                refY="5"
                markerWidth="10.5"
                markerHeight="9"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M 11 1.4 L 1 5 L 11 8.6 L 8.6 5 Z" fill="#2dd4bf" />
              </marker>
              <marker
                id="ic-magArrowProbe"
                viewBox="0 0 12 10"
                refX="6"
                refY="5"
                markerWidth="9.5"
                markerHeight="8"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M 1 1.4 L 11 5 L 1 8.6 L 3.4 5 Z" fill="#fbbf24" />
              </marker>

              {/* 闭合灯泡回路感应电流 I(t) 矢量箭头 Marker */}
              <marker
                id="ic-currArrowFwd"
                viewBox="0 0 12 10"
                refX="6"
                refY="5"
                markerWidth="11"
                markerHeight="9.5"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M 1 1.2 L 11 5 L 1 8.8 L 3.5 5 Z" fill="#fde047" />
              </marker>
              <marker
                id="ic-currArrowRev"
                viewBox="0 0 12 10"
                refX="6"
                refY="5"
                markerWidth="11"
                markerHeight="9.5"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M 11 1.2 L 1 5 L 11 8.8 L 8.5 5 Z" fill="#fb923c" />
              </marker>

              <filter id="ic-selectGlow" x="-12%" y="-12%" width="124%" height="124%">
                <feDropShadow dx="0" dy="0" stdDeviation="4.5" floodColor="#38bdf8" floodOpacity="0.8" />
              </filter>
              <filter id="ic-hoverGlow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#94a3b8" floodOpacity="0.45" />
              </filter>
              <filter id="ic-filamentGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <linearGradient id="ic-glassSurface" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1e293b" />
                <stop offset="45%" stopColor="#090d16" />
                <stop offset="100%" stopColor="#111827" />
              </linearGradient>
              <linearGradient id="ic-glassSheen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                <stop offset="35%" stopColor="#ffffff" stopOpacity="0.02" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="ic-chassisGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1f2937" />
                <stop offset="100%" stopColor="#0b0f19" />
              </linearGradient>
              <linearGradient id="ic-pcbGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#065f46" />
                <stop offset="100%" stopColor="#022c22" />
              </linearGradient>
              <linearGradient id="ic-heatsinkGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="50%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#64748b" />
              </linearGradient>
              <linearGradient id="ic-copperCoil" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="45%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              <linearGradient id="ic-ironPotWall" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="30%" stopColor="#64748b" />
                <stop offset="65%" stopColor="#475569" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
              <linearGradient id="ic-alumPotWall" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="35%" stopColor="#f1f5f9" />
                <stop offset="70%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#64748b" />
              </linearGradient>
              <linearGradient id="ic-ceramicPotWall" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#9a3412" />
                <stop offset="35%" stopColor="#ea580c" />
                <stop offset="75%" stopColor="#c2410c" />
                <stop offset="100%" stopColor="#7c2d12" />
              </linearGradient>
              <radialGradient id="ic-jouleHeatRadial" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fde047" stopOpacity={heatGlowOpacity} />
                <stop offset="45%" stopColor="#f97316" stopOpacity={heatGlowOpacity * 0.85} />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="ic-igbtHeatGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ef4444" stopOpacity={igbtHeatOpacity} />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="ic-waterSurface" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#0369a1" stopOpacity="0.85" />
              </linearGradient>

              {/* 灯泡光晕与玻璃泡壳渐变 */}
              <radialGradient id="ic-bulbOuterGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fef9c3" stopOpacity={0.95 * bulbBrightness} />
                <stop offset="28%" stopColor="#fde047" stopOpacity={0.78 * bulbBrightness} />
                <stop offset="58%" stopColor="#f59e0b" stopOpacity={0.36 * bulbBrightness} />
                <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="ic-bulbGlassFill" cx="38%" cy="32%" r="65%">
                <stop
                  offset="0%"
                  stopColor={isBulbLit ? "#ffffff" : "#94a3b8"}
                  stopOpacity={isBulbLit ? 0.45 + 0.4 * bulbBrightness : 0.25}
                />
                <stop
                  offset="55%"
                  stopColor={isBulbLit ? "#fde047" : "#475569"}
                  stopOpacity={isBulbLit ? 0.35 + 0.45 * bulbBrightness : 0.14}
                />
                <stop
                  offset="100%"
                  stopColor={isBulbLit ? "#f59e0b" : "#1e293b"}
                  stopOpacity={isBulbLit ? 0.28 + 0.35 * bulbBrightness : 0.24}
                />
              </radialGradient>
              <linearGradient id="ic-bulbBaseMetal" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="45%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>

            <rect x="0" y="-50" width="780" height="760" fill="url(#ic-cadGrid)" />

            {/* 左上角实时交变磁场与感应电流矢量极性指示徽章 */}
            {showFields && (isHeating || isPanDetectMode) && (
              <g transform="translate(18, -32)">
                <rect
                  x="0"
                  y="0"
                  width={isBulbLit ? "260" : "218"}
                  height={isBulbLit ? "48" : "28"}
                  rx="7"
                  fill="#0b1120"
                  fillOpacity="0.92"
                  stroke={isHeating ? magColor : "#fbbf24"}
                  strokeOpacity="0.55"
                  strokeWidth="1"
                />
                {isHeating ? (
                  <>
                    <path
                      d={
                        fieldDir === 1
                          ? "M 15 20 L 15 8 M 10.5 12.5 L 15 7.5 L 19.5 12.5"
                          : "M 15 8 L 15 20 M 10.5 15.5 L 15 20.5 L 19.5 15.5"
                      }
                      fill="none"
                      stroke={magColor}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <text x="28" y="18" fill={magColor} fontSize="11" fontFamily="monospace" fontWeight="bold">
                      {fieldDir === 1 ? "B(t) 矢量：中心向上 ↑ (正半周)" : "B(t) 矢量：中心向下 ↓ (负半周)"}
                    </text>

                    {isBulbLit && (
                      <>
                        <path
                          d={
                            fieldDir === 1
                              ? "M 9 36 L 21 36 M 16.5 32 L 21.5 36 L 16.5 40"
                              : "M 21 36 L 9 36 M 13.5 32 L 8.5 36 L 13.5 40"
                          }
                          fill="none"
                          stroke={currColor}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <text x="28" y="40" fill={currColor} fontSize="11" fontFamily="monospace" fontWeight="bold">
                          {`I(t) 感应电流：${inducedCurrent.toFixed(2)}A (${
                            fieldDir === 1 ? "正向流过灯丝" : "反向流过灯丝"
                          })`}
                        </text>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <path
                      d="M 15 20 L 15 8 M 10.5 12.5 L 15 7.5 L 19.5 12.5"
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <text x="28" y="18" fill="#fbbf24" fontSize="11" fontFamily="monospace" fontWeight="bold">
                      E0 检锅试探磁场脉冲 (间歇)
                    </text>
                  </>
                )}
              </g>
            )}

            {showAxisLines && explodeLevel > 0.05 && (
              <g
                stroke="#38bdf8"
                strokeOpacity={Math.min(0.42, explodeLevel * 0.5)}
                strokeDasharray="4 4"
                strokeWidth="1.2"
              >
                <line x1="390" y1={170 - 110 * explodeLevel} x2="390" y2={420 + 215 * explodeLevel} />
                <line x1="226" y1={276 - 82 * explodeLevel} x2="226" y2={284 + 218 * explodeLevel} strokeOpacity="0.2" />
                <line x1="554" y1={276 - 82 * explodeLevel} x2="554" y2={284 + 218 * explodeLevel} strokeOpacity="0.2" />
                <line x1="196" y1={408 - 82 * explodeLevel} x2="196" y2={420 + 218 * explodeLevel} strokeOpacity="0.2" />
                <line x1="584" y1={408 - 82 * explodeLevel} x2="584" y2={420 + 218 * explodeLevel} strokeOpacity="0.2" />
              </g>
            )}

            {/* 第 1 层：底部风道外壳总成 */}
            <g {...bindPartProps("chassis")} filter={getHighlightFilter("chassis")}>
              <ellipse cx="225" cy="442" rx="14" ry="5" fill="#020617" />
              <ellipse cx="555" cy="442" rx="14" ry="5" fill="#020617" />
              <ellipse cx="248" cy="306" rx="11" ry="4" fill="#020617" />
              <ellipse cx="532" cy="306" rx="11" ry="4" fill="#020617" />

              <path d="M 525 288 C 565 280, 598 265, 645 270" fill="none" stroke="#1e293b" strokeWidth="7" strokeLinecap="round" />
              <path d="M 525 288 C 565 280, 598 265, 645 270" fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="6 6" />
              <text x="650" y="274" fill="#94a3b8" fontSize="10" fontFamily="monospace">220V~50Hz</text>

              <path
                d="M 192 406 L 588 406 L 578 438 Q 574 446 562 446 L 218 446 Q 206 446 202 438 Z"
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="1.8"
              />
              <path
                d="M 228 274 L 552 274 Q 562 274 566 284 L 592 398 Q 594 408 582 408 L 198 408 Q 186 408 188 398 L 214 284 Q 218 274 228 274 Z"
                fill="url(#ic-chassisGrad)"
                stroke="#475569"
                strokeWidth="2"
              />
              <path d="M 238 286 L 542 286 L 574 396 L 206 396 Z" fill="#090d16" stroke="#1e293b" strokeWidth="1.5" />

              <g fill="#020617" stroke="#334155" strokeWidth="0.9">
                <ellipse cx="290" cy="342" rx="44" ry="20" />
                <ellipse cx="290" cy="342" rx="30" ry="13" fill="none" />
                <ellipse cx="290" cy="342" rx="16" ry="7" fill="none" />
                <line x1="246" y1="342" x2="334" y2="342" />
                <line x1="290" y1="322" x2="290" y2="362" />
              </g>

              <path d="M 342 365 Q 355 320 385 288" fill="none" stroke="#334155" strokeWidth="3" />
              <g stroke="#475569" strokeWidth="1.8">
                {[410, 424, 438, 452, 466, 480, 494].map((x) => (
                  <line key={x} x1={x} y1="276" x2={x - 3} y2="285" />
                ))}
              </g>

              {[
                [242, 294],
                [538, 294],
                [218, 388],
                [562, 388],
              ].map(([cx, cy], idx) => (
                <circle key={idx} cx={cx} cy={cy} r="3.5" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
              ))}

              {explodeLevel > 0.35 && (
                <g fontSize="11" fill="#94a3b8">
                  <line x1="588" y1="418" x2="628" y2="418" stroke="#475569" strokeDasharray="2 2" />
                  <text x="634" y="422" fill={selectedPartId === "chassis" ? "#38bdf8" : "#cbd5e1"}>
                    底部风道外壳
                  </text>
                </g>
              )}
            </g>

            {/* 第 2 层：18V 直流涡轮散热风扇 */}
            <g {...bindPartProps("fan")} filter={getHighlightFilter("fan")}>
              <path d="M 248 312 L 332 312 L 344 368 L 236 368 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.8" />
              <path d="M 236 368 L 344 368 L 344 378 L 236 378 Z" fill="#0f172a" stroke="#334155" />
              <ellipse cx="290" cy="340" rx="42" ry="20" fill="#020617" stroke="#334155" strokeWidth="1.5" />

              <g transform="translate(290, 340) scale(1, 0.47)">
                <g
                  style={{
                    animationName: isFanRunning ? "icSpinFan" : "none",
                    animationDuration: `${Math.max(0.25, animSpeed * 0.55).toFixed(2)}s`,
                    animationTimingFunction: "linear",
                    animationIterationCount: "infinite",
                    transformOrigin: "0px 0px",
                  }}
                >
                  {[0, 51, 102, 154, 205, 257, 308].map((deg) => (
                    <path
                      key={deg}
                      d="M 0 -6 C 14 -14, 32 -12, 37 -2 C 34 8, 18 10, 4 5 Z"
                      fill="#475569"
                      stroke="#94a3b8"
                      strokeWidth="0.9"
                      transform={`rotate(${deg})`}
                    />
                  ))}
                  <circle cx="0" cy="0" r="11" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                  <circle cx="0" cy="0" r="3.5" fill="#94a3b8" />
                </g>
              </g>

              <path d="M 332 332 Q 355 330 370 326" fill="none" stroke="#ef4444" strokeWidth="1.8" />
              <path d="M 332 336 Q 355 334 370 330" fill="none" stroke="#64748b" strokeWidth="1.8" />

              {showFields && isFanRunning && (
                <g fill="none" strokeWidth="2" strokeDasharray="6 6">
                  <path
                    d="M 290 340 C 330 330, 365 320, 430 318"
                    stroke="#38bdf8"
                    style={{
                      animationName: "icAirflowMove",
                      animationDuration: "0.7s",
                      animationTimingFunction: "linear",
                      animationIterationCount: "infinite",
                    }}
                  />
                  <path
                    d="M 298 348 C 345 344, 385 336, 455 328"
                    stroke="#60a5fa"
                    style={{
                      animationName: "icAirflowMove",
                      animationDuration: "0.85s",
                      animationTimingFunction: "linear",
                      animationIterationCount: "infinite",
                    }}
                  />
                  <path
                    d="M 455 316 C 470 302, 475 288, 468 272"
                    stroke="#fb923c"
                    style={{
                      animationName: "icAirflowMove",
                      animationDuration: "0.75s",
                      animationTimingFunction: "linear",
                      animationIterationCount: "infinite",
                    }}
                  />
                </g>
              )}

              {explodeLevel > 0.35 && (
                <g fontSize="11" fill="#94a3b8">
                  <polyline
                    points="238,354 198,398 176,398"
                    fill="none"
                    stroke="#475569"
                    strokeDasharray="2 2"
                  />
                  <text x="68" y="402" fill={selectedPartId === "fan" ? "#38bdf8" : "#cbd5e1"}>
                    18V 直流散热风扇
                  </text>
                </g>
              )}
            </g>

            {/* 第 3 层：主控功率逆变电路板 */}
            <g {...bindPartProps("pcb")} filter={getHighlightFilter("pcb")}>
              <path d="M 358 294 L 536 294 L 558 378 L 348 378 Z" fill="url(#ic-pcbGrad)" stroke="#10b981" strokeWidth="1.6" />
              <path d="M 348 378 L 558 378 L 558 384 L 348 384 Z" fill="#064e3b" />

              <g stroke="#34d399" strokeOpacity="0.4" strokeWidth="1.2" fill="none">
                <path d="M 372 365 L 420 365 L 435 345 L 480 345" />
                <path d="M 380 356 L 455 356 L 470 330 L 525 330" />
                <path d="M 395 310 L 445 310 L 458 324" />
              </g>

              <g>
                <path d="M 412 316 L 516 316 L 522 338 L 408 338 Z" fill="#64748b" stroke="#cbd5e1" strokeWidth="0.9" />
                {[414, 428, 442, 456, 470, 484, 498, 510].map((x) => (
                  <polygon
                    key={x}
                    points={`${x},316 ${x + 6},316 ${x + 8},292 ${x + 2},292`}
                    fill="url(#ic-heatsinkGrad)"
                    stroke="#475569"
                    strokeWidth="0.7"
                  />
                ))}
                <rect x="430" y="303" width="22" height="17" rx="1.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="0.8" />
                <circle cx="441" cy="309" r="2.2" fill="#cbd5e1" />
                <rect x="476" y="304" width="26" height="16" rx="1.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
                {igbtHeatOpacity > 0.05 && (
                  <ellipse cx="464" cy="312" rx="56" ry="24" fill="url(#ic-igbtHeatGlow)" />
                )}
              </g>

              <g>
                <rect x="364" y="314" width="32" height="22" rx="2" fill="#eab308" stroke="#fef08a" strokeWidth="1" />
                <rect x="364" y="308" width="32" height="6" rx="1" fill="#facc15" />
                <text x="380" y="328" textAnchor="middle" fill="#422006" fontSize="7" fontWeight="bold">0.33µF</text>
              </g>

              <rect x="362" y="346" width="38" height="20" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
              <text x="381" y="359" textAnchor="middle" fill="#94a3b8" fontSize="7">5µF 400V</text>

              <ellipse cx="526" cy="356" rx="14" ry="10" fill="none" stroke="#d97706" strokeWidth="5.5" />
              <ellipse cx="526" cy="356" rx="14" ry="10" fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 3" />

              <rect x="415" y="352" width="32" height="14" rx="1" fill="#090d16" stroke="#94a3b8" strokeWidth="0.8" />
              <text x="431" y="361" textAnchor="middle" fill="#cbd5e1" fontSize="6.5">MCU</text>
              <circle cx="468" cy="360" r="8" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
              <circle cx="468" cy="360" r="2.2" fill="#cbd5e1" />
              <rect x="488" y="356" width="22" height="7" rx="3" fill="#e2e8f0" fillOpacity="0.4" stroke="#cbd5e1" strokeWidth="0.9" />
              <line x1="491" y1="359.5" x2="507" y2="359.5" stroke="#fbbf24" strokeWidth="1.2" />

              {explodeLevel > 0.35 && (
                <g fontSize="11" fill="#94a3b8">
                  <line x1="556" y1="340" x2="628" y2="340" stroke="#10b981" strokeDasharray="2 2" />
                  <text x="634" y="344" fill={selectedPartId === "pcb" ? "#38bdf8" : "#34d399"}>
                    主控 IGBT 逆变板
                  </text>
                </g>
              )}
            </g>

            {/* 第 4 层：前置触控与数码管显示板 */}
            <g {...bindPartProps("touch_pcb")} filter={getHighlightFilter("touch_pcb")}>
              <path d="M 225 384 L 555 384 L 560 403 L 220 403 Z" fill="#064e3b" stroke="#10b981" strokeWidth="1.4" />
              {[256, 298, 482, 524].map((cx, i) => (
                <g key={i}>
                  <ellipse cx={cx} cy="393" rx="8" ry="4.5" fill="none" stroke="#fbbf24" strokeWidth="1.6" />
                  <ellipse cx={cx} cy="390" rx="6" ry="3.2" fill="none" stroke="#fde047" strokeWidth="1.2" />
                </g>
              ))}
              <rect x="352" y="385" width="76" height="16" rx="2" fill="#020617" stroke="#334155" strokeWidth="1" />
              <text
                x="390"
                y="397"
                textAnchor="middle"
                fill={faultCode ? "#ef4444" : "#f43f5e"}
                fontSize="12"
                fontFamily="monospace"
                fontWeight="bold"
                letterSpacing="2"
                style={{
                  animationName: faultCode ? "icBlinkWarn" : "none",
                  animationDuration: "0.9s",
                  animationIterationCount: "infinite",
                }}
              >
                {ledText}
              </text>

              {explodeLevel > 0.35 && (
                <g fontSize="11" fill="#94a3b8">
                  <polyline
                    points="220,393 196,362 176,362"
                    fill="none"
                    stroke="#10b981"
                    strokeDasharray="2 2"
                  />
                  <text x="64" y="366" fill={selectedPartId === "touch_pcb" ? "#38bdf8" : "#cbd5e1"}>
                    前置触控与显示板
                  </text>
                </g>
              )}
            </g>

            {/* 第 5 层：励磁线圈盘与铁氧体磁条 */}
            <g {...bindPartProps("coil")} filter={getHighlightFilter("coil")}>
              <ellipse cx="390" cy="331" rx="112" ry="48" fill="#1e293b" stroke="#475569" strokeWidth="1.8" />

              <g transform="translate(390, 331) scale(1, 0.44)">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <rect
                    key={deg}
                    x="36"
                    y="-8"
                    width="72"
                    height="16"
                    rx="2"
                    fill="#334155"
                    stroke="#64748b"
                    strokeWidth="1.4"
                    transform={`rotate(${deg})`}
                  />
                ))}
              </g>

              <g
                fill="none"
                style={
                  isHeating
                    ? {
                        animationName: "icCoilPulse",
                        animationDuration: `${animSpeed.toFixed(2)}s`,
                        animationTimingFunction: "ease-in-out",
                        animationIterationCount: "infinite",
                      }
                    : isPanDetectMode
                    ? {
                        animationName: "icProbePulse",
                        animationDuration: "1.4s",
                        animationTimingFunction: "ease-in-out",
                        animationIterationCount: "infinite",
                      }
                    : undefined
                }
              >
                {[100, 92, 84, 76, 68, 60, 52, 44, 36].map((rx, idx) => (
                  <ellipse
                    key={rx}
                    cx="390"
                    cy="326"
                    rx={rx}
                    ry={rx * 0.43}
                    stroke="url(#ic-copperCoil)"
                    strokeWidth={idx % 2 === 0 ? "4.8" : "4.2"}
                    strokeOpacity={0.95}
                  />
                ))}
              </g>

              <ellipse cx="390" cy="326" rx="26" ry="11.5" fill="#090d16" stroke="#475569" strokeWidth="1.5" />

              <g stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round">
                <line x1="390" y1="282" x2="390" y2="313" />
                <line x1="296" y1="344" x2="362" y2="332" />
                <line x1="484" y1="344" x2="418" y2="332" />
              </g>

              <path d="M 488 332 Q 518 335 516 355" fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M 476 344 Q 505 352 504 366" fill="none" stroke="#d97706" strokeWidth="3.5" strokeLinecap="round" />

              {/* 正常加热 / 隔空点灯：带切向矢量箭头的对称高频交变闭合磁路 + 中心轴向 B(t) 主矢量 */}
              {showFields && isHeating && (
                <g pointerEvents="none">
                  <g fill="none" stroke={magColor} strokeDasharray="7 5">
                    {MAGNETIC_LOOPS.map((loop) => (
                      <path
                        key={loop.id}
                        d={loop.d}
                        strokeWidth={loop.strokeWidth}
                        strokeOpacity={loop.opacity}
                        markerStart={magMarkerUrl}
                        markerMid={magMarkerUrl}
                        style={{
                          animationName: magFlowAnimName,
                          animationDuration: `${(animSpeed * loop.speedFactor).toFixed(2)}s`,
                          animationTimingFunction: "linear",
                          animationIterationCount: "infinite",
                        }}
                      />
                    ))}
                  </g>

                  {/* 中心主轴 B(t) 矢量箭头 */}
                  <g>
                    <line
                      x1="390"
                      y1="308"
                      x2="390"
                      y2="232"
                      stroke={magColor}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <polygon
                      points={fieldDir === 1 ? "390,218 383,234 390,230 397,234" : "390,321 383,305 390,309 397,305"}
                      fill={magColor}
                    />
                    <text
                      x="398"
                      y={fieldDir === 1 ? "229" : "316"}
                      fill={magColor}
                      fontSize="12"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      B
                    </text>
                  </g>
                </g>
              )}

              {/* E0 检锅报警：低占空比琥珀色间歇试探磁通矢量箭头 */}
              {showFields && isPanDetectMode && (
                <g
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="1.8"
                  strokeDasharray="4 5"
                  pointerEvents="none"
                  style={{
                    animationName: "icProbePulse",
                    animationDuration: "1.4s",
                    animationTimingFunction: "ease-in-out",
                    animationIterationCount: "infinite",
                  }}
                >
                  {MAGNETIC_LOOPS.filter((loop) => loop.probe).map((loop) => (
                    <path
                      key={loop.id}
                      d={loop.d}
                      markerStart="url(#ic-magArrowProbe)"
                      markerMid="url(#ic-magArrowProbe)"
                    />
                  ))}
                </g>
              )}

              {explodeLevel > 0.35 && (
                <g fontSize="11" fill="#94a3b8">
                  <line x1="502" y1="326" x2="628" y2="326" stroke="#f59e0b" strokeDasharray="2 2" />
                  <text x="634" y="330" fill={selectedPartId === "coil" ? "#38bdf8" : "#fbbf24"}>
                    利兹铜线圈与铁氧体
                  </text>
                </g>
              )}
            </g>

            {/* 第 6 层：中心 NTC 测温热敏电阻组件 */}
            <g {...bindPartProps("ntc")} filter={getHighlightFilter("ntc")}>
              <ellipse cx="390" cy="326" rx="16" ry="7.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
              <ellipse cx="390" cy="322" rx="11" ry="5" fill="#f8fafc" />
              <circle cx="390" cy="321" r="4" fill="#ef4444" stroke="#fca5a5" strokeWidth="1" />
              <path d="M 390 332 Q 410 344 435 344" fill="none" stroke="#f8fafc" strokeWidth="1.6" strokeDasharray="4 2" />

              {explodeLevel > 0.25 && (
                <g fontSize="11" fill="#94a3b8">
                  <line x1="372" y1="322" x2="176" y2="322" stroke="#f87171" strokeDasharray="2 2" />
                  <text x="64" y="326" fill={selectedPartId === "ntc" ? "#38bdf8" : "#fca5a5"}>
                    中心 NTC 测温探头
                  </text>
                </g>
              )}
            </g>

            {/* 第 7 层：黑晶微晶玻璃面板 */}
            <g
              {...bindPartProps("glass")}
              filter={getHighlightFilter("glass")}
              style={{
                ...bindPartProps("glass").style,
                opacity: installed.glass ? (xrayMode ? 0.32 : 0.94) : 0,
              }}
            >
              <path
                d="M 186 402 L 594 402 L 592 411 Q 590 415 582 415 L 198 415 Q 190 415 188 411 Z"
                fill="#0f172a"
                stroke="#475569"
                strokeWidth="1.2"
              />
              <path
                d="M 228 268 L 552 268 Q 562 268 566 278 L 594 396 Q 596 406 584 406 L 196 406 Q 184 406 186 396 L 214 278 Q 218 268 228 268 Z"
                fill="url(#ic-glassSurface)"
                stroke="#64748b"
                strokeWidth="1.8"
              />
              <path d="M 236 270 L 365 270 L 290 404 L 192 404 Z" fill="url(#ic-glassSheen)" pointerEvents="none" />

              <ellipse cx="390" cy="326" rx="108" ry="46" fill="none" stroke="#cbd5e1" strokeWidth="1.6" strokeOpacity="0.65" />
              <ellipse cx="390" cy="326" rx="76" ry="32" fill="none" stroke="#64748b" strokeWidth="1" strokeDasharray="6 4" />
              <line x1="380" y1="326" x2="400" y2="326" stroke="#94a3b8" strokeWidth="1.2" />
              <line x1="390" y1="321" x2="390" y2="331" stroke="#94a3b8" strokeWidth="1.2" />

              <circle
                cx="390"
                cy="376"
                r="3.2"
                fill={telemetry.glassTemp > 50 ? "#ef4444" : "#334155"}
                style={
                  telemetry.glassTemp > 50
                    ? {
                        animationName: "icBlinkWarn",
                        animationDuration: "1.2s",
                        animationIterationCount: "infinite",
                      }
                    : undefined
                }
              />
              <text
                x="398"
                y="379"
                fill={telemetry.glassTemp > 50 ? "#fca5a5" : "#64748b"}
                fontSize="7.5"
                fontFamily="monospace"
              >
                HOT
              </text>

              <g fill="#94a3b8" fontSize="9" textAnchor="middle" fontFamily="sans-serif">
                <circle cx="256" cy="393" r="7" fill="none" stroke="#64748b" strokeWidth="1" />
                <text x="256" y="396">⏻</text>
                <text x="298" y="396">－</text>
                <text x="482" y="396">＋</text>
                <text x="524" y="396">定时</text>
              </g>

              {explodeLevel < 0.25 && isBoardPowered && (
                <g>
                  <rect x="354" y="385" width="72" height="15" rx="2" fill="#020617" fillOpacity="0.85" />
                  <text
                    x="390"
                    y="396"
                    textAnchor="middle"
                    fill={faultCode ? "#ef4444" : "#f43f5e"}
                    fontSize="11.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                    letterSpacing="2"
                  >
                    {ledText}
                  </text>
                </g>
              )}

              {explodeLevel > 0.35 && (
                <g fontSize="11" fill="#94a3b8">
                  <line x1="576" y1="330" x2="628" y2="330" stroke="#64748b" strokeDasharray="2 2" />
                  <text x="634" y="334" fill={selectedPartId === "glass" ? "#38bdf8" : "#e2e8f0"}>
                    微晶玻璃面板
                  </text>
                </g>
              )}
            </g>

            {/* 第 8 层：测试锅具总成 / 闭合电路无线感应灯泡总成 */}
            <g {...bindPartProps("pot")} filter={getHighlightFilter("pot")}>
              {isBulbMode ? (
                /* ========== 闭合电路感应线圈与发光灯泡演示总成 ========== */
                <g>
                  {/* 透明亚克力线圈绝缘骨架底座（中空，可直视交变磁感线穿透） */}
                  <ellipse
                    cx="390"
                    cy="325"
                    rx="88"
                    ry="37"
                    fill="none"
                    stroke="#334155"
                    strokeWidth="9"
                    strokeOpacity="0.65"
                  />
                  <ellipse
                    cx="390"
                    cy="325"
                    rx="88"
                    ry="37"
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="1.2"
                  />

                  {/* 多匝漆包铜感应接收线圈（5 匝立体缠绕） */}
                  <g fill="none">
                    {[83, 79, 75, 71, 67].map((rx, idx) => (
                      <ellipse
                        key={rx}
                        cx="390"
                        cy={322 - idx * 0.9}
                        rx={rx}
                        ry={rx * 0.415}
                        stroke="url(#ic-copperCoil)"
                        strokeWidth="2.8"
                        strokeOpacity={0.96}
                      />
                    ))}
                  </g>

                  {/* 线圈右侧接线固定卡扣 */}
                  <rect x="459" y="310" width="9" height="24" rx="2.5" fill="#1e293b" stroke="#64748b" strokeWidth="1" />

                  {/* 上下闭合连接导线（底层绝缘铜线壳） */}
                  <path
                    d={BULB_TOP_LEAD_PATH}
                    fill="none"
                    stroke="#b45309"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <path
                    d={BULB_BOTTOM_LEAD_PATH}
                    fill="none"
                    stroke="#b45309"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />

                  {/* E27 陶瓷/胶木灯座底座 */}
                  <ellipse cx="538" cy="306" rx="26" ry="11" fill="#0f172a" stroke="#475569" strokeWidth="1.4" />
                  <path
                    d="M 516 293 L 560 293 L 558 304 A 22 9 0 0 1 518 304 Z"
                    fill="#1e293b"
                    stroke="#64748b"
                    strokeWidth="1.2"
                  />
                  {/* 金属螺口灯头 */}
                  <rect
                    x="526"
                    y="274"
                    width="24"
                    height="20"
                    rx="3"
                    fill="url(#ic-bulbBaseMetal)"
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />
                  <line x1="526" y1="280" x2="550" y2="280" stroke="#475569" strokeWidth="1.1" />
                  <line x1="526" y1="285" x2="550" y2="285" stroke="#475569" strokeWidth="1.1" />
                  <line x1="526" y1="290" x2="550" y2="290" stroke="#475569" strokeWidth="1.1" />

                  {/* 左右金属接线柱螺钉 */}
                  <circle cx="527" cy="291" r="3.4" fill="#fbbf24" stroke="#78350f" strokeWidth="1" />
                  <circle cx="549" cy="294" r="3.4" fill="#fbbf24" stroke="#78350f" strokeWidth="1" />

                  {/* 灯泡发光环境大光晕 + 8 方向光芒射线 */}
                  {isBulbLit && (
                    <g pointerEvents="none">
                      <circle cx="538" cy="240" r={46 + 40 * bulbBrightness} fill="url(#ic-bulbOuterGlow)" />
                      <g
                        style={{
                          transformBox: "fill-box",
                          transformOrigin: "center",
                          animationName: "icBulbRayPulse",
                          animationDuration: `${Math.max(0.55, animSpeed * 0.95).toFixed(2)}s`,
                          animationTimingFunction: "ease-in-out",
                          animationIterationCount: "infinite",
                        }}
                      >
                        {BULB_RAY_ANGLES.map((deg) => {
                          const rad = (deg * Math.PI) / 180;
                          const r1 = 35;
                          const r2 = 44 + 22 * bulbBrightness;
                          return (
                            <line
                              key={deg}
                              x1={(538 + Math.cos(rad) * r1).toFixed(1)}
                              y1={(240 + Math.sin(rad) * r1).toFixed(1)}
                              x2={(538 + Math.cos(rad) * r2).toFixed(1)}
                              y2={(240 + Math.sin(rad) * r2).toFixed(1)}
                              stroke="#fef08a"
                              strokeWidth={1.6 + bulbBrightness * 1.4}
                              strokeOpacity={0.35 + 0.65 * bulbBrightness}
                              strokeLinecap="round"
                            />
                          );
                        })}
                      </g>
                    </g>
                  )}

                  {/* 经典白炽灯玻璃泡壳 */}
                  <path
                    d="M 526 274 C 524 264, 510 256, 510 238 A 28 28 0 1 1 566 238 C 566 256, 552 264, 550 274 Z"
                    fill="url(#ic-bulbGlassFill)"
                    stroke={isBulbLit ? "#fef08a" : "#94a3b8"}
                    strokeWidth={isBulbLit ? "1.8" : "1.4"}
                  />

                  {/* 玻璃芯柱与钨丝支架导丝 */}
                  <path d="M 534 274 L 536 258 L 540 258 L 542 274 Z" fill="#cbd5e1" fillOpacity="0.35" />
                  <path d="M 531 274 L 529 244" fill="none" stroke={isBulbLit ? "#fde68a" : "#94a3b8"} strokeWidth="1.4" />
                  <path d="M 545 274 L 547 244" fill="none" stroke={isBulbLit ? "#fde68a" : "#94a3b8"} strokeWidth="1.4" />

                  {/* 螺旋钨丝（发光时白炽高亮） */}
                  <path
                    d="M 529 244 L 531.5 236 L 534.5 245 L 538 235 L 541.5 245 L 544.5 236 L 547 244"
                    fill="none"
                    stroke={isBulbLit ? "#ffffff" : "#64748b"}
                    strokeWidth={isBulbLit ? "2.6" : "1.6"}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter={isBulbLit ? "url(#ic-filamentGlow)" : undefined}
                  />

                  {/* 玻璃泡壳高光反光 */}
                  <path
                    d="M 519 233 A 19 19 0 0 1 533 217"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2.2"
                    strokeOpacity={isBulbLit ? 0.85 : 0.35}
                    strokeLinecap="round"
                  />

                  {/* 闭合电路实时感应电流 I(t) 流动脉冲 + 切向矢量箭头 */}
                  {isBulbLit && (
                    <g pointerEvents="none">
                      <g
                        fill="none"
                        stroke={currColor}
                        strokeWidth="2.8"
                        strokeDasharray="7 9"
                        strokeLinecap="round"
                      >
                        {/* 感应线圈环路电流 + 3 处切向矢量箭头 */}
                        <path
                          d={BULB_COIL_CURRENT_PATH}
                          markerMid={currMarkerUrl}
                          style={{
                            animationName: currFlowAnimName,
                            animationDuration: `${currAnimDuration.toFixed(2)}s`,
                            animationTimingFunction: "linear",
                            animationIterationCount: "infinite",
                          }}
                        />
                        {/* 上导线电流 + 中点矢量箭头 */}
                        <path
                          d={BULB_TOP_LEAD_PATH}
                          markerMid={currMarkerUrl}
                          style={{
                            animationName: currFlowAnimName,
                            animationDuration: `${currAnimDuration.toFixed(2)}s`,
                            animationTimingFunction: "linear",
                            animationIterationCount: "infinite",
                          }}
                        />
                        {/* 下导线电流 + 中点矢量箭头 */}
                        <path
                          d={BULB_BOTTOM_LEAD_PATH}
                          markerMid={currMarkerUrl}
                          style={{
                            animationName: currFlowAnimName,
                            animationDuration: `${currAnimDuration.toFixed(2)}s`,
                            animationTimingFunction: "linear",
                            animationIterationCount: "infinite",
                          }}
                        />
                      </g>

                      {/* 电流 I(t) 与实时电压读数悬浮标牌 */}
                      <text
                        x="492"
                        y="286"
                        fill={currColor}
                        fontSize="11.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        I(t)
                      </text>
                      <g transform="translate(504, 184)">
                        <rect
                          x="0"
                          y="0"
                          width="68"
                          height="18"
                          rx="4"
                          fill="#0b1120"
                          fillOpacity="0.88"
                          stroke="#fde047"
                          strokeOpacity="0.6"
                          strokeWidth="0.9"
                        />
                        <text
                          x="34"
                          y="12.5"
                          textAnchor="middle"
                          fill="#fef08a"
                          fontSize="9.5"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          {`${inducedVoltage.toFixed(1)}V · ${inducedCurrent.toFixed(1)}A`}
                        </text>
                      </g>
                    </g>
                  )}

                  {explodeLevel > 0.35 && (
                    <g fontSize="11" fill="#94a3b8">
                      <line x1="574" y1="264" x2="628" y2="264" stroke="#fde047" strokeDasharray="2 2" />
                      <text x="634" y="268" fill={selectedPartId === "pot" ? "#38bdf8" : "#fde047"}>
                        闭合感应线圈与灯泡
                      </text>
                    </g>
                  )}
                </g>
              ) : (
                /* ========== 原有 3 种锅具材质模型 ========== */
                <g>
                  <path d="M 294 260 C 266 254, 266 276, 296 278" fill="none" stroke="#94a3b8" strokeWidth="5.5" strokeLinecap="round" />
                  <path d="M 486 260 C 514 254, 514 276, 484 278" fill="none" stroke="#94a3b8" strokeWidth="5.5" strokeLinecap="round" />

                  <path
                    d="M 294 238 L 300 326 A 90 38 0 0 0 480 326 L 486 238 Z"
                    fill={
                      potMaterial === "iron"
                        ? "url(#ic-ironPotWall)"
                        : potMaterial === "aluminum"
                        ? "url(#ic-alumPotWall)"
                        : "url(#ic-ceramicPotWall)"
                    }
                    fillOpacity={xrayMode ? 0.42 : 0.96}
                    stroke={potMaterial === "ceramic" ? "#fdba74" : "#94a3b8"}
                    strokeWidth="1.6"
                  />

                  <path
                    d="M 300 315 A 90 38 0 0 0 480 315 L 480 326 A 90 38 0 0 1 300 326 Z"
                    fill={potMaterial === "iron" ? "#475569" : potMaterial === "aluminum" ? "#cbd5e1" : "#7c2d12"}
                    stroke="#1e293b"
                    strokeWidth="1"
                  />

                  {isMagneticPot && heatGlowOpacity > 0.02 && (
                    <ellipse cx="390" cy="322" rx="88" ry="36" fill="url(#ic-jouleHeatRadial)" />
                  )}

                  {showFields && isHeating && isMagneticPot && (
                    <g fill="none" strokeLinecap="round">
                      {[
                        { cx: 350, cy: 324, rx: 28, ry: 12 },
                        { cx: 430, cy: 324, rx: 28, ry: 12 },
                        { cx: 390, cy: 334, rx: 34, ry: 13 },
                      ].map((e, i) => {
                        const outerDir = (i % 2 === 1) !== (fieldDir === -1) ? "reverse" : "normal";
                        const innerDir = outerDir === "reverse" ? "normal" : "reverse";
                        return (
                          <g key={i}>
                            <ellipse
                              cx={e.cx}
                              cy={e.cy}
                              rx={e.rx}
                              ry={e.ry}
                              stroke="#fde047"
                              strokeWidth="2.4"
                              strokeDasharray="10 6"
                              style={{
                                animationName: "icEddyRotate",
                                animationDuration: `${(animSpeed * 0.65).toFixed(2)}s`,
                                animationTimingFunction: "linear",
                                animationIterationCount: "infinite",
                                animationDirection: outerDir,
                              }}
                            />
                            <ellipse
                              cx={e.cx}
                              cy={e.cy}
                              rx={e.rx * 0.52}
                              ry={e.ry * 0.52}
                              stroke="#fef08a"
                              strokeWidth="1.6"
                              strokeDasharray="6 4"
                              style={{
                                animationName: "icEddyRotate",
                                animationDuration: `${(animSpeed * 0.45).toFixed(2)}s`,
                                animationTimingFunction: "linear",
                                animationIterationCount: "infinite",
                                animationDirection: innerDir,
                              }}
                            />
                          </g>
                        );
                      })}
                    </g>
                  )}

                  <ellipse cx="390" cy="238" rx="96" ry="40" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2.4" />
                  {potLoad === "water" ? (
                    <ellipse cx="390" cy="248" rx="88" ry="34" fill="url(#ic-waterSurface)" />
                  ) : (
                    <ellipse
                      cx="390"
                      cy="248"
                      rx="88"
                      ry="34"
                      fill="#0f172a"
                      stroke={telemetry.potTemp > 140 ? "#f97316" : "#334155"}
                      strokeWidth="1.2"
                    />
                  )}

                  {potLoad === "water" && telemetry.potTemp > 72 && (
                    <g>
                      {[
                        [345, 250, 4],
                        [375, 240, 5.5],
                        [410, 255, 4.5],
                        [435, 244, 3.8],
                        [390, 260, 5],
                      ].map(([cx, cy, r], idx) => (
                        <circle
                          key={idx}
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill="none"
                          stroke="#e0f2fe"
                          strokeWidth="1.4"
                          style={{
                            transformBox: "fill-box",
                            transformOrigin: "center",
                            animationName: "icBubblePop",
                            animationDuration: `${((0.75 + idx * 0.14) * boilFactor).toFixed(2)}s`,
                            animationTimingFunction: "ease-out",
                            animationDelay: `${(idx * 0.16).toFixed(2)}s`,
                            animationIterationCount: "infinite",
                          }}
                        />
                      ))}
                      {[336, 368, 396, 424, 448].map((x, idx) => (
                        <path
                          key={idx}
                          d={`M ${x} 234 Q ${x - 9} 214 ${x} 196 T ${x} 168`}
                          fill="none"
                          stroke="#e2e8f0"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          style={{
                            transformBox: "fill-box",
                            transformOrigin: "center bottom",
                            animationName: "icRiseSteam",
                            animationDuration: `${((1.35 + idx * 0.16) * boilFactor).toFixed(2)}s`,
                            animationTimingFunction: "ease-in-out",
                            animationDelay: `${(idx * 0.2).toFixed(2)}s`,
                            animationIterationCount: "infinite",
                          }}
                        />
                      ))}
                    </g>
                  )}

                  {explodeLevel > 0.35 && (
                    <g fontSize="11" fill="#94a3b8">
                      <line x1="488" y1="278" x2="628" y2="278" stroke="#fde047" strokeDasharray="2 2" />
                      <text x="634" y="282" fill={selectedPartId === "pot" ? "#38bdf8" : "#fde047"}>
                        {potMaterial === "iron"
                          ? potLoad === "water"
                            ? "导磁铁锅 (盛水)"
                            : "导磁铁锅 (空锅干烧)"
                          : potMaterial === "aluminum"
                          ? "纯铝锅 (检锅保护)"
                          : "陶瓷锅 (无涡流)"}
                      </text>
                    </g>
                  )}
                </g>
              )}
            </g>
          </svg>

          {/* 底部四维遥测仪表盘 */}
          <div style={styles.telemetryBar}>
            {isBulbMode ? (
              <div style={styles.metricTile}>
                <span style={styles.metricLabel}>{`感应电动势 / 电流 (耦合 ${Math.round(couplingFactor * 100)}%)`}</span>
                <span style={{ ...styles.metricNum, color: isBulbLit ? "#fde047" : "#64748b", fontSize: "15px" }}>
                  {!installed.pot
                    ? "已拆除"
                    : isBulbLit
                    ? `${inducedVoltage.toFixed(1)}V · ${inducedCurrent.toFixed(2)}A`
                    : "0.0V · 0.00A"}
                </span>
              </div>
            ) : (
              <div style={styles.metricTile}>
                <span style={styles.metricLabel}>
                  {potLoad === "water" ? "锅内水温 (100°C 钳制)" : "空锅底温 (>220°C 干烧)"}
                </span>
                <span
                  style={{
                    ...styles.metricNum,
                    color:
                      telemetry.potTemp >= 200
                        ? "#ef4444"
                        : telemetry.potTemp > 75
                        ? "#fb7185"
                        : "#f8fafc",
                  }}
                >
                  {installed.pot ? `${Math.round(telemetry.potTemp)}°C` : "已拆除"}
                </span>
              </div>
            )}
            <div style={styles.metricTile}>
              <span style={styles.metricLabel}>微晶面板余温</span>
              <span style={{ ...styles.metricNum, color: telemetry.glassTemp > 50 ? "#fbbf24" : "#38bdf8" }}>
                {installed.glass ? `${Math.round(telemetry.glassTemp)}°C` : "已拆除"}
              </span>
            </div>
            <div style={styles.metricTile}>
              <span style={styles.metricLabel}>IGBT 散热片温度</span>
              <span
                style={{
                  ...styles.metricNum,
                  color: telemetry.igbtTemp >= 85 ? "#ef4444" : telemetry.igbtTemp > 60 ? "#fb923c" : "#34d399",
                }}
              >
                {installed.pcb ? `${Math.round(telemetry.igbtTemp)}°C` : "已拆除"}
              </span>
            </div>
            <div style={styles.metricTile}>
              <span style={styles.metricLabel}>散热风扇状态</span>
              <span style={{ ...styles.metricNum, color: isFanRunning ? "#38bdf8" : "#ef4444", fontSize: "14px" }}>
                {!installed.fan ? "已拆除 ⚠" : isFanRunning ? "2600 RPM" : "停转"}
              </span>
            </div>
          </div>
        </section>

        {/* 右侧：控制台、示波器、BOM 清单与零件百科 */}
        <aside style={styles.sidebar}>
          <div style={styles.panelCard}>
            <div style={styles.panelHeader}>
              <h3 style={styles.panelTitle}>工况与感应负载测试</h3>
              <span style={{ fontSize: "12px", color: "#38bdf8", fontWeight: "bold" }}>{`${power} W`}</span>
            </div>

            <input
              type="range"
              min="200"
              max="2200"
              step="200"
              value={power}
              disabled={!isBoardPowered}
              onChange={(e) => setPower(Number(e.target.value))}
              style={{ width: "100%", cursor: "pointer", accentColor: "#38bdf8", marginBottom: "10px" }}
            />

            <div style={styles.potBtnGrid}>
              {[
                { id: "iron", label: "导磁铁锅" },
                { id: "bulb", label: "💡 感应线圈灯泡" },
                { id: "aluminum", label: "纯铝锅" },
                { id: "ceramic", label: "陶瓷 / 玻璃" },
              ].map((m) => {
                const isActive = potMaterial === m.id && installed.pot;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className="ic-action-btn"
                    onClick={() => {
                      if (m.id === "bulb") {
                        handleToggleBulbDemo();
                      } else {
                        setPotMaterial(m.id);
                        if (!installed.pot) toggleInstall("pot");
                      }
                    }}
                    style={{
                      ...styles.potBtn,
                      ...(isActive ? (m.id === "bulb" ? styles.potBtnBulbActive : styles.potBtnActive) : {}),
                    }}
                  >
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 盛水煮沸 / 空锅干烧切换（仅在锅具模式下显示） */}
            {!isBulbMode && (
              <div style={styles.loadBtnGrid}>
                <button
                  type="button"
                  className="ic-action-btn"
                  onClick={() => {
                    setPotLoad("water");
                    setTelemetry((prev) => ({ ...prev, dryBurnLatched: false }));
                  }}
                  style={{
                    ...styles.potBtn,
                    ...(potLoad === "water" ? styles.potBtnActive : {}),
                  }}
                >
                  <span>盛水煮沸 (100°C 钳制)</span>
                </button>
                <button
                  type="button"
                  className="ic-action-btn"
                  onClick={() => setPotLoad("dry")}
                  style={{
                    ...styles.potBtn,
                    ...(potLoad === "dry" ? styles.potBtnWarnActive : {}),
                  }}
                >
                  <span>空锅干烧 (测 NTC 防护)</span>
                </button>
              </div>
            )}

            <OscilloscopeWidget scopeMode={scopeMode} power={power} faultCode={faultCode} />
          </div>

          <div style={styles.panelCard}>
            <div style={styles.panelHeader}>
              <h3 style={styles.panelTitle}>全零件独立拆装 (BOM 清单)</h3>
              <span style={{ fontSize: "11px", color: "#94a3b8" }}>{`已装 ${installedCount} / 8`}</span>
            </div>

            <div style={styles.partList}>
              {catalogView.map((part) => {
                const isIn = installed[part.id];
                const isSel = selectedPartId === part.id;
                return (
                  <div
                    key={part.id}
                    className="ic-part-row"
                    onClick={() => setSelectedPartId(part.id)}
                    onMouseEnter={() => setHoveredPartId(part.id)}
                    onMouseLeave={() => setHoveredPartId(null)}
                    style={{
                      ...styles.partRow,
                      borderColor: isSel ? "#38bdf8" : "transparent",
                      backgroundColor: isSel ? "rgba(56, 189, 248, 0.14)" : "rgba(15, 23, 42, 0.55)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <span
                        style={{
                          ...styles.partIndex,
                          backgroundColor: isSel ? "#0284c7" : "#1e293b",
                          color: isSel ? "#fff" : "#94a3b8",
                        }}
                      >
                        {String(part.layerOrder)}
                      </span>
                      <span
                        style={{
                          fontSize: "12.5px",
                          color: isIn ? "#e2e8f0" : "#64748b",
                          textDecoration: isIn ? "none" : "line-through",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {part.name}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="ic-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleInstall(part.id);
                      }}
                      style={{
                        ...styles.togglePartBtn,
                        backgroundColor: isIn ? "rgba(239, 68, 68, 0.15)" : "rgba(16, 185, 129, 0.2)",
                        color: isIn ? "#fca5a5" : "#6ee7b7",
                        borderColor: isIn ? "rgba(239, 68, 68, 0.35)" : "rgba(16, 185, 129, 0.4)",
                      }}
                    >
                      <span>{isIn ? "拆下" : "装回"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ ...styles.panelCard, borderColor: "#0284c7" }}>
            <div style={styles.inspectorHead}>
              <div>
                <div style={{ fontSize: "11px", color: "#38bdf8", fontFamily: "monospace" }}>
                  <span>{`LAYER 0${selectedPart.layerOrder} · ${selectedPart.enName}`}</span>
                </div>
                <h3 style={{ margin: "2px 0 0", fontSize: "15px", color: "#f8fafc" }}>{selectedPart.name}</h3>
              </div>
              <span
                style={{
                  fontSize: "11px",
                  padding: "2px 8px",
                  borderRadius: "99px",
                  backgroundColor: installed[selectedPart.id] ? "rgba(16,185,129,0.18)" : "rgba(239,68,68,0.18)",
                  color: installed[selectedPart.id] ? "#34d399" : "#fca5a5",
                }}
              >
                {installed[selectedPart.id] ? "在位" : "已拆离"}
              </span>
            </div>

            <div style={styles.specGrid}>
              <div style={styles.specChip}>
                <span style={styles.specKey}>真实材质</span>
                <span style={styles.specVal}>{selectedPart.material}</span>
              </div>
              <div style={styles.specChip}>
                <span style={styles.specKey}>关键规格</span>
                <span style={styles.specVal}>{selectedPart.spec}</span>
              </div>
            </div>

            <p style={styles.detailText}>
              <strong style={{ color: "#e2e8f0" }}>物理作用：</strong>
              <span>{selectedPart.role}</span>
            </p>
            <p style={{ ...styles.detailText, marginBottom: 0, color: "#fcd34d" }}>
              <strong>维修与联锁提示：</strong>
              <span>{selectedPart.failureTip}</span>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

const styles = {
  ssrSkeleton: {
    maxWidth: "1240px",
    margin: "24px auto",
    minHeight: "520px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    backgroundColor: "#060911",
    border: "1px solid #1e293b",
    borderRadius: "18px",
    color: "#94a3b8",
    fontFamily: "monospace",
  },
  ssrBadge: {
    fontSize: "11px",
    letterSpacing: "2px",
    color: "#38bdf8",
    padding: "4px 12px",
    borderRadius: "99px",
    border: "1px solid rgba(56, 189, 248, 0.35)",
    backgroundColor: "rgba(56, 189, 248, 0.1)",
  },
  ssrText: {
    fontSize: "13px",
    color: "#cbd5e1",
  },
  root: {
    maxWidth: "1240px",
    margin: "24px auto",
    padding: "18px",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", sans-serif',
    backgroundColor: "#060911",
    color: "#e2e8f0",
    border: "1px solid #1e293b",
    borderRadius: "18px",
    boxSizing: "border-box",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "14px",
    paddingBottom: "16px",
    marginBottom: "16px",
    borderBottom: "1px solid #1e293b",
  },
  badgeRow: {
    display: "flex",
    gap: "8px",
    marginBottom: "6px",
    flexWrap: "wrap",
  },
  badge: {
    fontSize: "11px",
    fontWeight: 600,
    padding: "2px 8px",
    borderRadius: "6px",
    backgroundColor: "rgba(56, 189, 248, 0.14)",
    color: "#38bdf8",
  },
  title: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 700,
    color: "#f8fafc",
    letterSpacing: "0.3px",
  },
  headerActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    alignItems: "center",
  },
  bulbQuickBtn: {
    padding: "7px 13px",
    borderRadius: "8px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "#f59e0b",
    backgroundColor: "rgba(245, 158, 11, 0.16)",
    color: "#fde68a",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
  },
  bulbQuickBtnActive: {
    borderColor: "#fde047",
    backgroundColor: "rgba(234, 179, 8, 0.32)",
    color: "#ffffff",
    boxShadow: "0 0 14px rgba(250, 204, 21, 0.35)",
  },
  presetBtn: {
    padding: "7px 12px",
    borderRadius: "8px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "#334155",
    backgroundColor: "#0f172a",
    color: "#cbd5e1",
    fontSize: "12px",
    cursor: "pointer",
  },
  resetBtn: {
    padding: "7px 12px",
    borderRadius: "8px",
    border: "1px solid #475569",
    backgroundColor: "#1e293b",
    color: "#f8fafc",
    fontSize: "12px",
    cursor: "pointer",
  },
  powerBtn: {
    padding: "7px 14px",
    borderRadius: "8px",
    border: "none",
    color: "#fff",
    fontWeight: 700,
    fontSize: "12px",
    cursor: "pointer",
  },
  viewportCard: {
    backgroundColor: "#0b1120",
    border: "1px solid #1e293b",
    borderRadius: "14px",
    padding: "14px",
    display: "flex",
    flexDirection: "column",
  },
  viewportToolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "10px",
  },
  statusPill: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "5px 11px",
    borderRadius: "99px",
    backgroundColor: "#0f172a",
    border: "1px solid #1e293b",
  },
  statusDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  explodeControl: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    backgroundColor: "#0f172a",
    padding: "5px 12px",
    borderRadius: "10px",
    border: "1px solid #1e293b",
  },
  overlayToggles: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "14px",
    marginBottom: "8px",
    paddingBottom: "8px",
    borderBottom: "1px solid #1e293b",
  },
  checkLabel: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "12px",
    color: "#cbd5e1",
    cursor: "pointer",
  },
  svgCanvas: {
    width: "100%",
    height: "auto",
    display: "block",
    borderRadius: "10px",
    backgroundColor: "#060a13",
    border: "1px solid #172033",
  },
  telemetryBar: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
    gap: "10px",
    marginTop: "12px",
  },
  metricTile: {
    backgroundColor: "#0f172a",
    border: "1px solid #1e293b",
    borderRadius: "10px",
    padding: "9px 10px",
    textAlign: "center",
  },
  metricLabel: {
    display: "block",
    fontSize: "11px",
    color: "#94a3b8",
    marginBottom: "3px",
  },
  metricNum: {
    fontSize: "17px",
    fontWeight: 700,
    fontFamily: "monospace",
  },
  sidebar: {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },
  panelCard: {
    backgroundColor: "#0b1120",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "#1e293b",
    borderRadius: "14px",
    padding: "14px",
  },
  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "10px",
  },
  panelTitle: {
    margin: 0,
    fontSize: "14px",
    color: "#f8fafc",
    fontWeight: 600,
  },
  potBtnGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "8px",
    marginBottom: "8px",
  },
  loadBtnGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "8px",
    marginBottom: "12px",
  },
  potBtn: {
    padding: "7px 6px",
    borderRadius: "8px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "#334155",
    backgroundColor: "#0f172a",
    color: "#cbd5e1",
    fontSize: "11.5px",
    cursor: "pointer",
  },
  potBtnActive: {
    borderColor: "#38bdf8",
    backgroundColor: "rgba(2, 132, 199, 0.28)",
    color: "#fff",
    fontWeight: 600,
  },
  potBtnBulbActive: {
    borderColor: "#facc15",
    backgroundColor: "rgba(234, 179, 8, 0.25)",
    color: "#fef9c3",
    fontWeight: 700,
  },
  potBtnWarnActive: {
    borderColor: "#f97316",
    backgroundColor: "rgba(234, 88, 12, 0.25)",
    color: "#ffedd5",
    fontWeight: 600,
  },
  scopeBox: {
    backgroundColor: "#060a13",
    border: "1px solid #1e293b",
    borderRadius: "10px",
    padding: "8px 10px",
  },
  scopeHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "4px",
  },
  scopeTitle: {
    fontSize: "11px",
    color: "#94a3b8",
  },
  partList: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  partRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "6px 8px",
    borderRadius: "8px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "transparent",
    cursor: "pointer",
    transition: "background-color 0.2s ease",
  },
  partIndex: {
    width: "20px",
    height: "20px",
    borderRadius: "6px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "11px",
    fontWeight: 700,
    flexShrink: 0,
  },
  togglePartBtn: {
    padding: "3px 9px",
    borderRadius: "6px",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "transparent",
    fontSize: "11px",
    fontWeight: 600,
    cursor: "pointer",
    flexShrink: 0,
  },
  inspectorHead: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: "10px",
    paddingBottom: "8px",
    borderBottom: "1px solid #1e293b",
  },
  specGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
    marginBottom: "10px",
  },
  specChip: {
    backgroundColor: "#0f172a",
    borderRadius: "8px",
    padding: "6px 8px",
    border: "1px solid #1e293b",
  },
  specKey: {
    display: "block",
    fontSize: "10px",
    color: "#64748b",
    marginBottom: "2px",
  },
  specVal: {
    fontSize: "11.5px",
    color: "#e2e8f0",
  },
  detailText: {
    marginTop: 0,
    marginRight: 0,
    marginBottom: "8px",
    marginLeft: 0,
    fontSize: "12px",
    lineHeight: "1.6",
    color: "#cbd5e1",
  },
};

export default InductionCookerTeardown;