import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { ErrorBoundary, installGlobalErrorReporting } from './errorBoundary';
import { productName } from './product';
import { Landing } from './landing';
import { switchClinic, useClinics } from './clinic';
import { messageOf } from './api';
import { DemoFoot, Loading } from './ui';
import { Account } from './screens/account';
import { Visits } from './screens/visits';
import { Patients } from './screens/patients';
import { Shop } from './screens/shop';
import { Assistant } from './screens/assistant';
import './styles.css';
import { noteFailure } from './failures';

type Clinics = ReturnType<typeof useClinics>;

function ClinicSwitcher({ clinics }: { clinics: Clinics }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!clinics.clinics.length) return null;
  return (
    <label className="clinic-switch" title={error || 'Switch clinic'}>
      <span className="sr-only">Clinic</span>
      <select
        value={clinics.activeId ?? ''}
        disabled={busy}
        aria-invalid={error ? true : undefined}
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
    </label>
  );
}

/** A signed-in screen: needs a session and an active clinic. */
function Screen({ clinics, children }: { clinics: Clinics; children: React.ReactNode }) {
  if (clinics.sessionPending) return <Loading>Checking your account…</Loading>;
  if (!clinics.user) return <Navigate to="/account" replace />;
  if (!clinics.activeId)
    return (
      <div className="screen narrow">
        <h1>Pick a clinic first</h1>
        <p className="muted">Every screen shows one clinic’s data. Choose or create one to go on.</p>
        <NavLink className="solid-btn big" to="/account">
          Choose a clinic
        </NavLink>
        <DemoFoot />
      </div>
    );
  // Remount on a clinic switch so nothing from the other clinic stays on screen.
  return (
    <React.Fragment key={clinics.activeId}>
      {children}
      <DemoFoot />
    </React.Fragment>
  );
}

/** A failing screen is replaced by a fallback; moving to another screen clears it. */
function RouteErrorBoundary({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  return <ErrorBoundary resetKey={location.pathname}>{children}</ErrorBoundary>;
}

function App() {
  const clinics = useClinics();
  const signedIn = Boolean(clinics.user);
  // Someone who belongs to exactly one clinic never has to pick it.
  const onlyClinic = signedIn && !clinics.activeId && clinics.clinics.length === 1 ? clinics.clinics[0].id : null;
  useEffect(() => {
    if (onlyClinic) switchClinic(onlyClinic).catch(error => noteFailure('switch clinic', error));
  }, [onlyClinic]);
  return (
    <HashRouter>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <NavLink to="/" className="brand">
          <strong>{productName}</strong>
        </NavLink>
        <nav aria-label="Main navigation">
          {signedIn ? (
            <>
              <NavLink to="/visits">Visits</NavLink>
              <NavLink to="/patients">Patients</NavLink>
              <NavLink to="/shop">Shop</NavLink>
              <NavLink to="/assistant">Assistant</NavLink>
              <NavLink to="/account">Account</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/" end>
                Home
              </NavLink>
              <NavLink to="/account">Sign in</NavLink>
            </>
          )}
        </nav>
        {signedIn && <ClinicSwitcher clinics={clinics} />}
      </header>
      <main id="main">
        <RouteErrorBoundary>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/account" element={<Account clinics={clinics} />} />
            <Route
              path="/visits"
              element={
                <Screen clinics={clinics}>
                  <Visits />
                </Screen>
              }
            />
            <Route
              path="/patients"
              element={
                <Screen clinics={clinics}>
                  <Patients />
                </Screen>
              }
            />
            <Route
              path="/shop"
              element={
                <Screen clinics={clinics}>
                  <Shop />
                </Screen>
              }
            />
            <Route
              path="/assistant"
              element={
                <Screen clinics={clinics}>
                  <Assistant />
                </Screen>
              }
            />
            <Route
              path="*"
              element={
                <section>
                  <h1>Page not found</h1>
                  <NavLink to="/">Go home</NavLink>
                </section>
              }
            />
          </Routes>
        </RouteErrorBoundary>
      </main>
    </HashRouter>
  );
}
document.title = productName;
installGlobalErrorReporting();
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
