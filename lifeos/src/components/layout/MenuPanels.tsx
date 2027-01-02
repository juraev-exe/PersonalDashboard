// What the menu buttons open. The side menu shows these in a panel, phones in a sheet.

import { useLocation, useNavigate } from 'react-router-dom';
import { Plug, Repeat, Search, SquareCheckBig, Timer, Wallet } from 'lucide-react';
import { CREATE_REQUEST } from '../../hooks/useCreateRequest';
import { useSettingsStore } from '../../stores/settingsStore';
import { isActivePath, navGroups, type NavGroup, type Tone } from './navConfig';
import type { UpNextItem } from './useUpNext';

export function NewPanel({ onSearch, onDone }: { onSearch: () => void; onDone: () => void }) {
  const navigate = useNavigate();
  const openIntegrationsModal = useSettingsStore((s) => s.openIntegrationsModal);
  const actions: { label: string; hint: string; icon: typeof Search; tone: Tone; run: () => void }[] = [
    { label: 'Type anything', hint: '“Call mom tomorrow 5pm”', icon: Search, tone: 'slate', run: onSearch },
    { label: 'New task', hint: 'With a date and priority', icon: SquareCheckBig, tone: 'brand', run: () => navigate('/tasks', CREATE_REQUEST) },
    { label: 'Start focusing', hint: 'Open the timer', icon: Timer, tone: 'violet', run: () => navigate('/focus') },
    { label: 'Tick a habit', hint: 'Go to your habits', icon: Repeat, tone: 'green', run: () => navigate('/habits') },
    { label: 'Expense or income', hint: 'Add it to Finance', icon: Wallet, tone: 'sun', run: () => navigate('/finance', CREATE_REQUEST) },
    { label: 'Connect apps', hint: 'Notion, Google, Microsoft', icon: Plug, tone: 'coral', run: openIntegrationsModal },
  ];
  return (
    <div className="flex flex-col">
      {actions.map(({ label, hint, icon: Icon, tone, run }) => (
        <button key={label} type="button" className="menu-row" data-tone={tone} onClick={() => { onDone(); run(); }}>
          <span className="tone-icon"><Icon size={17} /></span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-medium text-foreground">{label}</span>
            <span className="block text-[12px] text-muted-foreground truncate">{hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function UpNextPanel({ items, onDone }: { items: UpNextItem[]; onDone: () => void }) {
  const navigate = useNavigate();
  if (items.length === 0) return <p className="px-3 pt-1 pb-3 text-[13px] text-muted-foreground">Nothing is due today.</p>;
  return (
    <div className="flex flex-col">
      {items.map((item) => (
        <button key={item.id} type="button" className="menu-row" data-tone={item.tone} onClick={() => { onDone(); navigate(item.path); }}>
          <span className="self-stretch w-[4px] rounded-full shrink-0" style={{ background: 'var(--tone)' }} />
          <span className="min-w-0">
            <span className="block text-[13.5px] font-medium text-foreground truncate">{item.title}</span>
            <span className="block text-[12px] text-muted-foreground">{item.sub}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function SectionsPanel({ groups = navGroups, onDone }: { groups?: NavGroup[]; onDone: () => void }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="px-2.5 pb-1 text-[12px] font-medium text-muted-foreground">{group.title}</p>
          {/* Two next to each other on a phone, so the whole list fits in the sheet. */}
          <div className="max-sm:grid max-sm:grid-cols-2">
          {group.items.map(({ path, label, icon: Icon, tone }) => (
            <button
              key={path}
              type="button"
              data-tone={tone}
              aria-current={isActivePath(pathname, path) ? 'page' : undefined}
              className="menu-row"
              onClick={() => { onDone(); navigate(path); }}
            >
              <span className="tone-icon"><Icon size={17} /></span>
              <span className="text-[13.5px] font-medium text-foreground">{label}</span>
            </button>
          ))}
          </div>
        </div>
      ))}
    </div>
  );
}
