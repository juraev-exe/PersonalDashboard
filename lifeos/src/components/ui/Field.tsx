import type { ReactNode } from 'react';

/** A form control with its name above it. */
export default function Field({ label, htmlFor, action, children }: { label: string; htmlFor?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={htmlFor} className="field-label">{label}</label>
        {action}
      </div>
      {children}
    </div>
  );
}
