"use client";

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import GlobalSearch from '@/components/GlobalSearch';

interface GlobalSearchLauncherProps {
  compact?: boolean;
}

export default function GlobalSearchLauncher({ compact = false }: GlobalSearchLauncherProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="全站搜索（Ctrl 或 Command 加 K）"
        className={compact
          ? 'inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-slate-300 transition hover:border-cyan-300/25 hover:bg-cyan-400/[0.06] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70'
          : 'relative shrink-0 px-3 py-1.5 md:px-3.5 md:py-2 text-[11px] md:text-sm transition-all duration-300 flex items-center gap-1.5 rounded-lg text-white/55 hover:text-cyan-100 bg-white/[0.025] md:bg-transparent hover:bg-cyan-400/[0.08] border border-white/[0.06] md:border-transparent hover:border-cyan-300/20'}
      >
        <Search size={13} className="shrink-0" />
        <span className="font-medium tracking-wide whitespace-nowrap">{compact ? '全站搜索' : '搜索'}</span>
        {compact
          ? <kbd className="hidden sm:inline rounded border border-white/10 px-1 py-0.5 text-[9px] font-mono text-white/35">Ctrl K</kbd>
          : <kbd className="hidden xl:inline rounded border border-white/10 px-1 py-0.5 text-[9px] font-mono text-white/35">Ctrl K</kbd>}
      </button>
      <GlobalSearch open={open} onClose={() => setOpen(false)} />
    </>
  );
}
