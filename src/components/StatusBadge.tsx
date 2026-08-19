import type { ReadinessStatus } from '../types';

// Spec section 41: never communicate state with color alone — always
// pair color with an icon and text.

const CONFIG: Record<ReadinessStatus, { icon: string; label: string; className: string }> = {
  idle: { icon: '○', label: 'Not started', className: 'text-airband-text-muted' },
  checking: { icon: '●', label: 'Checking…', className: 'text-airband-warning' },
  ready: { icon: '✓', label: 'Ready', className: 'text-airband-accent' },
  warning: { icon: '⚠', label: 'Try again', className: 'text-airband-warning' },
  error: { icon: '✕', label: "Couldn't start", className: 'text-airband-danger' },
};

interface StatusBadgeProps {
  status: ReadinessStatus;
  /** Overrides the default label, e.g. "Camera ready". */
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const config = CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-semibold ${config.className}`}>
      <span aria-hidden="true">{config.icon}</span>
      <span>{label ?? config.label}</span>
    </span>
  );
}
