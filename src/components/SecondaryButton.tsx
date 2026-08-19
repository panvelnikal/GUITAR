import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface SecondaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

/** A quieter action, e.g. "More options" or a recovery button that isn't the default choice. */
export function SecondaryButton({ children, className = '', ...rest }: SecondaryButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-airband-lg border-2 border-airband-text-muted/40
        bg-transparent px-6 text-base font-semibold text-airband-text transition
        hover:border-airband-text-muted hover:bg-white/5 active:scale-[0.98]
        disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
