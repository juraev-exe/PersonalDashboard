import type { InputHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

export function Choice({ label, options }: { label: string; options: { on: boolean; set: () => void; text: string; icon?: LucideIcon }[] }) {
  return (
    <div>
      <p className="field-label">{label}</p>
      <div className="segmented" role="group" aria-label={label}>
        {options.map(({ on, set, text, icon: Icon }) => <button key={text} type="button" className="flex-1" aria-pressed={on} onClick={set}>{Icon && <Icon size={15} />} {text}</button>)}
      </div>
    </div>
  );
}

export function Check({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-center gap-2.5 text-[14px] text-foreground cursor-pointer">
      <input type="checkbox" className="size-5! shrink-0 cursor-pointer" style={{ accentColor: 'var(--primary)' }} {...input} />
      {label}
    </label>
  );
}
