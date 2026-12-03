import React, { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { messageOf } from './api';
import { noteFailure } from './failures';
import { switchClinic, type useClinics } from './clinic';
import { productName, dataMapUrl, reportCardUrl } from './product';
import { ForkLaunchMark, Icon, type IconName } from './brand';

/* Pieces every screen uses: the clinic switcher, theme toggle, page titles,
   the "What this shows" panels and the signed-out frame. The signed-in frame
   is in frame.tsx. */

export type Clinics = ReturnType<typeof useClinics>;

export const ClinicsContext = createContext<Clinics | null>(null);
const useShellClinics = () => useContext(ClinicsContext);

// ---- storage: a convenience only, so every read and write may fail --------------
// A private window or blocked site data makes these throw; the page works
// without them, and the failure is noted rather than lost.
export const remembered = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch (error) {
    noteFailure(`read saved setting ${key}; using the default`, error);
    return null;
  }
};
export const remember = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch (error) {
    noteFailure(`save setting ${key}; it lasts until the page closes`, error);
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
  { to: '/today', label: 'Today', icon: 'today' },
  { to: '/patients', label: 'Patients', icon: 'patients' },
  { to: '/visits', label: 'Visits', icon: 'visits' },
  { to: '/shop', label: 'Shop', icon: 'shop' },
  { to: '/coding', label: 'Coding', icon: 'coding' },
  { to: '/assistant', label: 'Assistant', icon: 'assistant' },
  { to: '/account', label: 'Account', icon: 'account' },
] as const satisfies readonly { to: string; label: string; icon: IconName }[];

// ---- clinic switcher -------------------------------------------------------------
/** The clinic you are working in. Someone in more than one clinic switches with one press. */
export function ClinicSwitcher({ clinics }: { clinics: Clinics }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  if (!clinics.user) return null;
  if (clinics.clinicsPending && !clinics.clinics.length) return <span className="muted small">Loading your clinics…</span>;
  if (!clinics.clinics.length) return null;
  if (clinics.clinics.length === 1)
    return (
      <p className="clinic-one">
        <span className="muted small">Clinic</span>
        <strong>{clinics.clinics[0].name}</strong>
      </p>
    );
  return (
    <div className="clinic-switch">
      <div role="group" aria-label="Clinic" className="segmented">
        {clinics.clinics.map(clinic => {
          const on = clinic.id === clinics.activeId;
          return (
            <button
              type="button"
              key={clinic.id}
              aria-pressed={on}
              className={on ? 'seg on' : 'seg'}
              disabled={Boolean(busy)}
              onClick={async () => {
                if (on) return;
                setBusy(clinic.id);
                setError('');
                setDone('');
                try {
                  await switchClinic(clinic.id);
                  setDone(`Now showing ${clinic.name}.`);
                } catch (failure) {
                  setError(messageOf(failure));
                } finally {
                  setBusy('');
                }
              }}
            >
              {busy === clinic.id ? 'Switching…' : clinic.name}
            </button>
          );
        })}
      </div>
      <span className="sr-only" role="status">
        {done}
      </span>
      {error && (
        <span className="clinic-switch-error" role="alert">
          {error}
        </span>
      )}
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
            <NavLink to={signedIn ? '/today' : '/account'} className="btn btn-primary">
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
  crumbs = [],
  shows,
}: {
  title: string;
  lede?: React.ReactNode;
  actions?: React.ReactNode;
  /** Pages between the clinic and this one, e.g. Visits on a visit's page. */
  crumbs?: { to: string; label: string }[];
  /** Which "What this shows" panel goes under the title (folded by default). */
  shows?: keyof typeof tours;
}) {
  const clinics = useShellClinics();
  useEffect(() => {
    document.title = `${title} · ${productName}`;
    return () => {
      document.title = productName;
    };
  }, [title]);
  return (
    <>
    <div className="page-head">
      <div className="page-head-copy">
        <nav aria-label="Breadcrumb" className="crumbs">
          <ol>
            <li>
              <NavLink to="/today">{clinics?.active?.name ?? productName}</NavLink>
            </li>
            {crumbs.map(crumb => (
              <li key={crumb.to}>
                <NavLink to={crumb.to}>{crumb.label}</NavLink>
              </li>
            ))}
            <li aria-current="page">{title}</li>
          </ol>
        </nav>
        <h1>{title}</h1>
        {lede && <p className="lede-small">{lede}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
    {shows && <WhatThisShows screen={shows} />}
    </>
  );
}

// ---- "What this shows" ------------------------------------------------------------------
type Tour = { feature: string; module: string; points: React.ReactNode[]; links?: { href: string; label: string }[] };

const tours: Record<string, Tour> = {
  today: {
    feature: 'One place to start the day',
    module: 'ForkLaunch services working together',
    points: [
      'Today pulls from four services at once: visits, patients, the shop and the assistant.',
      'Each clinic only ever sees its own day. Switch clinics at the top and everything here changes.',
    ],
  },
  patients: {
    feature: 'Private details and a wall between clinics',
    module: 'ForkLaunch privacy rules: hidden fields, a log of every look, one clinic per search',
    points: [
      'Birthdays, phones, emails and notes are stored locked. Lists only show the birth year and the last digits of the phone.',
      'Press Show next to a detail to see it. The app logs who looked, at which patient, and when.',
      'Maple Street and Harbor share this app but never see each other’s patients. In a new ForkLaunch app, code that forgets which clinic it is for fails the automatic checks, unless a developer marks it as on purpose.',
    ],
  },
  visits: {
    feature: 'Prices from Rust, email reminders, AI summaries',
    module: 'ForkLaunch services, typed clients and ForkLaunch’s email and AI gateway',
    points: [
      'Get a price asks a separate service written in Rust.',
      'Send reminder sends an email through ForkLaunch, so the app holds no email company key. It never says why the patient is coming. Text reminders are coming.',
      'In a demo sandbox you can also send the reminder to your own inbox, up to 3 times.',
      'Write a summary asks an AI model for two plain sentences, also through ForkLaunch.',
    ],
  },
  shop: {
    feature: 'Payments run by ForkLaunch',
    module: 'ForkLaunch shop module, with payments set up by ForkLaunch',
    points: [
      'Products, cart, checkout and orders all come from one ready-made module.',
      'You pay on Stripe’s own page. The app never sees a card number and holds no Stripe key.',
      'A clinic sets up payments once, by connecting its Stripe account through a Stripe Connect link from the ForkLaunch portal.',
      'It is test mode. Use the card 4242 4242 4242 4242, any future date and any 3 numbers.',
    ],
  },
  coding: {
    feature: 'Medical coding',
    module: 'ForkLaunch medical coding module',
    points: [
      'When you finish a visit, each code you enter is checked and gets its plain-English meaning.',
      'Check the claim shows what an insurer would turn down, like two procedures that cannot be billed together.',
      'The coding service gets codes and dates only. It never sees a name, a birthday or the note. Sample codes and rules; nothing is sent to an insurer.',
    ],
  },
  assistant: {
    feature: 'An assistant that asks first',
    module: 'ForkLaunch agents: the app’s own actions, with your OK first',
    points: [
      'It looks things up by itself. Anything that changes data, like cancelling a visit, waits for your OK. The request also shows on Today and on that visit’s page.',
      'It uses the app’s own actions with your permissions, so it cannot see the other clinic either.',
      'Ask a medical question and it searches published research and lists the sources it used. It is a research tool, not medical advice.',
    ],
  },
  account: {
    feature: 'Sign-in, clinics and the report card',
    module: 'ForkLaunch sign-in module',
    points: [
      'Sign-in, clinics and roles come from ForkLaunch’s sign-in module. Each clinic is kept separate.',
      'The floating nurse works at both clinics and switches between them at the top. Nothing from one shows up in the other.',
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
  // Closed until someone opens it; then remembered per screen.
  const [open, setOpen] = useState(() => remembered(tourKey(screen)) === 'open');
  return (
    <details
      className="shows"
      open={open}
      onToggle={event => {
        const isOpen = (event.currentTarget as HTMLDetailsElement).open;
        setOpen(isOpen);
        remember(tourKey(screen), isOpen ? 'open' : null);
      }}
    >
      <summary>
        <span className="shows-tag">
          <ForkLaunchMark size={16} />
          What this shows
        </span>
        <span className="sr-only">: the ForkLaunch feature on this screen,</span>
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
