import { CURRENCIES, currencyName, knownCurrency, type Currency } from '../../services/money';
import { useSettingsStore } from '../../stores/settingsStore';
import { useFirstDay } from '../../utils/firstDay';
import Field from '../ui/Field';
import { Check, Choice } from './controls';

export default function MoneyAndCalendar() {
  const currency = useSettingsStore((s) => knownCurrency(s.currency));
  const hideCents = useSettingsStore((s) => s.hideCents ?? false);
  const firstDay = useFirstDay();
  const { updateSettings } = useSettingsStore.getState();

  return (
    <>
      <Field label="Currency" htmlFor="settings-currency">
        <select id="settings-currency" className="input" value={currency} onChange={(e) => updateSettings({ currency: e.target.value as Currency })}>
          {CURRENCIES.map((code) => <option key={code} value={code}>{code}, {currencyName(code)}</option>)}
        </select>
        <p className="field-note">Only the sign changes. Amounts you already saved are not converted.</p>
      </Field>
      <Check label="Hide cents" checked={hideCents} onChange={(e) => updateSettings({ hideCents: e.target.checked })} />
      <div>
        <Choice label="Calendars start on" options={[{ on: firstDay === 1, set: () => updateSettings({ firstDay: 1 }), text: 'Monday' }, { on: firstDay === 0, set: () => updateSettings({ firstDay: 0 }), text: 'Sunday' }]} />
        <p className="field-note">Weekly habits and the weekly review always run from Monday to Sunday.</p>
      </div>
    </>
  );
}
