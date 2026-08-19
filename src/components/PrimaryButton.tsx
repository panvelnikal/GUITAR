import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  loading?: boolean;
}

/**
 * The ONE obvious primary action for a screen (spec section 5/6).
 * Large touch target, clear active/disabled/loading states communicated
 * by more than color alone (spec section 41).
 */
export function PrimaryButton({ children, loading = false, disabled, className = '', ...rest }: PrimaryButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading}
      className={`inline-flex min-h-16 min-w-48 items-center justify-center gap-3 rounded-airband-xl bg-airband-primary
        px-8 text-xl font-bold text-airband-primary-ink shadow-lg shadow-black/20 transition
        hover:brightness-105 active:scale-[0.98]
        disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100 ${className}`}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

function Spinner() {
  return (
    <span
      className="h-5 w-5 animate-spin rounded-full border-[3px] border-airband-primary-ink/30 border-t-airband-primary-ink"
      aria-hidden="true"
    />
  );
}
