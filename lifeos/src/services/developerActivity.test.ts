import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  buildCalendar,
  buildRatingChart,
  cfRankStyle,
  computeStreaks,
  fetchCodeforcesActivity,
  fetchGitHubActivity,
  type ContributionDay,
} from './developerActivity';

describe('developerActivity helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('computes current and longest streaks allowing 0 contributions today', () => {
    const days: ContributionDay[] = [
      { date: '2026-12-10', count: 2, level: 1 },
      { date: '2026-12-11', count: 4, level: 2 },
      { date: '2026-12-12', count: 1, level: 1 },
      { date: '2026-12-13', count: 0, level: 0 },
      { date: '2026-12-14', count: 3, level: 2 },
      { date: '2026-12-15', count: 5, level: 3 },
      { date: '2026-12-16', count: 0, level: 0 },
    ];

    expect(computeStreaks(days)).toEqual({ current: 2, longest: 3 });
  });

  it('builds padded 7-day weeks and spaced month labels', () => {
    // 2026-01-01 is a Thursday (UTC day 4), so 4 leading nulls expected
    const days: ContributionDay[] = Array.from({ length: 35 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 0, 1 + i));
      return {
        date: d.toISOString().slice(0, 10),
        count: i % 2,
        level: (i % 2) as 0 | 1,
      };
    });

    const cal = buildCalendar(days);
    expect(cal.weeks.length).toBeGreaterThanOrEqual(5);
    expect(cal.weeks[0].slice(0, 4)).toEqual([null, null, null, null]);
    expect(cal.weeks[0][4]?.date).toBe('2026-01-01');
    expect(cal.months[0]).toEqual({ label: 'Jan', col: 0 });
  });

  it('builds SVG rating chart geometry for single and multi-contest histories', () => {
    const chart = buildRatingChart([
      {
        contestName: 'Codeforces Round 1000',
        rank: 1200,
        oldRating: 1000,
        newRating: 1150,
        ratingUpdateTimeSeconds: 1700000000,
      },
      {
        contestName: 'Codeforces Round 1001',
        rank: 850,
        oldRating: 1150,
        newRating: 1209,
        ratingUpdateTimeSeconds: 1700500000,
      },
    ]);

    expect(chart.points).toHaveLength(2);
    expect(chart.points[1].delta).toBe(59);
    expect(chart.linePath.startsWith('M')).toBe(true);
    expect(chart.areaPath.endsWith('Z')).toBe(true);
    expect(chart.yTicks).toHaveLength(3);
  });

  it('maps Codeforces rank labels cleanly', () => {
    expect(cfRankStyle('pupil').label).toBe('Pupil');
    expect(cfRankStyle('candidate master').label).toBe('Candidate Master');
    expect(cfRankStyle('').label).toBe('Unrated');
  });

  it('fetches and caches GitHub and Codeforces activity', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('jogruber.de')) {
        return new Response(
          JSON.stringify({
            total: { lastYear: 420 },
            contributions: [
              { date: '2026-12-15', count: 3, level: 2 },
              { date: '2026-12-16', count: 1, level: 1 },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.github.com/users/')) {
        return new Response(JSON.stringify({ public_repos: 14 }), { status: 200 });
      }
      if (url.includes('user.info')) {
        return new Response(
          JSON.stringify({ status: 'OK', result: [{ rating: 1250, maxRating: 1300, rank: 'pupil' }] }),
          { status: 200 }
        );
      }
      if (url.includes('user.rating')) {
        return new Response(
          JSON.stringify({
            status: 'OK',
            result: [
              {
                contestName: 'Div. 3',
                rank: 900,
                oldRating: 1200,
                newRating: 1250,
                ratingUpdateTimeSeconds: 1700000000,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('user.status')) {
        return new Response(
          JSON.stringify({
            status: 'OK',
            result: [
              { verdict: 'OK', problem: { contestId: 100, index: 'A', tags: ['math', 'greedy'] } },
              { verdict: 'OK', problem: { contestId: 100, index: 'A', tags: ['math', 'greedy'] } },
              { verdict: 'WRONG_ANSWER', problem: { contestId: 100, index: 'B', tags: ['dp'] } },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(null, { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    const gh = await fetchGitHubActivity('juraev-exe');
    expect(gh).not.toBeNull();
    expect(gh?.totalContributions).toBe(420);
    expect(gh?.publicRepos).toBe(14);
    expect(gh?.currentStreak).toBe(2);

    const cf = await fetchCodeforcesActivity('AbubakrJ');
    expect(cf).not.toBeNull();
    expect(cf?.rating).toBe(1250);
    expect(cf?.maxRating).toBe(1300);
    expect(cf?.solvedCount).toBe(1);
    expect(cf?.topTags.map((t) => t.tag)).toEqual(['math', 'greedy']);
  });
});
