"use client";

import { useEffect, useState } from 'react';
import { ListTree, ChevronDown } from 'lucide-react';
import type { TocItem } from '@/lib/toc';

interface ArticleTocProps {
  items: TocItem[];
}

export default function ArticleToc({ items }: ArticleTocProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-88px 0px -65% 0px', threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  function jumpTo(id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    setActiveId(id);
    setMobileOpen(false);
    target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  const list = (
    <ul className="space-y-1 text-xs">
      {items.map((item) => {
        const active = activeId === item.id;
        return (
          <li key={item.id} className={item.level === 3 ? 'pl-3' : ''}>
            <button
              type="button"
              onClick={() => jumpTo(item.id)}
              className={`block w-full rounded-lg border-l-2 px-2.5 py-1.5 text-left leading-snug transition ${
                active
                  ? 'border-cyan-300 bg-cyan-400/10 text-cyan-100'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              {item.text}
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* 移动端：文章顶部折叠目录 */}
      <div className="mb-6 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="flex w-full items-center justify-between rounded-2xl border border-cyan-300/15 bg-[#081321]/85 px-4 py-3 text-xs font-medium text-cyan-100 backdrop-blur-xl"
        >
          <span className="flex items-center gap-2">
            <ListTree size={15} className="text-cyan-300" />
            本文阅读目录（{items.length} 节）
          </span>
          <ChevronDown
            size={15}
            className={`text-slate-400 transition-transform ${mobileOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {mobileOpen && (
          <nav
            aria-label="本文阅读目录"
            className="mt-2 max-h-72 overflow-y-auto rounded-2xl border border-white/10 bg-[#081321]/90 p-3 backdrop-blur-xl"
          >
            {list}
          </nav>
        )}
      </div>

      {/* 桌面端：右侧粘性悬浮目录 */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <nav
          aria-label="本文阅读目录"
          className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto rounded-2xl border border-cyan-300/15 bg-[#081321]/80 p-4 backdrop-blur-xl"
        >
          <div className="mb-3 flex items-center gap-2 border-b border-white/[0.07] pb-2.5 text-xs font-semibold tracking-wide text-cyan-200">
            <ListTree size={14} />
            阅读目录
          </div>
          {list}
        </nav>
      </aside>
    </>
  );
}