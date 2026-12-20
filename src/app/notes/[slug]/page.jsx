import fs from 'fs';
import path from 'path';
import Link from 'next/link';
import React from 'react';
import matter from 'gray-matter';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

// ==================== 通用背景与交互组件 ====================
import QuantumBackground from '@/components/QuantumBackground';
import ReadingProgress from '@/components/ReadingProgress';
import GlobalSearchLauncher from '@/components/GlobalSearchLauncher';

// ==================== 物理交互仿真组件（静态引入） ====================
import InterferenceSimulator from '@/components/physics-dong-hua/InterferenceSimulator';
import NewtonRingsSimulator from '@/components/physics-dong-hua/niu-dun-huan-donghua';
import TheveninSimulator from '@/components/physics-dong-hua/TheveninSimulator';
import FresnelDiffractionSim from '@/components/physics-dong-hua/guang-de-yan-she';
import DopplerSimulation from '@/components/physics-dong-hua/jian-xie-bo';
import PolarizationLab from '@/components/physics-dong-hua/guang-de-pian-zhen';
import MaxwellEquationSimulation from '@/components/physics-dong-hua/maxwell-equation';
import SuiBi1Animation from '@/components/physics-dong-hua/sui-bi1';
import CeDianZu from '@/components/physics-dong-hua/ce-dian-zu';
import DielectricPolarizationSim from '@/components/physics-dong-hua/jie-zhi';
import BaoShouLiSimulation from '@/components/physics-dong-hua/bao-shou-li';
import CentripetalAccelerationSimulation from '@/components/physics-dong-hua/xiang-xin-a';
import TianTiYunDongSimulation from '@/components/physics-dong-hua/tian-ti-yun-dong';
import PeiSuFaSimulation from '@/components/physics-dong-hua/pei-su-fa';
import SingleSlitDiffractionSim from '@/components/physics-dong-hua/dan-feng-yan-she';
import ParticleMagneticLab from '@/components/physics-dong-hua/dai-dian-li-zi-fang-zhen';
import TapeTimerSimulator from '@/components/physics-dong-hua/zhi-dai-fa-ce-a';
import PhotogateSimulator from '@/components/physics-dong-hua/guang-dian-men-fang-zhen';
import DianCiGanYing from '@/components/physics-dong-hua/dian-ci-gan-ying';
import AmpereLorentzSimulation from '@/components/physics-dong-hua/an-pei-li-bu-zuo-gong';
import ZiGanHuGanSimulation from '@/components/physics-dong-hua/zi-gan-hu-gan';
import GanShengSimulation from '@/components/physics-dong-hua/gan-sheng-e';
import RLTransientLab from '@/components/physics-dong-hua/r-l';
import RLCPhasorLab from '@/components/physics-dong-hua/r-l-c';
import XieJiaoFenJieSimulations from '@/components/physics-dong-hua/xie-jiao-fen-jie';
import ZhiXinFaSimulation from '@/components/physics-dong-hua/zhi-xin-fa';
import ElectrostaticsAndCapacitorFullLab from '@/components/physics-dong-hua/jing-dian-gan-ying';
import QuanXiChengXiangSim from '@/components/physics-dong-hua/quan-xi-cheng-xiang';
import KirchhoffLawSimulation from '@/components/physics-dong-hua/ji-er-huo-fu-ding-lv';
import KonigTheoremLab from '@/components/physics-dong-hua/ke-ni-xi';
import LightParticleOrWaveLab from '@/components/physics-dong-hua/guang-shi-li-zi-hai-shi-bo';
import LagrangeMechanicsLab from '@/components/physics-dong-hua/la-ge-lang-ri';
import InductionCookerDemo from '@/components/physics-dong-hua/dian-ci-lu';


// ==================== 目录与历史排序兜底配置 ====================
// Markdown 笔记存放根目录
const NOTES_ROOT = path.join(process.cwd(), 'ke-jian-notes');

/**
 * 历史讲义兜底顺序（兼容尚未写 Frontmatter 的老文章）
 * 以后新增文章只需在 .md 顶部写 kind / order，无需再修改这里
 */
const LEGACY_TEACHING_ORDER = [
  'jian-xie-yun-dong', 'guang-de-yan-she', 'dai-wei-nan-dingli', 'niudunhuan',
  'guang-de-pian-zhen', 'maxwell-equation', 'ce-dian-zu', 'jie-zhi', 'xiang-xin-a',
  'tian-ti-yun-dong', 'pei-su-fa', 'dan-feng-yan-she', 'dai-dian-li-zi-fang-zhen',
  'guang-dian-men-ce-su-du', 'zhi-dai-fa-ce-a', 'dian-ci-gan-ying', 'an-pei-li-bu-zuo-gong',
  'zi-gan-hu-gan', 'gan-sheng-e', 'r-l', 'r-l-c', 'xie-jiao-fen-jie', 'zhi-xin-fa',
  'jing-dian-gan-ying', 'quan-xi-cheng-xiang', 'ji-er-huo-fu-ding-lv', 'ke-ni-xi',
];

const LEGACY_TEACHING_INDEX = new Map(
  LEGACY_TEACHING_ORDER.map((slug, index) => [slug, index])
);

const LEGACY_ESSAY_SLUGS = new Set(['interference-of-light', 'sui-bi1']);

/**
 * Slug 与交互仿真组件的统一映射表
 * 新增 React 仿真组件时，只需在顶部 import 并在下方追加一行即可
 */
const SIMULATOR_MAP = {
  'interference-of-light': InterferenceSimulator,
  'niudunhuan': NewtonRingsSimulator,
  'niu-dun-huan-donghua': NewtonRingsSimulator,
  'dai-wei-nan-dingli': TheveninSimulator,
  'jian-xie-yun-dong': DopplerSimulation,
  'guang-de-yan-she': FresnelDiffractionSim,
  'guang-de-pian-zhen': PolarizationLab,
  'maxwell-equation': MaxwellEquationSimulation,
  'sui-bi1': SuiBi1Animation,
  'ce-dian-zu': CeDianZu,
  'jie-zhi': DielectricPolarizationSim,
  'bao-shou-li': BaoShouLiSimulation,
  'xiang-xin-a': CentripetalAccelerationSimulation,
  'tian-ti-yun-dong': TianTiYunDongSimulation,
  'pei-su-fa': PeiSuFaSimulation,
  'dan-feng-yan-she': SingleSlitDiffractionSim,
  'dai-dian-li-zi-fang-zhen': ParticleMagneticLab,
  'guang-dian-men-ce-su-du': PhotogateSimulator,
  'zhi-dai-fa-ce-a': TapeTimerSimulator,
  'dian-ci-gan-ying': DianCiGanYing,
  'an-pei-li-bu-zuo-gong': AmpereLorentzSimulation,
  'zi-gan-hu-gan': ZiGanHuGanSimulation,
  'gan-sheng-e': GanShengSimulation,
  'r-l': RLTransientLab,
  'r-l-c': RLCPhasorLab,
  'xie-jiao-fen-jie': XieJiaoFenJieSimulations,
  'zhi-xin-fa': ZhiXinFaSimulation,
  'jing-dian-gan-ying': ElectrostaticsAndCapacitorFullLab,
  'quan-xi-cheng-xiang': QuanXiChengXiangSim,
  'ji-er-huo-fu-ding-lv': KirchhoffLawSimulation,
  'ke-ni-xi': KonigTheoremLab,
  // 新增：光是粒子还是波之争（同时兼容拼音与英文文件名）
  'guang-shi-li-zi-hai-shi-bo': LightParticleOrWaveLab,
  'light-particle-or-wave': LightParticleOrWaveLab,
   'la-ge-lang-ri': LagrangeMechanicsLab,
  'dian-ci-lu': InductionCookerDemo,
};

// ==================== Frontmatter 解析工具 ====================
function parseFrontmatterKind(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === '讲义' || normalized === 'teaching' || normalized === 'course') return '讲义';
  if (normalized === '随笔' || normalized === 'essay') return '随笔';
  if (normalized === '笔记' || normalized === 'note' || normalized === 'notes') return '笔记';
  return null;
}

function parseOptionalBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', 'yes', '1', '是'].includes(normalized)) return true;
    if (['false', 'no', '0', '否'].includes(normalized)) return false;
  }
  return null;
}

function parseOrder(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return 9999;
}

function resolveKind(slug, frontmatter) {
  const fromFrontmatter = parseFrontmatterKind(frontmatter?.kind ?? frontmatter?.type);
  if (fromFrontmatter) return fromFrontmatter;
  if (LEGACY_TEACHING_INDEX.has(slug)) return '讲义';
  if (LEGACY_ESSAY_SLUGS.has(slug)) return '随笔';
  return '笔记';
}

// ==================== 标题提取与目录锚点工具 ====================
function stripHeadingMarkup(text) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\\([\\`*_{}\[\]()#+.!-])/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/\$([^$]+)\$/g, '$1')
    .trim();
}

function extractFirstHeading(markdown) {
  const match = markdown.match(/^\s*#\s+(.+)$/m);
  return match ? stripHeadingMarkup(match[1]) : '';
}

// 生成唯一且兼容中英文的锚点 ID（重复标题自动追加 -2、-3）
function makeHeadingId(text, counts) {
  const base = stripHeadingMarkup(text)
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section';
  const count = (counts.get(base) || 0) + 1;
  counts.set(base, count);
  return count === 1 ? base : `${base}-${count}`;
}

// 扫描正文中的二级/三级标题用于生成目录（自动跳过代码块内的 # 注释）
function extractHeadings(markdown) {
  const counts = new Map();
  const headings = [];
  let inCodeBlock = false;

  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;

    const title = stripHeadingMarkup(match[2]);
    if (!title) continue;
    headings.push({ level: match[1].length, title, id: makeHeadingId(title, counts) });
  }

  return headings;
}

// 递归提取 React 子节点纯文本，作为渲染 h2/h3 时的兜底 ID 来源
function getTextFromChildren(children) {
  return React.Children.toArray(children)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child);
      if (React.isValidElement(child)) return getTextFromChildren(child.props.children);
      return '';
    })
    .join('');
}

// ==================== 自动扫描同栏目上下篇文章 ====================
function getArticleNeighbors(currentSlug, currentKind) {
  if (!fs.existsSync(NOTES_ROOT)) {
    return { previous: null, next: null };
  }

  const sameKindDocs = fs
    .readdirSync(NOTES_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => {
      const slug = entry.name.replace(/\.md$/i, '');
      try {
        const raw = fs.readFileSync(path.join(NOTES_ROOT, entry.name), 'utf8');
        const { data, content } = matter(raw);
        // 跳过草稿文章
        if (parseOptionalBoolean(data.draft) === true) return null;

        const kind = resolveKind(slug, data);
        if (kind !== currentKind) return null;

        const title =
          (typeof data.title === 'string' && data.title.trim()) ||
          extractFirstHeading(content) ||
          slug;

        return {
          slug,
          fileName: entry.name,
          title,
          order: parseOrder(data.order),
          legacyRank: LEGACY_TEACHING_INDEX.has(slug) ? LEGACY_TEACHING_INDEX.get(slug) : 9999,
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        a.order - b.order ||
        a.legacyRank - b.legacyRank ||
        a.fileName.localeCompare(b.fileName, 'zh-CN', { numeric: true })
    );

  const index = sameKindDocs.findIndex((doc) => doc.slug === currentSlug);
  if (index < 0) return { previous: null, next: null };

  const previousDoc = sameKindDocs[index - 1];
  const nextDoc = sameKindDocs[index + 1];

  return {
    previous: previousDoc ? { slug: previousDoc.slug, title: previousDoc.title } : null,
    next: nextDoc ? { slug: nextDoc.slug, title: nextDoc.title } : null,
  };
}

// ==================== 笔记详情页主组件（服务端渲染） ====================
export default async function NotePage({ params }) {
  const { slug } = await params;

  // 先解码 URL，兼容中文文件名，并用 path.basename 防止路径穿越攻击
  const currentSlug = path.basename(decodeURIComponent(slug).trim());

  // 1. 读取并解析对应的 Markdown 文件
  let data;
  let content;
  try {
    const filePath = path.join(NOTES_ROOT, `${currentSlug}.md`);
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    ({ data, content } = matter(fileContent));
  } catch {
    return (
      <div className="relative min-h-screen bg-[#030305] flex items-center justify-center text-white font-sans">
        <div className="relative z-10 text-center bg-black/40 backdrop-blur-xl border border-white/10 p-12 rounded-3xl">
          <h1 className="text-2xl font-bold mb-4">找不到这篇笔记 😢</h1>
          <Link className="px-6 py-2 bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded-full transition-colors hover:bg-cyan-500/40" href="/">
            返回主页
          </Link>
        </div>
      </div>
    );
  }

  // 2. 整理文章元数据、目录与上下篇导航
  const displayDate = data.date
    ? data.date instanceof Date
      ? data.date.toLocaleDateString('zh-CN')
      : String(data.date)
    : '未知日期';

  const currentKind = resolveKind(currentSlug, data);
  const headings = extractHeadings(content);
  const { previous: previousArticle, next: nextArticle } = getArticleNeighbors(currentSlug, currentKind);
  const navUnit = currentKind === '讲义' ? '讲' : '篇';
  const isWideLayout = currentSlug === 'jing-dian-gan-ying';

  // 3. 匹配交互仿真（优先 React 组件映射表，其次支持 Frontmatter 内嵌 HTML 动画路径）
  const SimulatorComponent =
    SIMULATOR_MAP[currentSlug] || SIMULATOR_MAP[currentSlug.toLowerCase()] || null;
  const externalSimulationSrc =
    typeof data.simulation === 'string' && data.simulation.trim().startsWith('/')
      ? encodeURI(data.simulation.trim())
      : null;
  const hasSimulation = Boolean(SimulatorComponent || externalSimulationSrc);

  // 4. 按渲染顺序将正文 h2/h3 标题与上方目录锚点 ID 精准对齐
  let headingCursor = 0;
  const renderedHeadingCounts = new Map();
  const resolveHeadingId = (level, children) => {
    const candidate = headings[headingCursor];
    if (candidate && candidate.level === level) {
      headingCursor += 1;
      return candidate.id;
    }
    return makeHeadingId(getTextFromChildren(children), renderedHeadingCounts);
  };

  // 自定义 Markdown 元素渲染（剔除 node 防止透传至原生 DOM 报警告）
  const markdownComponents = {
    h2: ({ node: _node, children, ...props }) => (
      <h2 {...props} id={resolveHeadingId(2, children)} className="scroll-mt-24">
        {children}
      </h2>
    ),
    h3: ({ node: _node, children, ...props }) => (
      <h3 {...props} id={resolveHeadingId(3, children)} className="scroll-mt-24">
        {children}
      </h3>
    ),
    img: ({ node: _node, alt, ...props }) => (
      <img {...props} alt={alt || ''} loading="lazy" decoding="async" />
    ),
  };

  const nextLinkClass = [
    'group rounded-2xl border border-white/[0.08] bg-[#081321]/55 p-4 transition hover:-translate-y-0.5 hover:border-cyan-300/25 hover:bg-cyan-400/[0.045] sm:p-5',
    previousArticle ? '' : 'sm:col-start-2',
  ].join(' ');

  return (
    <div className="relative min-h-screen bg-[#030305] text-white font-sans">
      {/* 动态量子星空背景与顶部阅读进度条 */}
      <QuantumBackground/>
      <ReadingProgress/>

      <main
        className={`relative z-10 mx-auto w-full px-4 py-12 md:py-20 ${
          isWideLayout ? 'max-w-[1680px]' : 'max-w-5xl'
        }`}
      >
        {/* 顶部返回导航与全局搜索入口 */}
        <div className="mb-8 flex items-center justify-between gap-3">
          <Link className="inline-flex min-w-0 items-center gap-2 font-mono text-sm text-cyan-500 transition-colors hover:text-cyan-300" href="/">
            &larr; 返回主页
          </Link>
          <GlobalSearchLauncher compact/>
        </div>

        <article className="bg-black/40 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl p-6 md:p-10 lg:p-12">
          <div className="mx-auto w-full max-w-[56rem]">
            {/* 文章主标题与发布日期 */}
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 leading-tight text-left">
              {data.title || extractFirstHeading(content) || '未命名笔记'}
            </h1>

            <p className="text-cyan-300/60 font-mono text-sm mb-10 pb-6 border-b border-white/10">
              发布日期: {displayDate}
            </p>

            {/* 可折叠小节目录；仿真直达链接独立显示，避免被折叠隐藏 */}
            {(headings.length >= 2 || hasSimulation) && (
              <div className="mb-10">
                {headings.length >= 2 && (
                  <details
                    open={headings.length <= 8}
                    className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#081321]/55"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-sm text-cyan-100/90 transition hover:bg-white/[0.025] [&::-webkit-details-marker]:hidden sm:px-5">
                      <span className="flex items-center gap-2.5">
                        <span className="h-4 w-1 rounded-full bg-cyan-400/75 shadow-[0_0_8px_rgba(34,211,238,0.45)]" />
                        本篇目录
                      </span>
                      <span className="flex items-center gap-3 text-xs text-slate-400">
                        {headings.length} 个小节
                        <span className="transition-transform group-open:rotate-180">⌄</span>
                      </span>
                    </summary>
                    <nav
                      aria-label="本篇目录"
                      className="max-h-64 overflow-y-auto border-t border-white/[0.06] px-4 py-3 sm:px-5"
                    >
                      <ol className="space-y-1.5">
                        {headings.map((heading) => (
                          <li
                            key={heading.id}
                            className={heading.level === 3 ? 'ml-4 border-l border-white/[0.08] pl-3' : ''}
                          >
                            <a
                              href={`#${encodeURIComponent(heading.id)}`}
                              className="block rounded-md py-1 text-sm leading-relaxed text-slate-300/75 transition hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
                            >
                              {heading.title}
                            </a>
                          </li>
                        ))}
                      </ol>
                    </nav>
                  </details>
                )}
                {hasSimulation && (
                  <a
                    href="#simulation"
                    className="mt-2 inline-flex rounded-lg border border-cyan-400/20 bg-cyan-500/[0.06] px-3.5 py-2 text-sm font-medium text-cyan-300/90 transition hover:border-cyan-300/40 hover:bg-cyan-500/10 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
                  >
                    交互仿真实验 →
                  </a>
                )}
              </div>
            )}

            {/* Markdown + KaTeX 正文渲染区 */}
            <div
              className="markdown-content text-left text-[#E5E7EB] leading-loose text-lg tracking-wide
              [&>p]:mb-6 [&>p]:indent-8
              [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:text-cyan-50 [&>h2]:mt-12 [&>h2]:mb-6
              [&>h3]:text-xl [&>h3]:font-bold [&>h3]:text-cyan-200 [&>h3]:mt-10 [&>h3]:mb-4
              [&>blockquote]:border-l-4 [&>blockquote]:border-cyan-500 [&>blockquote]:bg-cyan-900/20 [&>blockquote]:p-5 [&>blockquote]:my-8 [&>blockquote]:rounded-r-lg [&>blockquote>p]:indent-0 [&>blockquote>p]:mb-0
              [&>ul]:list-disc [&>ul]:pl-8 [&>ul]:mb-6
              [&>ol]:list-decimal [&>ol]:pl-8 [&>ol]:mb-6"
            >
              <ReactMarkdown
                components={markdownComponents}
                remarkPlugins={[remarkGfm, remarkCjkFriendly, remarkMath]}
                rehypePlugins={[rehypeKatex]}
              >
                {content}
              </ReactMarkdown>
            </div>
          </div>

          {/* 交互仿真实验室闸口：仅在存在对应仿真组件或外链 HTML 时渲染 */}
          {hasSimulation && (
            <div
              id="simulation"
              className={`mt-16 scroll-mt-24 border-t border-white/10 pt-10 pb-10 ${
                isWideLayout ? 'mx-auto w-full max-w-[1540px]' : ''
              }`}
            >
              {SimulatorComponent ? (
                <SimulatorComponent/>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#050b16]">
                  <iframe
                    src={externalSimulationSrc}
                    title={`${data.title || currentSlug} 交互仿真`}
                    className="h-[72vh] min-h-[520px] w-full border-0"
                    loading="lazy"
                  />
                </div>
              )}
            </div>
          )}

          {/* 同栏目上一篇 / 下一篇自动导航 */}
          {(previousArticle || nextArticle) && (
            <nav
              aria-label="文章前后导航"
              className="mx-auto mt-10 grid w-full max-w-[56rem] grid-cols-1 gap-3 border-t border-white/[0.08] pt-8 sm:grid-cols-2 sm:gap-4"
            >
              {previousArticle ? (
                <Link
                  className="group rounded-2xl border border-white/[0.08] bg-[#081321]/55 p-4 transition hover:-translate-y-0.5 hover:border-cyan-300/25 hover:bg-cyan-400/[0.045] sm:p-5"
                  href={`/notes/${encodeURIComponent(previousArticle.slug)}`}
                >
                  <span className="block text-[11px] font-mono tracking-wider text-slate-500">
                    ← 上一{navUnit}
                  </span>
                  <span className="mt-2 block break-words text-sm font-medium text-slate-200 transition group-hover:text-cyan-100">
                    {previousArticle.title}
                  </span>
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextArticle && (
                <Link
                  className={nextLinkClass}
                  href={`/notes/${encodeURIComponent(nextArticle.slug)}`}
                >
                  <span className="block text-[11px] font-mono tracking-wider text-slate-500 sm:text-right">
                    下一{navUnit} →
                  </span>
                  <span className="mt-2 block break-words text-sm font-medium text-slate-200 transition group-hover:text-cyan-100 sm:text-right">
                    {nextArticle.title}
                  </span>
                </Link>
              )}
            </nav>
          )}
        </article>
      </main>
    </div>
  );
}
