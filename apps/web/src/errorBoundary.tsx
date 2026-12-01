import React from 'react';
import { request } from './api';

type Props = { children: React.ReactNode; resetKey?: string };
type State = { error: Error | null };

/**
 * Catches a rendering error in one screen, shows a way back instead of a
 * blank page, and reports it to the server (the assistant service's
 * client-error route, which logs it with the service's errors).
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

const REDACTIONS: Array<[RegExp, string]> = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  [/\+?\d[\d\s().-]{7,}\d/g, '[number]'],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[token]'],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]'],
];

/** Removes personal identifiers and tokens before anything leaves the browser. */
function scrub(text: string | undefined, max: number): string | undefined {
  if (!text) return undefined;
  return REDACTIONS.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), text).slice(0, max);
}

let reportsSent = 0;
const MAX_REPORTS_PER_PAGE = 20;

/** Reports a browser error: a structured console line, and the server when signed in. */
export function reportClientError(
  error: unknown,
  componentStack?: string,
  kind: 'render' | 'uncaught' | 'rejection' = 'render'
) {
  const err = error instanceof Error ? error : new Error(String(error));
  const report = {
    kind,
    name: (err.name || 'Error').slice(0, 120),
    message: scrub(err.message, 1000) ?? '',
    stack: scrub(err.stack, 4000),
    componentStack: scrub(componentStack, 4000),
    route: (scrub(window.location.hash.split('?')[0] || '/', 200) ?? '/'),
  };
  console.error('[client-error]', report);
  if (reportsSent >= MAX_REPORTS_PER_PAGE) return;
  reportsSent += 1;
  void request('assistant', '/assistant/client-errors', {
    method: 'POST',
    body: report,
    once: true,
    timeoutMs: 10_000,
  }).catch(failure => console.warn('[client-error] report not sent', failure instanceof Error ? failure.message : failure));
}

/** Errors outside React rendering (event handlers, promises) are reported the same way. */
export function installGlobalErrorReporting() {
  window.addEventListener('error', event => reportClientError(event.error ?? event.message, undefined, 'uncaught'));
  window.addEventListener('unhandledrejection', event => reportClientError(event.reason, undefined, 'rejection'));
}
