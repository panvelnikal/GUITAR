import type { RecoverableError } from '../types';
import { PrimaryButton } from './PrimaryButton';
import { SecondaryButton } from './SecondaryButton';

interface RecoverablePromptProps {
  error: RecoverableError;
  onAction: (action: string) => void;
}

/**
 * Every error state must explain what happened and offer a way forward
 * (spec section 7) — never a blank screen or a raw error code.
 */
export function RecoverablePrompt({ error, onAction }: RecoverablePromptProps) {
  const [primaryAction, ...rest] = error.actions;
  return (
    <div
      role="alert"
      className="flex max-w-md flex-col items-center gap-4 rounded-airband-xl bg-airband-surface p-8 text-center shadow-xl"
    >
      <span aria-hidden="true" className="text-4xl">
        ⚠
      </span>
      <h2 className="text-2xl font-bold">{error.title}</h2>
      <p className="text-airband-text-muted">{error.message}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        {primaryAction && <PrimaryButton onClick={() => onAction(primaryAction)}>{primaryAction}</PrimaryButton>}
        {rest.map((action) => (
          <SecondaryButton key={action} onClick={() => onAction(action)}>
            {action}
          </SecondaryButton>
        ))}
      </div>
    </div>
  );
}
