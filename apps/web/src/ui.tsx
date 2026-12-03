import React, { useCallback, useEffect, useRef, useState } from 'react';
import { messageOf } from './api';
import { noteFailure } from './failures';

/* Small shared pieces: status pill, loading / empty / error blocks, formatters. */

export const Pill = ({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'plain'; children: React.ReactNode }) => (
  <span className={`pill pill-${tone}`}>{children}</span>
);

export const DemoFoot = () => (
  <footer className="demo-foot">Launch Clinic is a demo. Every patient is made up. Nothing here is medical advice.</footer>
);

export const Loading = ({ children = 'Loading…' }: { children?: React.ReactNode }) => (
  <p className="state" role="status">
    {children}
  </p>
);

/** Nothing to show yet: say so, and say what to do about it. */
export const Empty = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="empty">
    <p>{children}</p>
    {action}
  </div>
);

export function Failed({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="state state-bad" role="alert">
      <span>{message}</span>
      {retry && (
        <button type="button" className="ghost-btn" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}

export const Note = ({ tone, children }: { tone: 'ok' | 'bad'; children: React.ReactNode }) => (
  <p className={`note note-${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
    {children}
  </p>
);

/** Loads data when the screen opens and whenever `deps` change. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const run = useRef(0);
  const reload = useCallback(() => {
    const mine = ++run.current;
    setState(previous => ({ data: previous.data, loading: true }));
    load().then(
      data => mine === run.current && setState({ data, loading: false }),
      error => mine === run.current && setState({ error: messageOf(error), loading: false }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(reload, [reload]);
  return { ...state, reload };
}

/** One button press: busy, then a result or a readable failure. */
export function useAction<T>() {
  const [state, setState] = useState<{ busy: boolean; result?: T; error?: string }>({ busy: false });
  const run = async (action: () => Promise<T>) => {
    setState({ busy: true });
    try {
      const result = await action();
      setState({ busy: false, result });
      return result;
    } catch (error) {
      setState({ busy: false, error: messageOf(error) });
      return undefined;
    }
  };
  return { ...state, run, reset: () => setState({ busy: false }) };
}

export function money(cents: number) {
  const amount = (Math.abs(cents) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  return cents < 0 ? `−${amount}` : amount;
}

const zone = (timeZone?: string) => {
  if (!timeZone) return {};
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return { timeZone };
  } catch (error) {
    noteFailure(`time zone ${timeZone}; using this browser's`, error);
    return {};
  }
};
export const timeOf = (iso: string, timeZone?: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, ...zone(timeZone) });
export const dayKey = (iso: string | Date, timeZone?: string) =>
  new Date(iso).toLocaleDateString('en-CA', zone(timeZone));
export const dayOf = (iso: string, timeZone?: string) =>
  new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...zone(timeZone) });
export const dateTimeOf = (iso: string, timeZone?: string) => `${dayOf(iso, timeZone)} · ${timeOf(iso, timeZone)}`;

export const visitTypes = {
  'new-patient': 'New patient',
  'follow-up': 'Follow-up',
  telehealth: 'Telehealth',
  procedure: 'Procedure',
} as const;
