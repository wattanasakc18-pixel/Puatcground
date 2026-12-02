import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-gradient-to-r from-cobalt to-indigo-600 text-white shadow-sm shadow-cobalt/25 hover:shadow-md hover:shadow-cobalt/30 hover:brightness-105 hover:-translate-y-0.5',
  secondary: 'bg-white border border-line text-ink hover:border-cobalt/35 hover:bg-cobalt/[0.03] hover:text-cobalt shadow-2xs',
  danger: 'bg-gradient-to-r from-coral to-rose-600 text-white shadow-sm shadow-coral/25 hover:shadow-md hover:shadow-coral/30 hover:brightness-105 hover:-translate-y-0.5',
  ghost: 'text-ink/80 hover:text-ink hover:bg-cobalt/8',
};

export default function Button({ variant = 'primary', loading = false, disabled, className = '', children, ...rest }) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-xl font-semibold btn-press disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
