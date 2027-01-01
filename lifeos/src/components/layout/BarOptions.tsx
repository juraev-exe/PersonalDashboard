// What the phone's bottom bar shows. Kept on this phone only: another device has its own bar.

import { buzz, canVibrate } from '../../services/haptics';
import { BAR_CLEAR } from '../../services/look';
import { useSettingsStore } from '../../stores/settingsStore';
import { BAR_LIMIT, navGroups, type NavItem } from './navConfig';

export default function BarOptions({ tabs }: { tabs: NavItem[] }) {
  const iconsOnly = useSettingsStore((s) => s.barIconsOnly ?? false);
  const vibration = useSettingsStore((s) => s.vibration ?? true);
  const clear = useSettingsStore((s) => s.barClear ?? BAR_CLEAR);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const paths = tabs.map((t) => t.path);
  const full = paths.length >= BAR_LIMIT;

  const pick = (path: string) => {
    updateSettings({ barTabs: paths.includes(path) ? paths.filter((p) => p !== path) : [...paths, path] });
    buzz();
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="px-2.5 pb-3 text-[13.5px] text-muted-foreground">
          {full ? `The bar holds ${BAR_LIMIT} pages. Take one out to add another.` : `Pick up to ${BAR_LIMIT} pages. Swiping moves between them.`}
        </p>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Pages in the bar">
          {navGroups.flatMap((g) => g.items).map(({ path, label, icon: Icon, tone }) => {
            const on = paths.includes(path);
            return (
              <button
                key={path}
                type="button"
                className="bar-pick"
                data-tone={tone}
                aria-pressed={on}
                // One page has to stay, or there is nothing to go back to.
                disabled={on ? paths.length === 1 : full}
                onClick={() => pick(path)}
              >
                <Icon size={18} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <label className="flex flex-col gap-2.5 px-2.5 text-[14px] font-medium">
        <span className="flex justify-between gap-3">Transparency <span className="tabular-nums text-muted-foreground">{clear}%</span></span>
        <input type="range" min={0} max={100} step={5} value={clear} className="w-full cursor-pointer" style={{ accentColor: 'var(--primary)' }} onChange={(e) => updateSettings({ barClear: Number(e.target.value) })} />
      </label>
      <div className="flex flex-col px-2.5">
        <label className="flex items-center justify-between gap-3 text-[14px] font-medium">
          Names under the icons
          <input type="checkbox" className="size-5" checked={!iconsOnly} onChange={(e) => updateSettings({ barIconsOnly: !e.target.checked })} />
        </label>
        {canVibrate() && (
          <label className="flex items-center justify-between gap-3 text-[14px] font-medium">
            Vibrate on taps
            <input type="checkbox" className="size-5" checked={vibration} onChange={(e) => { updateSettings({ vibration: e.target.checked }); buzz(); }} />
          </label>
        )}
      </div>
    </div>
  );
}
