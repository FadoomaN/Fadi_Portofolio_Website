import type { ReactNode } from 'react';

type FrameProps = { label: string; problem?: string; hint?: string; children: ReactNode };

/** One labelled field. A problem takes the place of the hint. */
export function FieldFrame({ label, problem, hint, children }: FrameProps) {
  return (
    <label className={`admin-field${problem ? ' has-problem' : ''}`}>
      <span>{label}</span>
      {children}
      {(problem || hint) && <small>{problem || hint}</small>}
    </label>
  );
}

type TextFieldProps = { label: string; value: string; problem?: string; hint?: string; type?: string; max?: number; onChange: (value: string) => void };

export function TextField({ label, value, problem, hint, type = 'text', max = 2000, onChange }: TextFieldProps) {
  return (
    <FieldFrame label={label} problem={problem} hint={hint}>
      <input type={type} value={value} maxLength={type === 'date' ? undefined : max} aria-invalid={Boolean(problem)} onChange={(event) => onChange(event.target.value)} />
    </FieldFrame>
  );
}

export function NumberField({ label, value, problem, hint, min, max, onChange }: Omit<TextFieldProps, 'value' | 'type' | 'onChange'> & { value: unknown; min: number; onChange: (value: number | null) => void }) {
  return (
    <FieldFrame label={label} problem={problem} hint={hint}>
      <input type="number" min={min} max={max} value={String(value ?? '')} aria-invalid={Boolean(problem)} onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))} />
    </FieldFrame>
  );
}
