import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { auth } from '../auth';
import { demoLocked } from '../config';
import { forgetToken, messageOf, visitsApi } from '../api';
import { createClinic, signOut, switchClinic, type useClinics } from '../clinic';
import { DemoFoot, Failed, Loading, Note, Pill, useAction, useLoad } from '../ui';
import { productName as productLabel } from '../product';
import { noteFailure } from '../failures';
import { PageHead } from '../shell';
import { demoRoles } from '../demo';

// Where to go once a sign-in succeeds. The page frame changes at that moment
// (top bar to sidebar), which remounts this screen, so it lives out here.
let goAfterSignIn: string | null = null;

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

// One message for every failed sign-up, so the form never says whether an
// address already has an account.
const signUpFailed =
  'We couldn’t create that account or sign you in with it. If you already have an account, sign in instead.';

function SignIn() {
  const [params] = useSearchParams();
  const location = useLocation();
  const state: unknown = location.state;
  const from = state && typeof state === 'object' && 'from' in state && typeof state.from === 'string' ? state.from : undefined;
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const picked = demoRoles.find(role => role.id === params.get('as'));
  const [form, setForm] = useState({ firstName: '', lastName: '', email: picked?.email ?? '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: event.target.value });
  const signIn = async () => {
    const result = await auth.signIn.email({
      email: form.email,
      password: form.password,
    });
    if (result.error) return false;
    if ((result.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) setNeedsCode(true);
    else {
      goAfterSignIn = from && from !== '/account' ? from : '/today';
      setForm({ ...form, password: '' });
    }
    return true;
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      forgetToken();
      if (needsCode) {
        const result = await auth.twoFactor.verifyTotp({ code: code.trim() });
        if (result.error) setError('That code didn’t work. Check your authenticator app and try again.');
        else {
          setNeedsCode(false);
          setCode('');
          goAfterSignIn = from && from !== '/account' ? from : '/today';
          setForm({ ...form, password: '' });
        }
        return;
      }
      if (mode === 'in') {
        if (!(await signIn())) setError('Check your email and password and try again.');
        return;
      }
      // Sign-up answers the same whether or not the address is taken, then
      // signing in with the same details tells the person what happened.
      const created = await auth.signUp.email({
        email: form.email,
        password: form.password,
        name: `${form.firstName} ${form.lastName}`.trim(),
        firstName: form.firstName,
        lastName: form.lastName,
      });
      if (created.error || !(await signIn())) setError(signUpFailed);
    } catch (error) {
      noteFailure('sign-up', error);
      setError('We can’t reach the sign-in service. Check that it is running, then try again.');
    } finally {
      setBusy(false);
    }
  };
  if (needsCode)
    return (
      <form className="screen narrow" onSubmit={submit}>
        <h1>Enter your code</h1>
        <p className="muted">Open your authenticator app and enter the six-digit code for {productLabel}.</p>
        <label>
          Code
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={event => setCode(event.target.value)}
          />
        </label>
        <button disabled={busy}>{busy ? 'One moment…' : 'Verify'}</button>
        {error && <p role="alert">{error}</p>}
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setNeedsCode(false);
            setCode('');
            setError('');
          }}
        >
          Start over
        </button>
      </form>
    );
  return (
    <div className="sign-in">
    <form className="panel sign-in-form" onSubmit={submit} aria-labelledby="sign-in-title">
      <h1 id="sign-in-title">{mode === 'in' ? 'Sign in to the demo' : 'Create an account'}</h1>
      {demoLocked ? (
        <p className="muted">
          A public demo with made-up patients. Use one of the demo accounts and the password you were given. New
          accounts and clinics can’t be made here, and everything resets every night.
        </p>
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
          id="sign-in-password"
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          required
          minLength={8}
          value={form.password}
          onChange={set('password')}
        />
      </label>
      <button className="btn btn-primary btn-big" disabled={busy}>
        {busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}
      </button>
      {error && <Note tone="bad">{error}</Note>}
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
    {mode === 'in' && (
      <section className="panel demo-pick" aria-labelledby="demo-pick-title">
        <h2 id="demo-pick-title" className="panel-head">
          Pick a demo account
        </h2>
        <p className="muted small">This fills in the email. Each one sees the app a different way.</p>
        <div className="choice-list">
          {demoRoles.map(role => (
            <button
              type="button"
              key={role.id}
              className={form.email === role.email ? 'choice on' : 'choice'}
              aria-pressed={form.email === role.email}
              onClick={() => {
                setForm({ ...form, email: role.email });
                setError('');
                document.getElementById('sign-in-password')?.focus();
              }}
            >
              <span className="choice-title">
                {role.who} · {role.where}
              </span>
              <span className="muted small">{role.sees}</span>
              <span className="mono small">{role.email}</span>
            </button>
          ))}
        </div>
      </section>
    )}
    </div>
  );
}

function ClinicDetails() {
  const clinic = useLoad(() => visitsApi.getClinic(), []);
  const save = useAction<unknown>();
  const [draft, setDraft] = useState<{ name: string; timezone: string } | null>(null);
  if (clinic.loading && !clinic.data) return <Loading>Loading clinic details…</Loading>;
  if (clinic.error) return <Failed message={clinic.error} retry={clinic.reload} />;
  if (!clinic.data) return null;
  const value = draft ?? {
    name: clinic.data.name,
    timezone: clinic.data.timezone,
  };
  const zones = timezones.includes(value.timezone) ? timezones : [value.timezone, ...timezones];
  return (
    <form
      className="panel"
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
        <button className="btn btn-primary" disabled={save.busy}>
          {save.busy ? 'Saving…' : 'Save'}
        </button>
      </div>
      {save.error && <Note tone="bad">{save.error}</Note>}
      {save.result !== undefined && !save.error && <Note tone="ok">Saved.</Note>}
    </form>
  );
}

/** Turns an authenticator-app second factor on or off for the signed-in account. */
function TwoFactorSettings({ enabled }: { enabled: boolean }) {
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState<{
    totpURI: string;
    backupCodes: string[];
  } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setDone('');
    try {
      await action();
    } catch (error) {
      noteFailure('account change', error);
      setError('We can’t reach the sign-in service. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };
  const start = () =>
    run(async () => {
      const result = await auth.twoFactor.enable({ password });
      if (result.error || !result.data || !('totpURI' in result.data)) setError('Check your password and try again.');
      else {
        setSetup({ totpURI: result.data.totpURI, backupCodes: result.data.backupCodes });
        setPassword('');
      }
    });
  const confirm = () =>
    run(async () => {
      const result = await auth.twoFactor.verifyTotp({ code: code.trim() });
      if (result.error) setError('That code didn’t work. Check your authenticator app and try again.');
      else {
        setSetup(null);
        setCode('');
        setDone('Two-step sign-in is on. You’ll be asked for a code each time you sign in.');
      }
    });
  const turnOff = () =>
    run(async () => {
      const result = await auth.twoFactor.disable({ password });
      if (result.error) setError('Check your password and try again.');
      else {
        setPassword('');
        setDone('Two-step sign-in is off.');
      }
    });
  return (
    <form
      className="mock wide-mock"
      onSubmit={event => {
        event.preventDefault();
        void (setup ? confirm() : enabled ? turnOff() : start());
      }}
    >
      <div className="panel-head">
        <span>Two-step sign-in</span>
        {enabled && <Pill tone="ok">On</Pill>}
      </div>
      {setup ? (
        <>
          <p className="muted small">
            Add this key to your authenticator app (it accepts the link below), then enter the code it shows. Keep the
            backup codes somewhere safe: each one signs you in once if you lose your phone.
          </p>
          <code className="wrap">{setup.totpURI}</code>
          <ul className="muted small">
            {setup.backupCodes.map(backup => (
              <li key={backup}>
                <code>{backup}</code>
              </li>
            ))}
          </ul>
          <label>
            Code from your app
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={event => setCode(event.target.value)}
            />
          </label>
        </>
      ) : (
        <>
          <p className="muted small">
            {enabled
              ? 'Signing in asks for a code from your authenticator app. Enter your password to turn it off.'
              : 'Ask for a code from an authenticator app as well as your password when you sign in.'}
          </p>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
            />
          </label>
        </>
      )}
      <div className="row-actions">
        <button className="solid-btn" disabled={busy}>
          {busy ? 'One moment…' : setup ? 'Turn on' : enabled ? 'Turn off' : 'Set up'}
        </button>
      </div>
      {error && <Note tone="bad">{error}</Note>}
      {done && <Note tone="ok">{done}</Note>}
    </form>
  );
}

export function Account({ clinics }: { clinics: Clinics }) {

  if (clinics.sessionPending) return <Loading>Checking your account…</Loading>;
  if (clinics.sessionError && !clinics.user)
    return (
      <div className="screen narrow">
        <Failed message="We couldn’t connect to your account." retry={() => void clinics.retrySession()} />
      </div>
    );
  if (!clinics.user) return <SignIn />;
  return <SignedIn clinics={clinics} />;
}

function SignedIn({ clinics }: { clinics: Clinics }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const user = clinics.user!;

  // Just signed in: go where they were headed (Today by default).
  useEffect(() => {
    if (!goAfterSignIn) return;
    const to = goAfterSignIn;
    goAfterSignIn = null;
    void navigate(to, { replace: true });
  }, [navigate]);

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
    <div className="screen">
      <PageHead
        shows="account"
        title="Account"
        lede={`Signed in as ${user.email}. ${clinics.active ? '' : 'Pick a clinic below to start.'}`}
        actions={
          <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => act('out', signOut)}>
            {busy === 'out' ? 'Signing out…' : 'Sign out'}
          </button>
        }
      />

      <div className="two-up">
      <div className="panel">
        <div className="panel-head">
          <span>Your clinics</span>
        </div>
        {clinics.clinicsPending && <Loading>Loading your clinics…</Loading>}
        {clinics.clinicsError && <Failed message={clinics.clinicsError} />}
        {!clinics.clinicsPending && !clinics.clinicsError && clinics.clinics.length === 0 && (
          <p className="state">
            {demoLocked
              ? 'This account is not in a clinic. Sign in with one of the demo accounts.'
              : 'You are not in a clinic yet. Create one below.'}
          </p>
        )}
        {clinics.clinics.map(clinic => (
          <div className="line" key={clinic.id}>
            <span>{clinic.name}</span>
            {clinic.id === clinics.activeId ? (
              <span className="row-end">
                <Pill tone="ok">Active</Pill>
              </span>
            ) : (
              <button
                type="button"
                className="btn"
                disabled={Boolean(busy)}
                onClick={() => act(clinic.id, () => switchClinic(clinic.id), () => navigate('/today'))}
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
                navigate('/today');
              });
            }}
          >
            <label className="grow">
              <span className="sr-only">New clinic name</span>
              <input
                required
                placeholder="New clinic name"
                value={name}
                onChange={event => setName(event.target.value)}
              />
            </label>
            <button className="btn btn-primary" disabled={Boolean(busy)}>
              {busy === 'create' ? 'Creating…' : 'Create clinic'}
            </button>
          </form>
        )}
        {error && <Note tone="bad">{error}</Note>}
      </div>

      {clinics.activeId && <ClinicDetails key={clinics.activeId} />}
      {!demoLocked && (
        <TwoFactorSettings
          enabled={Boolean((clinics.user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled)}
        />
      )}
      </div>
      <DemoFoot />
    </div>
  );
}
