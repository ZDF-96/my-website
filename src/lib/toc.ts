export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

function cleanHeadingText(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+#*$/, '')
    .trim();
}

export function createHeadingSlugger() {
  const counts = new Map<string, number>();

  return (text: string): string => {
    const base =
      text
        .toLowerCase()
        .replace(/[^\u4e00-\u9fa5a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-') || 'section';

    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };
}

export function extractToc(markdown: string): TocItem[] {
  const slugger = createHeadingSlugger();
  const items: TocItem[] = [];
  let inCodeBlock = false;

  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;

    const level = match[1].length as 2 | 3;
    const text = cleanHeadingText(match[2]);
    if (!text) continue;

    items.push({ id: slugger(text), text, level });
  }

  return items;
}