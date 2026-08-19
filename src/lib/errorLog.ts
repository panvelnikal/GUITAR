// Structured client-side logging (spec section 56).
// Never log raw microphone audio, camera frames, or personal data here —
// only safe diagnostic context (component name, severity, a short message).

export type LogSeverity = 'info' | 'warning' | 'error' | 'critical';

export interface LogEntry {
  timestamp: number;
  component: string;
  severity: LogSeverity;
  message: string;
  context?: Record<string, string | number | boolean>;
}

const MAX_ENTRIES = 200;
const entries: LogEntry[] = [];

export function logEvent(
  component: string,
  severity: LogSeverity,
  message: string,
  context?: LogEntry['context'],
): LogEntry {
  const entry: LogEntry = { timestamp: Date.now(), component, severity, message, context };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) entries.shift();

  if (import.meta.env.DEV) {
    const method = severity === 'critical' || severity === 'error' ? 'error' : severity === 'warning' ? 'warn' : 'log';
    console[method](`[${component}] ${message}`, context ?? '');
  }

  return entry;
}

export function getRecentLogs(): readonly LogEntry[] {
  return entries;
}

export function clearLogs(): void {
  entries.length = 0;
}
