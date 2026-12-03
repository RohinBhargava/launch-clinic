import React, { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { productName } from './product';
import { BuiltWith, ForkLaunchMark, Icon } from './brand';
import { ClinicSwitcher, ThemeToggle, screens, type Clinics } from './shell';
import { AssistantDrawer, AssistantProvider, useAssistant } from './screens/assistant';
import { SandboxBanner } from './sandboxBanner';

/* The signed-in frame. The top bar holds what people reach for: the clinic,
   the guided tour and the assistant. The sidebar is a quieter list of every
   screen (a row of tabs on a phone). Today is the home screen. */

// ---- guided tour ---------------------------------------------------------------------
type Step = { title: string; body: string; to: string; assistant?: boolean };
const steps: Step[] = [
  {
    title: 'Start on Today',
    body: 'Today shows the day’s visits with the next one marked, what is waiting for you, and a box to find any patient.',
    to: '/today',
  },
  {
    title: 'Private details stay hidden',
    body: 'Open a patient. Their birthday, phone and email stay hidden until you press Show next to one. Every look is logged.',
    to: '/patients',
  },
  {
    title: 'Run a visit',
    body: 'Open a visit to get a price (from a separate Rust service), send a reminder email, and finish it with its codes.',
    to: '/visits',
  },
  {
    title: 'Check the claim',
    body: 'Finished visits land on Coding. Check the claim to catch codes an insurer would turn down. Nothing is sent anywhere.',
    to: '/coding',
  },
  {
    title: 'Sell something',
    body: 'Add an item and pay on Stripe’s test page with the card 4242 4242 4242 4242. No real money moves. In a one-click sandbox paying is off; the cart still works.',
    to: '/shop',
  },
  {
    title: 'Ask the assistant',
    body: 'It opens beside any screen. It looks things up by itself, and asks for your OK before it changes anything.',
    to: '/today',
    assistant: true,
  },
  {
    title: 'Two clinics, one app',
    body: 'The floating nurse works at both clinics and switches at the top. Neither clinic ever sees the other’s patients.',
    to: '/account',
  },
];

const TourContext = createContext<{ start: () => void }>({ start: () => undefined });

function TourCard({ step, setStep }: { step: number; setStep: (step: number | null) => void }) {
  const navigate = useNavigate();
  const assistant = useAssistant();
  const current = steps[step];
  useEffect(() => {
    void navigate(current.to);
    assistant.setOpen(Boolean(current.assistant));
    // Only when the step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const last = step === steps.length - 1;
  return (
    <section className="tour" role="region" aria-labelledby="tour-title" aria-live="polite">
      <div className="tour-head">
        <span className="shows-tag">
          <ForkLaunchMark size={16} />
          Guided tour · {step + 1} of {steps.length}
        </span>
        <button type="button" className="icon-btn" aria-label="End the tour" onClick={() => setStep(null)}>
          <Icon name="close" />
        </button>
      </div>
      <h2 id="tour-title">{current.title}</h2>
      <p>{current.body}</p>
      <div className="tour-actions">
        <button type="button" className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setStep(last ? null : step + 1)}>
          {last ? 'Finish the tour' : 'Next'}
        </button>
      </div>
    </section>
  );
}

export const useTour = () => useContext(TourContext);

// ---- the frame ----------------------------------------------------------------------------
function TopBar({ clinics, onTour }: { clinics: Clinics; onTour: () => void }) {
  const assistant = useAssistant();
  const waiting = assistant.waiting.length;
  return (
    <header className="app-top">
      <NavLink to="/today" className="brand phone-only" aria-label={`${productName}: Today`}>
        <span className="brand-badge" aria-hidden="true">
          <ForkLaunchMark size={18} />
        </span>
      </NavLink>
      <ClinicSwitcher clinics={clinics} />
      <div className="app-top-actions">
        <button type="button" className="btn" onClick={onTour}>
          <Icon name="tour" size={16} />
          <span className="btn-text">Guided tour</span>
        </button>
        <button
          type="button"
          id="open-assistant"
          className="btn btn-primary"
          aria-expanded={assistant.open}
          onClick={() => assistant.setOpen(!assistant.open)}
        >
          <Icon name="assistant" size={16} />
          <span className="btn-text">Ask the assistant</span>
          {waiting > 0 && (
            <span className="badge" aria-label={`${waiting} waiting for your OK`}>
              {waiting}
            </span>
          )}
        </button>
        <ThemeToggle />
      </div>
    </header>
  );
}

export function AppShell({ clinics, children }: { clinics: Clinics; children: React.ReactNode }) {
  const [step, setStep] = useState<number | null>(null);
  return (
    // A fresh assistant per clinic, so nothing from the other clinic stays in the chat.
    <AssistantProvider key={clinics.activeId ?? 'none'} active={Boolean(clinics.activeId)}>
      <TourContext.Provider value={{ start: () => setStep(0) }}>
        <div className="app">
          <aside className="sidebar" aria-label="All screens">
            <NavLink to="/today" className="brand">
              <span className="brand-badge" aria-hidden="true">
                <ForkLaunchMark size={18} />
              </span>
              <span className="brand-words">
                <strong>{productName}</strong>
                <span>A ForkLaunch demo</span>
              </span>
            </NavLink>
            <nav aria-label="Main navigation" className="side-nav">
              {screens.map(screen => (
                // NavLink marks itself active (and aria-current) on its screen and the pages under it.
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
          <div className="app-col">
            <SandboxBanner clinics={clinics} />
            <TopBar clinics={clinics} onTour={() => setStep(0)} />
            <main id="main" className="app-main" tabIndex={-1}>
              {children}
            </main>
          </div>
          {clinics.activeId && <AssistantDrawer />}
          {step !== null && <TourCard step={step} setStep={setStep} />}
        </div>
      </TourContext.Provider>
    </AssistantProvider>
  );
}
