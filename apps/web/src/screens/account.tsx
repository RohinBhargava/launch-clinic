import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../auth';
import { demoLocked } from '../config';
import { forgetToken, messageOf, visitsApi } from '../api';
import { createClinic, signOut, switchClinic, type useClinics } from '../clinic';
import { DemoFoot, Failed, Loading, Note, Pill, useAction, useLoad } from '../ui';

type Clinics = ReturnType<typeof useClinics>;

const timezones = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'UTC',
];

function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: event.target.value });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      forgetToken();
      const result =
        mode === 'in'
          ? await auth.signIn.email({ email: form.email, password: form.password })
          : await auth.signUp.email({
              email: form.email,
              password: form.password,
              name: `${form.firstName} ${form.lastName}`.trim(),
              firstName: form.firstName,
              lastName: form.lastName,
            });
      if (result.error)
        setError(
          mode === 'in'
            ? 'Check your email and password and try again.'
            : result.error.message || 'We couldn’t create that account. Try again.',
        );
      else setForm({ ...form, password: '' });
    } catch {
      setError('We can’t reach the sign-in service. Check that it is running, then try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="screen narrow" onSubmit={submit}>
      <h1>{mode === 'in' ? 'Sign in' : 'Create an account'}</h1>
      {demoLocked ? (
        <Note tone="ok">
          <strong>Demo sign-in.</strong> This is a public demo with made-up patients. Sign in with one of the demo
          accounts you were given. New accounts and clinics can’t be created here, and everything is put back to its
          starting state every night.
        </Note>
      ) : (
        <p className="muted">This is a demo. Use any email; nothing is sent to it.</p>
      )}
      {mode === 'up' && (
        <div className="pair">
          <label>
            First name
            <input autoComplete="given-name" required value={form.firstName} onChange={set('firstName')} />
          </label>
          <label>
            Last name
            <input autoComplete="family-name" required value={form.lastName} onChange={set('lastName')} />
          </label>
        </div>
      )}
      <label>
        Email
        <input type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
      </label>
      <label>
        Password
        <input
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          required
          minLength={8}
          value={form.password}
          onChange={set('password')}
        />
      </label>
      <button disabled={busy}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
      {error && <p role="alert">{error}</p>}
      {!demoLocked && (
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setMode(mode === 'in' ? 'up' : 'in');
            setError('');
          }}
        >
          {mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
      )}
    </form>
  );
}

function ClinicDetails() {
  const clinic = useLoad(() => visitsApi.getClinic(), []);
  const save = useAction<unknown>();
  const [draft, setDraft] = useState<{ name: string; timezone: string } | null>(null);
  if (clinic.loading && !clinic.data) return <Loading>Loading clinic details…</Loading>;
  if (clinic.error) return <Failed message={clinic.error} retry={clinic.reload} />;
  if (!clinic.data) return null;
  const value = draft ?? { name: clinic.data.name, timezone: clinic.data.timezone };
  const zones = timezones.includes(value.timezone) ? timezones : [value.timezone, ...timezones];
  return (
    <form
      className="mock wide-mock"
      onSubmit={async event => {
        event.preventDefault();
        if ((await save.run(() => visitsApi.setClinic(value))) !== undefined) {
          setDraft(null);
          clinic.reload();
        }
      }}
    >
      <div className="panel-head">
        <span>Clinic details</span>
        {!clinic.data.configured && <Pill tone="warn">Not saved yet</Pill>}
      </div>
      <p className="muted small">Reminders show this name and use this time zone.</p>
      <label>
        Name on reminders
        <input required value={value.name} onChange={event => setDraft({ ...value, name: event.target.value })} />
      </label>
      <label>
        Time zone
        <select value={value.timezone} onChange={event => setDraft({ ...value, timezone: event.target.value })}>
          {zones.map(zone => (
            <option key={zone}>{zone}</option>
          ))}
        </select>
      </label>
      <div className="row-actions">
        <button className="solid-btn" disabled={save.busy}>
          {save.busy ? 'Saving…' : 'Save'}
        </button>
      </div>
      {save.error && <Note tone="bad">{save.error}</Note>}
      {save.result !== undefined && !save.error && <Note tone="ok">Saved.</Note>}
    </form>
  );
}

export function Account({ clinics }: { clinics: Clinics }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  if (clinics.sessionPending) return <Loading>Checking your account…</Loading>;
  if (clinics.sessionError && !clinics.user)
    return (
      <div className="screen narrow">
        <Failed message="We couldn’t connect to your account." retry={() => void clinics.retrySession()} />
      </div>
    );
  if (!clinics.user) return <SignIn />;

  const act = async (label: string, action: () => Promise<void>, then?: () => void) => {
    setBusy(label);
    setError('');
    try {
      await action();
      then?.();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="screen narrow">
      <h1>{clinics.active ? 'Your account' : 'Pick a clinic'}</h1>
      <p className="muted">
        Signed in as {clinics.user.email}. {clinics.active ? '' : 'Each clinic sees only its own patients and visits.'}
      </p>

      <div className="mock wide-mock">
        <div className="panel-head">
          <span>Your clinics</span>
        </div>
        {clinics.clinicsPending && <Loading>Loading your clinics…</Loading>}
        {clinics.clinicsError && <Failed message={clinics.clinicsError} />}
        {!clinics.clinicsPending && !clinics.clinicsError && clinics.clinics.length === 0 && (
          <p className="state">
            {demoLocked ? 'This account is not in a clinic. Sign in with one of the demo accounts.' : 'You are not in a clinic yet. Create one below.'}
          </p>
        )}
        {clinics.clinics.map(clinic => (
          <div className="mock-row" key={clinic.id}>
            <span>{clinic.name}</span>
            {clinic.id === clinics.activeId ? (
              <span className="row-end">
                <Pill tone="ok">Active</Pill>
              </span>
            ) : (
              <button
                type="button"
                className="ghost-btn"
                disabled={Boolean(busy)}
                onClick={() => act(clinic.id, () => switchClinic(clinic.id), () => navigate('/visits'))}
              >
                {busy === clinic.id ? 'Opening…' : 'Open'}
              </button>
            )}
          </div>
        ))}
        {!demoLocked && (
          <form
            className="inline-form"
            onSubmit={event => {
              event.preventDefault();
              void act('create', () => createClinic(name.trim()), () => {
                setName('');
                navigate('/visits');
              });
            }}
          >
            <label className="grow">
              <span className="sr-only">New clinic name</span>
              <input required placeholder="New clinic name" value={name} onChange={event => setName(event.target.value)} />
            </label>
            <button className="solid-btn" disabled={Boolean(busy)}>
              {busy === 'create' ? 'Creating…' : 'Create clinic'}
            </button>
          </form>
        )}
        {error && <Note tone="bad">{error}</Note>}
      </div>

      {clinics.activeId && <ClinicDetails key={clinics.activeId} />}

      <div className="row-actions">
        <button type="button" className="ghost-btn" disabled={Boolean(busy)} onClick={() => act('out', signOut)}>
          {busy === 'out' ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
      <DemoFoot />
    </div>
  );
}
