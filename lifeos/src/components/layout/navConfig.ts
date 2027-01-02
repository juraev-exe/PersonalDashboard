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
/** "brand" is the colour picked in Settings. */
export type Tone = 'brand' | 'blue' | 'violet' | 'green' | 'coral' | 'sun' | 'sky' | 'pink' | 'slate';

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
      { path: '/', label: 'Home', icon: House, tone: 'brand' },
      { path: '/day', label: 'My Day', icon: Sun, tone: 'sun' },
      { path: '/tasks', label: 'Tasks', icon: SquareCheckBig, tone: 'brand' },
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
      { path: '/review', label: 'Weekly review', icon: ClipboardCheck, tone: 'brand' },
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
export const railNav: NavItem[] = pick('/', '/day', '/tasks', '/habits', '/calendar', '/prayers', '/focus', '/notes', '/journal', '/finance');

/** How many pages fit in the phone's bottom bar next to "New" and "More". */
export const BAR_LIMIT = 5;

const usualTabs = ['/', '/day', '/tasks', '/habits', '/calendar'];

/** The pages in the phone's bottom bar, always in the order of the menu. */
export function barTabs(chosen?: string[]): NavItem[] {
  const found = allItems.filter((i) => (chosen ?? usualTabs).includes(i.path)).slice(0, BAR_LIMIT);
  return found.length > 0 ? found : pick(...usualTabs);
}

export const isActivePath = (pathname: string, path: string) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);

export const sectionAt = (pathname: string): NavItem | undefined => allItems.find((i) => isActivePath(pathname, i.path));

/** The colour of a page. Dialogs are outside the page in the document, so they ask for it themselves. */
export const toneAt = (pathname: string): Tone => sectionAt(pathname)?.tone ?? 'brand';

/** Icon for the "More" tab that opens the full navigation sheet. */
export const moreNavIcon = LayoutGrid;

/** Everything that is not in the bottom bar, for the "More" sheet. */
export const groupsOutsideBar = (tabs: NavItem[]): NavGroup[] =>
  navGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => !tabs.includes(item)) }))
    .filter((group) => group.items.length > 0);
