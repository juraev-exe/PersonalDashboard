import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { DayPart, SkyWeather } from '../../services/sky';
import './scene.css';

/* Everything is drawn in one 1440 x 640 space, so a tree stands where its hill
   is at any screen size. Colours come from scene.css and change with the time of day. */
const W = 1440;
const H = 640;

type Ground = (x: number) => number;

const far: Ground = (x) => 430 + 20 * Math.sin(x / 190 + 0.6) + 9 * Math.sin(x / 71);
const middle: Ground = (x) => 468 + 24 * Math.sin(x / 240 + 2.2) + 8 * Math.sin(x / 90 + 1);
const near: Ground = (x) => 512 + 22 * Math.sin(x / 270 + 4.1) + 6 * Math.sin(x / 82);

function hill(ground: Ground): string {
  let d = `M-40 ${H}`;
  for (let x = -40; x <= W + 40; x += 20) d += `L${x} ${ground(x).toFixed(1)}`;
  return `${d}L${W + 40} ${H}Z`;
}
const FAR = hill(far);
const MIDDLE = hill(middle);
const NEAR = hill(near);

/** Peak x, peak y, half width. */
const MOUNTAINS: [number, number, number][] = [
  [60, 330, 190], [250, 262, 230], [470, 312, 200], [660, 236, 260], [900, 300, 220], [1090, 250, 240], [1300, 292, 230], [1450, 330, 180],
];
const BASE = 480;

function Mountain({ x, y, w }: { x: number; y: number; w: number }) {
  const slope = (BASE - y) / w;
  const cap = 46 + (w % 40) / 2;
  const at = (drop: number, side: -1 | 1) => `${x + (side * drop) / slope} ${y + drop}`;
  return (
    <>
      <path className="scene-mountain" d={`M${x} ${y}L${x + w} ${BASE}H${x - w}Z`} />
      <path className="scene-mountain-shade" d={`M${x} ${y}L${x + w} ${BASE}H${x + w * 0.16}L${x - w * 0.06} ${y + 92}L${x + w * 0.08} ${y + 48}Z`} />
      <path
        className="scene-snowcap"
        d={`M${x} ${y}L${at(cap, 1)}L${x + 14} ${y + cap - 14}L${x + 4} ${y + cap + 8}L${x - 12} ${y + cap - 12}L${at(cap + 6, -1)}Z`}
      />
    </>
  );
}

/** One of the four tree colours in scene.css. */
const paint = (n: number) => ({ '--tree': `var(--tree-${(n % 4) + 1})` }) as CSSProperties;

function Poplar({ x, ground, h, tint }: { x: number; ground: Ground; h: number; tint: number }) {
  const y = ground(x) + 4;
  return (
    <g className="scene-sway" style={{ ...paint(tint), animationDelay: `${-(x % 7)}s` }}>
      <rect className="scene-trunk" x={x - 1.6} y={y - h * 0.3} width={3.2} height={h * 0.3} />
      <path className="scene-tree" d={`M${x} ${y - h}C${x + h * 0.17} ${y - h * 0.66} ${x + h * 0.15} ${y - h * 0.2} ${x} ${y - h * 0.12}C${x - h * 0.15} ${y - h * 0.2} ${x - h * 0.17} ${y - h * 0.66} ${x} ${y - h}Z`} />
      <path className="scene-tree-light" d={`M${x} ${y - h}C${x - h * 0.17} ${y - h * 0.66} ${x - h * 0.15} ${y - h * 0.2} ${x} ${y - h * 0.12}C${x - h * 0.05} ${y - h * 0.4} ${x - h * 0.05} ${y - h * 0.7} ${x} ${y - h}Z`} />
    </g>
  );
}

function RoundTree({ x, ground, h, tint }: { x: number; ground: Ground; h: number; tint: number }) {
  const y = ground(x) + 4;
  const r = h * 0.36;
  return (
    <g className="scene-sway" style={{ ...paint(tint), animationDelay: `${-(x % 7)}s` }}>
      <rect className="scene-trunk" x={x - 2} y={y - h * 0.42} width={4} height={h * 0.42} />
      <ellipse className="scene-tree" cx={x} cy={y - h + r} rx={r * 0.92} ry={r * 1.12} />
      <ellipse className="scene-tree-light" cx={x - r * 0.26} cy={y - h + r * 0.82} rx={r * 0.46} ry={r * 0.66} />
    </g>
  );
}

function Pine({ x, ground, h, tint }: { x: number; ground: Ground; h: number; tint: number }) {
  const y = ground(x) + 5;
  const tier = (top: number, bottom: number, half: number) => `M${x} ${y - h * top}L${x + h * half} ${y - h * bottom}H${x - h * half}Z`;
  return (
    <g style={paint(tint)}>
      <rect className="scene-trunk" x={x - 1.8} y={y - h * 0.16} width={3.6} height={h * 0.16} />
      <path className="scene-tree" d={tier(0.62, 0.12, 0.27) + tier(0.82, 0.36, 0.21) + tier(1, 0.6, 0.14)} />
    </g>
  );
}

const PINES: [number, Ground, number][] = [
  [34, middle, 54], [72, middle, 70], [104, middle, 48], [356, middle, 46], [382, middle, 60], [980, middle, 52], [1010, middle, 66], [1038, middle, 46],
  [1290, middle, 58], [1322, middle, 74], [1356, middle, 52], [1398, middle, 64],
];
/** Where it stands, how tall it is and which colour it has. */
const POPLARS: [number, number, number][] = [[640, 122, 0], [668, 104, 3], [896, 112, 3], [1180, 96, 2], [1204, 116, 3], [300, 92, 3], [326, 112, 2]];
const ROUND: [number, number, number][] = [[170, 70, 0], [206, 88, 1], [244, 66, 3], [520, 62, 1], [692, 68, 1], [882, 62, 0], [926, 76, 0], [1150, 72, 1], [1236, 84, 0], [1270, 64, 1]];

const MOSQUE_X = 790;
/** The rise the mosque and the flower stand on, high enough to clear the box at the foot of the page. */
const CREST = 446;
const RISE = `M440 ${H}V560C510 520 530 ${CREST} 610 ${CREST}H840C920 ${CREST} 940 520 1010 560V${H}Z`;
const MOSQUE_Y = CREST;

function Minaret({ x, h }: { x: number; h: number }) {
  return (
    <>
      <rect className="scene-wall" x={x - 5} y={-h} width={10} height={h} />
      <rect className="scene-roof" x={x - 8} y={-h * 0.72} width={16} height={5} rx={2} />
      <path className="scene-roof" d={`M${x - 7} ${-h}Q${x - 7} ${-h - 12} ${x} ${-h - 24}Q${x + 7} ${-h - 12} ${x + 7} ${-h}Z`} />
      <rect className="scene-window" x={-2 + x} y={-h * 0.9} width={4} height={9} rx={2} />
    </>
  );
}

function Mosque() {
  return (
    <g transform={`translate(${MOSQUE_X} ${MOSQUE_Y})`}>
      <Minaret x={-58} h={104} />
      <Minaret x={58} h={104} />
      <rect className="scene-wall" x={-46} y={-40} width={92} height={42} />
      <rect className="scene-wall-shade" x={18} y={-40} width={28} height={42} />
      <path className="scene-roof" d="M-30 -40C-40 -62 -22 -80 0 -92C22 -80 40 -62 30 -40Z" />
      <path className="scene-roof-snow" d="M-18 -74C-12 -82 -6 -87 0 -92C6 -87 12 -82 18 -74C8 -78 -8 -78 -18 -74Z" />
      <path className="scene-finial" d="M0 -92V-104M5 -111A5 5 0 1 0 5 -103" />
      <path className="scene-door" d="M-10 2V-16Q-10 -26 0 -30Q10 -26 10 -16V2Z" />
      <path className="scene-window" d="M-34 -8V-20Q-34 -26 -28 -28Q-22 -26 -22 -20V-8ZM22 -8V-20Q22 -26 28 -28Q34 -26 34 -20V-8Z" />
    </g>
  );
}

const FLOWER_X = 625;
const FLOWER_Y = CREST + 4;

/** From a sprout to three blooms, as `growth` goes from 0 to 1. */
function Flower({ growth }: { growth: number }) {
  const grown = (from: number) => (growth >= from ? '' : ' is-hidden');
  const bloom = (x: number, y: number, r: number, from: number) => (
    <g transform={`translate(${x} ${y})`}>
      <g className={`scene-bloom${grown(from)}`}>
        {[0, 72, 144, 216, 288].map((turn) => <circle key={turn} className="scene-petal" cy={-r} r={r * 0.78} transform={`rotate(${turn})`} />)}
        <circle className="scene-heart" r={r * 0.62} />
      </g>
    </g>
  );
  return (
    <g className="scene-flower" transform={`translate(${FLOWER_X} ${FLOWER_Y})`}>
      <g className="scene-plant" style={{ transform: `scale(${0.6 + growth * 0.5})` }}>
        <path className="scene-stem" d="M0 0C-3 -30 3 -54 0 -92" />
        <path className="scene-leaf" d="M-1 -18Q-22 -18 -28 -36Q-6 -38 -1 -18ZM1 -28Q22 -28 28 -46Q6 -48 1 -28Z" />
        <path className={`scene-leaf${grown(0.25)}`} d="M0 -50Q-20 -50 -26 -66Q-6 -68 0 -50ZM0 -60Q18 -60 24 -76Q4 -78 0 -60Z" />
        {bloom(0, -98, 13, 0.5)}
        {bloom(-27, -70, 8, 0.75)}
        {bloom(26, -80, 8, 1)}
      </g>
    </g>
  );
}

/** A small, fixed shuffle, so the stars stay in place between renders. */
function spread(count: number, seed: number): number[][] {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => [next(), next(), next()]);
}
const STARS = [11, 29, 53].map((seed) => spread(34, seed));
const FIREFLIES = spread(9, 71);

function Layer({ depth = 0, className = '', children }: { depth?: number; className?: string; children: ReactNode }) {
  return (
    <svg
      className={`scene-layer ${className}`}
      style={{ '--depth': depth } as CSSProperties}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
    >
      {children}
    </svg>
  );
}

const CLOUDS = [
  { top: 9, width: 210, seconds: 150, offset: 0.12, opacity: 0.9 },
  { top: 21, width: 140, seconds: 200, offset: 0.55, opacity: 0.75 },
  { top: 5, width: 120, seconds: 240, offset: 0.8, opacity: 0.6 },
  { top: 33, width: 180, seconds: 180, offset: 0.36, opacity: 0.65 },
  { top: 15, width: 260, seconds: 170, offset: 0.68, opacity: 0.8, extra: true },
  { top: 27, width: 230, seconds: 160, offset: 0.02, opacity: 0.8, extra: true },
];

function Bird({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  return (
    <svg className="scene-bird" viewBox="0 0 24 12" style={{ left: x, top: y, width: size }}>
      <path className="scene-wing" style={{ animationDelay: `${delay}s` }} d="M12 7Q8 0 1 3Q7 3.5 12 9Q17 3.5 23 3Q16 0 12 7Z" />
    </svg>
  );
}

function LivingScene({
  part,
  progress = 0.5,
  weather = 'clear',
  growth,
  className = '',
}: {
  part: DayPart;
  /** How far the sun or moon is across the sky, 0 to 1. */
  progress?: number;
  weather?: SkyWeather;
  /** How much of the day is done, 0 to 1. Without it there is no flower. */
  growth?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Layers shift a little with the pointer, and nothing moves while out of view.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const follow = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || el.dataset.paused) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => el.style.setProperty('--px', String(0.5 - e.clientX / window.innerWidth)));
    };
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) window.addEventListener('pointermove', follow, { passive: true });
    const seen =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) delete el.dataset.paused;
            else el.dataset.paused = 'true';
          })
        : null;
    seen?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', follow);
      seen?.disconnect();
    };
  }, []);

  // Rises and sets in the gap between the greeting and the ring, where it can be seen.
  const x = 48 + progress * 14;
  const y = 50 - Math.sin(progress * Math.PI) * 38;

  return (
    <div ref={ref} className={`scene ${className}`} data-part={part} data-weather={weather} aria-hidden="true">
      <div className="scene-sky scene-sky-dawn" />
      <div className="scene-sky scene-sky-day" />
      <div className="scene-sky scene-sky-afternoon" />
      <div className="scene-sky scene-sky-dusk" />
      <div className="scene-sky scene-sky-night" />

      {STARS.map((group, i) => (
        <Layer key={i} className="scene-stars">
          {group.map(([sx, sy, size], n) => (
            <circle key={n} cx={sx * W} cy={sy * 400} r={0.6 + size * 1.2} fill="#fff" />
          ))}
        </Layer>
      ))}
      <div className="scene-shooting-star" />

      <div className="scene-orb" style={{ left: `${x}%`, top: `${y}%` }}>
        <div className="scene-sun">
          <span className="scene-glow" />
          <span className="scene-rays" />
          <span className="scene-disc" />
        </div>
        <svg className="scene-moon" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="30" fill="#f6f1dc" />
          <circle cx="31" cy="33" r="5.5" fill="#dcd5b8" />
          <circle cx="48" cy="46" r="7.5" fill="#dcd5b8" />
          <circle cx="46" cy="25" r="3" fill="#dcd5b8" />
          <circle cx="29" cy="52" r="3.5" fill="#dcd5b8" />
        </svg>
      </div>

      <div className="scene-overcast" />

      <Layer depth={10}>
        {MOUNTAINS.map(([mx, my, w]) => <Mountain key={mx} x={mx} y={my} w={w} />)}
      </Layer>

      {CLOUDS.map((c, i) => (
        <div
          key={i}
          className={`scene-cloud${c.extra ? ' scene-cloud-extra' : ''}`}
          style={{
            top: `${c.top}%`,
            width: c.width,
            animationDuration: `${c.seconds}s`,
            animationDelay: `${-c.offset * c.seconds}s`,
            '--at': c.offset,
            '--cloud-opacity': c.opacity,
          } as CSSProperties}
        >
          <svg viewBox="0 0 200 70">
            <path d="M32 62C12 62 6 50 12 41C17 33 28 32 33 34C34 18 50 8 66 13C76 2 100 0 112 16C128 9 146 18 147 33C164 28 184 34 186 48C187 57 179 62 168 62Z" />
          </svg>
        </div>
      ))}

      <div className="scene-flock">
        <Bird x={0} y={14} size={20} delay={0} />
        <Bird x={26} y={2} size={17} delay={-0.35} />
        <Bird x={46} y={20} size={15} delay={-0.7} />
        <Bird x={-24} y={28} size={14} delay={-0.5} />
      </div>

      <svg className="scene-balloon" viewBox="0 0 60 90">
        <path fill="#f0647e" d="M30 2C13 2 3 15 3 29C3 45 20 55 24 63H36C40 55 57 45 57 29C57 15 47 2 30 2Z" />
        <path fill="#ffc94f" d="M30 2C22 2 16 15 16 29C16 45 25 55 27 63H33C35 55 44 45 44 29C44 15 38 2 30 2Z" />
        <path fill="#ffffff" d="M30 2C27 2 25 15 25 29C25 45 28 55 29 63H31C32 55 35 45 35 29C35 15 33 2 30 2Z" />
        <path stroke="#6b4a33" strokeWidth="1" d="M25 63L26 74M35 63L34 74" />
        <rect fill="#8a5a3b" x="24" y="74" width="12" height="10" rx="2" />
      </svg>

      <Layer depth={18}><path className="scene-hill-far" d={FAR} /></Layer>
      <Layer depth={28}>
        <path className="scene-hill-middle" d={MIDDLE} />
        {PINES.map(([px, ground, h], i) => <Pine key={px} x={px} ground={ground} h={h} tint={i % 3 === 1 ? 2 : 3} />)}
      </Layer>
      <Layer depth={40}>
        {POPLARS.map(([px, h, tint]) => <Poplar key={px} x={px} ground={near} h={h} tint={tint} />)}
        {ROUND.map(([px, h, tint]) => <RoundTree key={px} x={px} ground={near} h={h} tint={tint} />)}
        <path className="scene-hill-near" d={NEAR} />
        <path className="scene-hill-near" d={RISE} />
        <path className="scene-path" d={`M${MOSQUE_X - 10} ${MOSQUE_Y}C${MOSQUE_X - 14} ${MOSQUE_Y + 26} ${MOSQUE_X + 36} ${MOSQUE_Y + 36} ${MOSQUE_X + 16} ${H}H${MOSQUE_X + 54}C${MOSQUE_X + 72} ${MOSQUE_Y + 34} ${MOSQUE_X + 8} ${MOSQUE_Y + 24} ${MOSQUE_X + 10} ${MOSQUE_Y}Z`} />
        <Mosque />
        {growth !== undefined && <Flower growth={growth} />}
      </Layer>

      {FIREFLIES.map(([fx, fy, fs], i) => (
        <span key={i} className="scene-firefly" style={{ left: `${8 + fx * 84}%`, top: `${72 + fy * 18}%`, animationDelay: `${-fs * 9}s` }} />
      ))}

      <div className="scene-fall scene-rain" />
      <div className="scene-fall scene-rain scene-rain-back" />
      <div className="scene-fall scene-snow" />
      <div className="scene-fall scene-snow scene-snow-back" />
    </div>
  );
}

export default memo(LivingScene);
