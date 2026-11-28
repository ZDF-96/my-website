"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, BookOpen, FileText, LoaderCircle, Orbit, Presentation, Search, X } from 'lucide-react';

type SearchKind = '讲义' | '仿真' | '随笔' | '笔记' | '课件' | '书库';

interface SearchDocument {
  id: string;
  title: string;
  kind: SearchKind;
  category: string;
  href: string;
  excerpt: string;
  searchText: string;
  external?: boolean;
}

interface ResourceItem {
  title: string;
  category: string;
  link: string;
}

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

const FILTERS: Array<'全部' | SearchKind> = ['全部', '讲义', '仿真', '课件', '书库', '随笔', '笔记'];

const KIND_STYLE: Record<SearchKind, string> = {
  讲义: 'border-cyan-300/20 bg-cyan-400/10 text-cyan-200',
  仿真: 'border-blue-300/20 bg-blue-400/10 text-blue-200',
  随笔: 'border-violet-300/20 bg-violet-400/10 text-violet-200',
  笔记: 'border-slate-300/15 bg-slate-400/10 text-slate-200',
  课件: 'border-amber-300/20 bg-amber-400/10 text-amber-200',
  书库: 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200',
};

function toResourceDocuments(items: ResourceItem[], kind: '仿真' | '课件' | '书库'): SearchDocument[] {
  return items.map((item, index) => ({
    id: `${kind}:${item.link}:${index}`,
    title: item.title,
    kind,
    category: item.category || '未分类',
    href: encodeURI(item.link),
    excerpt: kind === '仿真' ? 'HTML 交互仿真' : kind === '课件' ? '教学课件与资料' : '典藏阅读资料',
    searchText: `${item.title} ${item.category || ''} ${item.link}`,
    external: true,
  }));
}

async function readEndpoint<T>(url: string, transform: (items: T[]) => SearchDocument[]): Promise<SearchDocument[]> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error(`${url} returned invalid data`);
  return transform(payload as T[]);
}

function normalize(value: string): string {
  return value.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}

function getDocumentIcon(kind: SearchKind) {
  if (kind === '仿真') return Orbit;
  if (kind === '课件') return Presentation;
  if (kind === '书库') return BookOpen;
  return FileText;
}

export default function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [documents, setDocuments] = useState<SearchDocument[]>([]);
  const [query, setQuery] = useState('');
  const [activeKind, setActiveKind] = useState<'全部' | SearchKind>('全部');
  const [activeCategory, setActiveCategory] = useState('全部分类');
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [unavailableSources, setUnavailableSources] = useState<string[]>([]);

  useEffect(() => {
    if (!open || hasLoaded) return;

    let cancelled = false;
    setLoading(true);
    setDocuments([]);
    setUnavailableSources([]);

    const sources = [
      {
        label: '讲义与笔记',
        load: () => readEndpoint<SearchDocument>('/api/search/catalog', (items) => items),
      },
      {
        label: 'HTML 仿真',
        load: () => readEndpoint<ResourceItem>('/api/animations', (items) => toResourceDocuments(items, '仿真')),
      },
      {
        label: '教学课件',
        load: () => readEndpoint<ResourceItem>('/api/slides', (items) => toResourceDocuments(items, '课件')),
      },
      {
        label: '典藏书库',
        load: () => readEndpoint<ResourceItem>('/api/books', (items) => toResourceDocuments(items, '书库')),
      },
    ];

    Promise.all(sources.map(async (source) => {
      try {
        const items = await source.load();
        if (!cancelled) setDocuments((current) => [...current, ...items]);
      } catch {
        if (!cancelled) setUnavailableSources((current) => [...current, source.label]);
      }
    })).then(() => {
      if (cancelled) return;
      setHasLoaded(true);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [open, hasLoaded]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const categories = useMemo(() => {
    const visibleKinds = activeKind === '全部'
      ? documents
      : documents.filter((document) => document.kind === activeKind);
    return [...new Set(visibleKinds.map((document) => document.category).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }));
  }, [activeKind, documents]);

  const results = useMemo(() => {
    const queryText = normalize(query);
    const terms = queryText.split(/[\s,，、;；]+/).filter(Boolean);

    return documents
      .filter((document) => activeKind === '全部' || document.kind === activeKind)
      .filter((document) => activeCategory === '全部分类' || document.category === activeCategory)
      .map((document) => {
        const title = normalize(document.title);
        const category = normalize(document.category);
        const searchable = normalize(`${document.title} ${document.category} ${document.excerpt} ${document.searchText}`);
        const matches = terms.every((term) => searchable.includes(term));
        const score = !queryText ? 0
          : title === queryText ? 5
            : title.includes(queryText) ? 4
              : category.includes(queryText) ? 3
                : terms.some((term) => title.includes(term)) ? 2
                  : 1;
        return { document, matches, score };
      })
      .filter((item) => item.matches)
      .sort((a, b) => b.score - a.score || a.document.title.localeCompare(b.document.title, 'zh-CN', { numeric: true }))
      .map((item) => item.document);
  }, [activeCategory, activeKind, documents, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [activeCategory, activeKind, query]);

  useEffect(() => {
    resultRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    if (activeCategory !== '全部分类' && !categories.includes(activeCategory)) {
      setActiveCategory('全部分类');
    }
  }, [activeCategory, categories]);

  function openDocument(document: SearchDocument) {
    onClose();
    if (document.external) {
      window.open(document.href, '_blank', 'noopener,noreferrer');
    } else {
      router.push(document.href);
    }
  }

  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault();
      openDocument(results[activeIndex]);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[#020814]/80 px-3 py-[8vh] backdrop-blur-md sm:px-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-search-title"
            className="w-full max-w-3xl overflow-hidden rounded-3xl border border-cyan-300/15 bg-[#081321]/95 shadow-[0_24px_100px_rgba(0,0,0,0.65),0_0_45px_rgba(8,145,178,0.1)]"
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="border-b border-white/[0.07] p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p id="global-search-title" className="text-base font-semibold text-white sm:text-lg">全站搜索</p>
                  <p className="mt-1 text-xs text-slate-400">按主题、讲义、教材、章节或文件名查找</p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭搜索"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition hover:border-cyan-300/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="relative">
                <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cyan-300/70" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="搜索电容器、必修一、牛顿环……"
                  aria-label="搜索讲义、仿真和资源"
                  className="h-12 w-full rounded-2xl border border-white/10 bg-[#030b16]/85 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/45 focus:ring-4 focus:ring-cyan-400/[0.08] sm:h-14 sm:text-base"
                />
              </div>

              <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="内容类型筛选">
                {FILTERS.map((filter) => {
                  const count = filter === '全部' ? documents.length : documents.filter((document) => document.kind === filter).length;
                  const selected = activeKind === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => {
                        setActiveKind(filter);
                        setActiveCategory('全部分类');
                      }}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition ${selected
                        ? 'border-cyan-300/35 bg-cyan-400/12 text-cyan-100'
                        : 'border-white/[0.07] bg-white/[0.025] text-slate-400 hover:border-white/15 hover:text-slate-200'
                      }`}
                    >
                      {filter}<span className="ml-1.5 text-[10px] opacity-55">{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <span className="shrink-0">教材 / 章节</span>
                <select
                  aria-label="按教材或章节筛选分类"
                  value={activeCategory}
                  onChange={(event) => setActiveCategory(event.target.value)}
                  className="min-w-0 max-w-full rounded-lg border border-white/[0.08] bg-[#0a1727] px-2.5 py-1.5 text-xs text-slate-300 outline-none focus:border-cyan-300/40"
                >
                  <option value="全部分类">全部分类</option>
                  {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
                <span className="ml-auto shrink-0 text-[11px] text-slate-500">Ctrl K / ⌘ K</span>
              </div>
            </div>

            <div className="max-h-[48vh] min-h-36 overflow-y-auto p-2 sm:max-h-[52vh] sm:p-3" role="listbox" aria-label="搜索结果">
              {loading && documents.length === 0 ? (
                <div className="flex min-h-36 items-center justify-center gap-3 text-sm text-slate-400">
                  <LoaderCircle size={18} className="animate-spin text-cyan-300" />
                  正在读取讲义、仿真和资源目录…
                </div>
              ) : !query.trim() ? (
                <div className="flex min-h-36 flex-col items-center justify-center px-5 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.06] text-cyan-200/75">
                    <Search size={19} />
                  </div>
                  <p className="text-sm text-slate-300">输入主题或关键词开始搜索</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">支持讲义正文、仿真目录、课件与典藏书库</p>
                </div>
              ) : results.length === 0 ? (
                <div className="flex min-h-36 flex-col items-center justify-center px-5 text-center">
                  <p className="text-sm text-slate-300">没有找到匹配内容</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">试试缩短关键词，或切换内容类型和章节分类。</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {results.slice(0, 80).map((document, index) => {
                    const Icon = getDocumentIcon(document.kind);
                    return (
                      <button
                        key={document.id}
                        ref={(element) => { resultRefs.current[index] = element; }}
                        type="button"
                        role="option"
                        aria-selected={activeIndex === index}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => openDocument(document)}
                        className={`group flex w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left transition sm:gap-4 sm:px-4 ${activeIndex === index
                          ? 'border-cyan-300/20 bg-cyan-400/[0.075]'
                          : 'border-transparent hover:border-white/[0.08] hover:bg-white/[0.035]'
                        }`}
                      >
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-slate-300 group-hover:text-cyan-200">
                          <Icon size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="break-words text-sm font-medium text-slate-100 group-hover:text-white">{document.title}</span>
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] ${KIND_STYLE[document.kind]}`}>{document.kind}</span>
                          </span>
                          <span className="mt-1 block break-words text-[11px] text-cyan-100/55">{document.category}</span>
                          {document.excerpt && (
                            <span className="mt-1.5 line-clamp-2 block break-words text-xs leading-relaxed text-slate-400">{document.excerpt}</span>
                          )}
                        </span>
                        <ArrowUpRight size={15} className="mt-1 shrink-0 text-slate-600 transition group-hover:text-cyan-200" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] px-4 py-3 text-[11px] text-slate-500 sm:px-6">
              <span aria-live="polite">
                {loading && documents.length > 0 ? '正在更新资源目录…' : query.trim() ? `${results.length} 条匹配结果` : `${documents.length} 项可搜索内容`}
              </span>
              <span className="hidden sm:inline">↑ ↓ 选择 · Enter 打开 · Esc 关闭</span>
              {unavailableSources.length > 0 && (
                <span className="w-full text-amber-200/65">部分目录暂不可用：{unavailableSources.join('、')}；其他内容仍可搜索。</span>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
