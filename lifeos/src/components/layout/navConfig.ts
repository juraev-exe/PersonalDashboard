// ============================================
// LifeOS — Shared Navigation Config
// ============================================
// Single source of truth for the side menu (desktop) and the bottom bar (phones).

import type { ComponentType } from 'react';
import type { LucideProps } from 'lucide-react';
import {
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FolderKanban,
  House,
  LayoutGrid,
  MoonStar,
  NotebookPen,
  PenLine,
  Repeat,
  Settings,
  Smartphone,
  SquareCheckBig,
  Sun,
  Target,
  Timer,
  Wallet,
} from 'lucide-react';

/** The colour a section owns. Its values are in index.css. */
export type Tone = 'blue' | 'violet' | 'green' | 'coral' | 'sun' | 'sky' | 'pink' | 'slate';

export interface NavItem {
  path: string;
  label: string;
  icon: ComponentType<LucideProps>;
  tone: Tone;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    title: 'Every day',
    items: [
      { path: '/', label: 'Home', icon: House, tone: 'blue' },
      { path: '/day', label: 'My Day', icon: Sun, tone: 'sun' },
      { path: '/tasks', label: 'Tasks', icon: SquareCheckBig, tone: 'blue' },
      { path: '/habits', label: 'Habits', icon: Repeat, tone: 'green' },
      { path: '/calendar', label: 'Calendar', icon: CalendarDays, tone: 'coral' },
      { path: '/prayers', label: 'Prayers', icon: MoonStar, tone: 'sky' },
    ],
  },
  {
    title: 'Work',
    items: [
      { path: '/focus', label: 'Focus', icon: Timer, tone: 'violet' },
      { path: '/projects', label: 'Projects', icon: FolderKanban, tone: 'sky' },
      { path: '/notes', label: 'Notes', icon: NotebookPen, tone: 'sun' },
      { path: '/goals', label: 'Goals', icon: Target, tone: 'violet' },
    ],
  },
  {
    title: 'Life',
    items: [
      { path: '/journal', label: 'Journal', icon: PenLine, tone: 'pink' },
      { path: '/finance', label: 'Finance', icon: Wallet, tone: 'green' },
      { path: '/review', label: 'Weekly review', icon: ClipboardCheck, tone: 'blue' },
      { path: '/detox', label: 'Detox', icon: Smartphone, tone: 'coral' },
    ],
  },
  {
    title: 'LifeOS',
    items: [
      { path: '/analytics', label: 'Insights', icon: ChartColumn, tone: 'violet' },
      { path: '/settings', label: 'Settings', icon: Settings, tone: 'slate' },
    ],
  },
];

const allItems = navGroups.flatMap((g) => g.items);
const pick = (...paths: string[]) => paths.map((path) => allItems.find((i) => i.path === path)!);

/** What the slim menu shows. The rest is one click away in "All sections". */
export const railNav: NavItem[] = pick('/', '/day', '/tasks', '/habits', '/calendar', '/focus', '/notes', '/journal', '/finance');

/** The four destinations pinned to the mobile bottom bar; everything else lives behind "More". */
export const primaryMobileNav: NavItem[] = pick('/', '/tasks', '/habits', '/calendar');

export const isActivePath = (pathname: string, path: string) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

export const sectionAt = (pathname: string): NavItem | undefined => allItems.find((i) => isActivePath(pathname, i.path));

/** Icon for the "More" tab that opens the full navigation sheet. */
export const moreNavIcon = LayoutGrid;

const primaryPaths = new Set(primaryMobileNav.map((i) => i.path));

/** Everything not already pinned to the bottom bar, flattened for the "More" sheet. */
export const secondaryNavGroups: NavGroup[] = navGroups
  .map((group) => ({
    ...group,
    items: group.items.filter((item) => !primaryPaths.has(item.path)),
  }))
  .filter((group) => group.items.length > 0);
