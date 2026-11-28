"use client";

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export default function ReadingProgress() {
  const [progress, setProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    let frame = 0;

    const updateProgress = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
        const nextProgress = scrollableHeight > 0
          ? Math.min(100, Math.max(0, (window.scrollY / scrollableHeight) * 100))
          : 0;

        setProgress(Math.round(nextProgress));
        setShowBackToTop(window.scrollY > 480);
      });
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  return (
    <>
      <div
        role="progressbar"
        aria-label="页面阅读进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] bg-white/[0.04]"
      >
        <div
          className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-400 shadow-[0_0_10px_rgba(34,211,238,0.65)] transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {showBackToTop && (
        <button
          type="button"
          aria-label="回到页面顶部"
          title="回到顶部"
          onClick={() => window.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          })}
          className="fixed bottom-24 right-5 z-[60] flex h-11 w-11 items-center justify-center rounded-full border border-cyan-300/20 bg-[#081321]/90 text-cyan-100 shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-cyan-200/45 hover:bg-cyan-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
        >
          <ArrowUp size={17} />
        </button>
      )}
    </>
  );
}
