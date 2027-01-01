import { useMemo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { CHART_COLORS, CHART_OTHER, CHART_TOOLTIP } from '../../utils/tones';
import Rolling from './Rolling';

const OTHER = 'Other';

interface Part {
  name: string;
  value: number;
}

/** Parts of a whole, with every amount written beside it. The smallest ones are added up when there are more parts than colours. */
export default function ShareDonut({ parts, order, format, caption }: { parts: Part[]; order: string[]; format: (value: number) => string; caption: string }) {
  const { shown, total } = useMemo(() => {
    const bySize = parts.filter((p) => p.name !== OTHER).sort((a, b) => b.value - a.value);
    const rest = [...bySize.slice(CHART_COLORS.length), ...parts.filter((p) => p.name === OTHER)].reduce((sum, p) => sum + p.value, 0);
    // The order of the list, not of the amounts, so a part keeps its colour when it grows.
    const place = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
    const main = bySize.slice(0, CHART_COLORS.length).sort((a, b) => place(a.name) - place(b.name) || a.name.localeCompare(b.name));
    return {
      shown: [
        ...main.map((p, i) => ({ ...p, color: CHART_COLORS[i] })),
        ...(rest > 0 ? [{ name: OTHER, value: rest, color: CHART_OTHER }] : []),
      ],
      total: parts.reduce((sum, p) => sum + p.value, 0),
    };
  }, [parts, order]);

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-5">
      <div className="relative size-[204px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={70} outerRadius={98} cornerRadius={5} paddingAngle={shown.length > 1 ? 2 : 0} stroke="none" startAngle={90} endAngle={-270}>
              {shown.map((p) => <Cell key={p.name} fill={p.color} />)}
            </Pie>
            <Tooltip {...CHART_TOOLTIP} formatter={(value) => format(Number(value))} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="figure text-[26px] text-foreground"><Rolling text={format(total)} /></span>
          <span className="text-[12.5px] text-muted-foreground mt-1">{caption}</span>
        </div>
      </div>
      <ul className="flex-1 min-w-[190px] flex flex-col gap-2.5 text-[13.5px]">
        {shown.map((p) => (
          <li key={p.name} className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full shrink-0" style={{ background: p.color }} />
            <span className="flex-1 min-w-0 truncate text-foreground capitalize">{p.name}</span>
            <span className="tabular-nums font-medium text-foreground">{format(p.value)}</span>
            <span className="tabular-nums text-muted-foreground w-10 text-right">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
