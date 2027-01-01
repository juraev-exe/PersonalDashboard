import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Tone } from '../layout/navConfig';
import Rolling from './Rolling';

/** One number with its name, on a coloured tile. */
export default function StatTile({ icon: Icon, tone, label, value, note }: { icon: LucideIcon; tone: Tone; label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <section className="stat" data-tone={tone} aria-label={label} style={{ minHeight: 128 }}>
      <div className="stat-top">
        <span className="stat-icon"><Icon size={17} /></span>
        <h2 className="stat-title">{label}</h2>
      </div>
      <p className="stat-value figure">{typeof value === 'string' || typeof value === 'number' ? <Rolling text={String(value)} /> : value}</p>
      {note && <p className="stat-note">{note}</p>}
    </section>
  );
}
