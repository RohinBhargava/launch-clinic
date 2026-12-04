import { useEffect, useState } from 'react';
import { forgetToken } from './api';
import { noteFailure } from './failures';
import type { DemoRole } from './demo';

/* "Try the demo": a private sandbox per visitor.

   IAM makes a copy of both demo clinics (same people, same patients and
   visits), signs the visitor in as the person they picked, and deletes the
   whole copy when it ends. These calls go to IAM, next to its sign-in routes,
   so the cookie it sets is the ordinary sign-in cookie. */

export type SandboxRole = DemoRole['id'];

export type Sandbox = {
  sandboxId: string;
  role: SandboxRole;
  expiresAt: string;
  lifetimeMinutes: number;
};

export type SandboxStatus = { enabled: boolean; lifetimeMinutes: number; sandbox?: Sandbox };

// The same address the sign-in client uses (see auth.ts): unset on a
// published website (IAM is on its own address), the local IAM in development.
const iamSetting = import.meta.env.VITE_IAM_URL ?? (import.meta.env.DEV ? 'http://localhost:8000' : '');
const sandboxUrl = (path = '') =>
  new URL(`${(iamSetting || '').replace(/\/+$/, '')}/api/demo-sandbox${path}`, window.location.origin).href;

const SANDBOX_TIMEOUT_MS = 30_000;

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(sandboxUrl(path), {
      method,
      credentials: 'include',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      // Setting up a sandbox copies two clinics; past this, give up and say so.
      signal: AbortSignal.timeout(SANDBOX_TIMEOUT_MS),
    });
  } catch {
    throw new Error('We can’t reach the demo just now. Check your connection and try again.');
  }
  const text = await response.text();
  if (!response.ok) {
    if (response.status === 404) throw new Error('One-click sandboxes are not switched on here. Sign in with the demo password instead.');
    throw new Error(text && text.length < 300 ? text : 'The demo could not be set up just now. Try again in a minute.');
  }
  return JSON.parse(text) as T;
}

// One answer shared by every component, refreshed when the session changes.
let latest: SandboxStatus | null = null;
let loadedFor: string | null | undefined;
let loading: Promise<SandboxStatus> | null = null;
const listeners = new Set<(status: SandboxStatus) => void>();

export function loadSandboxStatus(force = false): Promise<SandboxStatus> {
  if (!force && latest) return Promise.resolve(latest);
  if (!force && loading) return loading;
  loading = call<SandboxStatus>('GET', '').then(
    status => {
      latest = status;
      loading = null;
      listeners.forEach(listener => listener(status));
      return status;
    },
    error => {
      loading = null;
      noteFailure('demo sandbox status; showing the password sign-in only', error);
      // Unreachable or an older IAM: behave as if there were no sandboxes.
      const off = { enabled: false, lifetimeMinutes: 0 };
      latest = off;
      return off;
    },
  );
  return loading;
}

/** Sandboxes on this website, and the one the signed-in visitor is in (if any). */
export function useSandbox(userId: string | null) {
  const [status, setStatus] = useState<SandboxStatus | null>(latest);
  useEffect(() => {
    listeners.add(setStatus);
    // Asked again only when the person signed in changes.
    const changed = loadedFor !== userId;
    loadedFor = userId;
    void loadSandboxStatus(changed).then(setStatus);
    return () => void listeners.delete(setStatus);
  }, [userId]);
  return status;
}

/** After the cookie changed: start the app again, signed in as the new person, on Today. */
function reopen() {
  forgetToken();
  window.location.hash = '#/today';
  window.location.reload();
}

export async function startSandbox(role: SandboxRole): Promise<void> {
  await call<Sandbox>('POST', '', { role });
  reopen();
}

export async function switchSandboxRole(role: SandboxRole): Promise<void> {
  await call<Sandbox>('POST', '/switch', { role });
  reopen();
}

export const resetTime = (expiresAt: string) =>
  new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(expiresAt));

export const lifetimeWords = (minutes: number) =>
  minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? '' : 's'}` : `${minutes} minutes`;
