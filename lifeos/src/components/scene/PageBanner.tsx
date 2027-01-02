import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { sectionAt } from '../layout/navConfig';
import { LANDMARKS } from './Landmarks';
import './banner.css';

/* A strip of the same country as the home page, in the colours of the section.
   Drawn at 1300 x 230 and cut to size, the bottom edge staying in view. */
const W = 1300;
const H = 230;

type Ground = (x: number) => number;
const GROUNDS: Ground[] = [
  (x) => 156 + 9 * Math.sin(x / 150 + 0.4) + 4 * Math.sin(x / 57),
  (x) => 171 + 9 * Math.sin(x / 190 + 2.4) + 3 * Math.sin(x / 63 + 1),
  (x) => 192 + 7 * Math.sin(x / 170 + 4.4) + 3 * Math.sin(x / 70),
  (x) => 213 + 4 * Math.sin(x / 210 + 1.2),
];
const HILLS = GROUNDS.map((ground) => {
  let d = `M-20 ${H}`;
  for (let x = -20; x <= W + 20; x += 20) d += `L${x} ${ground(x).toFixed(1)}`;
  return `${d}L${W + 20} ${H}Z`;
});

/** x, which hill, shape, colour 1 to 3, height. */
const TREES: [number, number, 'pine' | 'round' | 'tall', 1 | 2 | 3, number][] = [
  [38, 1, 'pine', 1, 26], [92, 2, 'round', 3, 20], [150, 1, 'tall', 2, 26], [205, 2, 'pine', 2, 30], [262, 1, 'round', 1, 17], [330, 2, 'tall', 1, 22],
  [384, 1, 'pine', 3, 24], [452, 2, 'round', 2, 22], [506, 1, 'tall', 1, 29], [566, 2, 'pine', 1, 22], [612, 1, 'round', 3, 18], [668, 2, 'tall', 2, 28],
  [716, 1, 'pine', 1, 22], [768, 2, 'round', 1, 20], [818, 2, 'pine', 3, 23], [1068, 2, 'round', 1, 18], [1112, 1, 'tall', 2, 27], [1160, 2, 'pine', 2, 29], [1212, 1, 'round', 1, 19], [1262, 2, 'pine', 1, 31],
];

function Tree({ x, hill, shape, color, h }: { x: number; hill: number; shape: string; color: number; h: number }) {
  const y = GROUNDS[hill](x) + 3;
  return (
    <g>
      <rect className="banner-trunk" x={x - 1.2} y={y - h * 0.4} width={2.4} height={h * 0.4} />
      {shape === 'pine' ? (
        <path className={`banner-tree-${color}`} d={`M${x} ${y - h}L${x + h * 0.32} ${y - h * 0.2}H${x - h * 0.32}Z`} />
      ) : (
        <ellipse className={`banner-tree-${color}`} cx={x} cy={y - h * 0.64} rx={shape === 'tall' ? h * 0.22 : h * 0.36} ry={h * 0.36} />
      )}
    </g>
  );
}

const PLACE_X = 940;
const PLACE_HILL = 2;

const Scene = memo(function Scene({ path, night }: { path: string; night: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  // Nothing drifts while it is scrolled out of view.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== 'function') return;
    const seen = new IntersectionObserver(([entry]) => el.toggleAttribute('data-paused', !entry.isIntersecting));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  return (
    <div ref={ref} className="banner-scene" data-night={night || undefined} aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        {night && Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 197) % W} cy={8 + ((i * 53) % 104)} r={0.7 + (i % 3) * 0.4} fill="#fff" opacity={0.75} />)}
        <g className="banner-light" transform="translate(655 132)">
          <circle className="banner-glow" r={58} />
          <circle className="banner-sun" r={25} />
          {night && <g fill="#d8d3bd"><circle cx={-8} cy={-6} r={5} /><circle cx={8} cy={5} r={6.5} /><circle cx={7} cy={-12} r={3} /></g>}
        </g>
        {[[410, 48, 0.9, 110], [700, 36, 0.7, 130], [820, 56, 0.85, 120]].map(([x, y, scale, seconds], i) => (
          <g key={i} className="banner-cloud" style={{ '--from': `${x}px`, animationDuration: `${seconds}s` } as CSSProperties}>
            <path transform={`translate(0 ${y}) scale(${scale})`} d="M14 22C4 22 2 16 6 12C8 8 13 8 15 9C16 2 24 -2 31 1C36 -4 48 -4 52 3C60 0 68 4 68 11C77 9 84 12 84 17C84 21 80 22 76 22Z" />
          </g>
        ))}
        <path className="banner-hill-1" d={HILLS[0]} />
        <path className="banner-hill-2" d={HILLS[1]} />
        {TREES.filter((t) => t[1] === 1).map(([x, hill, shape, color, h]) => <Tree key={x} {...{ x, hill, shape, color, h }} />)}
        <path className="banner-hill-3" d={HILLS[2]} />
        <g transform={`translate(${PLACE_X} ${GROUNDS[PLACE_HILL](PLACE_X) + 5})`}>{LANDMARKS[path]}</g>
        {TREES.filter((t) => t[1] === 2).map(([x, hill, shape, color, h]) => <Tree key={x} {...{ x, hill, shape, color, h }} />)}
        <path className="banner-hill-4" d={HILLS[3]} />
      </svg>
    </div>
  );
});

/** The top of every page but home: its name, one line about it, and what you can do. */
export default function PageBanner({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  const section = sectionAt(useLocation().pathname);
  const hour = new Date().getHours();
  return (
    <header className="banner" data-tone={section?.tone ?? 'brand'}>
      <Scene path={section?.path ?? 'lost'} night={hour < 6 || hour >= 20} />
      <div className="min-w-0">
        <h1 className="banner-title">{title}</h1>
        {subtitle && <div className="banner-subtitle">{subtitle}</div>}
      </div>
      {children && <div className="banner-actions">{children}</div>}
    </header>
  );
}
