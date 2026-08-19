import { Component, type ErrorInfo, type ReactNode } from 'react';
import { logEvent } from '../lib/errorLog';
import { PrimaryButton } from './PrimaryButton';

interface ErrorBoundaryProps {
  /** Name of the subsystem this boundary guards, e.g. "Hand tracking". Shown in the recovery message. */
  subsystem: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Spec section 57: if a subsystem crashes, restart only that subsystem —
 * never take down the whole app. Wrap any screen region that depends on
 * camera/hand-tracking/audio rendering in one of these.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logEvent(this.props.subsystem, 'critical', error.message, { stack: (info.componentStack ?? '').slice(0, 500) });
  }

  private handleRestart = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex flex-col items-center gap-4 rounded-airband-xl bg-airband-surface p-8 text-center">
        <span aria-hidden="true" className="text-4xl">
          ⚠
        </span>
        <h2 className="text-xl font-bold">{this.props.subsystem} stopped.</h2>
        <p className="text-airband-text-muted">Let's give it another try — the rest of AIRBAND is still working.</p>
        <PrimaryButton onClick={this.handleRestart}>Restart {this.props.subsystem}</PrimaryButton>
      </div>
    );
  }
}
