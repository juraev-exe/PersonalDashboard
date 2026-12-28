// ============================================
// LifeOS — GitHub & Codeforces Live Activity Panels
// Ported from /aboutme ActivityPanels in LifeOS Botanical style
// ============================================

import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, GitBranch, RefreshCw, Terminal } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useSettingsStore } from '../stores/settingsStore';
import { useDeveloperActivityStore } from '../stores/developerActivityStore';
import {
  buildCalendar,
  buildRatingChart,
  cfRankStyle,
  type ContributionDay,
} from '../services/developerActivity';

function MetricTile({
  label,
  value,
  accent = false,
  suffix,
}: {
  label: string;
  value: React.ReactNode;
  accent?: boolean;
  suffix?: React.ReactNode;
}) {
  return (
    <div className="tendly-subtile px-4 py-3 flex flex-col gap-1 border border-border/60">
      <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      <div
        className="font-display text-[22px] font-semibold tracking-[-0.02em] leading-tight tabular-nums flex items-baseline gap-2"
        style={{ color: accent ? 'var(--primary)' : 'var(--color-text-primary)' }}
      >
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
  const navigate = useNavigate();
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="section-label">Shipping &amp; competing</span>
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-foreground mt-0.5">
            GitHub &amp; Codeforces activity
          </h2>
        </div>
        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="tap-area text-[12px] font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
        >
          Configure handles
        </button>
      </div>

      {/* PANEL 1: GITHUB ACTIVITY */}
      {githubUsername && (
      <article className="tendly-card p-6 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="size-10 rounded-xl flex items-center justify-center shrink-0 border border-border"
              style={{ background: 'var(--color-bg-tertiary)', color: 'var(--primary)' }}
            >
              <GitBranch size={18} />
            </div>
            <div>
              <h3 className="font-display text-[16px] font-semibold text-foreground leading-tight">
                GitHub Activity
              </h3>
              <p className="font-mono text-[12px] text-muted-foreground mt-0.5">
                @{githubUsername}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11px] uppercase tracking-[0.06em] border"
              style={{
                background: 'var(--color-accent-soft)',
                borderColor: 'var(--color-emerald-border)',
                color: 'var(--primary)',
              }}
              title="Refreshes by itself every 30 minutes"
            >
              <span
                className={`size-1.5 rounded-full ${ghLoading ? 'animate-pulse' : ''}`}
                style={{ background: ghError ? 'var(--color-amber-ink)' : 'var(--primary)' }}
                aria-hidden="true"
              />
              {freshnessLabel(ghLoading, ghError, ghData?.fetchedAt)}
            </span>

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
          </div>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricTile
            label="Contributions (1y)"
            value={ghData ? ghData.totalContributions.toLocaleString() : ghLoading ? '…' : '—'}
          />
          <MetricTile
            label="Current Streak"
            value={ghData?.days.length ? `${ghData.currentStreak}d` : ghLoading ? '…' : '—'}
            accent
          />
          <MetricTile
            label="Longest Streak"
            value={ghData?.days.length ? `${ghData.longestStreak}d` : ghLoading ? '…' : '—'}
          />
          <MetricTile
            label="Public Repos"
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
                  className="grid font-mono text-[10.5px] text-muted-foreground h-4"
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
            <span className="font-mono text-[11.5px]" aria-live="polite">
              {selectedDay
                ? `${selectedDay.count} contribution${selectedDay.count === 1 ? '' : 's'} on ${selectedDay.date}`
                : 'Hover or focus any day to inspect contributions'}
            </span>
            <div className="inline-flex items-center gap-1 font-mono text-[11px]" aria-hidden="true">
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
      <article className="tendly-card p-6 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="size-10 rounded-xl flex items-center justify-center shrink-0 border border-border"
              style={{ background: 'var(--color-bg-tertiary)', color: 'var(--color-cyan)' }}
            >
              <Terminal size={18} />
            </div>
            <div>
              <h3 className="font-display text-[16px] font-semibold text-foreground leading-tight">
                Codeforces
              </h3>
              <p className="font-mono text-[12px] text-muted-foreground mt-0.5">
                {codeforcesHandle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold border"
              style={{ color: cfRank.color, background: cfRank.bg, borderColor: cfRank.color }}
            >
              {cfRank.label}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {freshnessLabel(cfLoading, cfError, cfData?.fetchedAt)}
            </span>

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
          </div>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricTile
            label="Current Rating"
            value={cfData?.rating !== null && cfData?.rating !== undefined ? cfData.rating : cfLoading ? '…' : '—'}
            suffix={
              latestContest ? (
                <span
                  className="font-mono text-[11.5px] font-semibold px-1.5 py-0.5 rounded-md"
                  style={{
                    color: latestDelta >= 0 ? 'var(--primary)' : 'var(--color-danger)',
                    background:
                      latestDelta >= 0 ? 'var(--color-accent-soft)' : 'var(--color-danger-soft)',
                  }}
                  title={`Change in ${latestContest.contestName}`}
                >
                  {latestDelta >= 0 ? `+${latestDelta}` : latestDelta}
                </span>
              ) : null
            }
          />
          <MetricTile
            label="Peak Rating"
            value={cfData?.maxRating !== null && cfData?.maxRating !== undefined ? cfData.maxRating : cfLoading ? '…' : '—'}
            accent
          />
          <MetricTile
            label="Problems Solved"
            value={cfData?.solvedCount !== null && cfData?.solvedCount !== undefined ? cfData.solvedCount : cfLoading ? '…' : '—'}
          />
          <MetricTile
            label="Rated Contests"
            value={cfData ? cfData.contestsCount || '—' : cfLoading ? '…' : '—'}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Rating Progression SVG */}
          <div className="lg:col-span-7 tendly-subtile p-4 border border-border/60 flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-foreground">
                Rating Progression
              </span>
              <span
                className="font-mono text-[11px] text-muted-foreground truncate max-w-full"
                aria-live="polite"
              >
                {hoveredContest
                  ? hoveredContest
                  : latestContest
                    ? `${latestContest.contestName} · Rank #${latestContest.rank}`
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
                      <stop offset="0%" stopColor="var(--color-moss)" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="var(--color-moss)" stopOpacity="0.02" />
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
                        className="font-mono text-[9.5px]"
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
                      stroke="var(--primary)"
                      strokeWidth={2.25}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {cfChart.points.map((pt, idx) => {
                    const deltaStr = pt.delta >= 0 ? `+${pt.delta}` : String(pt.delta);
                    const summary = `${pt.point.contestName} · ${pt.point.newRating} (${deltaStr}) · Rank #${pt.point.rank}`;
                    return (
                      <circle
                        key={`${pt.point.ratingUpdateTimeSeconds}-${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={4}
                        fill="var(--color-bg-card)"
                        stroke="var(--primary)"
                        strokeWidth={2.2}
                        tabIndex={0}
                        className="cursor-pointer transition-all hover:fill-[var(--primary)] focus-visible:outline-none"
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
          <div className="lg:col-span-5 tendly-subtile p-4 border border-border/60 flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-foreground">
                Top Solved Topics
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">Accepted AC</span>
            </div>

            {cfData?.topTags.length ? (
              <ul className="flex flex-col gap-2.5 my-auto">
                {cfData.topTags.map((item) => (
                  <li key={item.tag} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="capitalize text-foreground truncate">{item.tag}</span>
                      <span className="font-mono text-[11.5px] font-medium text-muted-foreground tabular-nums">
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
