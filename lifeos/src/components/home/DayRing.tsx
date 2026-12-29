import type { Day } from '../../hooks/useDay';
import { formatMinutes } from '../../services/dayLog';
import { clockOf, DAY_MINUTES, whatsOn } from '../../services/dayPlanner';

const SIZE = 300;
const C = SIZE / 2;
const R = 110;

/** Noon at the top and midnight at the bottom, the way the sun goes. */
const angle = (minute: number) => (minute / DAY_MINUTES) * Math.PI * 2 + Math.PI / 2;
const at = (minute: number, r: number) => [C + Math.cos(angle(minute)) * r, C + Math.sin(angle(minute)) * r];
const point = (minute: number, r: number) => at(minute, r).map((n) => n.toFixed(2)).join(' ');

function arc(start: number, end: number, r: number): string {
  // The round ends stick out, so both sides give up that much and neighbours stay apart.
  const gap = Math.min(16, (end - start) / 2 - 0.5);
  const long = end - start - gap * 2 > DAY_MINUTES / 2;
  return `M${point(start + gap, r)}A${r} ${r} 0 ${long ? 1 : 0} 1 ${point(end - gap, r)}`;
}

/** The whole day as a clock face: what is planned, the prayers, and where it is now. */
export default function DayRing({ day }: { day: Day }) {
  const { blocks, minute, slots } = day;
  const { current, next } = whatsOn(blocks, minute);
  const until = current ? current.end - minute : next ? next.start - minute : 0;
  const [nowX, nowY] = at(minute, R);

  return (
    <div className="day-ring" role="group" aria-label="Your day as a ring">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <circle cx={C} cy={C} r={R} className="day-ring-track" />
        {[0, 6, 12, 18].map((h) => {
          const [x, y] = at(h * 60, 141);
          return (
            <g key={h}>
              <path className="day-ring-tick" d={`M${point(h * 60, 124)}L${point(h * 60, 130)}`} />
              <text x={x} y={y + 4} className="day-ring-hour">{String(h).padStart(2, '0')}</text>
            </g>
          );
        })}
        {blocks.map((b) => (
          <path key={b.item.key} d={arc(b.start, b.end, R)} className={`day-ring-block${b.item.done || b.end <= minute ? ' is-past' : ''}${b === current ? ' is-current' : ''}`} />
        ))}
        {slots.map((s) => {
          const [x, y] = at(s.start.getHours() * 60 + s.start.getMinutes(), R);
          return <circle key={s.prayer} cx={x} cy={y} r={3} className="day-ring-prayer" />;
        })}
        <circle cx={C} cy={C} r={84} className="day-ring-face" />
        <circle cx={nowX} cy={nowY} r={9} className="day-ring-now" />
      </svg>
      <div className="day-ring-center">
        <span className="text-[12px] font-semibold" style={{ color: 'var(--blue-ink)' }}>{current ? 'Now' : 'Free time'}</span>
        <span className="font-serif-display text-[25px] leading-[1.05] text-foreground line-clamp-2" title={current?.item.title}>
          {current ? current.item.title : next ? formatMinutes(until) : 'All yours'}
        </span>
        <span className="text-[12px] leading-snug text-muted-foreground tabular-nums line-clamp-2">
          {current ? `${formatMinutes(until)} left` : next ? `then ${next.item.title}, ${clockOf(next.start)}` : blocks.length ? 'Nothing more today' : 'Nothing planned yet'}
        </span>
      </div>
    </div>
  );
}
