import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-gradient-to-r from-cobalt to-indigo-600 text-white shadow-sm shadow-cobalt/25 hover:shadow-md hover:shadow-cobalt/30 hover:brightness-105 hover:-translate-y-0.5',
  secondary: 'bg-white border border-line text-ink hover:border-cobalt/35 hover:bg-cobalt/[0.03] hover:text-cobalt shadow-2xs',
  danger: 'bg-gradient-to-r from-coral to-rose-600 text-white shadow-sm shadow-coral/25 hover:shadow-md hover:shadow-coral/30 hover:brightness-105 hover:-translate-y-0.5',
  ghost: 'text-ink/80 hover:text-ink hover:bg-cobalt/8',
};

const SIZES = {
  sm: 'min-h-9 px-3 text-xs sm:text-sm',
  md: 'min-h-11 px-4',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold btn-press disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none ${SIZES[size] ?? SIZES.md} ${VARIANTS[variant] ?? VARIANTS.primary} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
