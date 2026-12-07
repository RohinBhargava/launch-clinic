import React, { useEffect, useState } from 'react';
import { messageOf } from './api';
import { demoRoles } from './demo';
import { resetTime, startSandbox, switchSandboxRole, useSandbox, type Sandbox, type SandboxRole } from './sandbox';
import type { Clinics } from './shell';

/* The strip above every signed-in screen of a sandbox: when it resets, that
   everything is made up, and who else you can be in it. */

const roleName = (id: SandboxRole) => {
  const role = demoRoles.find(candidate => candidate.id === id);
  return role ? `${role.who} at ${role.where === 'Both clinics' ? 'both clinics' : role.where}` : id;
};

function useEnded(sandbox: Sandbox | undefined) {
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    setEnded(false);
    if (!sandbox) return;
    const left = new Date(sandbox.expiresAt).getTime() - Date.now();
    if (left <= 0) {
      setEnded(true);
      return;
    }
    // Timers cannot wait longer than about 24 days; a sandbox lives hours.
    const timer = window.setTimeout(() => setEnded(true), Math.min(left, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [sandbox?.sandboxId, sandbox?.expiresAt]);
  return ended;
}

export function SandboxBanner({ clinics }: { clinics: Clinics }) {
  const status = useSandbox(clinics.user?.id ?? null);
  const sandbox = status?.sandbox;
  const ended = useEnded(sandbox);
  const [busy, setBusy] = useState<SandboxRole | null>(null);
  const [error, setError] = useState('');
  if (!sandbox) return null;

  const act = async (role: SandboxRole, how: (role: SandboxRole) => Promise<void>) => {
    setBusy(role);
    setError('');
    try {
      await how(role);
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(null);
    }
  };

  if (ended)
    return (
      <div className="sandbox-bar sandbox-bar-ended" role="status">
        <p>
          <strong>This sandbox has been reset.</strong> Everything in it is being deleted.
        </p>
        <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => act(sandbox.role, startSandbox)}>
          {busy ? 'Setting up…' : 'Start a new one'}
        </button>
        {error && <span className="sandbox-bar-error">{error}</span>}
      </div>
    );

  return (
    <div className="sandbox-bar" role="region" aria-label="Your demo sandbox">
      <p>
        <strong>This sandbox resets at {resetTime(sandbox.expiresAt)}.</strong> Everything here is made up, and only you
        can see it. You are signed in as: {roleName(sandbox.role)}.
      </p>
      <div className="sandbox-bar-switch" role="group" aria-label="Be someone else in this sandbox">
        <span className="muted small">Be</span>
        {demoRoles
          .filter(role => role.id !== sandbox.role)
          .map(role => (
            <button
              key={role.id}
              type="button"
              className="btn btn-small"
              disabled={Boolean(busy)}
              onClick={() => act(role.id, switchSandboxRole)}
            >
              {busy === role.id ? 'Switching…' : `${role.who} · ${role.where}`}
            </button>
          ))}
      </div>
      {error && <span className="sandbox-bar-error" role="alert">{error}</span>}
    </div>
  );
}

/** True when the signed-in visitor is in a sandbox (payment account setup is restricted there). */
export function useInSandbox(clinics: Clinics | null) {
  return Boolean(useSandbox(clinics?.user?.id ?? null)?.sandbox);
}
