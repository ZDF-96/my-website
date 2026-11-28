import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

export const dynamic = 'force-dynamic';

type BaseKind = '讲义' | '随笔' | '笔记';
type CatalogKind = BaseKind | '仿真';

interface CatalogItem {
  id: string;
  slug: string;
  title: string;
  kind: CatalogKind;
  category: string;
  date: string;
  order: number;
  href: string;
  excerpt: string;
  searchText: string;
}

/**
 * 老文章兜底名单（兼容尚未写 Frontmatter 的历史 Markdown 文件）
 * 以后新增文章只需在 .md 顶部写 Frontmatter，无需再维护下面三个名单
 */
const LEGACY_TEACHING_SLUGS = new Set([
  'an-pei-li-bu-zuo-gong', 'ce-dian-zu', 'dai-dian-li-zi-fang-zhen', 'dai-wei-nan-dingli',
  'dan-feng-yan-she', 'dian-ci-gan-ying', 'gan-sheng-e', 'guang-de-pian-zhen', 'guang-de-yan-she',
  'guang-dian-men-ce-su-du', 'ji-er-huo-fu-ding-lv', 'jian-xie-yun-dong', 'jie-zhi',
  'jing-dian-gan-ying', 'ke-ni-xi', 'maxwell-equation', 'niudunhuan', 'pei-su-fa',
  'quan-xi-cheng-xiang', 'r-l', 'r-l-c', 'tian-ti-yun-dong', 'xiang-xin-a',
  'xie-jiao-fen-jie', 'zhi-dai-fa-ce-a', 'zhi-xin-fa', 'zi-gan-hu-gan',
]);

const LEGACY_ESSAY_SLUGS = new Set(['interference-of-light', 'sui-bi1']);

const LEGACY_SIMULATION_SLUGS = new Set([
  'interference-of-light', 'niudunhuan', 'dai-wei-nan-dingli', 'jian-xie-yun-dong',
  'guang-de-yan-she', 'guang-de-pian-zhen', 'maxwell-equation', 'sui-bi1', 'ce-dian-zu',
  'jie-zhi', 'bao-shou-li', 'xiang-xin-a', 'tian-ti-yun-dong', 'pei-su-fa', 'dan-feng-yan-she',
  'dai-dian-li-zi-fang-zhen', 'guang-dian-men-ce-su-du', 'zhi-dai-fa-ce-a', 'dian-ci-gan-ying',
  'an-pei-li-bu-zuo-gong', 'zi-gan-hu-gan', 'gan-sheng-e', 'r-l', 'r-l-c', 'xie-jiao-fen-jie',
  'zhi-xin-fa', 'jing-dian-gan-ying', 'quan-xi-cheng-xiang', 'ji-er-huo-fu-ding-lv', 'ke-ni-xi',
]);

function parseFrontmatterKind(value: unknown): BaseKind | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === '讲义' || normalized === 'teaching' || normalized === 'course') return '讲义';
  if (normalized === '随笔' || normalized === 'essay') return '随笔';
  if (normalized === '笔记' || normalized === 'note' || normalized === 'notes') return '笔记';
  return null;
}

function parseOptionalBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', 'yes', '1', '是'].includes(normalized)) return true;
    if (['false', 'no', '0', '否'].includes(normalized)) return false;
  }
  return null;
}

function parseOrder(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return 9999;
}

function formatDate(value: unknown): string {
  if (!value) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).trim();
}

function toPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/[>*_`~|$\\]/g, ' ')
    .replace(/&emsp;|&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstHeading(markdown: string): string {
  const match = markdown.match(/^\s*#\s+(.+)$/m);
  return match ? match[1].trim() : '';
}

function makeTitleFromSlug(slug: string): string {
  return slug.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function getDefaultCategory(kind: BaseKind): string {
  if (kind === '讲义') return '高中物理 / 教学讲义';
  if (kind === '随笔') return '随笔';
  return '科研与研读';
}

export async function GET() {
  try {
    const notesRoot = path.join(process.cwd(), 'ke-jian-notes');
    const files = fs.existsSync(notesRoot)
      ? fs
          .readdirSync(notesRoot, { withFileTypes: true })
          .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
      : [];

    const parsedDocs = files
      .map((file) => {
        const slug = file.name.replace(/\.md$/i, '');
        const raw = fs.readFileSync(path.join(notesRoot, file.name), 'utf8');
        const { data, content } = matter(raw);

        // 支持 draft: true 隐藏草稿
        if (parseOptionalBoolean(data.draft) === true) return null;

        const kind: BaseKind =
          parseFrontmatterKind(data.kind ?? data.type) ??
          (LEGACY_TEACHING_SLUGS.has(slug)
            ? '讲义'
            : LEGACY_ESSAY_SLUGS.has(slug)
              ? '随笔'
              : '笔记');

        const title =
          (typeof data.title === 'string' && data.title.trim()) ||
          extractFirstHeading(content) ||
          makeTitleFromSlug(slug);

        const category =
          (typeof data.category === 'string' && data.category.trim()) ||
          (typeof data.tag === 'string' && data.tag.trim()) ||
          getDefaultCategory(kind);

        const date = formatDate(data.date);
        const order = parseOrder(data.order);
        const plainText = toPlainText(content);

        const excerpt =
          (typeof data.excerpt === 'string' && data.excerpt.trim()) ||
          (typeof data.desc === 'string' && data.desc.trim()) ||
          plainText.slice(0, 180);

        const simulationFlag = parseOptionalBoolean(data.simulation ?? data.hasSimulation);
        const hasSimulation = simulationFlag ?? LEGACY_SIMULATION_SLUGS.has(slug);

        return {
          fileName: file.name,
          slug,
          title,
          kind,
          category,
          date,
          order,
          excerpt,
          plainText,
          hasSimulation,
        };
      })
      .filter((doc): doc is NonNullable<typeof doc> => doc !== null)
      .sort(
        (a, b) =>
          a.order - b.order ||
          a.fileName.localeCompare(b.fileName, 'zh-CN', { numeric: true })
      );

    const items: CatalogItem[] = [];

    for (const doc of parsedDocs) {
      const href = `/notes/${encodeURIComponent(doc.slug)}`;
      const searchText = `${doc.title} ${doc.slug} ${doc.date} ${doc.category} ${doc.excerpt} ${doc.plainText}`;

      items.push({
        id: `note:${doc.slug}`,
        slug: doc.slug,
        title: doc.title,
        kind: doc.kind,
        category: doc.category,
        date: doc.date,
        order: doc.order,
        href,
        excerpt: doc.excerpt,
        searchText,
      });

      if (doc.hasSimulation) {
        items.push({
          id: `simulation:${doc.slug}`,
          slug: doc.slug,
          title: `${doc.title} · 交互仿真`,
          kind: '仿真',
          category: '高中物理 / 交互仿真',
          date: doc.date,
          order: doc.order,
          href: `${href}#simulation`,
          excerpt: `打开“${doc.title}”讲义中的交互仿真。`,
          searchText: `${doc.title} ${doc.slug} 交互仿真 动画 模拟 实验 ${doc.plainText}`,
        });
      }
    }

    return NextResponse.json(items);
  } catch (error) {
    console.error('构建站内搜索索引失败:', error);
    return NextResponse.json({ error: '暂时无法读取站内内容索引' }, { status: 500 });
  }
}