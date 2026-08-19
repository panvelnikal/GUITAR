import type { ReactNode } from 'react';
import { HelpButton } from './HelpButton';

interface ScreenShellProps {
  children: ReactNode;
  helpTopicId?: string;
}

/** Common full-screen layout: centered content, one column, help always available. */
export function ScreenShell({ children, helpTopicId }: ScreenShellProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-12 text-center">
      <HelpButton topicId={helpTopicId} />
      <div className="flex w-full max-w-xl flex-col items-center gap-6">{children}</div>
    </main>
  );
}
