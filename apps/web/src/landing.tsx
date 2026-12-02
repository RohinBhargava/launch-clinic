import React, { useContext, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { productName, repoUrl } from './product';
import { BuiltWith, ForkLaunchMark, Icon, type IconName } from './brand';
import { demoRoles } from './demo';
import { messageOf } from './api';
import { ClinicsContext } from './shell';
import { Note } from './ui';
import { lifetimeWords, startSandbox, useSandbox, type SandboxRole } from './sandbox';

/* The public front page. Every name on it is sample data. */

type Feature = { name: string; plain: string; asked: string; screen: string; to: string; icon: IconName };

const features: Feature[] = [
  {
    name: 'Private fields',
    plain: 'Birthdays, phones and emails are stored locked and stay hidden until someone presses Show. Every look is logged.',
    asked: 'Store each patient’s date of birth.',
    screen: 'Patients',
    to: '/patients',
    icon: 'patients',
  },
  {
    name: 'A wall between clinics',
    plain: 'Two clinics share one app, and neither can see the other’s patients. In a new ForkLaunch app, code that forgets which clinic it is for fails the automatic checks unless a developer marks it as on purpose.',
    asked: 'Add a patients table.',
    screen: 'Patients',
    to: '/patients',
    icon: 'lock',
  },
  {
    name: 'Prices from a Rust service',
    plain: 'A visit’s price comes from a separate service written in Rust, called through a typed client nobody wrote by hand.',
    asked: 'Write the pricing service in Rust.',
    screen: 'Visits',
    to: '/visits',
    icon: 'visits',
  },
  {
    name: 'Reminders with no keys',
    plain: 'Reminder emails and AI go through ForkLaunch, so the app holds no email or AI company key. Text reminders are coming.',
    asked: 'Text patients a reminder the day before.',
    screen: 'Visits',
    to: '/visits',
    icon: 'visits',
  },
  {
    name: 'Managed payments',
    plain: 'A shop with a cart, checkout and orders. You pay on Stripe’s page in test mode, and the app never touches a card.',
    asked: 'Add a shop.',
    screen: 'Shop',
    to: '/shop',
    icon: 'shop',
  },
  {
    name: 'Medical coding',
    plain: 'Finish a visit with its codes and see what each one means, then check the claim for codes that cannot be billed together.',
    asked: 'Add medical coding to visits.',
    screen: 'Coding',
    to: '/coding',
    icon: 'coding',
  },
  {
    name: 'An assistant that asks first',
    plain: 'It looks things up on its own. Before it cancels, messages or changes anything, it stops and asks you.',
    asked: 'Add an assistant for the front desk.',
    screen: 'Assistant',
    to: '/assistant',
    icon: 'assistant',
  },
  {
    name: 'Answers with sources',
    plain: 'Ask the assistant a medical question and it searches published research and lists the sources it used. A research tool, not medical advice.',
    asked: 'Connect the Evidence Engine to the assistant.',
    screen: 'Assistant',
    to: '/assistant',
    icon: 'assistant',
  },
];

/** The landing page's ways in: a one-click sandbox when this website has them, otherwise the demo password. */
function useWayIn(signedIn: boolean) {
  const clinics = useContext(ClinicsContext);
  const status = useSandbox(clinics?.user?.id ?? null);
  const [busy, setBusy] = useState<SandboxRole | null>(null);
  const [error, setError] = useState('');
  const sandboxes = Boolean(status?.enabled) && !signedIn;
  const start = async (role: SandboxRole) => {
    setBusy(role);
    setError('');
    try {
      await startSandbox(role);
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(null);
    }
  };
  return { sandboxes, lifetime: lifetimeWords(status?.lifetimeMinutes || 120), busy, error, start };
}

export function Landing({ signedIn }: { signedIn: boolean }) {
  useEffect(() => {
    document.title = `${productName} · a ForkLaunch demo`;
  }, []);
  const way = useWayIn(signedIn);
  const primary = () =>
    way.sandboxes ? (
      <button
        type="button"
        className="btn btn-primary btn-big"
        disabled={Boolean(way.busy)}
        onClick={() => way.start('both')}
      >
        {way.busy === 'both' ? 'Setting up your clinics…' : 'Try the demo'}
        <Icon name="arrow" size={16} />
      </button>
    ) : (
      <NavLink className="btn btn-primary btn-big" to={signedIn ? '/today' : '/account'}>
        {signedIn ? 'Open the app' : 'Sign in to the demo'}
        <Icon name="arrow" size={16} />
      </NavLink>
    );
  return (
    <div className="landing">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="kicker">
            <ForkLaunchMark size={18} />
            A ForkLaunch sample app
          </p>
          <h1 id="hero-title">
            A clinic app,
            <br />
            made real with ForkLaunch.
          </h1>
          <p className="hero-lede">
            {productName} is a pretend clinic with made-up patients. A coding agent built it from plain sentences.
            ForkLaunch took care of the hard parts: privacy, payments, AI that asks first, and running it on our cloud or
            your own.
          </p>
          <div className="hero-actions">
            {primary()}
            {repoUrl ? (
              <a className="btn btn-big" href={repoUrl}>
                Read the code
              </a>
            ) : (
              <a
                className="btn btn-big"
                href="#inside"
                onClick={event => {
                  event.preventDefault();
                  document.getElementById('inside')?.scrollIntoView();
                }}
              >
                See what’s inside
              </a>
            )}
          </div>
        </div>

        <aside className="role-pick" aria-labelledby="role-title">
          <h2 id="role-title">Try it as</h2>
          {way.sandboxes ? (
            <p className="muted small">
              Pick who you are. You get your own copy of both clinics, with no sign-up and no password. Nobody else sees
              it, and it is deleted {way.lifetime} after you start.
            </p>
          ) : (
            <p className="muted small">Three demo accounts. Each one sees the app a different way.</p>
          )}
          <ul>
            {demoRoles.map(role => {
              const words = (
                <>
                  <span className="role-who">{role.who}</span>
                  <span className="role-where">{role.where}</span>
                  <span className="role-sees">{way.busy === role.id ? 'Setting up your clinics…' : role.sees}</span>
                  <span className="role-go" aria-hidden="true">
                    <Icon name="arrow" size={16} />
                  </span>
                </>
              );
              return (
                <li key={role.id}>
                  {way.sandboxes ? (
                    <button
                      type="button"
                      className="role"
                      disabled={Boolean(way.busy)}
                      aria-busy={way.busy === role.id}
                      onClick={() => way.start(role.id)}
                    >
                      {words}
                    </button>
                  ) : (
                    <NavLink className="role" to={signedIn ? '/account' : `/account?as=${role.id}`}>
                      {words}
                    </NavLink>
                  )}
                </li>
              );
            })}
          </ul>
          {way.error && <Note tone="bad">{way.error}</Note>}
          {way.sandboxes ? (
            <p className="fine">
              Everything in it is made up. Messages go nowhere and nothing is charged. Have the demo password?{' '}
              <NavLink to="/account">Sign in</NavLink>.
            </p>
          ) : (
            <p className="fine">You will still need the demo password you were given.</p>
          )}
        </aside>
      </section>

      <section id="inside" className="inside" aria-labelledby="inside-title">
        <div className="inside-head">
          <h2 id="inside-title">What’s inside</h2>
          <p className="muted">
            Each feature started as one sentence to a coding agent. Here is the sentence, what it does now, and where to
            see it.
          </p>
        </div>
        <ol className="feature-list">
          {features.map((feature, index) => (
            <li key={feature.name} className="feature">
              <span className="feature-num" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="feature-main">
                <h3>{feature.name}</h3>
                <p>{feature.plain}</p>
              </div>
              <p className="feature-asked">
                <span className="muted small">The agent was told</span>
                <q>{feature.asked}</q>
              </p>
              <NavLink className="feature-go" to={feature.to}>
                <Icon name={feature.icon} size={16} />
                <span>
                  See it in <strong>{feature.screen}</strong>
                </span>
              </NavLink>
            </li>
          ))}
        </ol>
      </section>

      <section className="closing" aria-labelledby="closing-title">
        <h2 id="closing-title">You tell your coding agent what you want. ForkLaunch makes it safe to ship.</h2>
        {primary()}
      </section>

      <footer className="foot">
        <span>{productName} is a demo. Every patient is made up. Nothing here is medical advice.</span>
        <BuiltWith />
      </footer>
    </div>
  );
}
