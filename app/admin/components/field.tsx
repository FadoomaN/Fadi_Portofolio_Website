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

type TextFieldProps = {
  label: string;
  value: string;
  problem?: string;
  hint?: string;
  type?: string;
  max?: number;
  /** What applies while the field is empty. */
  placeholder?: string;
  onChange: (value: string) => void;
};

export function TextField({
  label,
  value,
  problem,
  hint,
  type = 'text',
  max = 2000,
  placeholder,
  onChange,
}: TextFieldProps) {
  return (
    <FieldFrame label={label} problem={problem} hint={hint}>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        maxLength={type === 'date' ? undefined : max}
        aria-invalid={Boolean(problem)}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldFrame>
  );
}

export function NumberField({
  label,
  value,
  problem,
  hint,
  min,
  max,
  onChange,
}: Omit<TextFieldProps, 'value' | 'type' | 'onChange'> & {
  value: unknown;
  min: number;
  onChange: (value: number | null) => void;
}) {
  return (
    <FieldFrame label={label} problem={problem} hint={hint}>
      <input
        type="number"
        min={min}
        max={max}
        value={String(value ?? '')}
        aria-invalid={Boolean(problem)}
        onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}
      />
    </FieldFrame>
  );
}

type RangeFieldProps = {
  label: string;
  value: number;
  limits: readonly [min: number, max: number];
  unit?: string;
  hint?: string;
  onChange: (value: number) => void;
};

/** A number that is easier to find by trying than to know. */
export function RangeField({ label, value, limits: [min, max], unit = '%', hint, onChange }: RangeFieldProps) {
  return (
    <FieldFrame label={label} hint={hint}>
      <span className="admin-range">
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output>
          {value}
          {unit}
        </output>
      </span>
    </FieldFrame>
  );
}

type SelectFieldProps = {
  label: string;
  value: string;
  options: ReadonlyArray<readonly [value: string, name: string]>;
  problem?: string;
  hint?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

export function SelectField({ label, value, options, problem, hint, disabled, onChange }: SelectFieldProps) {
  return (
    <FieldFrame label={label} problem={problem} hint={hint}>
      <select
        value={value}
        disabled={disabled}
        aria-invalid={Boolean(problem)}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map(([option, name]) => (
          <option key={option} value={option}>
            {name}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="admin-check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

/** A field for formatted text. It is no label, because a click on one would press the first toolbar button. */
export function RichField({ label, problem, hint, children }: FrameProps) {
  return (
    <div className={`admin-field is-wide${problem ? ' has-problem' : ''}`} role="group" aria-label={label}>
      <span>{label}</span>
      {children}
      {(problem || hint) && <small>{problem || hint}</small>}
    </div>
  );
}
