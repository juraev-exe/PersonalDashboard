// The look of the app, kept on this device only: a phone and a computer can look different.

import type { CSSProperties } from 'react';
import { Check as CheckMark, Moon, MoonStar, Sun } from 'lucide-react';
import { ACCENTS, FONTS } from '../../services/look';
import { useSettingsStore } from '../../stores/settingsStore';
import { Choice } from './controls';

export default function LookSettings() {
  const theme = useSettingsStore((s) => s.theme);
  const black = useSettingsStore((s) => s.blackDark ?? false);
  const accent = useSettingsStore((s) => s.accent);
  const paper = useSettingsStore((s) => s.paper);
  const font = useSettingsStore((s) => s.font);
  const sidebarAutoHide = useSettingsStore((s) => s.sidebarAutoHide ?? false);
  const { updateSettings, setSidebarAutoHide } = useSettingsStore.getState();

  return (
    <>
      <Choice
        label="Theme"
        options={[
          // Black is left as it is, so the button for dark mode brings back the one that was picked.
          { on: theme === 'light', set: () => updateSettings({ theme: 'light' }), text: 'Light', icon: Sun },
          { on: theme === 'dark' && !black, set: () => updateSettings({ theme: 'dark', blackDark: false }), text: 'Dark', icon: Moon },
          { on: theme === 'dark' && black, set: () => updateSettings({ theme: 'dark', blackDark: true }), text: 'Black', icon: MoonStar },
        ]}
      />

      <div>
        <p className="field-label">Colour</p>
        <div className="look-colors" role="group" aria-label="Colour">
          {ACCENTS.map(({ id, name, color }) => (
            <button key={id} type="button" className="look-pick" aria-pressed={accent === id} onClick={() => updateSettings({ accent: id })}>
              <span className="look-dot" style={{ '--dot': color } as CSSProperties}>{accent === id && <CheckMark size={17} strokeWidth={3} />}</span>
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Black has one background only. */}
      {!(theme === 'dark' && black) && (
        <Choice
          label="Background"
          options={[
            { on: paper !== 'warm', set: () => updateSettings({ paper: 'cool' }), text: 'Cool blue' },
            { on: paper === 'warm', set: () => updateSettings({ paper: 'warm' }), text: theme === 'dark' ? 'Plain grey' : 'Warm paper' },
          ]}
        />
      )}

      <div>
        <p className="field-label">Font</p>
        <div className="look-fonts" role="group" aria-label="Font">
          {FONTS.map(({ id, name, family }) => (
            <button key={id} type="button" className="look-pick" aria-pressed={font === id} onClick={() => updateSettings({ font: id })}>
              <span className="look-sample" style={{ fontFamily: family }} aria-hidden="true">Aa 123</span>
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="max-md:hidden">
        <Choice label="Menu" options={[{ on: !sidebarAutoHide, set: () => setSidebarAutoHide(false), text: 'Always visible' }, { on: sidebarAutoHide, set: () => setSidebarAutoHide(true), text: 'Hide until hovered' }]} />
      </div>
    </>
  );
}
