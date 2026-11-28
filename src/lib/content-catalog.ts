import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

export type MarkdownKind = '讲义' | '随笔' | '笔记';

export interface CatalogDocument {
  id: string;
  slug: string;
  title: string;
  kind: MarkdownKind;
  category: string;
  date: string;
  order: number;
  href: string;
  excerpt: string;
  searchText: string;
  external: false;
}

const NOTES_DIR = path.join(process.cwd(), 'ke-jian-notes');
const VALID_KINDS = new Set<MarkdownKind>(['讲义', '随笔', '笔记']);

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
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[>*_~#|\\]/g, ' ')
    .replace(/&emsp;|&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstHeading(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : '';
}

export function getMarkdownCatalog(): CatalogDocument[] {
  if (!fs.existsSync(NOTES_DIR)) return [];

  const files = fs
    .readdirSync(NOTES_DIR)
    .filter((file) => file.endsWith('.md') && !file.startsWith('.'));

  const documents: CatalogDocument[] = files.map((file) => {
    const slug = file.replace(/\.md$/i, '');
    const filePath = path.join(NOTES_DIR, file);
    const raw = fs.readFileSync(filePath, 'utf-8');
    const { data, content } = matter(raw);

    const rawKind = typeof data.kind === 'string' ? data.kind.trim() : '';
    const kind: MarkdownKind = VALID_KINDS.has(rawKind as MarkdownKind)
      ? (rawKind as MarkdownKind)
      : '讲义';

    const title =
      (typeof data.title === 'string' && data.title.trim()) ||
      extractFirstHeading(content) ||
      slug.replace(/-/g, ' ');

    const category =
      (typeof data.category === 'string' && data.category.trim()) ||
      (typeof data.tag === 'string' && data.tag.trim()) ||
      '未分类';

    const plainText = toPlainText(content);
    const excerpt =
      (typeof data.excerpt === 'string' && data.excerpt.trim()) ||
      (typeof data.desc === 'string' && data.desc.trim()) ||
      plainText.slice(0, 100);

    const order = typeof data.order === 'number' ? data.order : 9999;
    const date = formatDate(data.date);

    return {
      id: `${kind}:${slug}`,
      slug,
      title,
      kind,
      category,
      date,
      order,
      href: `/notes/${encodeURIComponent(slug)}`,
      excerpt,
      // 保留前 5000 字纯文本用于正文关键词检索，避免接口体积膨胀
      searchText: `${title} ${category} ${slug} ${plainText.slice(0, 5000)}`,
      external: false,
    };
  });

  return documents.sort(
    (a, b) =>
      a.order - b.order ||
      b.date.localeCompare(a.date) ||
      a.title.localeCompare(b.title, 'zh-CN', { numeric: true })
  );
}