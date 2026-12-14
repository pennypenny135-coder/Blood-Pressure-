import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';
import { CATEGORY_META, type Category } from '../lib/classify';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900 border-2 border-teal-700',
  secondary: 'bg-white text-teal-800 border-2 border-teal-700 hover:bg-teal-50 active:bg-teal-100',
  danger: 'bg-red-700 text-white border-2 border-red-700 hover:bg-red-800 active:bg-red-900',
  ghost: 'bg-transparent text-teal-800 border-2 border-transparent hover:bg-teal-100',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  full?: boolean;
}

export function Button({ variant = 'primary', full, className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant],
        full && 'w-full',
        className
      )}
      {...props}
    />
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('rounded-2xl border border-teal-100 bg-white p-4 shadow-sm sm:p-5', className)}>{children}</section>;
}

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('mb-3 text-xl font-bold text-teal-900', className)}>{children}</h2>;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-2">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              'min-h-12 rounded-xl border-2 px-3 text-base font-semibold transition-colors',
              selected ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-teal-600'
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function CategoryBadge({ category, className }: { category: Category; className?: string }) {
  const meta = CATEGORY_META[category];
  return (
    <span
      className={cn('inline-flex items-center rounded-full border px-3 py-0.5 text-sm font-bold', className)}
      style={{ background: meta.badgeBg, color: meta.badgeText, borderColor: meta.solid }}
    >
      {meta.label}
    </span>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-base font-semibold text-slate-800">
      {children}
    </label>
  );
}

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-base font-medium text-red-700">
      {children}
    </p>
  );
}

export const inputClass =
  'h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700';

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-teal-200 bg-white px-4 py-10 text-center">
      <p className="text-lg font-semibold text-slate-700">{title}</p>
      {hint && <p className="mt-1 text-base text-slate-500">{hint}</p>}
    </div>
  );
}
