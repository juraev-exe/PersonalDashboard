import type { ComponentType, ReactNode } from 'react';
import type { LucideProps } from 'lucide-react';
import type { Tone } from '../layout/navConfig';

/** The top of a card: a coloured icon, the title, one line about it, and what you can do. */
export default function CardHead({ icon: Icon, tone, title, subtitle, children }: {
  icon: ComponentType<LucideProps>;
  tone?: Tone;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="card-head">
      <span className="tone-icon" data-tone={tone}><Icon size={18} /></span>
      <div className="min-w-0 flex-1">
        <h2 className="card-title">{title}</h2>
        {subtitle && <p className="card-sub">{subtitle}</p>}
      </div>
      {children && <div className="card-head-actions">{children}</div>}
    </header>
  );
}
