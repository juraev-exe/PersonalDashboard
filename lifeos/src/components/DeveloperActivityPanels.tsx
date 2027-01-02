// ============================================
// LifeOS — GitHub & Codeforces Live Activity Panels
// ============================================

import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, GitBranch, RefreshCw, Trophy } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useSettingsStore } from '../stores/settingsStore';
import { useDeveloperActivityStore } from '../stores/developerActivityStore';
import CardHead from './ui/CardHead';
import {
  buildCalendar,
  buildRatingChart,
  cfRankStyle,
  type ContributionDay,
} from '../services/developerActivity';

function MetricTile({
  label,
  value,
  suffix,
}: {
  label: string;
  value: React.ReactNode;
  suffix?: React.ReactNode;
}) {
  return (
    <div className="tendly-subtile px-4 py-3 flex flex-col gap-1">
      <span className="text-[12.5px] text-muted-foreground">{label}</span>
      <div className="figure text-[23px] text-foreground flex flex-wrap items-baseline gap-x-2">
        <span>{value}</span>
        {suffix}
      </div>
    </div>
  );
}

/** Says how old the numbers are, so a saved copy never passes for a live one. */
function freshnessLabel(loading: boolean, failed: boolean, fetchedAt?: number): string {
  if (loading) return 'Updating';
  if (!fetchedAt) return failed ? 'Unavailable' : 'No data yet';
  const age = formatDistanceToNow(fetchedAt, { addSuffix: true });
  return failed ? `Saved ${age}` : `Updated ${age}`;
}

export default function DeveloperActivityPanels() {
  const githubUsername = (useSettingsStore((s) => s.githubUsername) ?? '').trim();
  const codeforcesHandle = (useSettingsStore((s) => s.codeforcesHandle) ?? '').trim();

  const ghData = useDeveloperActivityStore((s) => s.github);
  const ghLoading = useDeveloperActivityStore((s) => s.githubLoading);
  const ghError = useDeveloperActivityStore((s) => s.githubError);
  const loadGitHub = useDeveloperActivityStore((s) => s.loadGitHub);
  const cfData = useDeveloperActivityStore((s) => s.codeforces);
  const cfLoading = useDeveloperActivityStore((s) => s.codeforcesLoading);
  const cfError = useDeveloperActivityStore((s) => s.codeforcesError);
  const loadCodeforces = useDeveloperActivityStore((s) => s.loadCodeforces);

  const [selectedDay, setSelectedDay] = useState<ContributionDay | null>(null);
  const [hoveredContest, setHoveredContest] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDay(null);
    void loadGitHub();
  }, [githubUsername, loadGitHub]);

  useEffect(() => {
    setHoveredContest(null);
    void loadCodeforces();
  }, [codeforcesHandle, loadCodeforces]);

  const ghCalendar = useMemo(() => buildCalendar(ghData?.days ?? []), [ghData?.days]);
  const cfChart = useMemo(() => buildRatingChart(cfData?.history ?? []), [cfData?.history]);
  const cfRank = useMemo(() => cfRankStyle(cfData?.rank ?? 'unrated'), [cfData?.rank]);

  const latestContest = cfData?.history.length
    ? cfData.history[cfData.history.length - 1]
    : null;
  const latestDelta = latestContest ? latestContest.newRating - latestContest.oldRating : 0;

  if (!githubUsername && !codeforcesHandle) return null;

  return (
    <section aria-label="Developer activity" className="flex flex-col gap-5">
      {/* PANEL 1: GITHUB ACTIVITY */}
      {githubUsername && (
      <article className="tendly-card p-5 flex flex-col gap-5 min-w-0" data-tone="green">
        <CardHead icon={GitBranch} title="GitHub" subtitle={`${githubUsername}. ${freshnessLabel(ghLoading, ghError, ghData?.fetchedAt)}`}>
            <button
              type="button"
              onClick={() => loadGitHub(true)}
              disabled={ghLoading}
              className="btn btn-secondary btn-sm"
              title="Refresh GitHub activity"
              aria-label="Refresh GitHub activity"
            >
              <RefreshCw size={12} className={ghLoading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <a
              href={`https://github.com/${encodeURIComponent(githubUsername)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <span>Profile</span>
              <ExternalLink size={12} />
            </a>
        </CardHead>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricTile
            label="Contributions this year"
            value={ghData ? ghData.totalContributions.toLocaleString() : ghLoading ? '…' : '—'}
          />
          <MetricTile
            label="Days in a row"
            value={ghData?.days.length ? `${ghData.currentStreak}d` : ghLoading ? '…' : '—'}
          />
          <MetricTile
            label="Longest row"
            value={ghData?.days.length ? `${ghData.longestStreak}d` : ghLoading ? '…' : '—'}
          />
          <MetricTile
            label="Public repositories"
            value={ghData?.publicRepos !== null && ghData?.publicRepos !== undefined ? ghData.publicRepos : ghLoading ? '…' : '—'}
          />
        </div>

        <div className="flex flex-col gap-3">
          {ghCalendar.weeks.length > 0 ? (
            <div
              className="overflow-x-auto pb-1.5"
              role="region"
              aria-label="GitHub 52-week contribution heatmap"
              tabIndex={0}
            >
              <div className="inline-flex flex-col gap-1.5 min-w-max">
                <div
                  className="grid text-[11px] text-muted-foreground h-4"
                  style={{ gridAutoColumns: '15px' }}
                  aria-hidden="true"
                >
                  {ghCalendar.months.map((m) => (
                    <span key={`${m.label}-${m.col}`} style={{ gridColumn: m.col + 1 }}>
                      {m.label}
                    </span>
                  ))}
                </div>
                <div className="flex gap-[3px]">
                  {ghCalendar.weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-[3px]">
                      {week.map((day, dIdx) =>
                        day ? (
                          <button
                            key={day.date}
                            type="button"
                            onMouseEnter={() => setSelectedDay(day)}
                            onFocus={() => setSelectedDay(day)}
                            aria-label={`${day.count} contribution${day.count === 1 ? '' : 's'} on ${day.date}`}
                            title={`${day.count} contribution${day.count === 1 ? '' : 's'} on ${day.date}`}
                            className="w-[12px] h-[12px] rounded-[3px] border border-border/50 p-0 cursor-pointer transition-transform duration-100 hover:scale-125 focus-visible:scale-125"
                            style={{ background: `var(--color-heat-${day.level})` }}
                          />
                        ) : (
                          <span
                            key={`empty-${wIdx}-${dIdx}`}
                            className="w-[12px] h-[12px] pointer-events-none"
                            aria-hidden="true"
                          />
                        )
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="tendly-subtile px-4 py-6 text-center text-[13px] text-muted-foreground">
              {ghLoading
                ? 'Loading GitHub contribution heatmap…'
                : ghError
                  ? `Could not fetch GitHub activity for @${githubUsername}. Check your connection or try refreshing.`
                  : 'No GitHub contribution data available yet.'}
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-muted-foreground">
            <span className="text-[12.5px]" aria-live="polite">
              {selectedDay
                ? `${selectedDay.count} contribution${selectedDay.count === 1 ? '' : 's'} on ${selectedDay.date}`
                : 'Point at a day to see its count'}
            </span>
            <div className="inline-flex items-center gap-1 text-[12px]" aria-hidden="true">
              <span>Less</span>
              {[0, 1, 2, 3, 4].map((lvl) => (
                <span
                  key={lvl}
                  className="w-[11px] h-[11px] rounded-[2px] border border-border/50"
                  style={{ background: `var(--color-heat-${lvl})` }}
                />
              ))}
              <span>More</span>
            </div>
          </footer>
        </div>
      </article>
      )}

      {/* PANEL 2: CODEFORCES ACTIVITY */}
      {codeforcesHandle && (
      <article className="tendly-card p-5 flex flex-col gap-5 min-w-0" data-tone="violet">
        <CardHead icon={Trophy} title="Codeforces" subtitle={`${codeforcesHandle}. ${freshnessLabel(cfLoading, cfError, cfData?.fetchedAt)}`}>
            <span className="tone-pill max-sm:hidden" style={{ color: cfRank.color, background: cfRank.bg }}>{cfRank.label}</span>
            <button
              type="button"
              onClick={() => loadCodeforces(true)}
              disabled={cfLoading}
              className="btn btn-secondary btn-sm"
              title="Refresh Codeforces activity"
              aria-label="Refresh Codeforces activity"
            >
              <RefreshCw size={12} className={cfLoading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <a
              href={`https://codeforces.com/profile/${encodeURIComponent(codeforcesHandle)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <span>Profile</span>
              <ExternalLink size={12} />
            </a>
        </CardHead>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricTile
            label="Rating now"
            value={cfData?.rating !== null && cfData?.rating !== undefined ? cfData.rating : cfLoading ? '…' : '—'}
            suffix={
              latestContest ? (
                <span
                  className="text-[12px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    color: latestDelta >= 0 ? 'var(--green-ink)' : 'var(--coral-ink)',
                    background:
                      latestDelta >= 0 ? 'var(--green-soft)' : 'var(--coral-soft)',
                  }}
                  title={`Change in ${latestContest.contestName}`}
                >
                  {latestDelta >= 0 ? `+${latestDelta}` : latestDelta}
                </span>
              ) : null
            }
          />
          <MetricTile
            label="Best rating"
            value={cfData?.maxRating !== null && cfData?.maxRating !== undefined ? cfData.maxRating : cfLoading ? '…' : '—'}
          />
          <MetricTile
            label="Problems solved"
            value={cfData?.solvedCount !== null && cfData?.solvedCount !== undefined ? cfData.solvedCount : cfLoading ? '…' : '—'}
          />
          <MetricTile
            label="Rated contests"
            value={cfData ? cfData.contestsCount || '—' : cfLoading ? '…' : '—'}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Rating Progression SVG */}
          <div className="lg:col-span-7 tendly-subtile p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-foreground">
                Rating over time
              </span>
              <span
                className="text-[12.5px] text-muted-foreground truncate max-w-full"
                aria-live="polite"
              >
                {hoveredContest
                  ? hoveredContest
                  : latestContest
                    ? `${latestContest.contestName}, place ${latestContest.rank}`
                    : cfLoading
                      ? 'Loading contest history…'
                      : 'Contest rating history'}
              </span>
            </div>

            {cfChart.points.length > 0 ? (
              <div className="w-full flex-1 flex items-center">
                <svg
                  viewBox={`0 0 ${cfChart.width} ${cfChart.height}`}
                  className="w-full h-auto overflow-visible"
                  role="img"
                  aria-label={`Codeforces rating progression for ${codeforcesHandle}`}
                >
                  <defs>
                    <linearGradient id="lifeos-cf-area-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--tone)" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="var(--tone)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {cfChart.yTicks.map((t) => (
                    <g key={t.value}>
                      <line
                        x1={cfChart.padX}
                        y1={t.y}
                        x2={cfChart.width - 10}
                        y2={t.y}
                        stroke="var(--color-border-light)"
                        strokeDasharray="3 4"
                        strokeWidth={1}
                      />
                      <text
                        x={cfChart.padX - 6}
                        y={t.y + 3}
                        textAnchor="end"
                        fill="var(--color-text-muted)"
                        className="text-[10px]"
                      >
                        {t.value}
                      </text>
                    </g>
                  ))}

                  {cfChart.areaPath && (
                    <path d={cfChart.areaPath} fill="url(#lifeos-cf-area-grad)" />
                  )}
                  {cfChart.linePath && (
                    <path
                      d={cfChart.linePath}
                      fill="none"
                      stroke="var(--tone)"
                      strokeWidth={2.25}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {cfChart.points.map((pt, idx) => {
                    const deltaStr = pt.delta >= 0 ? `+${pt.delta}` : String(pt.delta);
                    const summary = `${pt.point.contestName}: ${pt.point.newRating} (${deltaStr}), place ${pt.point.rank}`;
                    return (
                      <circle
                        key={`${pt.point.ratingUpdateTimeSeconds}-${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={4}
                        fill="var(--color-bg-card)"
                        stroke="var(--tone)"
                        strokeWidth={2.2}
                        tabIndex={0}
                        className="cursor-pointer transition-all hover:fill-[var(--tone)] focus-visible:outline-none"
                        onMouseEnter={() => setHoveredContest(summary)}
                        onFocus={() => setHoveredContest(summary)}
                      >
                        <title>{summary}</title>
                      </circle>
                    );
                  })}
                </svg>
              </div>
            ) : (
              <div className="my-auto py-8 text-center text-[12.5px] text-muted-foreground">
                {cfLoading
                  ? 'Fetching Codeforces rating history…'
                  : cfError
                    ? `Unable to load Codeforces data for ${codeforcesHandle}.`
                    : 'No rated contests recorded yet.'}
              </div>
            )}
          </div>

          {/* Right: Top Solved Topics */}
          <div className="lg:col-span-5 tendly-subtile p-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-foreground">
                Most solved topics
              </span>
              <span className="text-[12.5px] text-muted-foreground">Problems</span>
            </div>

            {cfData?.topTags.length ? (
              <ul className="flex flex-col gap-2.5 my-auto">
                {cfData.topTags.map((item) => (
                  <li key={item.tag} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="capitalize text-foreground truncate">{item.tag}</span>
                      <span className="text-[12.5px] font-medium text-muted-foreground tabular-nums">
                        {item.count}
                      </span>
                    </div>
                    <div className="progress-bar h-1.5" aria-hidden="true">
                      <div className="progress-bar-fill" style={{ width: `${item.pct}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="my-auto py-8 text-center text-[12.5px] text-muted-foreground">
                {cfLoading
                  ? 'Loading topic breakdown…'
                  : cfError
                    ? 'Topic data unavailable offline.'
                    : 'No accepted submissions found.'}
              </div>
            )}
          </div>
        </div>
      </article>
      )}
    </section>
  );
}
