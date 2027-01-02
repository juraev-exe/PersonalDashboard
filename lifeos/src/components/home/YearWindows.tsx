import { eachDayOfInterval, endOfMonth, format, startOfMonth } from 'date-fns';
import './year.css';

/** The year as a street at night: a building for each month, a window for each day, lit where something was logged. */
export default function YearWindows({ activeDays, today }: { activeDays: Set<string>; today: string }) {
  const year = Number(today.slice(0, 4));
  const months = Array.from({ length: 12 }, (_, month) => {
    const first = new Date(year, month, 1);
    return {
      name: format(first, 'MMM'),
      days: eachDayOfInterval({ start: startOfMonth(first), end: endOfMonth(first) }).map((d) => ({ key: format(d, 'yyyy-MM-dd'), label: format(d, 'd MMMM') })),
    };
  });
  const lit = months.reduce((sum, m) => sum + m.days.filter((d) => activeDays.has(d.key)).length, 0);

  return (
    <section className="year-card" aria-label="Your year">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-title text-[21px]">Your {year}</h2>
        <p className="year-count">{lit} {lit === 1 ? 'window' : 'windows'} lit</p>
      </div>
      <div className="year-street">
        {months.map((month, i) => (
          <div key={month.name} className="year-month">
            <div className="year-house" data-roof={i % 3} role="img" aria-label={`${month.name}: ${month.days.filter((d) => activeDays.has(d.key)).length} of ${month.days.length} days`}>
              {month.days.map((day) => (
                <i key={day.key} title={day.label} className={`${activeDays.has(day.key) ? 'is-lit' : ''}${day.key === today ? ' is-today' : ''}`} />
              ))}
            </div>
            <span aria-hidden="true">{month.name}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
