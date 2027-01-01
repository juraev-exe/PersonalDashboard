import type { CSSProperties } from 'react';

/**
 * Text whose digits roll to their new value. The real text stays in the page, unseen,
 * for screen readers, copying and searching. The digits on top are drawn by the
 * stylesheet, which is also why they keep the exact width of the font.
 */
export default function Rolling({ text, className = '' }: { text: string; className?: string }) {
  const chars = [...text];
  return (
    <span className="roll">
      <span className={`roll-text ${className}`}>{text}</span>
      <span className={`roll-show ${className}`} aria-hidden="true">
        {chars.map((c, i) => (
          // Counted from the right, so the ones stay the ones when a number gets longer.
          <span key={chars.length - i} data-c={c} {...(/\d/.test(c) && { className: 'is-digit', style: { '--digit': c } as CSSProperties })} />
        ))}
      </span>
    </span>
  );
}
