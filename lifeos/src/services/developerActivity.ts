// ============================================
// LifeOS — GitHub & Codeforces Live Activity Service
// Ported from /aboutme ActivityPanels with offline-first localStorage caching
// ============================================

import { toLocalDateKey } from '../utils/activityDates';

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface RatingPoint {
  contestName: string;
  rank: number;
  oldRating: number;
  newRating: number;
  ratingUpdateTimeSeconds: number;
}

export interface TagStat {
  tag: string;
  count: number;
  pct: number;
}

export interface GitHubActivityData {
  username: string;
  totalContributions: number;
  currentStreak: number;
  longestStreak: number;
  publicRepos: number | null;
  days: ContributionDay[];
  fetchedAt: number;
}

export interface CodeforcesActivityData {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  rank: string;
  solvedCount: number | null;
  contestsCount: number;
  history: RatingPoint[];
  topTags: TagStat[];
  /** Problems first solved per local day (YYYY-MM-DD). */
  solvedByDay?: Record<string, number>;
  fetchedAt: number;
}

export interface RatingChartGeometry {
  width: number;
  height: number;
  padX: number;
  linePath: string;
  areaPath: string;
  points: Array<{ x: number; y: number; point: RatingPoint; delta: number }>;
  yTicks: Array<{ value: number; y: number }>;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const CHART_W = 460;
const CHART_H = 156;
const PAD_X = 36;
const PAD_TOP = 18;
const PAD_BOT = 24;

export function computeStreaks(days: ContributionDay[]): { current: number; longest: number } {
  let longest = 0;
  let run = 0;
  for (const d of days) {
    if (d.count > 0) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }

  let current = 0;
  let idx = days.length - 1;
  // Allow today to have 0 contributions without breaking an active streak from yesterday
  if (idx >= 0 && days[idx].count === 0) idx--;
  while (idx >= 0 && days[idx].count > 0) {
    current++;
    idx--;
  }
  return { current, longest };
}

export function buildCalendar(days: ContributionDay[]) {
  if (!days.length) {
    return {
      weeks: [] as (ContributionDay | null)[][],
      months: [] as { label: string; col: number }[],
    };
  }

  const firstDate = new Date(`${days[0].date}T00:00:00Z`);
  const startDow = firstDate.getUTCDay(); // 0 = Sun
  const padded: (ContributionDay | null)[] = Array<ContributionDay | null>(startDow)
    .fill(null)
    .concat(days);

  const weeks: (ContributionDay | null)[][] = [];
  for (let i = 0; i < padded.length; i += 7) {
    const col = padded.slice(i, i + 7);
    while (col.length < 7) col.push(null);
    weeks.push(col);
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const months: { label: string; col: number }[] = [];
  let lastMonth = -1;
  weeks.forEach((week, colIdx) => {
    const firstValid = week.find((d) => d !== null);
    if (!firstValid) return;
    const m = Number(firstValid.date.slice(5, 7)) - 1;
    if (m !== lastMonth) {
      if (months.length === 0 || colIdx - months[months.length - 1].col >= 3) {
        months.push({ label: monthNames[m], col: colIdx });
      }
      lastMonth = m;
    }
  });

  return { weeks, months };
}

export function cfRankStyle(rank: string): { label: string; color: string; bg: string } {
  const r = (rank || 'unrated').toLowerCase();
  const label = r.replace(/\b\w/g, (c) => c.toUpperCase());
  if (r.includes('grandmaster')) return { label, color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)' };
  // Before 'master', because "candidate master" contains it.
  if (r.includes('candidate')) return { label, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.12)' };
  if (r.includes('master')) return { label, color: '#f97316', bg: 'rgba(249, 115, 22, 0.12)' };
  if (r.includes('expert')) return { label, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' };
  if (r.includes('specialist')) return { label, color: '#0891b2', bg: 'rgba(8, 145, 178, 0.12)' };
  if (r.includes('pupil')) return { label, color: 'var(--color-moss)', bg: 'var(--color-accent-soft)' };
  return { label, color: 'var(--color-text-muted)', bg: 'var(--color-bg-tertiary)' };
}

export function buildRatingChart(history: RatingPoint[]): RatingChartGeometry {
  if (!history.length) {
    return {
      width: CHART_W,
      height: CHART_H,
      padX: PAD_X,
      linePath: '',
      areaPath: '',
      points: [],
      yTicks: [],
    };
  }

  const ratings = history.map((h) => h.newRating);
  const rawMin = Math.min(...ratings);
  const rawMax = Math.max(...ratings);
  const minR = Math.floor((rawMin - 80) / 100) * 100;
  const maxR = Math.ceil((rawMax + 80) / 100) * 100;
  const spanR = Math.max(200, maxR - minR);
  const plotW = CHART_W - PAD_X - 14;
  const plotH = CHART_H - PAD_TOP - PAD_BOT;

  const points = history.map((point, idx) => {
    const x =
      history.length === 1
        ? PAD_X + plotW / 2
        : PAD_X + (idx / (history.length - 1)) * plotW;
    const y = PAD_TOP + (1 - (point.newRating - minR) / spanR) * plotH;
    return {
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      point,
      delta: point.newRating - point.oldRating,
    };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const baseY = PAD_TOP + plotH;
  const areaPath =
    points.length > 1
      ? `${linePath} L${points[points.length - 1].x},${baseY} L${points[0].x},${baseY} Z`
      : '';

  const midR = Math.round((minR + maxR) / 2);
  const yTicks = [maxR, midR, minR].map((val) => ({
    value: val,
    y: Number((PAD_TOP + (1 - (val - minR) / spanR) * plotH).toFixed(1)),
  }));

  return { width: CHART_W, height: CHART_H, padX: PAD_X, linePath, areaPath, points, yTicks };
}

async function fetchJson<T>(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 7000
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function readCachedActivity<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function isCacheFresh(fetchedAt: number | undefined): boolean {
  return typeof fetchedAt === 'number' && Date.now() - fetchedAt < CACHE_TTL_MS;
}

function writeCachedActivity<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getGitHubCacheKey(username: string): string {
  return `lifeos_dev_activity_gh_${username.trim().toLowerCase()}`;
}

export function getCodeforcesCacheKey(handle: string): string {
  return `lifeos_dev_activity_cf_${handle.trim().toLowerCase()}`;
}

export async function fetchGitHubActivity(
  username: string,
  githubToken?: string
): Promise<GitHubActivityData | null> {
  const cleanUser = username.trim();
  if (!cleanUser) return null;

  const userHeaders: Record<string, string> = githubToken?.trim()
    ? { Authorization: `Bearer ${githubToken.trim()}` }
    : {};

  const [contribRes, userRes] = await Promise.all([
    fetchJson<{ total?: { lastYear?: number }; contributions?: ContributionDay[] }>(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(cleanUser)}?y=last`
    ),
    fetchJson<{ public_repos?: number }>(
      `https://api.github.com/users/${encodeURIComponent(cleanUser)}`,
      userHeaders
    ),
  ]);

  if (!contribRes && !userRes) return null;

  // If only one of the two answered, keep the saved values for the other.
  const saved = readCachedActivity<GitHubActivityData>(getGitHubCacheKey(cleanUser));
  const days = contribRes?.contributions ?? saved?.days ?? [];
  const totalContributions = contribRes
    ? (contribRes.total?.lastYear ?? days.reduce((sum, d) => sum + d.count, 0))
    : (saved?.totalContributions ?? 0);
  const streaks = computeStreaks(days);

  const data: GitHubActivityData = {
    username: cleanUser,
    totalContributions,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    publicRepos:
      typeof userRes?.public_repos === 'number' ? userRes.public_repos : (saved?.publicRepos ?? null),
    days,
    // Without fresh contributions this stays old, so the next cycle tries again.
    fetchedAt: contribRes ? Date.now() : (saved?.fetchedAt ?? 0),
  };

  writeCachedActivity(getGitHubCacheKey(cleanUser), data);
  return data;
}

interface CodeforcesResponse<T> {
  status: string;
  result?: T[];
}
interface CodeforcesProfile {
  rating?: number;
  maxRating?: number;
  rank?: string;
}
interface CodeforcesSubmission {
  verdict?: string;
  creationTimeSeconds?: number;
  problem?: { contestId?: number; index?: string; name?: string; tags?: string[] };
}

const CF_RETRY_MS = 2100;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchCodeforcesActivity(
  handle: string
): Promise<CodeforcesActivityData | null> {
  const cleanHandle = handle.trim();
  if (!cleanHandle) return null;

  const encoded = encodeURIComponent(cleanHandle);
  const infoUrl = `https://codeforces.com/api/user.info?handles=${encoded}`;
  const ratingUrl = `https://codeforces.com/api/user.rating?handle=${encoded}`;
  const statusUrl = `https://codeforces.com/api/user.status?handle=${encoded}&from=1&count=10000`;

  let [infoRes, ratingRes, statusRes] = await Promise.all([
    fetchJson<CodeforcesResponse<CodeforcesProfile>>(infoUrl),
    fetchJson<CodeforcesResponse<RatingPoint>>(ratingUrl),
    fetchJson<CodeforcesResponse<CodeforcesSubmission>>(statusUrl, {}, 15000),
  ]);

  // Codeforces allows one call every two seconds and may refuse some of a burst.
  // Retry only the refused ones, spaced out. If all three failed, it is offline.
  if (infoRes || ratingRes || statusRes) {
    if (infoRes?.status !== 'OK') {
      await wait(CF_RETRY_MS);
      infoRes = await fetchJson(infoUrl);
    }
    if (ratingRes?.status !== 'OK') {
      await wait(CF_RETRY_MS);
      ratingRes = await fetchJson(ratingUrl);
    }
    if (statusRes?.status !== 'OK') {
      await wait(CF_RETRY_MS);
      statusRes = await fetchJson(statusUrl, {}, 15000);
    }
  }

  const hasAny =
    infoRes?.status === 'OK' || ratingRes?.status === 'OK' || statusRes?.status === 'OK';
  if (!hasAny) return null;

  // Anything still missing keeps its saved value instead of turning blank.
  const saved = readCachedActivity<CodeforcesActivityData>(getCodeforcesCacheKey(cleanHandle));
  const gotSubmissions = statusRes?.status === 'OK' && Array.isArray(statusRes.result);

  const profile = infoRes?.status === 'OK' ? infoRes.result?.[0] : undefined;
  const history =
    ratingRes?.status === 'OK' && Array.isArray(ratingRes.result)
      ? ratingRes.result
      : (saved?.history ?? []);

  const solvedKeys = new Set<string>();
  const firstSolvedAt = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  if (statusRes?.status === 'OK' && Array.isArray(statusRes.result)) {
    for (const sub of statusRes.result) {
      if (sub.verdict !== 'OK' || !sub.problem) continue;
      const key = sub.problem.contestId
        ? `${sub.problem.contestId}-${sub.problem.index ?? ''}`
        : (sub.problem.name ?? '');
      if (!key) continue;
      const at = sub.creationTimeSeconds;
      if (at) firstSolvedAt.set(key, Math.min(at, firstSolvedAt.get(key) ?? at));
      if (solvedKeys.has(key)) continue;
      solvedKeys.add(key);
      for (const tag of sub.problem.tags ?? []) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }
  }

  const sortedTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxTagCount = sortedTags[0]?.[1] || 1;
  const topTags: TagStat[] = sortedTags.map(([tag, count]) => ({
    tag,
    count,
    pct: Math.max(12, Math.round((count / maxTagCount) * 100)),
  }));

  const solvedByDay: Record<string, number> = {};
  for (const at of firstSolvedAt.values()) {
    const day = toLocalDateKey(at * 1000)!;
    solvedByDay[day] = (solvedByDay[day] ?? 0) + 1;
  }

  const fallbackRating = history.length ? history[history.length - 1].newRating : null;
  const rating = typeof profile?.rating === 'number' ? profile.rating : fallbackRating;
  const maxRating =
    typeof profile?.maxRating === 'number'
      ? profile.maxRating
      : history.length
        ? Math.max(...history.map((h) => h.newRating))
        : rating;

  const data: CodeforcesActivityData = {
    handle: cleanHandle,
    rating,
    maxRating,
    rank: profile?.rank ?? saved?.rank ?? (rating ? 'rated' : 'unrated'),
    solvedCount: gotSubmissions ? solvedKeys.size : (saved?.solvedCount ?? null),
    contestsCount: history.length,
    history,
    topTags: gotSubmissions ? topTags : (saved?.topTags ?? []),
    solvedByDay: gotSubmissions ? solvedByDay : saved?.solvedByDay,
    fetchedAt: gotSubmissions ? Date.now() : (saved?.fetchedAt ?? 0),
  };

  writeCachedActivity(getCodeforcesCacheKey(cleanHandle), data);
  return data;
}
