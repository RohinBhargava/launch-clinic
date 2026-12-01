import React from 'react';

type Props = { children: React.ReactNode; resetKey?: string };
type State = { error: Error | null };

/**
 * Catches a rendering error in one screen, shows a way back instead of a
 * blank page, and reports it (to the browser console, where the hosting
 * platform's browser log collection picks it up).
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    reportClientError(error, info.componentStack ?? undefined);
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="screen narrow" role="alert">
        <h1>Something went wrong on this page</h1>
        <p className="muted">The rest of the app still works. Try again, or go back to the start.</p>
        <div className="row-actions">
          <button type="button" className="solid-btn" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
          <a className="ghost-btn" href="#/">
            Go home
          </a>
        </div>
      </section>
    );
  }
}

/** One structured line per browser error, with where it happened. */
export function reportClientError(error: unknown, componentStack?: string) {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error('[client-error]', {
    message: err.message,
    name: err.name,
    stack: err.stack,
    componentStack,
    route: window.location.hash || '/',
    at: new Date().toISOString(),
  });
}

/** Errors outside React rendering (event handlers, promises) are reported the same way. */
export function installGlobalErrorReporting() {
  window.addEventListener('error', event => reportClientError(event.error ?? event.message));
  window.addEventListener('unhandledrejection', event => reportClientError(event.reason));
}
