import React, { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { messageOf } from './api';
import { switchClinic, type useClinics } from './clinic';
import { productName, dataMapUrl, reportCardUrl } from './product';
import { BuiltWith, ForkLaunchMark, Icon, type IconName } from './brand';

/* The frame around every screen: the sidebar (a top bar on a phone), the
   clinic switcher, page titles and the "What this shows" panels. */

export type Clinics = ReturnType<typeof useClinics>;

export const ClinicsContext = createContext<Clinics | null>(null);
const useShellClinics = () => useContext(ClinicsContext);

// ---- storage: a convenience only, so every read and write may fail --------------
const remembered = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const remember = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* private window or blocked storage: nothing to keep */
  }
};

// ---- theme -----------------------------------------------------------------------
type Theme = 'system' | 'light' | 'dark';
const themeKey = 'launch-clinic-theme';
const applyTheme = (theme: Theme) => {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
};
const savedTheme = (): Theme => {
  const value = remembered(themeKey);
  return value === 'light' || value === 'dark' ? value : 'system';
};
applyTheme(savedTheme());

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(savedTheme);
  const next: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
  const words: Record<Theme, string> = { system: 'Match my device', light: 'Light', dark: 'Dark' };
  const icons: Record<Theme, IconName> = { system: 'auto', light: 'sun', dark: 'moon' };
  return (
    <button
      type="button"
      className="icon-btn"
      title={`Theme: ${words[theme]}. Switch to ${words[next[theme]].toLowerCase()}.`}
      aria-label={`Theme: ${words[theme]}. Switch to ${words[next[theme]].toLowerCase()}.`}
      onClick={() => {
        const value = next[theme];
        setTheme(value);
        applyTheme(value);
        remember(themeKey, value === 'system' ? null : value);
      }}
    >
      <Icon name={icons[theme]} />
    </button>
  );
}

// ---- the navigation map -------------------------------------------------------------
export const screens = [
  { to: '/patients', label: 'Patients', icon: 'patients', hint: 'People and their private details' },
  { to: '/visits', label: 'Visits', icon: 'visits', hint: 'Today’s schedule, estimates, reminders' },
  { to: '/shop', label: 'Shop', icon: 'shop', hint: 'Things the clinic sells' },
  { to: '/coding', label: 'Coding', icon: 'coding', hint: 'Codes and claim checks' },
  { to: '/assistant', label: 'Assistant', icon: 'assistant', hint: 'Ask it to do front-desk jobs' },
  { to: '/account', label: 'Account', icon: 'account', hint: 'You, your clinics, sign out' },
] as const satisfies readonly { to: string; label: string; icon: IconName; hint: string }[];

// ---- clinic switcher -------------------------------------------------------------
export function ClinicSwitcher({ clinics }: { clinics: Clinics }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!clinics.user) return null;
  if (clinics.clinicsPending && !clinics.clinics.length)
    return (
      <div className="clinic-box">
        <span className="clinic-box-label">Clinic</span>
        <span className="muted small">Loading…</span>
      </div>
    );
  if (!clinics.clinics.length) return null;
  const many = clinics.clinics.length > 1;
  return (
    <div className="clinic-box">
      <label className="clinic-box-label" htmlFor="clinic-switch">
        {many ? `Clinic · you work at ${clinics.clinics.length}` : 'Clinic'}
      </label>
      {many ? (
        <select
          id="clinic-switch"
          aria-label="Clinic"
          value={clinics.activeId ?? ''}
          disabled={busy}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'clinic-switch-error' : undefined}
          onChange={async event => {
            setBusy(true);
            setError('');
            try {
              await switchClinic(event.target.value);
            } catch (failure) {
              setError(messageOf(failure));
            } finally {
              setBusy(false);
            }
          }}
        >
          {!clinics.active && <option value="">Pick a clinic</option>}
          {clinics.clinics.map(clinic => (
            <option key={clinic.id} value={clinic.id}>
              {clinic.name}
            </option>
          ))}
        </select>
      ) : (
        <span id="clinic-switch" className="clinic-box-name">
          {clinics.clinics[0].name}
        </span>
      )}
      {error && (
        <span id="clinic-switch-error" className="clinic-box-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

// ---- signed-in frame -----------------------------------------------------------------
export function AppShell({ clinics, children }: { clinics: Clinics; children: React.ReactNode }) {
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-top">
          <NavLink to="/" className="brand" aria-label={`${productName} home`}>
            <span className="brand-badge" aria-hidden="true">
              <ForkLaunchMark size={20} />
            </span>
            <span className="brand-words">
              <strong>{productName}</strong>
              <span>A ForkLaunch demo</span>
            </span>
          </NavLink>
          <ThemeToggle />
        </div>
        <ClinicSwitcher clinics={clinics} />
        <nav aria-label="Main navigation" className="side-nav">
          {screens.map(screen => (
            <NavLink key={screen.to} to={screen.to} className="side-link">
              <Icon name={screen.icon} />
              <span>{screen.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          {clinics.user && (
            <p className="who">
              <span className="muted small">Signed in as</span>
              <span className="clip">{clinics.user.email}</span>
            </p>
          )}
          <BuiltWith compact />
        </div>
      </aside>
      <main id="main" className="app-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}

// ---- signed-out frame ----------------------------------------------------------------
export function PublicShell({ signedIn, children }: { signedIn: boolean; children: React.ReactNode }) {
  const path = useLocation().pathname;
  const onSignIn = path === '/account';
  return (
    <div className="public">
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label={`${productName} home`}>
          <span className="brand-badge" aria-hidden="true">
            <ForkLaunchMark size={20} />
          </span>
          <span className="brand-words">
            <strong>{productName}</strong>
            <span>A ForkLaunch demo</span>
          </span>
        </NavLink>
        <nav aria-label="Main navigation" className="top-nav">
          {path === '/' && (
            <a
              href="#inside"
              className="top-link hide-phone"
              onClick={event => {
                // The app routes on the # part of the address, so scroll instead of following the link.
                event.preventDefault();
                document.getElementById('inside')?.scrollIntoView();
              }}
            >
              What’s inside
            </a>
          )}
          <ThemeToggle />
          {!onSignIn && (
            <NavLink to={signedIn ? '/visits' : '/account'} className="btn btn-primary">
              {signedIn ? 'Open the app' : 'Sign in'}
            </NavLink>
          )}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}

// ---- page title ------------------------------------------------------------------------
export function PageHead({
  title,
  lede,
  actions,
}: {
  title: string;
  lede?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const clinics = useShellClinics();
  useEffect(() => {
    document.title = `${title} · ${productName}`;
    return () => {
      document.title = productName;
    };
  }, [title]);
  return (
    <div className="page-head">
      <div className="page-head-copy">
        <nav aria-label="Breadcrumb" className="crumbs">
          <ol>
            <li>{clinics?.active?.name ?? productName}</li>
            <li aria-current="page">{title}</li>
          </ol>
        </nav>
        <h1>{title}</h1>
        {lede && <p className="lede-small">{lede}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

// ---- "What this shows" ------------------------------------------------------------------
type Tour = { feature: string; module: string; points: React.ReactNode[]; links?: { href: string; label: string }[] };

const tours: Record<string, Tour> = {
  patients: {
    feature: 'Private fields and walls between clinics',
    module: 'ForkLaunch compliance: private fields, audit log, one clinic per query',
    points: [
      'Date of birth, phone and email are stored encrypted. The list only shows the birth year and the last digits of the phone.',
      'Press Reveal to see the full record. Every reveal is written down: who, which patient, when.',
      'Maple Street and Harbor share this app but never see each other’s patients. Code that forgets which clinic it is for will not build.',
    ],
  },
  visits: {
    feature: 'Prices from Rust, reminders with no keys, AI summaries',
    module: 'ForkLaunch services, typed clients and the managed gateway',
    points: [
      'Open a visit and press Get estimate. The price comes from a separate service written in Rust.',
      'Send reminder sends an email and a text through ForkLaunch. There is no email or text company key in this app. The reminder never says why the patient is coming.',
      'Write summary asks an AI model for two plain sentences, also through ForkLaunch.',
    ],
  },
  shop: {
    feature: 'Managed payments',
    module: 'ForkLaunch ecommerce module with payments run by ForkLaunch',
    points: [
      'Products, cart, checkout and orders all come from one ready-made module.',
      'You pay on Stripe’s own page. The app never sees a card number and holds no Stripe key.',
      'It is test mode. Use the card 4242 4242 4242 4242, any future date and any 3 numbers.',
    ],
  },
  coding: {
    feature: 'The medical coding module',
    module: 'ForkLaunch coding module (cac)',
    points: [
      'Finish a visit with its codes on the Visits screen. Each code is checked and gets its plain-English meaning.',
      'Check the claim to see what an insurer would turn down, like two procedures that cannot be billed together.',
      'The coding service gets codes and dates only. It never sees a name, a birthday or the note. Sample codes and rules; nothing is sent to an insurer.',
    ],
  },
  assistant: {
    feature: 'Agents that ask first',
    module: 'ForkLaunch agents: the app’s own tools, with approvals',
    points: [
      'Looking things up happens on its own. Anything that changes data, like cancelling a visit, stops and asks you first.',
      'Its tools are the app’s own actions, with your permissions. It cannot see the other clinic either.',
      'Medical questions get real sources, and each claim is checked against them. It is not medical advice.',
    ],
  },
  account: {
    feature: 'Sign-in, clinics and the report card',
    module: 'ForkLaunch sign-in module (iam)',
    points: [
      'Sign-in, clinics and roles come from ForkLaunch’s sign-in module. Each clinic is its own organization.',
      'The floating nurse belongs to both clinics and switches between them. Nothing from one shows up in the other.',
      'ForkLaunch keeps a map of where private data goes and grades the app on how ready it is for real customers.',
    ],
    links: [
      ...(dataMapUrl ? [{ href: dataMapUrl, label: 'See the data map' }] : []),
      ...(reportCardUrl ? [{ href: reportCardUrl, label: 'See this app’s report card' }] : []),
      { href: 'https://forklaunch.com/analyze', label: 'Grade your own app' },
    ],
  },
};

const tourKey = (screen: string) => `launch-clinic-tour-${screen}`;

export function WhatThisShows({ screen }: { screen: keyof typeof tours }) {
  const tour = tours[screen];
  const [open, setOpen] = useState(() => remembered(tourKey(screen)) !== 'closed');
  return (
    <details
      className="shows"
      open={open}
      onToggle={event => {
        const isOpen = (event.currentTarget as HTMLDetailsElement).open;
        setOpen(isOpen);
        remember(tourKey(screen), isOpen ? null : 'closed');
      }}
    >
      <summary>
        <span className="shows-tag">
          <ForkLaunchMark size={16} />
          What this shows
        </span>
        <span className="shows-feature">{tour.feature}</span>
        <span className="shows-toggle">
          {open ? 'Hide' : 'Show'}
          <Icon name="chevron" size={16} />
        </span>
      </summary>
      <div className="shows-body">
        <ol>
          {tour.points.map((point, index) => (
            <li key={index}>{point}</li>
          ))}
        </ol>
        <p className="shows-module">
          <span className="muted">Made with</span> {tour.module}
        </p>
        {tour.links && (
          <p className="shows-links">
            {tour.links.map(link => (
              <a key={link.href} className="text-link" href={link.href} target="_blank" rel="noreferrer noopener">
                {link.label}
              </a>
            ))}
          </p>
        )}
      </div>
    </details>
  );
}
