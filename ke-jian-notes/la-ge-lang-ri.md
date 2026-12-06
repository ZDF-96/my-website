---
title: "拉格朗日力学在高中物理中的运用"
kind: 讲义
order: 2
date: "2026-12-05"
excerpt: "从广义坐标、虚功原理与哈密顿变分出发，系统推导欧拉—拉格朗日方程与守恒律，并通过六类高中物理经典模型展现分析力学的解题威力。"
---

# 拉格朗日力学在高中物理中的运用

面对多滑轮连接体、可动斜面、耦合微振动以及极值轨道等高中物理难题，经典牛顿力学常陷入繁琐的代数泥潭：既要逐个隔离物体、反复正交分解支持力与轻绳张力，又要费力寻觅隐蔽的加速度几何关联。1788 年，法国数学物理学家拉格朗日（J.-L. Lagrange）在《分析力学》中开辟了一条截然不同的道路：**不再紧盯瞬时受力的矢量博弈，而是仅凭系统的总动能 $T$ 与总势能 $V$ 这两个标量，借助广义坐标直接写出运动微分方程，从而自动屏蔽一切理想约束反力**。本节将从基本原理、双路径推导与标准化求解流程出发，通过六类由易到难的经典模型，系统展现拉格朗日力学在高中物理中的优雅运用。

---

## 一、基本原理：从矢量受力到能量标量

牛顿力学以 $\mathbf{F} = m\mathbf{a}$ 为核心，运算负担主要来自轨道支持力、轻绳张力、轻杆弹力等**约束反力**——它们往往只是起限制作用的中间未知量，却不得不参与全部方程的联立。分析力学则切换了一套底层语言：用**广义坐标**剥离冗余几何约束，用**虚功原理**直接越过未知约束反力。

### 1.1 广义坐标、完整约束与自由度

> **【定义】自由度与广义坐标**
>
> 设系统包含 $N$ 个质点，在三维空间中原需 $3N$ 个直角坐标刻画其位置。若质点间存在 $k$ 个彼此独立的**完整几何约束**（形如 $f_\alpha(\mathbf{r}_1,\mathbf{r}_2,\dots,\mathbf{r}_N, t) = 0$，$\alpha = 1,\dots,k$），则确定系统全部质点空间位形所需的最少独立参数个数，称为系统的**自由度（Degrees of Freedom）**：
>
> $$
> n = 3N - k. \tag{1}
> $$
>
> 任意一组能唯一且独立确定系统位形的 $n$ 个参数 $q_1, q_2, \dots, q_n$ 称为**广义坐标（Generalized Coordinates）**，其时间导数 $\dot{q}_1, \dot{q}_2, \dots, \dot{q}_n$ 称为**广义速度**。每个质点的位置矢量均可表为广义坐标与时间的函数：
>
> $$
> \mathbf{r}_a = \mathbf{r}_a(q_1, q_2, \dots, q_n, t) \qquad (a = 1, 2, \dots, N). \tag{2}
> $$

**物理直觉：** 与其为每个质点硬凑直角坐标，不如先数清系统“真正能独立变化的维度”。广义坐标不必具备长度量纲——摆角 $\theta$、沿斜面的相对位移 $s$、乃至绳长改变量，皆可直接选用。约束方程不显含时间 $t$ 时称为**定常约束**；显含时间 $t$（如匀速旋转的圆环、按既定规律平动的斜面）时则称为**含时约束（非定常约束）**。

### 1.2 虚位移与理想约束假设

> **【定义】虚位移与理想约束**
>
> 在某一固定时刻 $t$，把时间按下“暂停键”（$\delta t = 0$），在不违背该时刻全部几何约束的前提下，让系统试探性地发生任意无穷小假想位移 $\delta \mathbf{r}_a$，称为**虚位移（Virtual Displacement）**。由式 (2) 即得其链式展开：
>
> $$
> \delta \mathbf{r}_a = \sum_{i=1}^{n} \frac{\partial \mathbf{r}_a}{\partial q_i}\,\delta q_i. \tag{3}
> $$
>
> 将质点受力分为**主动力** $\mathbf{F}_a$（重力、弹簧弹力、已知外驱力、滑动摩擦力等）与**约束反力** $\mathbf{R}_a$（光滑支持力、轻绳张力、刚体内力等）。若在一切允许的虚位移下，全部约束反力所做的**总虚功恒为零**：
>
> $$
> \sum_{a=1}^{N} \mathbf{R}_a \cdot \delta \mathbf{r}_a = 0, \tag{4}
> $$
>
> 则称该约束为**理想约束（Ideal Constraint）**。

> **【速检】高中物理常见约束的“理想性”**
>
> 高中物理绝大多数连接体与轨道均满足理想约束，背后的几何原因一目了然：
>
> - **光滑固定或可动接触面：** 法向支持力 $\mathbf{N}$ 垂直于接触面，两物体的相对虚位移必沿切面，故成对内力的总虚功 $\mathbf{N}\cdot\delta\mathbf{r}_{\text{相对}} = 0$（注意：可动斜面与滑块间的支持力各自都做功，但两者等大反号，**总虚功仍严格为零**）。
> - **不可伸长轻绳与两端铰接轻杆：** 轻杆两端间距恒定（轻绳各段总长恒定），两端沿杆或绳方向的虚位移分量满足等长约束，而张力或杆力等大反向，总虚功精确抵消。
> - **无滑动纯滚动接触：** 接触点瞬时无相对滑动，相对虚位移为零，静摩擦力不做虚功。
> - **滑动摩擦力的边界：** 滑动摩擦力沿切面与**实际相对运动方向**反向，对沿该方向的相对虚位移 $\delta s$ 所做的总虚功 $\delta W_f = -f\,\delta s \neq 0$，它**不是**理想约束反力，须归入非保守“主动力”单独计入广义力。

### 1.3 达朗贝尔原理与哈密顿最小作用量原理

拉格朗日力学矗立于两条彼此等价的基本原理之上——前者着眼于**瞬时局部**的微元平衡，后者俯瞰**全程全局**的轨道择优：

> **【基石原理】拉格朗日力学的两大基石**
>
> **1. 微分原理——达朗贝尔原理（D'Alembert's Principle）：**
>
> 将牛顿第二定律 $\mathbf{F}_a + \mathbf{R}_a = m_a \ddot{\mathbf{r}}_a$ 改写为 $\left(\mathbf{F}_a - m_a\ddot{\mathbf{r}}_a\right) + \mathbf{R}_a = \mathbf{0}$，视 $-m_a\ddot{\mathbf{r}}_a$ 为“达朗贝尔惯性力”，动力学便化作瞬时虚平衡。对全体质点点乘 $\delta\mathbf{r}_a$ 求和，借理想约束条件 (4) 一次性抹去全部 $\mathbf{R}_a$，即得**动力学普遍方程**：
>
> $$
> \sum_{a=1}^{N}\left(\mathbf{F}_a - m_a \ddot{\mathbf{r}}_a\right)\cdot \delta\mathbf{r}_a = 0. \tag{5}
> $$
>
> **2. 积分原理——哈密顿原理（最小作用量原理，Hamilton's Principle）：**
>
> 定义系统的**拉格朗日量（Lagrangian）**为总动能 $T$ 与总势能 $V$ 之**差**（动能表征运动的惯性趋势，势能表征力场的束缚趋势，两者之差刻画系统在两股趋势间的动态权衡）：
>
> $$
> \mathcal{L}(q_1,\dots,q_n,\dot{q}_1,\dots,\dot{q}_n,t) \equiv T - V. \tag{6}
> $$
>
> 对于在固定起止时刻 $t_1, t_2$ 间、从初位形 $q(t_1)$ 演化至末位形 $q(t_2)$ 的保守完整系统，构造路径泛函——**作用量（Action）** $S = \int_{t_1}^{t_2}\mathcal{L}\,\mathrm{d}t$。自然界在无数条可能路径中唯独选中真实轨道，其判据简洁而深刻——作用量在等时变分（$\delta t = 0$）下取驻值：
>
> $$
> \delta S = \delta \int_{t_1}^{t_2} \mathcal{L}(q,\dot{q},t)\,\mathrm{d}t = 0 \qquad \bigl(\delta q_i(t_1) = \delta q_i(t_2) = 0\bigr). \tag{7}
> $$

---

## 二、拉格朗日力学的严密推导与守恒律

下面分别沿“牛顿力学与虚功”和“变分法与作用量”两条独立路径，严格导出分析力学的核心方程——**欧拉—拉格朗日方程（Euler–Lagrange Equations）**。

### 2.1 推导路径一：从牛顿第二定律与达朗贝尔原理出发

> **【推导 1】由达朗贝尔原理导出拉格朗日方程**
>
> 将虚位移展开式 (3) 代入动力学普遍方程 (5)，整理得：
>
> $$
> \sum_{i=1}^{n} \left( \sum_{a=1}^{N} m_a \ddot{\mathbf{r}}_a \cdot \frac{\partial \mathbf{r}_a}{\partial q_i} - Q_i \right)\delta q_i = 0, \tag{8}
> $$
>
> 其中与广义坐标 $q_i$ 共轭的**广义力（Generalized Force）**定义为：
>
> $$
> Q_i \equiv \sum_{a=1}^{N} \mathbf{F}_a \cdot \frac{\partial \mathbf{r}_a}{\partial q_i}. \tag{9}
> $$
>
> **第一步：建立两个关键偏导恒等式。** 对式 (2) 求全时间导数，得质点速度：
>
> $$
> \dot{\mathbf{r}}_a = \sum_{j=1}^{n} \frac{\partial \mathbf{r}_a}{\partial q_j}\dot{q}_j + \frac{\partial \mathbf{r}_a}{\partial t}.
> $$
>
> 因 $\mathbf{r}_a$ 不显含广义速度 $\dot{q}_j$，直接对 $\dot{q}_i$ 求偏导即得**“消点恒等式”**：
>
> $$
> \frac{\partial \dot{\mathbf{r}}_a}{\partial \dot{q}_i} = \frac{\partial \mathbf{r}_a}{\partial q_i}. \tag{10}
> $$
>
> 再对 $\frac{\partial \mathbf{r}_a}{\partial q_i}$ 求全时间导数并交换二阶混合偏导次序，即得**求导交换恒等式**：
>
> $$
> \begin{aligned}
> \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathbf{r}_a}{\partial q_i}\right)
> &= \sum_{j=1}^{n}\frac{\partial^2 \mathbf{r}_a}{\partial q_j \partial q_i}\dot{q}_j + \frac{\partial^2 \mathbf{r}_a}{\partial t \partial q_i} \\
> &= \frac{\partial}{\partial q_i}\left(\sum_{j=1}^{n}\frac{\partial \mathbf{r}_a}{\partial q_j}\dot{q}_j + \frac{\partial \mathbf{r}_a}{\partial t}\right)
> = \frac{\partial \dot{\mathbf{r}}_a}{\partial q_i}.
> \end{aligned} \tag{11}
> $$
>
> **第二步：把惯性项改写为总动能 $T$ 的偏导。** 运用乘积求导法则拆分加速度项：
>
> $$
> \begin{aligned}
> \sum_{a=1}^{N} m_a \ddot{\mathbf{r}}_a \cdot \frac{\partial \mathbf{r}_a}{\partial q_i}
> &= \frac{\mathrm{d}}{\mathrm{d}t}\left(\sum_{a=1}^{N} m_a \dot{\mathbf{r}}_a \cdot \frac{\partial \mathbf{r}_a}{\partial q_i}\right) \\
> &\quad - \sum_{a=1}^{N} m_a \dot{\mathbf{r}}_a \cdot \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathbf{r}_a}{\partial q_i}\right).
> \end{aligned}
> $$
>
> 依次代入恒等式 (10) 与 (11)，结合总动能 $T = \sum_{a=1}^{N}\frac{1}{2}m_a \dot{\mathbf{r}}_a \cdot \dot{\mathbf{r}}_a$，可得：
>
> $$
> \begin{aligned}
> \sum_{a=1}^{N} m_a \dot{\mathbf{r}}_a \cdot \frac{\partial \mathbf{r}_a}{\partial q_i}
> &= \sum_{a=1}^{N} m_a \dot{\mathbf{r}}_a \cdot \frac{\partial \dot{\mathbf{r}}_a}{\partial \dot{q}_i}
> = \frac{\partial}{\partial \dot{q}_i}\left(\sum_{a=1}^{N}\frac{1}{2}m_a \dot{\mathbf{r}}_a^2\right)
> = \frac{\partial T}{\partial \dot{q}_i}, \\
> \sum_{a=1}^{N} m_a \dot{\mathbf{r}}_a \cdot \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathbf{r}_a}{\partial q_i}\right)
> &= \sum_{a=1}^{N} m_a \dot{\mathbf{r}}_a \cdot \frac{\partial \dot{\mathbf{r}}_a}{\partial q_i}
> = \frac{\partial}{\partial q_i}\left(\sum_{a=1}^{N}\frac{1}{2}m_a \dot{\mathbf{r}}_a^2\right)
> = \frac{\partial T}{\partial q_i}.
> \end{aligned}
> $$
>
> **第三步：由虚位移独立性导出普遍方程。** 回代式 (8)：
>
> $$
> \sum_{i=1}^{n} \left[ \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial T}{\partial \dot{q}_i}\right) - \frac{\partial T}{\partial q_i} - Q_i \right] \delta q_i = 0.
> $$
>
> 因 $q_1,\dots,q_n$ 彼此独立，各 $\delta q_i$ 可任取非零值，故方括号内各项必须逐一为零，得到**一般形式的拉格朗日方程**：
>
> $$
> \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial T}{\partial \dot{q}_i}\right) - \frac{\partial T}{\partial q_i} = Q_i \qquad (i = 1, 2, \dots, n). \tag{12}
> $$
>
> **第四步：引入势能 $V$ 合成 $\mathcal{L} = T - V$。** 将主动力分为保守力 $\mathbf{F}_a^{\mathrm{c}} = -\nabla_a V(\mathbf{r}_1,\dots,\mathbf{r}_N)$ 与非保守力 $\mathbf{F}_a^{\mathrm{nc}}$，保守广义力恰等于势能负偏导：
>
> $$
> Q_i^{\mathrm{c}} = -\sum_{a=1}^{N}\nabla_a V \cdot \frac{\partial \mathbf{r}_a}{\partial q_i} = -\frac{\partial V}{\partial q_i}.
> $$
>
> 普通机械势能只取决于位形而与速度无关（$\frac{\partial V}{\partial \dot{q}_i} = 0$），将 $\mathcal{L} = T - V$ 代入式 (12)，立得含非保守力的**欧拉—拉格朗日方程**：
>
> $$
> \boxed{\frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\right) - \frac{\partial \mathcal{L}}{\partial q_i} = Q_i^{\mathrm{nc}}} \qquad (i = 1, 2, \dots, n). \tag{13}
> $$
>
> 若全部主动力均为保守力（$Q_i^{\mathrm{nc}} = 0$），方程便凝练为最经典的标准形式：
>
> $$
> \boxed{\frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\right) - \frac{\partial \mathcal{L}}{\partial q_i} = 0} \qquad (i = 1, 2, \dots, n). \tag{14}
> $$
>
> 证毕。$\square$

### 2.2 推导路径二：从哈密顿最小作用量原理（变分法）出发

> **【推导 2】由哈密顿变分原理导出欧拉—拉格朗日方程**
>
> 在真实轨道 $q_i(t)$ 旁构造一条起止点重合的邻近试探轨道 $\tilde{q}_i(t) = q_i(t) + \delta q_i(t)$，满足端点固定 $\delta q_i(t_1) = \delta q_i(t_2) = 0$，且等时变分与求导可交换：$\delta \dot{q}_i = \frac{\mathrm{d}}{\mathrm{d}t}(\delta q_i)$。计算作用量 $S = \int_{t_1}^{t_2}\mathcal{L}(q,\dot{q},t)\,\mathrm{d}t$ 的一阶变分：
>
> $$
> \delta S = \int_{t_1}^{t_2} \sum_{i=1}^{n} \left( \frac{\partial \mathcal{L}}{\partial q_i}\delta q_i + \frac{\partial \mathcal{L}}{\partial \dot{q}_i}\delta\dot{q}_i \right)\mathrm{d}t.
> $$
>
> 对第二项施行分部积分，端点项因 $\delta q_i(t_1)=\delta q_i(t_2)=0$ 自然归零：
>
> $$
> \int_{t_1}^{t_2}\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\frac{\mathrm{d}(\delta q_i)}{\mathrm{d}t}\,\mathrm{d}t
> = \underbrace{\left[\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\delta q_i\right]_{t_1}^{t_2}}_{=\,0}
> - \int_{t_1}^{t_2}\frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\right)\delta q_i\,\mathrm{d}t.
> $$
>
> 合并两项并应用哈密顿原理 $\delta S = 0$：
>
> $$
> \delta S = \int_{t_1}^{t_2} \sum_{i=1}^{n} \left[ \frac{\partial \mathcal{L}}{\partial q_i} - \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\right) \right] \delta q_i\,\mathrm{d}t = 0.
> $$
>
> 由变分法基本引理：因为 $\delta q_i(t)$ 在区间 $(t_1, t_2)$ 内独立且任意，要使积分恒为零，每个方括号必处处为零，再次导出欧拉—拉格朗日方程 (14)。证毕。$\square$

### 2.3 对称性与守恒律：循环坐标与广义能量积分

拉格朗日力学的迷人之处不仅在于运算高效，更在于它揭示了一条深邃的自然法则——**对称性就藏在拉格朗日量的“缺席”之中：$\mathcal{L}$ 里少了哪个变量，自然界便自动赠你一条守恒律**（这正是诺特定理在经典力学中的初等呈现）。

> **【物理洞见】由对称性自动涌现的两大守恒律**
>
> **1. 循环坐标（可遗坐标）与广义动量守恒：**
>
> 称 $p_i \equiv \frac{\partial \mathcal{L}}{\partial \dot{q}_i}$ 为与 $q_i$ 共轭的**广义动量**。若 $\mathcal{L}$ 中**不显含**某一坐标 $q_k$（即 $\frac{\partial \mathcal{L}}{\partial q_k} = 0$ 且 $Q_k^{\mathrm{nc}} = 0$），则称 $q_k$ 为**循环坐标**。由方程 (14) 一望便知：
>
> $$
> \frac{\mathrm{d}p_k}{\mathrm{d}t} = \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathcal{L}}{\partial \dot{q}_k}\right) = \frac{\partial \mathcal{L}}{\partial q_k} = 0 \implies p_k = \frac{\partial \mathcal{L}}{\partial \dot{q}_k} = \text{常量}. \tag{15}
> $$
>
> **物理对应：** $\mathcal{L}$ 不显含平动坐标 $x$（空间平移不变性），立得**线动量守恒**；$\mathcal{L}$ 不显含方位角 $\phi$（绕轴旋转不变性），立得**角动量守恒**。不必再逐一核验复杂的外力或力矩平衡，守恒律会直接从表达式中浮现。
>
> **2. 时间平移不变性与雅可比能量积分：**
>
> 对 $\mathcal{L}(q,\dot{q},t)$ 求全时间导数并代入无非保守力的方程 (14)：
>
> $$
> \begin{aligned}
> \frac{\mathrm{d}\mathcal{L}}{\mathrm{d}t}
> &= \sum_{i=1}^{n}\frac{\partial \mathcal{L}}{\partial q_i}\dot{q}_i + \sum_{i=1}^{n}\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\ddot{q}_i + \frac{\partial \mathcal{L}}{\partial t} \\
> &= \sum_{i=1}^{n}\frac{\mathrm{d}}{\mathrm{d}t}\left(\dot{q}_i\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\right) + \frac{\partial \mathcal{L}}{\partial t}.
> \end{aligned}
> $$
>
> 定义**雅可比能量积分（广义能量函数）**：
>
> $$
> h \equiv \sum_{i=1}^{n}\dot{q}_i\frac{\partial \mathcal{L}}{\partial \dot{q}_i} - \mathcal{L}, \qquad \text{则}\quad \frac{\mathrm{d}h}{\mathrm{d}t} = -\frac{\partial \mathcal{L}}{\partial t}. \tag{16}
> $$
>
> 只要 $\mathcal{L}$ **不显含时间**（$\frac{\partial \mathcal{L}}{\partial t} = 0$），必有 $h = \text{常量}$：
>
> - 若所有约束皆为**定常约束**且势能不含速度（$V = V(q)$），动能 $T$ 为广义速度的二次齐次函数，由欧拉齐次函数定理 $\sum_i \dot{q}_i\frac{\partial T}{\partial \dot{q}_i} = 2T$，此时 $h = 2T - (T - V) = T + V = E$，雅可比积分正好退化为**机械能守恒定律**；
> - 若存在**含时约束**（如套在匀速旋转圆环上的小珠，外驱动电机维持恒定角速度而通过约束反力做功），即便 $\frac{\partial \mathcal{L}}{\partial t} = 0$ 保证 $h$ 守恒，真实机械能 $E = T + V$ 却**不再守恒**。

---

## 三、标准求解流程与适用边界

在高中物理竞赛与压轴综合题中，拉格朗日力学的最大威力在于**“把巧劲变成稳劲”**——无需冥思苦想辅助参考系或牵连加速度投影，按固定流水线即可稳准破题。

### 3.1 高中物理标准“五步求解法”

> **【标准流程】拉格朗日力学解题五步法（SOP）**
>
> 1. **定自由度，选广义坐标：** 数清质点（或刚体）并扣除完整几何约束，选定 $n$ 个独立广义坐标 $q_1,\dots,q_n$。**选标诀窍：** 优先让某坐标对应整体平动位移或轴对称方位角，直接制造循环坐标。
> 2. **算绝对速度，写总动能 $T$：** 优先在地面惯性系中写出各质点直角坐标 $(x_a, y_a)$，对 $t$ 求导得 $(\dot{x}_a, \dot{y}_a)$，再求 $v_a^2 = \dot{x}_a^2 + \dot{y}_a^2$（亦可借速度矢量合成与余弦定理直写）。若含定轴转动刚体，叠加 $\frac{1}{2}I\omega^2$。
> 3. **定零势面，构 $\mathcal{L} = T - V$：** 写出重力势能 $mgy$（若竖直轴向下为正则取 $-mgy$）与弹性势能 $\frac{1}{2}k(\Delta l)^2$，略去一切与 $q_i$ 无关的势能常量，拼出 $\mathcal{L} = T - V$。
> 4. **查非保守力，列运动方程：**
>    - 循环坐标（$\frac{\partial \mathcal{L}}{\partial q_k}=0$ 且 $Q_k^{\mathrm{nc}}=0$）直接写出守恒式 $\frac{\partial \mathcal{L}}{\partial \dot{q}_k} = \text{常量}$；
>    - 遇滑动摩擦或外加非保守力，算虚功 $\delta W^{\mathrm{nc}} = \sum_i Q_i^{\mathrm{nc}}\delta q_i$，读出 $Q_i^{\mathrm{nc}}$ 代入方程 (13)。
> 5. **消元求解，极限验算：** 解出加速度 $\ddot{q}_i$、平衡位形或微振动周期；若题目追问绳张力或支持力，则回代牛顿定律提取，最后用**量纲分析**与**极限特例**（如 $M\to\infty$）做双保险核验。

### 3.2 非保守力处理与约束反力提取技巧

> **【实用进阶】非保守广义力与拉格朗日乘子法**
>
> **1. 一招速读非保守广义力 $Q_i^{\mathrm{nc}}$：**
>
> 只让第 $i$ 个广义坐标微动 $\delta q_i$（其余坐标暂时冻结 $\delta q_{j\neq i} = 0$），算出所有非保守力在这一步所做的元功 $\delta W^{\mathrm{nc}}\big|_{\delta q_i}$，其系数即为 $Q_i^{\mathrm{nc}} = \frac{\delta W^{\mathrm{nc}}}{\delta q_i}$。例如：滑块沿可动斜面下滑 $\delta s$ 时，滑动摩擦力做功 $-f\,\delta s$，故 $Q_s^{\mathrm{nc}} = -f$；而两者共同水平平移 $\delta X$（$\delta s = 0$）时，内摩擦力功一正一负抵消，故 $Q_X^{\mathrm{nc}} = 0$。
>
> **2. 题目若追问“支持力 $N$”或“脱轨临界角”，如何反求约束反力？**
>
> 两条捷径任选其一：
>
> - **回代牛顿定律（首选）：** 先由拉格朗日方程算出加速度 $\ddot{q}_i$，再挑一个受力最清爽的物体（如悬垂物块或光滑斜面体），写一行牛顿第二定律便直接锁定 $F_T$ 或 $N$；
> - **拉格朗日乘子法（虚解除约束）：** 暂时“松开”待求约束 $f(q_1,\dots,q_n) = 0$（例如把质点到曲率中心的径向坐标 $r$ 放开为独立变量，对应约束 $f(r) = r - R = 0$），在方程右端补上广义约束反力项：
>
> $$
> \frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\right) - \frac{\partial \mathcal{L}}{\partial q_i} = \lambda\frac{\partial f}{\partial q_i}, \tag{17}
> $$
>
> 待全部求导完毕后代回约束条件（如 $r = R,\ \dot{r} = 0,\ \ddot{r} = 0$），在 $f(r) = r - R = 0$ 下因 $\frac{\partial f}{\partial r} = 1$，解出的乘子 $\lambda$ 即为沿径向外侧的法向约束反力分量（外曲面滑落时 $\lambda = N$，令 $\lambda = 0$ 即可锁定脱轨临界角）。

### 3.3 牛顿法与拉格朗日法对比及高频避坑指南

下表归纳了两套力学体系在高中物理各类题型中的“主场”与边界。

| 物理问题特征 | 传统牛顿力学方法 | 拉格朗日力学方法 |
| :--- | :--- | :--- |
| **多滑轮、复式连接体** | 须设多根绳张力、对绳长求二阶导，易漏负号 | 选独立位移直写 $T, V$，**自动屏蔽一切绳张力** |
| **光滑可动斜面/弧形槽** | 须分解 $N$ 与牵连加速度，参考系极易混淆 | 水平位移为循环坐标，**动量守恒与加速度一步出解** |
| **小角度耦合微振动** | 须先寻平衡点，再对合力做切向泰勒展开 | 将 $\mathcal{L}$ 展开至二阶小量，**直接读取等效质量与频率** |
| **路径极值与变分问题** | 难以直接下手，需借助光学类比等巧思 | **天然契合欧拉—拉格朗日方程**，程序化导出轨道 |
| **含摩擦滑动或纯求内力** | 直接代入 $\mu_f N$ 或用隔离法、动量定理极快 | 须另算 $Q_i^{\mathrm{nc}}$ 或加乘子，此时不宜舍近求远 |

> **【避坑指南】初学者最易踩中的四大雷区**
>
> 1. **把 $\mathcal{L} = T - V$ 写错成 $E = T + V$：** 拉格朗日量是动能**减**势能。一旦误写为加号，导出的保守恢复力方向将全线反号。
> 2. **混淆偏导 $\partial/\partial \dot{q}_i$ 与全导 $\mathrm{d}/\mathrm{d}t$：** 算 $\frac{\partial \mathcal{L}}{\partial \dot{q}_i}$ 时，把其余所有变量视作常数；但下一步算 $\frac{\mathrm{d}}{\mathrm{d}t}\left(\frac{\partial \mathcal{L}}{\partial \dot{q}_i}\right)$ 时，表达式里每一个 $q_j(t)$ 和 $\dot{q}_j(t)$ 都在随时间变化，务必严守链式法则——例如 $\frac{\mathrm{d}}{\mathrm{d}t}(\dot{x}\cos\theta) = \ddot{x}\cos\theta - \dot{x}\dot{\theta}\sin\theta$，切勿漏掉第二项。
> 3. **在非惯性系里错写动能 $T$：** 动能必须用**地面惯性系中的绝对速度**计算。遇到可动斜面或小车上的物体，切勿用相对速度顶替绝对速度；最稳妥的办法永远是先写对地直角坐标 $(x_a, y_a)$，再对时间求导。
> 4. **求导前就急着代特值：** 约束定值或静态条件（如乘子法中的 $r = R$）只能在所有偏导与全导运算完成后再代入。

---

## 四、高中物理典型模型中的运用（由易到难）

下面精选六类极具代表性的高中物理与竞赛经典模型，严格按照**由浅入深、由易到难**的梯度层层递进：从无约束的平抛运动建立分析力学直觉，经多滑轮直线连接、可动斜面耦合、转动与摩擦拓展、非线性微振动线性化，最终攀登至变分极值巅峰——最速降线问题。

### 4.1 入门热身：平抛运动（直角坐标解耦与对称性初体验）

> **【典例 1】用拉格朗日力学重解平抛运动**
>
> 如图所示，质量为 $m$ 的小球从距水平地面高 $H$ 处的 $O$ 点，以水平初速度 $v_0$ 抛出，忽略空气阻力，重力加速度为 $g$。请用拉格朗日力学方法：
>
> 1. 选取直角坐标 $(x, y)$ 为广义坐标，写出系统的拉格朗日量 $\mathcal{L}$ 与运动微分方程；
> 2. 借助循环坐标与初值积分，求出小球的运动方程 $x(t), y(t)$ 与轨迹方程；
> 3. 利用雅可比能量积分 (16)，直接求出小球落地瞬间的速度大小 $v$。
>
> ![平抛运动坐标系选取与轨迹示意图](/picture/la-ge-lang-ri/1.png)
>
> *图 1：平抛运动坐标系选取与轨迹示意图*

**【规范解析】**

1. **构 $\mathcal{L} = T - V$ 并列运动方程：** 小球在竖直平面内做无约束自由运动，自由度 $n = 2$。以抛出点 $O$ 为原点与重力势能零点，建立水平向右为 $+x$、竖直向下为 $+y$ 的直角坐标系，直接选取 $(x, y)$ 为广义坐标。任意时刻小球的动能与重力势能分别为：

$$
T = \frac{1}{2}m\left(\dot{x}^2 + \dot{y}^2\right), \qquad V = -mgy.
$$

（注意：因 $+y$ 轴竖直向下，小球位于 $y > 0$ 处时低于零势能面，故势能带负号。）由此写出拉格朗日量：

$$
\mathcal{L} = T - V = \frac{1}{2}m\left(\dot{x}^2 + \dot{y}^2\right) + mgy.
$$

系统仅受保守力重力作用，分别对 $x$ 与 $y$ 应用标准欧拉—拉格朗日方程 (14)：

$$
\text{对 }x\text{：}\quad \frac{\mathrm{d}}{\mathrm{d}t}(m\dot{x}) - 0 = 0 \implies \ddot{x} = 0, \tag{18}
$$

$$
\text{对 }y\text{：}\quad \frac{\mathrm{d}}{\mathrm{d}t}(m\dot{y}) - mg = 0 \implies \ddot{y} = g. \tag{19}
$$

2. **循环坐标积分与轨迹方程：** 观察 $\mathcal{L}$ 可见坐标 $x$ 缺席（$\frac{\partial \mathcal{L}}{\partial x} = 0$），即 $x$ 为**循环坐标**，其共轭广义动量严格守恒：

$$
p_x = \frac{\partial \mathcal{L}}{\partial \dot{x}} = m\dot{x} = \text{常量}.
$$

由初始条件 $t = 0$ 时 $x(0) = 0,\ \dot{x}(0) = v_0$ 及 $y(0) = 0,\ \dot{y}(0) = 0$，对式 (18) 与 (19) 依次积分得运动方程：

$$
\dot{x}(t) = v_0 \implies x(t) = v_0 t; \qquad \dot{y}(t) = gt \implies y(t) = \frac{1}{2}gt^2.
$$

消去时间参数 $t = \frac{x}{v_0}$，即得熟悉的抛物线轨迹方程：

$$
y = \frac{g}{2v_0^2}\,x^2.
$$

3. **借雅可比能量积分求落地速率：** 因 $\mathcal{L}$ 不显含时间 $t$（$\frac{\partial \mathcal{L}}{\partial t} = 0$），且系统无含时约束，由式 (16) 得雅可比能量积分守恒：

$$
\begin{aligned}
h &= \dot{x}\frac{\partial \mathcal{L}}{\partial \dot{x}} + \dot{y}\frac{\partial \mathcal{L}}{\partial \dot{y}} - \mathcal{L}
= m\left(\dot{x}^2 + \dot{y}^2\right) - \left[\frac{1}{2}m\left(\dot{x}^2 + \dot{y}^2\right) + mgy\right] \\
  &= \frac{1}{2}m\left(\dot{x}^2 + \dot{y}^2\right) - mgy = \text{常量}.
\end{aligned}
$$

这正是总机械能 $E = T + V$。对照抛出瞬间（$y = 0,\ v = v_0$）与落地瞬间（$y = H$）：

$$
\frac{1}{2}mv^2 - mgH = \frac{1}{2}mv_0^2 \implies v = \sqrt{v_0^2 + 2gH}.
$$

> **【物理洞见】为什么拿最简单的平抛来“试刀”？**
>
> 平抛运动虽用牛顿法一步即可写出，但作为拉格朗日力学的**入门校准模型**，它在一页之内完整点亮了分析力学的三盏明灯：**水平平移不变性**（$\frac{\partial\mathcal{L}}{\partial x}=0$）自动给出水平匀速直线运动；**竖直势能负梯度**（$\frac{\partial\mathcal{L}}{\partial y} = -\frac{\partial V}{\partial y} = mg$）直接驱动恒定重力加速度；**时间平移不变性**（$\frac{\partial\mathcal{L}}{\partial t}=0$）直接奉上机械能守恒。接下来面对复杂连接体与耦合约束时，我们调用的仍是这同一套简洁引擎。

---

### 4.2 多体连接：复式阿特伍德机（自动消去多根轻绳张力）

> **【典例 2】复式阿特伍德机与“等重失衡”悖论**
>
> 如图所示的复式阿特伍德机（Double Atwood Machine）中，顶部定滑轮与右侧动滑轮均光滑且质量不计，不可伸长轻绳跨过滑轮连接三个质量分别为 $m_1$、$m_2$、$m_3$ 的物块。
>
> 1. 求系统由静止释放后三物块的对地加速度及上、下两段轻绳的张力 $F_{T1}, F_{T2}$；
> 2. 若取 $m_1 = 4\,\mathrm{kg}$、$m_2 = 3\,\mathrm{kg}$、$m_3 = 1\,\mathrm{kg}$（$g = 10\,\mathrm{m/s^2}$），左侧质量恰等于右侧两物块质量之和（$m_1 = m_2 + m_3$），试判断 $m_1$ 是静止还是加速运动，并求出各加速度与绳张力的数值。
>
> ![复式阿特伍德机及广义坐标选取示意图](/picture/la-ge-lang-ri/2.png)
>
> *图 2：复式阿特伍德机及广义坐标 $(x, y)$ 选取示意图*

**【规范解析】**

1. **定坐标，求对地速度：** 记上、下两段轻绳的有效竖直总长（扣除半圆弧常量）为 $L_1, L_2$。系统自由度 $n = 2$，取定滑轮轴心所在水平面为重力势能零点，竖直向下为正：
   - 选 $m_1$ 相对定滑轮轴心的向下坐标为 $x$，则动滑轮轴心坐标为 $L_1 - x$；
   - 选 $m_2$ 相对动滑轮轴心的向下坐标为 $y$，则 $m_3$ 相对动滑轮轴心坐标为 $L_2 - y$。

三物块在地面系中的向下坐标与速度立即可得：

$$
z_1 = x, \qquad z_2 = (L_1 - x) + y, \qquad z_3 = (L_1 - x) + (L_2 - y),
$$

$$
v_1 = \dot{x}, \qquad v_2 = \dot{y} - \dot{x}, \qquad v_3 = -\dot{y} - \dot{x}.
$$

2. **构 $\mathcal{L} = T - V$：** 舍去含 $L_1, L_2$ 的势能常量，总动能与总势能分别为：

$$
T = \frac{1}{2}m_1\dot{x}^2 + \frac{1}{2}m_2(\dot{y} - \dot{x})^2 + \frac{1}{2}m_3(\dot{y} + \dot{x})^2, \qquad
V = -(m_1 - m_2 - m_3)gx - (m_2 - m_3)gy.
$$

于是拉格朗日量为：

$$
\mathcal{L} = \frac{1}{2}m_1\dot{x}^2 + \frac{1}{2}m_2(\dot{y} - \dot{x})^2 + \frac{1}{2}m_3(\dot{y} + \dot{x})^2 + (m_1 - m_2 - m_3)gx + (m_2 - m_3)gy.
$$

3. **列方程并求解：** 分别对 $x$ 与 $y$ 应用方程 (14)，全程无需引入任何绳张力：

$$
(m_1 + m_2 + m_3)\ddot{x} + (m_3 - m_2)\ddot{y} = (m_1 - m_2 - m_3)g, \tag{20}
$$

$$
(m_3 - m_2)\ddot{x} + (m_2 + m_3)\ddot{y} = (m_2 - m_3)g. \tag{21}
$$

由式 (21) 解出 $\ddot{y} = \frac{m_2 - m_3}{m_2 + m_3}(g + \ddot{x})$，回代式 (20) 并借 $(m_2+m_3)^2 - (m_2-m_3)^2 = 4m_2 m_3$ 化简，立得：

$$
a_1 = \ddot{x} = \frac{m_1(m_2 + m_3) - 4m_2 m_3}{m_1(m_2 + m_3) + 4m_2 m_3}\,g, \qquad
\ddot{y} = \frac{2m_1(m_2 - m_3)}{m_1(m_2 + m_3) + 4m_2 m_3}\,g.
$$

顺次写出另两物块的对地向下加速度：

$$
\begin{aligned}
a_2 &= \ddot{y} - \ddot{x} = \frac{m_1 m_2 - 3m_1 m_3 + 4m_2 m_3}{m_1(m_2 + m_3) + 4m_2 m_3}\,g, \\
a_3 &= -\ddot{y} - \ddot{x} = \frac{m_1 m_3 - 3m_1 m_2 + 4m_2 m_3}{m_1(m_2 + m_3) + 4m_2 m_3}\,g.
\end{aligned}
$$

最后对 $m_1$ 回代一行牛顿第二定律 $F_{T1} = m_1(g - a_1)$，并由轻质动滑轮受力平衡 $F_{T1} = 2F_{T2}$，得两段轻绳张力：

$$
F_{T1} = \frac{8 m_1 m_2 m_3}{m_1(m_2 + m_3) + 4m_2 m_3}\,g, \qquad
F_{T2} = \frac{1}{2}F_{T1} = \frac{4 m_1 m_2 m_3}{m_1(m_2 + m_3) + 4m_2 m_3}\,g.
$$

4. **数值检验与“等重失衡”揭秘：** 代入 $m_1 = 4\,\mathrm{kg}$、$m_2 = 3\,\mathrm{kg}$、$m_3 = 1\,\mathrm{kg}$：

$$
a_1 = \frac{4\times(3+1) - 4\times 3\times 1}{4\times(3+1) + 4\times 3\times 1}\,g = \frac{1}{7}g = \frac{10}{7}\,\mathrm{m/s^2}\text{（竖直向下）}.
$$

可见 $m_1$ 并非静止，而是向下加速。随之求得 $\ddot{y} = \frac{4}{7}g$，故：

$$
a_2 = \frac{30}{7}\,\mathrm{m/s^2}\text{（竖直向下）}, \qquad
a_3 = -\frac{50}{7}\,\mathrm{m/s^2}\text{（即竖直向上 }\frac{50}{7}\,\mathrm{m/s^2}\text{）},
$$

绳张力 $F_{T1} = \frac{240}{7}\,\mathrm{N} \approx 34.3\,\mathrm{N} < (m_2 + m_3)g = 40\,\mathrm{N}$，$F_{T2} = \frac{120}{7}\,\mathrm{N} \approx 17.1\,\mathrm{N}$。

> **【物理洞见】为什么“等重却会失衡”？**
>
> 只要动滑轮两侧质量不等（$m_2 \neq m_3$），重物加速下落、轻物加速上升，两物块的质心相对动滑轮向下加速——整个右侧处于**部分失重状态**。对外而言，右侧动滑轮组等效于一个质量仅为“调和质量” $m_{\text{右,eff}} = \frac{4m_2 m_3}{m_2 + m_3} = 3\,\mathrm{kg}$ 的静物。右侧虽挂着 $4\,\mathrm{kg}$ 总质量，对上方轻绳的有效拉力却仅相当于 $3\,\mathrm{kg}$ 静重，自然拉不过左侧稳稳悬垂的 $4\,\mathrm{kg}$。

---

### 4.3 耦合平动：光滑可动斜面体（循环坐标法与非惯性系双解对照）

> **【典例 3】光滑可动斜面体上的滑块动力学与法向支持力**
>
> 如图所示，质量为 $M$、倾角为 $\theta$ 的光滑斜面体静置于光滑水平地面上，质量为 $m$ 的小物块从斜面顶端由静止释放滑下。求：
>
> 1. 滑块相对斜面的下滑加速度 $a_{\mathrm{rel}}$ 与斜面体的水平加速度 $a_M$；
> 2. 滑块对斜面体的法向压力大小 $N$，并检验 $M \to \infty$ 与 $\theta \to \frac{\pi}{2}$ 的物理极限。
>
> ![光滑可动斜面体与滑块耦合系统及广义坐标示意图](/picture/la-ge-lang-ri/3.png)
>
> *图 3：光滑可动斜面体与滑块耦合系统及广义坐标 $(X, s)$*

#### 解法一：拉格朗日力学法（地面惯性系 + 循环坐标）

1. **写对地坐标与拉格朗日量：** 在地面惯性系中建立向右为 $+x$、向上为 $+y$ 的直角坐标系。系统自由度 $n = 2$，选斜面体左底角的水平位移 $X$ 和滑块沿斜面向下的相对距离 $s$ 为广义坐标。因斜面体左侧为竖直边（顶端与左底角横坐标一致），设初态 $X=0,\ s=0$ 并取滑块初始高度为重力势能零点，则两物体的对地坐标为：

$$
x_M = X, \qquad y_M = \text{常量}; \qquad x_m = X + s\cos\theta, \qquad y_m = -s\sin\theta.
$$

对时间求导得 $\dot{x}_M = \dot{X}$、$\dot{y}_M = 0$ 及 $\dot{x}_m = \dot{X} + \dot{s}\cos\theta$、$\dot{y}_m = -\dot{s}\sin\theta$，滑块对地速率平方为：

$$
v_m^2 = (\dot{X} + \dot{s}\cos\theta)^2 + (-\dot{s}\sin\theta)^2 = \dot{X}^2 + \dot{s}^2 + 2\dot{X}\dot{s}\cos\theta.
$$

舍去斜面体势能常量，取总势能 $V = -mgs\sin\theta$，直接写出拉格朗日量 $\mathcal{L} = T - V$：

$$
\mathcal{L} = \frac{1}{2}(M + m)\dot{X}^2 + \frac{1}{2}m\dot{s}^2 + m\dot{X}\dot{s}\cos\theta + mgs\sin\theta.
$$

2. **巧用循环坐标解加速度：** 观察 $\mathcal{L}$ 可见 $X$ 缺席（$\frac{\partial \mathcal{L}}{\partial X} = 0$），故 $X$ 为**循环坐标**——系统水平总动量自动守恒；因由静止释放，初始动量为零：

$$
p_X = \frac{\partial \mathcal{L}}{\partial \dot{X}} = (M + m)\dot{X} + m\dot{s}\cos\theta = 0 \implies (M + m)\ddot{X} + m\ddot{s}\cos\theta = 0.
$$

再对 $s$ 列写欧拉—拉格朗日方程：

$$
\frac{\mathrm{d}}{\mathrm{d}t}\left(m\dot{s} + m\dot{X}\cos\theta\right) = mg\sin\theta \implies \ddot{s} + \ddot{X}\cos\theta = g\sin\theta.
$$

将 $\ddot{X} = -\frac{m\cos\theta}{M+m}\ddot{s}$ 代入上式，一步消元立得：

$$
a_{\mathrm{rel}} = \ddot{s} = \frac{(M + m)g\sin\theta}{M + m\sin^2\theta}, \qquad
a_M = \ddot{X} = -\frac{mg\sin\theta\cos\theta}{M + m\sin^2\theta}.
$$

负号准确表明斜面体沿 $-x$ 方向向左加速反冲。

3. **回代求法向压力 $N$：** 对斜面体 $M$ 沿水平方向单独列牛顿第二定律，其仅受滑块压力的水平分量 $-N\sin\theta$，由 $M\ddot{X} = -N\sin\theta$ 一行解出：

$$
N = -\frac{M\ddot{X}}{\sin\theta} = \frac{Mmg\cos\theta}{M + m\sin^2\theta}.
$$

#### 解法二：非惯性系牛顿定律法（以斜面体 $M$ 为参考系）

地面系中牛顿法之所以棘手，是因为滑块的绝对轨迹既向下又向右偏斜、加速度方向难以直观把控；一旦把观察者“搬到”斜面体 $M$ 上，滑块便化繁为简——只需沿着一条“静止”的斜面做直线加速运动。

![非惯性系中滑块的受力与正交分解示意图](/picture/la-ge-lang-ri/4.png)

*图 4：非惯性系 $M$ 中滑块 $m$ 的受力与正交分解示意图*

1. **地面系看斜面体 $M$：** 设斜面体向左加速的加速度大小为 $a_0$（与前文坐标约定对应 $a_M = -a_0$）。斜面体水平方向仅受滑块压力的分量 $N\sin\theta$，由牛顿第二定律得：

$$
N\sin\theta = M a_0. \tag{22}
$$

2. **非惯性系 $M$ 中看滑块 $m$：** 因为参考系 $M$ 向左以加速度 $a_0$ 运动，滑块 $m$ 除受重力 $mg$ 和支持力 $N$ 外，还须附加一个**水平向右**的虚拟惯性力 $F_{\text{惯}} = m a_0$（如图所示）。在此参考系中，滑块紧贴斜面下滑，垂直斜面方向加速度为零、沿斜面方向加速度即为 $a_{\mathrm{rel}}$，正交分解立得两式：

$$
\text{垂直斜面方向：}\quad N + m a_0\sin\theta = mg\cos\theta, \tag{23}
$$

$$
\text{沿斜面向下方向：}\quad mg\sin\theta + m a_0\cos\theta = m a_{\mathrm{rel}}. \tag{24}
$$

3. **联立求解：** 由式 (23) 得 $N = mg\cos\theta - m a_0\sin\theta$，代入式 (22) 消去 $N$：

$$
(mg\cos\theta - m a_0\sin\theta)\sin\theta = M a_0 \implies a_0 = \frac{mg\sin\theta\cos\theta}{M + m\sin^2\theta}.
$$

由此即得斜面体对地水平加速度 $a_M = -a_0 = -\frac{mg\sin\theta\cos\theta}{M + m\sin^2\theta}$。顺次将 $a_0$ 代回式 (24) 与式 (22)：

$$
\begin{aligned}
a_{\mathrm{rel}} &= g\sin\theta + \frac{mg\sin\theta\cos^2\theta}{M + m\sin^2\theta} = \frac{(M + m)g\sin\theta}{M + m\sin^2\theta}, \\
N &= \frac{M a_0}{\sin\theta} = \frac{Mmg\cos\theta}{M + m\sin^2\theta},
\end{aligned}
$$

与拉格朗日法所得结果分毫不差。

**【物理极限核验】**

- 当 $M \to \infty$（斜面固定）时，$a_M \to 0$，$a_{\mathrm{rel}} \to g\sin\theta$，$N \to mg\cos\theta$，严丝合缝地退化为固定斜面结论；
- 当 $\theta \to \frac{\pi}{2}$（竖直光滑面）时，$a_{\mathrm{rel}} \to g$（自由落体），$a_M \to 0$，$N \to 0$；
- 当 $M \to 0$（极轻斜面体，且 $\theta \neq 0$）时，$N \to 0$，$a_{\mathrm{rel}}\sin\theta \to g$ 且滑块对地水平加速度 $a_{\mathrm{rel}}\cos\theta + a_M = a_{\mathrm{rel}}\cos\theta - a_0 \to 0$——斜面被瞬间推离，滑块几乎原地竖直自由落体。

> **【双解法深度对照】何时用分析力学，何时用非惯性系？**
>
> - **物理图景的互补：** 非惯性系解法一眼揭示了“为什么可动斜面上滑得更快、压得更轻”——向右的惯性力 $ma_0$ 一方面沿斜面助推滑块（$a_{\mathrm{rel}} > g\sin\theta$），另一方面把滑块向斜上方“托轻”（$N < mg\cos\theta$）。
> - **适用边界的分工：** 本题仅有两体平动且待求法向压力 $N$，非惯性系法与拉格朗日法可谓棋逢对手（若斜面上再添滑动摩擦 $f = \mu_f N$，非惯性系法因显式列出 $N$ 反而更顺手）；但若斜面换成**光滑圆弧槽**或斜面顶端再挂上**滑轮连接体**，参考系加速度与约束法向随位置不断变化，非惯性系将迅速变得繁琐，此时拉格朗日法“先算标量、自动消约束”的体系优势便会彻底拉开差距。

---

### 4.4 拓展边界：有质量滑轮与弹簧—摩擦连接体（转动动能与非保守广义力）

> **【典例 4】计入滑轮转动惯量与桌面摩擦的弹簧连接体演化**
>
> 如图所示，质量为 $m_1$ 的物块置于粗糙水平桌面上（动摩擦因数为 $\mu_f$，设最大静摩擦力等于滑动摩擦力），左侧由劲度系数为 $k$ 的轻弹簧连于墙面，右侧经不可伸长轻绳绕过质量为 $m_p$、半径为 $R$ 的均质圆盘形定滑轮（转轴光滑，转动惯量 $I = \frac{1}{2}m_p R^2$，绳与滑轮间无滑动），竖直悬挂质量为 $m_2$ 的物块。已知 $m_2 > \mu_f m_1$，初始弹簧为原长，系统由静止释放。求：
>
> 1. 下滑阶段（$\dot{x} > 0$）系统的运动微分方程；
> 2. $m_2$ 下落的最大距离 $x_{\max}$ 及首次到达最低点所需时间 $t_1$。
>
> ![计入滑轮转动惯量与桌面滑动摩擦的弹簧连接体模型](/picture/la-ge-lang-ri/5.png)
>
> *图 5：计入滑轮转动惯量与桌面滑动摩擦的弹簧连接体模型*

**【规范解析】**

1. **写总动能、势能与非保守广义力：** 选 $m_2$ 向下的位移 $x$ 为唯一广义坐标（$m_1$ 右移距离同为 $x$，无滑约束给出滑轮角速度 $\omega_p = \frac{\dot{x}}{R}$）。总动能包含两物块平动与滑轮转动：

$$
\begin{aligned}
T &= \frac{1}{2}m_1\dot{x}^2 + \frac{1}{2}m_2\dot{x}^2 + \frac{1}{2}I\omega_p^2
= \frac{1}{2}m_1\dot{x}^2 + \frac{1}{2}m_2\dot{x}^2 + \frac{1}{2}\left(\frac{1}{2}m_p R^2\right)\left(\frac{\dot{x}}{R}\right)^2 \\
  &= \frac{1}{2}\left(m_1 + m_2 + \frac{1}{2}m_p\right)\dot{x}^2.
\end{aligned}
$$

取初位置为重力势能零点，总势能 $V = \frac{1}{2}kx^2 - m_2 gx$，故：

$$
\mathcal{L} = \frac{1}{2}\left(m_1 + m_2 + \frac{1}{2}m_p\right)\dot{x}^2 - \frac{1}{2}kx^2 + m_2 gx.
$$

当 $m_1$ 右滑（$\dot{x} > 0$）时，向左的滑动摩擦力 $f = \mu_f m_1 g$ 在虚位移 $\delta x$ 上做功 $\delta W^{\mathrm{nc}} = -\mu_f m_1 g\,\delta x$，直接读出非保守广义力：

$$
Q_x^{\mathrm{nc}} = -\mu_f m_1 g.
$$

2. **一步导出运动方程：** 代入含非保守力的拉格朗日方程 (13)，滑轮两侧不等的绳张力 $F_{T\text{左}}, F_{T\text{右}}$ 以及刚体转动定律全部隐于无形：

$$
\left(m_1 + m_2 + \frac{1}{2}m_p\right)\ddot{x} + kx - m_2 g = -\mu_f m_1 g
\implies m_{\mathrm{eff}}\ddot{x} + kx = (m_2 - \mu_f m_1)g,
$$

其中等效惯性质量为 $m_{\mathrm{eff}} = m_1 + m_2 + \frac{1}{2}m_p$（均质圆盘滑轮相当于在绳上多挂了半个自身的质量）。

3. **化归标准简谐方程并求解振幅、最大下落距离与耗时：** 单向滑动期间，恒定摩擦力只平移平衡中心而不改变固有圆频率。令 $\ddot{x} = 0$ 得平衡位置：

$$
x_0 = \frac{(m_2 - \mu_f m_1)g}{k}.
$$

引入相对平衡位置的位移 $\xi = x - x_0$（$\ddot{\xi} = \ddot{x}$），方程立即化为标准简谐振动方程：

$$
\ddot{\xi} + \omega^2 \xi = 0, \qquad \text{其中}\quad \omega = \sqrt{\frac{k}{m_{\mathrm{eff}}}} = \sqrt{\frac{k}{m_1 + m_2 + \frac{1}{2}m_p}}.
$$

写出其通解及速度表达式：

$$
\xi(t) = A\cos(\omega t + \varphi), \qquad \dot{\xi}(t) = -A\omega\sin(\omega t + \varphi),
$$

其中振幅 $A \ge 0$ 与初相位 $\varphi$ 由初始条件确定。$t = 0$ 时系统自原长静止释放（$x(0) = 0,\ \dot{x}(0) = 0$），对应 $\xi(0) = -x_0$、$\dot{\xi}(0) = 0$，代入得：

$$
\begin{cases}
A\cos\varphi = \xi(0) = -x_0, \\[4pt]
-A\omega\sin\varphi = \dot{\xi}(0) = 0.
\end{cases}
$$

利用 $\cos^2\varphi + \sin^2\varphi = 1$ 消去 $\varphi$，由初值直接锁定振幅 $A$：

$$
A = \sqrt{\xi(0)^2 + \left(\frac{\dot{\xi}(0)}{\omega}\right)^2} = \sqrt{(-x_0)^2 + 0^2} = x_0 = \frac{(m_2 - \mu_f m_1)g}{k}.
$$

回代初值方程立得 $\cos\varphi = -1$、$\sin\varphi = 0$，即 $\varphi = \pi$。于是下滑阶段（$\dot{x} > 0$）的精确运动规律为：

$$
x(t) = x_0 + \xi(t) = x_0\bigl(1 - \cos(\omega t)\bigr), \qquad \dot{x}(t) = x_0\omega\sin(\omega t).
$$

可见当 $\omega t = \pi$ 时系统首次速度归零、抵达最低点（此后摩擦力将反向或转为静摩擦，本段方程适用至 $t = \pi/\omega$ 为止），故最大下落距离与所需时间分别为：

$$
x_{\max} = x_0 + A = 2x_0 = \frac{2(m_2 - \mu_f m_1)g}{k}, \qquad
t_1 = \frac{\pi}{\omega} = \pi\sqrt{\frac{m_1 + m_2 + \frac{1}{2}m_p}{k}}.
$$

---

### 4.5 非线性与微振动：可动小车—单摆系统（线性化与约化质量）

> **【典例 5】自由小车上的单摆运动方程与小角度固有周期**
>
> 如图所示，光滑水平轨道上静置一质量为 $M$ 的对称门框小车，门框顶梁正中央的悬点 $O'$ 处用长为 $l$ 的不可伸长轻绳悬挂一质量为 $m$ 的小球。求系统的运动微分方程，并计算摆角很小（$\theta \ll 1$）时微振动的圆频率 $\omega$ 与固有周期 $T_{\text{摆}}$。
>
> ![对称门框小车—单摆耦合系统及广义坐标示意图](/picture/la-ge-lang-ri/6.png)
>
> *图 6：对称门框小车—单摆耦合系统及广义坐标 $(x, \theta)$ 示意图*

**【规范解析】**

1. **构建拉格朗日量：** 在地面惯性系中，取悬点 $O'$ 所在水平面为 $y = 0$（重力势能零点），建立水平向右为 $+x$、竖直向上为 $+y$ 的直角坐标系。选取悬点 $O'$（亦即小车对称中心）的水平坐标 $x$ 与摆线相对竖直向下方向的偏角 $\theta$（向右偏为正）作为广义坐标（自由度 $n = 2$）。由图示几何关系，小车水平速度为 $\dot{x}$，摆球的对地坐标严格为：

$$
x_m = x + l\sin\theta, \qquad y_m = -l\cos\theta.
$$

对时间求导得摆球对地分速度与速率平方：

$$
\dot{x}_m = \dot{x} + l\dot{\theta}\cos\theta, \qquad \dot{y}_m = l\dot{\theta}\sin\theta \implies v_m^2 = \dot{x}^2 + l^2\dot{\theta}^2 + 2l\dot{x}\dot{\theta}\cos\theta.
$$

由此写出系统拉格朗日量 $\mathcal{L} = T - V$：

$$
\mathcal{L} = \frac{1}{2}(M + m)\dot{x}^2 + \frac{1}{2}ml^2\dot{\theta}^2 + ml\dot{x}\dot{\theta}\cos\theta + mgl\cos\theta.
$$

2. **导出精确运动方程：**
   - $x$ 为循环坐标（$\frac{\partial \mathcal{L}}{\partial x} = 0$），水平总动量守恒：

$$
\begin{aligned}
(M + m)\dot{x} + ml\dot{\theta}\cos\theta &= p_x = \text{常量} \\
\implies (M + m)\ddot{x} + ml\ddot{\theta}\cos\theta - ml\dot{\theta}^2\sin\theta &= 0.
\end{aligned}
$$

   - 对 $\theta$ 列写欧拉—拉格朗日方程（谨记对 $\dot{x}\cos\theta$ 求全导时须展开乘积项）：

$$
\frac{\mathrm{d}}{\mathrm{d}t}\left(ml^2\dot{\theta} + ml\dot{x}\cos\theta\right) = -ml\dot{x}\dot{\theta}\sin\theta - mgl\sin\theta.
$$

左端展开得 $ml^2\ddot{\theta} + ml\ddot{x}\cos\theta - ml\dot{x}\dot{\theta}\sin\theta$，两侧交叉项 $-ml\dot{x}\dot{\theta}\sin\theta$ 恰好对消，留下简洁的精确方程：

$$
l\ddot{\theta} + \ddot{x}\cos\theta + g\sin\theta = 0.
$$

3. **微振动线性化与约化质量视角：** 在平衡点 $\theta = 0$ 附近做小幅摆动（$\theta \ll 1$，$\dot{\theta}$ 为同阶小量），取 $\cos\theta \approx 1$、$\sin\theta \approx \theta$ 并略去高阶小量 $\dot{\theta}^2\sin\theta$，两方程线性化为：

$$
(M + m)\ddot{x} + ml\ddot{\theta} = 0 \implies \ddot{x} = -\frac{m}{M + m}l\ddot{\theta}, \qquad l\ddot{\theta} + \ddot{x} + g\theta = 0.
$$

消去 $\ddot{x}$，立即化作标准简谐振动方程：

$$
\frac{M}{M+m}l\ddot{\theta} + g\theta = 0.
$$

故微振动的圆频率与固有周期分别为：

$$
\omega = \sqrt{\frac{M + m}{M}\frac{g}{l}}, \qquad
T_{\text{摆}} = \frac{2\pi}{\omega} = 2\pi\sqrt{\frac{M}{M + m}\frac{l}{g}}.
$$

当 $M \to \infty$ 时恢复单摆公式 $2\pi\sqrt{l/g}$；当 $M = m$ 时周期缩短为 $2\pi\sqrt{l/(2g)}$。从能量视角看，若初始水平动量为零，将 $\dot{x} = -\frac{m}{M+m}l\dot{\theta}$ 回代小角度动能即得 $T_{\mathrm{eff}} = \frac{1}{2}\mu l^2\dot{\theta}^2$（$\mu = \frac{Mm}{M+m}$ 正是两体约化质量）——小车随摆反冲“分担”了惯性，等效摆长变短，摆动反而更快。

---

### 4.6 变分巅峰：最速降线问题（欧拉—拉格朗日方程与贝尔特拉米恒等式）

前面五例展示了拉格朗日方程求解“给定轨道求运动”的威力；而历史上直接催生变分法与分析力学诞生的经典名题——1696 年约翰·伯努利向全欧洲数学家发出的**最速降线挑战**，则反过来动用同一套变分引擎“反求最优轨道”。

> **【典例 6】重力场中的最速降线问题（Brachistochrone Problem）**
>
> 如图所示，在竖直平面内以出发点 $O$ 为原点，建立水平向右为 $+x$ 轴、竖直向下为 $+y$ 轴的直角坐标系。一质量为 $m$ 的质点在重力场中从 $O(0,0)$ 由静止释放，沿某条光滑固定曲线轨道 $y = y(x)$ 无摩擦滑向较低的定点 $B(x_B, y_B)$。
>
> 1. 写出下滑总时间 $t[y]$ 的泛函表达式，从变分极值条件 $\delta t = 0$ 严格导出对应的欧拉—拉格朗日方程，并分别通过**直接展开求解**与**推导贝尔特拉米恒等式**两条路径，得出最速降线满足的一阶微分方程；
> 2. 求解该微分方程，证明最速降线是一段倒置的**摆线（旋轮线）**；
> 3. 若终点恰取在摆线最低点 $B(\pi a, 2a)$，求沿最速降线的滑行时间 $t_{\min}$，并与连接 $O, B$ 两点的光滑直线斜面耗时 $t_{\text{直}}$ 对比。
>
> ![重力场中的最速降线问题与直线斜面对比示意图](/picture/la-ge-lang-ri/7.png)
>
> *图 7：重力场中的最速降线问题与直线斜面对比示意图*

**【规范解析】**

先厘清本题与前面动力学例题的深层关系：前面五例都是在**轨道已知**的前提下，令作用量 $S = \int \mathcal{L}\,\mathrm{d}t$ 取驻值以求解运动规律 $q(t)$；而本题中**轨道曲线 $y(x)$ 本身是待求函数**，待取极值的物理量则是下滑总时间 $t[y]$。尽管物理泛函由“作用量”换成了“滑行时间”，但拉格朗日力学的数学引擎——**一阶变分归零与欧拉—拉格朗日方程**——原封不动地主导全局。

#### 1. 构建时间泛函，并由变分原理严格导出欧拉—拉格朗日方程

因轨道光滑且固定，支持力不做功，质点下滑过程机械能守恒。取 $y = 0$ 为势能零点，由 $\frac{1}{2}mv^2 = mgy$ 得任意深度 $y$ 处的速率 $v = \sqrt{2gy}$；沿曲线 $y(x)$ 的弧长微元为 $\mathrm{d}s = \sqrt{(\mathrm{d}x)^2 + (\mathrm{d}y)^2} = \sqrt{1 + (y')^2}\,\mathrm{d}x$（记 $y' \equiv \frac{\mathrm{d}y}{\mathrm{d}x}$），于是总滑行时间为依赖于整条曲线形状的泛函：

$$
t[y] = \int_0^{x_B} \frac{\mathrm{d}s}{v} = \frac{1}{\sqrt{2g}} \int_0^{x_B} \sqrt{\frac{1 + (y')^2}{y}}\,\mathrm{d}x
\equiv \frac{1}{\sqrt{2g}} \int_0^{x_B} F(y, y')\,\mathrm{d}x,
$$

其中被积函数 $F(y, y') = \sqrt{\frac{1 + (y')^2}{y}} = y^{-1/2}\bigl(1 + (y')^2\bigr)^{1/2}$ 充当本问题的“有效拉格朗日量”。

为求出使 $t[y]$ 取极小值的曲线 $y(x)$，设 $y(x)$ 为真实最速降线，在其旁构造起止点固定的邻近试探轨道 $\tilde{y}(x) = y(x) + \delta y(x)$，满足端点固定 $\delta y(0) = \delta y(x_B) = 0$ 及变分与求导可交换 $\delta y' = \frac{\mathrm{d}}{\mathrm{d}x}(\delta y)$。将泛函展开至一阶微扰，由极值驻定条件 $\delta t = 0$ 得：

$$
\delta t = \frac{1}{\sqrt{2g}} \int_0^{x_B} \left( \frac{\partial F}{\partial y}\delta y + \frac{\partial F}{\partial y'}\delta y' \right)\mathrm{d}x = 0.
$$

对第二项施行分部积分，端点边界项因 $\delta y(0) = \delta y(x_B) = 0$ 严格消失：

$$
\int_0^{x_B} \frac{\partial F}{\partial y'}\frac{\mathrm{d}(\delta y)}{\mathrm{d}x}\,\mathrm{d}x
= \underbrace{\left[\frac{\partial F}{\partial y'}\delta y\right]_0^{x_B}}_{=\,0}
- \int_0^{x_B} \frac{\mathrm{d}}{\mathrm{d}x}\left(\frac{\partial F}{\partial y'}\right)\delta y\,\mathrm{d}x.
$$

回代整理得：

$$
\int_0^{x_B} \left[ \frac{\partial F}{\partial y} - \frac{\mathrm{d}}{\mathrm{d}x}\left(\frac{\partial F}{\partial y'}\right) \right] \delta y(x)\,\mathrm{d}x = 0.
$$

由于微扰函数 $\delta y(x)$ 在区间 $(0, x_B)$ 内完全任意，由变分法基本引理，方括号内必须处处为零，从而严格导出最速降线满足的**欧拉—拉格朗日方程**：

$$
\frac{\mathrm{d}}{\mathrm{d}x}\left(\frac{\partial F}{\partial y'}\right) - \frac{\partial F}{\partial y} = 0. \tag{25}
$$

#### 2. 两条路径求解欧拉—拉格朗日方程

先分别计算 $F(y, y') = y^{-1/2}\bigl(1 + (y')^2\bigr)^{1/2}$ 对 $y$ 与 $y'$ 的偏导数：

$$
\frac{\partial F}{\partial y} = -\frac{1}{2}y^{-3/2}\bigl(1 + (y')^2\bigr)^{1/2}, \qquad
\frac{\partial F}{\partial y'} = y^{-1/2}y'\bigl(1 + (y')^2\bigr)^{-1/2}.
$$

- **路径 A：直接展开欧拉—拉格朗日方程（实算二阶导数）**

把 $y(x)$ 与 $y'(x)$ 均视为 $x$ 的函数，利用乘积求导法则展开全导数 $\frac{\mathrm{d}}{\mathrm{d}x}\left(\frac{\partial F}{\partial y'}\right)$：

$$
\begin{aligned}
\frac{\mathrm{d}}{\mathrm{d}x}\left(\frac{\partial F}{\partial y'}\right)
&= -\frac{1}{2}y^{-3/2}(y')^2\bigl(1+(y')^2\bigr)^{-1/2}
   + y^{-1/2}y''\bigl(1+(y')^2\bigr)^{-1/2} \\
&\quad - y^{-1/2}(y')^2 y''\bigl(1+(y')^2\bigr)^{-3/2} \\
&= -\frac{1}{2}y^{-3/2}(y')^2\bigl(1+(y')^2\bigr)^{-1/2}
   + y^{-1/2}y''\bigl(1+(y')^2\bigr)^{-3/2}\underbrace{\Bigl[\bigl(1+(y')^2\bigr) - (y')^2\Bigr]}_{=\,1} \\
&= -\frac{1}{2}y^{-3/2}(y')^2\bigl(1+(y')^2\bigr)^{-1/2}
   + y^{-1/2}y''\bigl(1+(y')^2\bigr)^{-3/2}.
\end{aligned}
$$

代入欧拉—拉格朗日方程 (25)，将含 $y^{-3/2}$ 的两项合并通分：

$$
\frac{1}{2}y^{-3/2}\bigl(1+(y')^2\bigr)^{-1/2}\underbrace{\Bigl[\bigl(1+(y')^2\bigr) - (y')^2\Bigr]}_{=\,1}
+ y^{-1/2}y''\bigl(1+(y')^2\bigr)^{-3/2} = 0.
$$

两边同乘 $2y^{3/2}\bigl(1+(y')^2\bigr)^{3/2}$，即得异常简洁的二阶非线性微分方程：

$$
2yy'' + 1 + (y')^2 = 0.
$$

注意到左端乘以积分因子 $y'$ 恰好构成全导数：

$$
\frac{\mathrm{d}}{\mathrm{d}x}\Bigl[y\bigl(1 + (y')^2\bigr)\Bigr]
= y'\bigl(1 + (y')^2\bigr) + 2yy'y''
= y'\bigl[2yy'' + 1 + (y')^2\bigr] = 0.
$$

由此一步积分即得一阶微分方程（记积分常量为 $2a > 0$）：

$$
y\bigl(1 + (y')^2\bigr) = 2a. \tag{26}
$$

- **路径 B：严格推导贝尔特拉米恒等式（利用对称性跳过二阶导数）**

对 $F(y, y')$ 直接求全导数 $\frac{\mathrm{d}F}{\mathrm{d}x}$，注意到 $F$ **不显含自变量 $x$**（即 $\frac{\partial F}{\partial x} = 0$）：

$$
\frac{\mathrm{d}F}{\mathrm{d}x} = \underbrace{\frac{\partial F}{\partial x}}_{=\,0} + \frac{\partial F}{\partial y}y' + \frac{\partial F}{\partial y'}y''.
$$

将欧拉—拉格朗日方程 (25) 给出的 $\frac{\partial F}{\partial y} = \frac{\mathrm{d}}{\mathrm{d}x}\left(\frac{\partial F}{\partial y'}\right)$ 代入上式，右端立成乘积导数：

$$
\frac{\mathrm{d}F}{\mathrm{d}x} = y'\frac{\mathrm{d}}{\mathrm{d}x}\left(\frac{\partial F}{\partial y'}\right) + \frac{\partial F}{\partial y'}y''
= \frac{\mathrm{d}}{\mathrm{d}x}\left(y'\frac{\partial F}{\partial y'}\right)
\implies \frac{\mathrm{d}}{\mathrm{d}x}\left(y'\frac{\partial F}{\partial y'} - F\right) = 0.
$$

这就严格证明了变分法中的**贝尔特拉米恒等式（Beltrami Identity）**——它正是雅可比能量积分 (16) 在一般泛函中的对应版本：

$$
y'\frac{\partial F}{\partial y'} - F = C\text{（常量）}.
$$

直接代入 $F$ 与 $\frac{\partial F}{\partial y'}$，完全不必计算繁琐的 $y''$；因左端恒为负，记积分常量 $C = -\frac{1}{\sqrt{2a}}$（$a > 0$）：

$$
\begin{aligned}
\frac{(y')^2}{\sqrt{y\bigl(1 + (y')^2\bigr)}} - \sqrt{\frac{1 + (y')^2}{y}}
&= \frac{(y')^2 - \bigl(1 + (y')^2\bigr)}{\sqrt{y\bigl(1 + (y')^2\bigr)}} \\
&= -\frac{1}{\sqrt{y\bigl(1 + (y')^2\bigr)}} = -\frac{1}{\sqrt{2a}},
\end{aligned}
$$

两边平方立得同一方程 (26)：$y\bigl(1 + (y')^2\bigr) = 2a$。两条路径殊途同归，直观印证了“借对称性省去一阶积分”的分析力学精髓。

#### 3. 三角代换求解摆线参数方程及几何诠释

由式 (26) 可知 $0 \le y \le 2a$，为在开方时消去根号，自然引入半角代换：

$$
y = a(1 - \cos\theta) = 2a\sin^2\frac{\theta}{2} \qquad (\theta \in [0, 2\pi]).
$$

代入式 (26) 得 $(y')^2 = \frac{2a - y}{y} = \frac{2a\cos^2(\theta/2)}{2a\sin^2(\theta/2)} = \cot^2\frac{\theta}{2}$，取 $\frac{\mathrm{d}y}{\mathrm{d}x} = \cot\frac{\theta}{2}$（该式在下降段 $\theta \in (0,\pi)$ 为正、最低点 $\theta = \pi$ 处为零、回升段 $\theta \in (\pi, 2\pi)$ 为负，平滑贯穿整条轨道）。结合 $\mathrm{d}y = 2a\sin\frac{\theta}{2}\cos\frac{\theta}{2}\,\mathrm{d}\theta$ 分离变量：

$$
\mathrm{d}x = \tan\frac{\theta}{2}\,\mathrm{d}y
= \frac{\sin(\theta/2)}{\cos(\theta/2)} \cdot 2a\sin\frac{\theta}{2}\cos\frac{\theta}{2}\,\mathrm{d}\theta
= 2a\sin^2\frac{\theta}{2}\,\mathrm{d}\theta
= a(1 - \cos\theta)\,\mathrm{d}\theta.
$$

利用起点条件 $\theta = 0$ 时 $x = 0$，两边积分立得最速降线的参数方程：

$$
x(\theta) = a(\theta - \sin\theta), \qquad y(\theta) = a(1 - \cos\theta),
$$

几何常数 $a$ 由曲线经过终点 $B(x_B, y_B)$ 唯一确定。这正是半径为 $a$ 的圆紧贴 $+x$ 轴下方无滑动滚过时，圆周上最初位于原点 $O$ 的标记点 $P$ 描出的**倒置摆线**。值得一提的是，只要终点水平跨度大于 $\frac{\pi}{2}y_B$，最快路径甚至会先俯冲到比终点更低的谷底，再借动能顺势爬升抵达 $B$ 点。

**几何诠释（逆时针纯滚动与切线倾角 $\alpha = \theta/2$）：** 如下图所示，因生成圆紧贴在 $+x$ 轴**下方**（宛如贴着天花板）向右无滑动滚动，顶部切点 $T$ 瞬时静止（$\mathbf{v}_T = \mathbf{v}_C + \mathbf{v}_{T/C} = \mathbf{0}$）；圆心速度 $\mathbf{v}_C$ 向右，故顶部转动线速度 $\mathbf{v}_{T/C}$ 必向左、底部 $\mathbf{v}_{D/C}$ 必向右，从而生成圆必沿**逆时针方向**转动，参数角 $\theta = \angle TCP$ 即为圆逆时针转过的圆心角（滚过水平距离 $OT$ 等于红弧长 $\widehat{TP} = a\theta$）。进一步由瞬心法可知，切点 $T$ 为瞬心，故轨道切线速度 $\mathbf{v} \perp TP$；又因 $TD$ 为竖直直径，直径所对圆周角 $\angle TPD = 90^\circ$（$PD \perp TP$），因此切线 $\mathbf{v}$ 必沿弦 $PD$ 指向最低点 $D$。由平行线内错角与同弧圆周角定理立得，切线与竖直向下方向的夹角恰为 $\alpha = \angle TDP = \frac{1}{2}\angle TCP = \frac{\theta}{2}$（与斜率 $y' = \cot\frac{\theta}{2} = \cot\alpha$ 严丝合缝）。

![倒置摆线的逆时针纯滚动机制与切线倾角的几何证明](/picture/la-ge-lang-ri/8.png)

*图 8：倒置摆线的逆时针纯滚动机制与切线倾角 $\alpha = \theta/2$ 的几何证明*

#### 4. 摆线与直线斜面的耗时对决

沿摆线任一段弧长微元与瞬时速率分别为：

$$
\begin{aligned}
\mathrm{d}s &= \sqrt{(\mathrm{d}x)^2 + (\mathrm{d}y)^2} = a\sqrt{(1 - \cos\theta)^2 + \sin^2\theta}\,\mathrm{d}\theta = 2a\sin\frac{\theta}{2}\,\mathrm{d}\theta, \\
v &= \sqrt{2gy} = 2\sqrt{ag}\sin\frac{\theta}{2}.
\end{aligned}
$$

两式中的 $\sin\frac{\theta}{2}$ 惊人地彼此约去，微元耗时化为常量倍数 $\mathrm{d}t = \frac{\mathrm{d}s}{v} = \sqrt{\frac{a}{g}}\,\mathrm{d}\theta$，故滑行至任意参数角 $\theta$ 的耗时严格满足 $t(\theta) = \theta\sqrt{\frac{a}{g}}$。当终点位于最低点 $B(\pi a, 2a)$ 时，$\theta_B = \pi$，最短滑行时间为：

$$
t_{\min} = \pi\sqrt{\frac{a}{g}} \approx 3.14\sqrt{\frac{a}{g}}.
$$

反观连接 $O, B$ 的直线斜面：斜长 $L = a\sqrt{\pi^2 + 4}$，沿斜面加速度 $a_\parallel = g\frac{2a}{L}$，耗时为：

$$
t_{\text{直}} = \sqrt{\frac{2L}{a_\parallel}} = \sqrt{\frac{L^2}{ag}} = \sqrt{\pi^2 + 4}\sqrt{\frac{a}{g}} \approx 3.72\sqrt{\frac{a}{g}}.
$$

直线虽占尽“路程最短”之利，摆线却将全程耗时大幅缩短了约 $15.6\%$。

> **【物理洞见】路程与速度的博弈、等时性与光学同构**
>
> - **“先陡后缓”的直觉密码：** 在起点 $\theta \to 0$ 处，摆线斜率 $y' = \cot\frac{\theta}{2} \to +\infty$（几乎竖直切入）。质点在起跑瞬间先充分借助重力加速、尽早提速，用一小段额外路程换取后程全程高速，总耗时反而最短。
> - **与几何光学的惊人同构：** 如前文几何证明所示，轨道切线与竖直向下方向夹角满足 $\alpha = \frac{\theta}{2}$，故 $\sin\alpha = \frac{\mathrm{d}x}{\mathrm{d}s} = \frac{1}{\sqrt{1 + (y')^2}}$。方程 (26) 立即改写为：
>
> $$
> \frac{\sin\alpha}{v} = \frac{1}{\sqrt{2gy\bigl(1 + (y')^2\bigr)}} = \frac{1}{2\sqrt{ag}} = \text{常量}.
> $$
>
> 这与光在折射率 $n(y) \propto \frac{1}{v(y)} \propto \frac{1}{\sqrt{y}}$ 的分层介质中服从的**斯涅耳折射定律**（$n\sin\alpha = \text{常量}$）如出一辙——光沿费马最短时间路径传播，质点沿最速降线下滑，在变分原理的屋檐下原是同一数学结构。
> - **严格的等时奇迹（Tautochrone）：** 摆线不仅是最速降线，还是**等时降线**——无论质点从摆线同一半拱内（除最低点外）任意高度由静止释放，滑到最低点的时间永远严格等于 $\pi\sqrt{a/g}$，完全与初高度无关（单摆只有在极小摆角下才近似具备这一性质）。