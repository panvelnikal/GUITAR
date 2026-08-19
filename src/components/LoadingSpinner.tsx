interface LoadingSpinnerProps {
  label: string;
}

/** Always paired with plain-language text, never a bare spinner (spec section 41). */
export function LoadingSpinner({ label }: LoadingSpinnerProps) {
  return (
    <div className="flex flex-col items-center gap-4" role="status">
      <span
        className="h-10 w-10 animate-spin rounded-full border-4 border-airband-text-muted/30 border-t-airband-primary"
        aria-hidden="true"
      />
      <p className="text-airband-text-muted">{label}</p>
    </div>
  );
}
