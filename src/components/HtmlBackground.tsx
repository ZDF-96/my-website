"use client"; // 声明这是一个客户端组件

export default function HtmlBackground() {
  return (
    <div aria-hidden="true" className="site-ambient fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      <iframe
        src="/beijing.html"
        className="site-ambient-frame absolute inset-0 h-full w-full border-none"
        title="dynamic-beijing-background"
      />
      <div className="site-ambient-scrim absolute inset-0" />
      <div className="site-ambient-glow absolute inset-0" />
    </div>
  );
}
