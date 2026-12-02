import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { productName, repoUrl } from './product';
import { BuiltWith, ForkLaunchMark, Icon, type IconName } from './brand';
import { demoRoles } from './demo';

/* The public front page. Every name on it is sample data. */

type Feature = { name: string; plain: string; asked: string; screen: string; to: string; icon: IconName };

const features: Feature[] = [
  {
    name: 'Private fields',
    plain: 'Birthdays, phones and emails are stored locked up and load hidden. Every time someone shows one, it is written down.',
    asked: 'Store each patient’s date of birth.',
    screen: 'Patients',
    to: '/patients',
    icon: 'patients',
  },
  {
    name: 'A wall between clinics',
    plain: 'Two clinics share one app. Neither can see the other’s patients, and code that forgets which clinic it is for will not build.',
    asked: 'Add a patients table.',
    screen: 'Patients',
    to: '/patients',
    icon: 'lock',
  },
  {
    name: 'Prices from a Rust service',
    plain: 'Visit estimates come from a separate service written in Rust, called through a typed client nobody wrote by hand.',
    asked: 'Write the pricing service in Rust.',
    screen: 'Visits',
    to: '/visits',
    icon: 'visits',
  },
  {
    name: 'Reminders with no keys',
    plain: 'Emails, texts and AI all go through ForkLaunch. There is no vendor key anywhere in this app.',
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
    plain: 'Enter a visit’s codes and see which are real, then check the claim for codes that cannot be billed together.',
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
    plain: 'Medical questions get real sources, and each claim is checked against them. A research tool, not medical advice.',
    asked: 'Connect the Evidence Engine to the assistant.',
    screen: 'Assistant',
    to: '/assistant',
    icon: 'assistant',
  },
];

export function Landing({ signedIn }: { signedIn: boolean }) {
  useEffect(() => {
    document.title = `${productName} · a ForkLaunch demo`;
  }, []);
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
            <NavLink className="btn btn-primary btn-big" to={signedIn ? '/visits' : '/account'}>
              {signedIn ? 'Open the app' : 'Sign in to the demo'}
              <Icon name="arrow" size={16} />
            </NavLink>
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
          <p className="muted small">Three demo accounts. Each one sees the app a different way.</p>
          <ul>
            {demoRoles.map(role => (
              <li key={role.id}>
                <NavLink className="role" to={signedIn ? '/account' : `/account?as=${role.id}`}>
                  <span className="role-who">{role.who}</span>
                  <span className="role-where">{role.where}</span>
                  <span className="role-sees">{role.sees}</span>
                  <span className="role-go" aria-hidden="true">
                    <Icon name="arrow" size={16} />
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
          <p className="fine">You will still need the demo password you were given.</p>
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
        <NavLink className="btn btn-primary btn-big" to={signedIn ? '/visits' : '/account'}>
          {signedIn ? 'Open the app' : 'Sign in to the demo'}
        </NavLink>
      </section>

      <footer className="foot">
        <span>{productName} is a demo. Every patient is made up. Nothing here is medical advice.</span>
        <BuiltWith />
      </footer>
    </div>
  );
}
