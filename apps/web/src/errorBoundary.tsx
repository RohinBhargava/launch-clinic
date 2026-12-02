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

/** The screens a report may name; anything else in the address is never sent. */
const KNOWN_SCREENS = new Set(['', 'account', 'visits', 'patients', 'shop', 'assistant']);

/**
 * The screen the error happened on, as one of the app's known screen names.
 * The address bar can hold anything a person typed, so nothing from it is
 * sent except a match against that list.
 */
export function screenName(hash: string = window.location.hash): string {
  const first = hash.replace(/^#?\/?/, '').split(/[/?]/)[0] ?? '';
  return KNOWN_SCREENS.has(first) ? `/${first}` : '/other';
}

/**
 * Only the code locations of a stack ("at f (file:line:col)", or Firefox's
 * "f@file:line:col"). The first line of a stack repeats the error message,
 * which can quote what was on screen, so it is never included.
 */
export function stackFrames(stack: string | undefined): string | undefined {
  if (!stack) return undefined;
  const frames = stack
    .split('\n')
    .map(line => line.trim())
    .filter(line => /^at\s/.test(line) || /^[\w$.<>]*@\S+:\d+:\d+$/.test(line))
    .slice(0, 30);
  return frames.length ? frames.join('\n').slice(0, 4000) : undefined;
}

/** A stable short hash of the error, so repeats group without sending its text. */
async function fingerprint(err: Error): Promise<string> {
  const data = new TextEncoder().encode(`${err.name}:${err.message}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest).slice(0, 8), byte => byte.toString(16).padStart(2, '0')).join('');
}

let reportsSent = 0;
const MAX_REPORTS_PER_PAGE = 20;

/**
 * Reports a browser error to the server: its type, a fingerprint, the code
 * locations and the screen. The message never leaves the browser; it is only
 * shown in this browser's own console.
 */
export function reportClientError(
  error: unknown,
  componentStack?: string,
  kind: 'render' | 'uncaught' | 'rejection' = 'render'
) {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error('[client-error]', err);
  if (reportsSent >= MAX_REPORTS_PER_PAGE) return;
  reportsSent += 1;
  void fingerprint(err)
    .then(hash =>
      request('assistant', '/assistant/client-errors', {
        method: 'POST',
        body: {
          kind,
          name: (err.name || 'Error').slice(0, 120),
          fingerprint: hash,
          stack: stackFrames(err.stack),
          componentStack: stackFrames(componentStack),
          route: screenName(),
        },
        once: true,
        timeoutMs: 10_000,
      })
    )
    .catch(failure => console.warn('[client-error] report not sent', failure instanceof Error ? failure.message : failure));
}

/** Errors outside React rendering (event handlers, promises) are reported the same way. */
export function installGlobalErrorReporting() {
  window.addEventListener('error', event => reportClientError(event.error ?? event.message, undefined, 'uncaught'));
  window.addEventListener('unhandledrejection', event => reportClientError(event.reason, undefined, 'rejection'));
}
