import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { productName, repoUrl } from './product';

/* The public front page. Every number and name on it is sample data. */

type Card = {
  title: string;
  prompt: string;
  body: string;
  wide?: boolean;
  visual: React.ReactNode;
};

const Prompt = ({ children }: { children: React.ReactNode }) => (
  <p className="prompt">
    <span className="prompt-tag">Prompt</span>
    <span>“{children}”</span>
  </p>
);

const Pill = ({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'plain'; children: React.ReactNode }) => (
  <span className={`pill pill-${tone}`}>{children}</span>
);

function HeroScene() {
  const rows = [
    ['09:00', 'Avery Stone', 'Follow-up', 'Reminder sent', 'ok'],
    ['09:30', 'Jordan Pike', 'New patient', 'Scheduled', 'plain'],
    ['10:15', 'Riley Marsh', 'Telehealth', 'Needs coding', 'warn'],
    ['11:00', 'Casey Lund', 'Procedure', 'Completed', 'ok'],
    ['13:30', 'Morgan Vale', 'Follow-up', 'Scheduled', 'plain'],
  ] as const;
  return (
    <div className="device" aria-hidden="true">
      <div className="device-tab">Today</div>
      <div className="window">
        <div className="window-bar">
          <span className="crumb">Maple Street Clinic</span>
          <span className="crumb-sep">›</span>
          <span className="crumb crumb-on">Visits</span>
          <span className="grow" />
          <span className="ghost-btn">Ask the assistant</span>
          <span className="ghost-btn">New visit</span>
        </div>
        <div className="table">
          <div className="tr th">
            <span>Time</span>
            <span>Patient</span>
            <span>Visit</span>
            <span>Date of birth</span>
            <span>Status</span>
          </div>
          {rows.map(([time, name, kind, status, tone]) => (
            <div className="tr" key={time}>
              <span className="mono">{time}</span>
              <span>{name}</span>
              <span className="muted">{kind}</span>
              <span className="mono muted">••/••/••••</span>
              <span>
                <Pill tone={tone}>{status}</Pill>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const cards: Card[] = [
  {
    title: 'Private fields stay private',
    prompt: 'Store each patient’s date of birth.',
    body: 'The agent marked the field private. It is stored encrypted, loads masked, and every real read is recorded.',
    wide: true,
    visual: (
      <div className="mock">
        <div className="mock-row">
          <span className="muted">Date of birth</span>
          <span className="mono">••/••/••••</span>
          <span className="ghost-btn">Reveal</span>
        </div>
        <div className="mock-row">
          <span className="muted">Phone</span>
          <span className="mono">(•••) •••-••42</span>
          <span className="ghost-btn">Reveal</span>
        </div>
        <div className="mock-note">Reveal recorded · front desk · 09:14</div>
      </div>
    ),
  },
  {
    title: 'An assistant that asks first',
    prompt: 'Add an assistant for the front desk.',
    body: 'It looks things up by itself. Before it cancels, messages or changes anything, it stops and asks.',
    wide: true,
    visual: (
      <div className="mock">
        <div className="bubble bubble-me">Cancel Riley’s 10:15 and let them know.</div>
        <div className="approve">
          <div className="approve-title">The assistant wants to</div>
          <div className="approve-line">Cancel visit · Riley Marsh · 10:15</div>
          <div className="approve-line">Send a text · no health details</div>
          <div className="approve-actions">
            <span className="solid-btn">Approve</span>
            <span className="ghost-btn">Not now</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    title: 'Each clinic sees only its own',
    prompt: 'Add a patients table.',
    body: 'Two clinics share this app. A query that forgets which clinic it is for does not build.',
    visual: (
      <div className="mock split">
        <div className="tile">
          <div className="tile-label">Maple Street</div>
          <div className="tile-big">128</div>
          <div className="muted">patients</div>
        </div>
        <div className="wall" />
        <div className="tile">
          <div className="tile-label">Harbor Family</div>
          <div className="tile-big">94</div>
          <div className="muted">patients</div>
        </div>
      </div>
    ),
  },
  {
    title: 'Prices from a Rust service',
    prompt: 'Write the pricing service in Rust.',
    body: 'The estimate comes from Rust. The rest of the app calls it through a typed client the agent never wrote by hand.',
    visual: (
      <div className="mock">
        <div className="mock-row">
          <span>Follow-up visit</span>
          <span className="grow" />
          <span className="mono">$90.00</span>
        </div>
        <div className="mock-row">
          <span>30 minutes</span>
          <span className="grow" />
          <span className="mono">$40.00</span>
        </div>
        <div className="mock-row">
          <span className="muted">Insured</span>
          <span className="grow" />
          <span className="mono muted">−$26.00</span>
        </div>
        <div className="mock-row total">
          <span>Estimate</span>
          <span className="grow" />
          <span className="mono">$104.00</span>
        </div>
      </div>
    ),
  },
  {
    title: 'Reminders with no keys',
    prompt: 'Text patients a reminder the day before.',
    body: 'Email, texts, payments and AI all run through ForkLaunch. There is no vendor key anywhere in this app.',
    visual: (
      <div className="mock grid3">
        {['Email', 'Texts', 'Payments', 'AI models'].map(name => (
          <div className="tile small" key={name}>
            <div>{name}</div>
            <div className="mono ok-text">no key</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: 'Codes and claims get checked',
    prompt: 'Add medical coding to visits.',
    body: 'Enter a visit’s codes and it tells you which are real, then checks the claim for codes that cannot be billed together. Sample codes and rules. Nothing is submitted.',
    visual: (
      <div className="mock">
        <div className="mock-row">
          <span className="mono">J06.9</span>
          <span className="muted">Upper respiratory infection</span>
          <span className="grow" />
          <Pill tone="ok">Valid</Pill>
        </div>
        <div className="mock-row">
          <span className="mono">J99.99</span>
          <span className="muted">No such code</span>
          <span className="grow" />
          <Pill tone="bad">Not found</Pill>
        </div>
        <div className="mock-row">
          <Pill tone="warn">Finding</Pill>
          <span className="muted">PROC-001 and PROC-002 cannot be billed together</span>
        </div>
        <div className="mock-note">Sample rules · nothing is submitted</div>
      </div>
    ),
  },
  {
    title: 'A clinic shop',
    prompt: 'Add a shop.',
    body: 'Products, carts, checkout and orders came from one module. Payments are in test mode.',
    visual: (
      <div className="mock grid2">
        {[
          ['Wrist brace', '$24'],
          ['Thermometer', '$18'],
        ].map(([name, price]) => (
          <div className="tile small" key={name}>
            <div className="thumb" />
            <div>{name}</div>
            <div className="mono muted">{price}</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: 'Answers with sources',
    prompt: 'Connect the Evidence Engine to the assistant.',
    body: 'Clinical questions get real sources, and each claim is checked against them. It is a research tool, not medical advice.',
    visual: (
      <div className="mock">
        <div className="mock-row">
          <Pill tone="ok">Supported</Pill>
          <span className="muted">Claim 1 · 2 sources</span>
        </div>
        <div className="mock-row">
          <Pill tone="ok">Supported</Pill>
          <span className="muted">Claim 2 · 1 source</span>
        </div>
        <div className="mock-row">
          <Pill tone="warn">No source</Pill>
          <span className="muted">Claim 3 · removed</span>
        </div>
      </div>
    ),
  },
  {
    title: 'Asleep until someone visits',
    prompt: 'Let this service sleep when idle.',
    body: 'When nobody is using the demo it costs almost nothing. The first click wakes it.',
    visual: (
      <div className="mock">
        <div className="mock-row">
          <span className="dot dot-off" />
          <span>visits</span>
          <span className="grow" />
          <span className="muted">asleep</span>
        </div>
        <div className="mock-row">
          <span className="dot dot-on" />
          <span>visits</span>
          <span className="grow" />
          <span className="muted">awake on first request</span>
        </div>
        <div className="mock-note">Reminders run on a schedule, not a timer</div>
      </div>
    ),
  },
];

function Quote() {
  const words = 'You tell your coding agent what you want. ForkLaunch makes what it builds safe to ship.'.split(' ');
  const ref = useRef<HTMLParagraphElement>(null);
  const [lit, setLit] = useState(words.length);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const progress = 1 - (box.top - window.innerHeight * 0.25) / (window.innerHeight * 0.55);
      setLit(Math.round(Math.min(1, Math.max(0, progress)) * words.length));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [words.length]);
  return (
    <p className="quote" ref={ref}>
      {words.map((word, index) => (
        <span key={index} className={index < lit ? (index >= 9 ? 'lit accent' : 'lit') : ''}>
          {word}{' '}
        </span>
      ))}
    </p>
  );
}

export function Landing() {
  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">A ForkLaunch sample app</p>
          <h1>
            The clinic app
            <br />a coding agent built.
          </h1>
          <p className="lede">
            {productName} is a demo with made-up patients. Every screen started as one plain sentence to a coding
            agent. ForkLaunch did the careful parts.
          </p>
          <div className="actions">
            <NavLink className="solid-btn big" to="/account">
              Open the demo
            </NavLink>
            {repoUrl && (
              <a className="ghost-btn big" href={repoUrl}>
                Read the code
              </a>
            )}
          </div>
        </div>
        <HeroScene />
      </section>

      <section className="section">
        <h2>
          One sentence in.
          <br />A working feature out.
        </h2>
        <p className="section-lede">Each card shows the sentence the agent was given and what is running now.</p>
        <div className="bento">
          {cards.map(card => (
            <article className={card.wide ? 'card card-wide' : 'card'} key={card.title}>
              <div className="card-visual">{card.visual}</div>
              <div className="card-copy">
                <h3>{card.title}</h3>
                <Prompt>{card.prompt}</Prompt>
                <p>{card.body}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="quote-wrap">
        <Quote />
      </section>

      <footer className="foot">
        <span>{productName} is a demo. All patients are made up. Nothing here is medical advice.</span>
        <a href="https://forklaunch.com">Built on ForkLaunch</a>
      </footer>
    </div>
  );
}
