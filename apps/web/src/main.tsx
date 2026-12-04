import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { ErrorBoundary, installGlobalErrorReporting } from './errorBoundary';
import { productName } from './product';
import { Landing } from './landing';
import { switchClinic, useClinics } from './clinic';
import { messageOf } from './api';
import { DemoFoot, Loading, Note } from './ui';
import { ClinicsContext, PublicShell, type Clinics } from './shell';
import { AppShell } from './frame';
import { Today } from './screens/today';
import { Account } from './screens/account';
import { VisitPage, Visits } from './screens/visits';
import { PatientPage, Patients } from './screens/patients';
import { Shop } from './screens/shop';
import { Coding } from './screens/coding';
import { Assistant } from './screens/assistant';
import './styles.css';
import { noteFailure } from './failures';
import { guardAgainstFraming } from './frameGuard';

/** Someone in more than one clinic (the floating nurse) picks one here, in one click. */
function PickClinic({ clinics }: { clinics: Clinics }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  return (
    <div className="screen narrow">
      <div className="page-head-copy">
        <h1>Which clinic are you at?</h1>
        <p className="lede-small">
          You work at more than one clinic. Each screen shows one clinic at a time, and you can switch any time with the
          clinic buttons at the top.
        </p>
      </div>
      {clinics.clinicsPending && <Loading>Loading your clinics…</Loading>}
      {clinics.clinicsError && <Note tone="bad">{clinics.clinicsError}</Note>}
      {!clinics.clinicsPending && !clinics.clinicsError && clinics.clinics.length === 0 && (
        <div className="empty">
          <p>This account is not in a clinic yet.</p>
          <NavLink className="btn" to="/account">
            Go to your account
          </NavLink>
        </div>
      )}
      <div className="choice-list">
        {clinics.clinics.map(clinic => (
          <button
            type="button"
            key={clinic.id}
            className="choice"
            disabled={Boolean(busy)}
            onClick={async () => {
              setBusy(clinic.id);
              setError('');
              try {
                await switchClinic(clinic.id);
              } catch (failure) {
                setError(messageOf(failure));
              } finally {
                setBusy('');
              }
            }}
          >
            <span className="choice-title">{clinic.name}</span>
            <span className="muted small">{busy === clinic.id ? 'Opening…' : 'Open this clinic'}</span>
          </button>
        ))}
      </div>
      {error && <Note tone="bad">{error}</Note>}
    </div>
  );
}

/** A signed-in screen: needs a session and an active clinic. */
function Screen({ clinics, children }: { clinics: Clinics; children: React.ReactNode }) {
  const location = useLocation();
  if (clinics.sessionPending) return <Loading>Checking your account…</Loading>;
  // Remember where they were going, so signing in brings them back here.
  if (!clinics.user) return <Navigate to="/account" replace state={{ from: location.pathname }} />;
  if (!clinics.activeId) return <PickClinic clinics={clinics} />;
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

function Routed({ clinics }: { clinics: Clinics }) {
  const location = useLocation();
  const signedIn = Boolean(clinics.user);
  const onLanding = location.pathname === '/';
  // After a move to another screen (not on first load), put focus on the new
  // page so keyboard and screen reader users start at the top of it.
  const firstPath = useRef(location.pathname);
  useEffect(() => {
    if (firstPath.current === location.pathname) return;
    firstPath.current = '';
    document.getElementById('main')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const routes = (
    <RouteErrorBoundary>
    <Routes>
      <Route path="/" element={<Landing signedIn={signedIn} />} />
      <Route path="/account" element={<Account clinics={clinics} />} />
      <Route path="/today" element={<Screen clinics={clinics}><Today /></Screen>} />
      <Route path="/patients" element={<Screen clinics={clinics}><Patients /></Screen>} />
      <Route path="/patients/:id" element={<Screen clinics={clinics}><PatientPage /></Screen>} />
      <Route path="/visits" element={<Screen clinics={clinics}><Visits /></Screen>} />
      <Route path="/visits/:id" element={<Screen clinics={clinics}><VisitPage /></Screen>} />
      <Route path="/shop" element={<Screen clinics={clinics}><Shop /></Screen>} />
      <Route path="/coding" element={<Screen clinics={clinics}><Coding /></Screen>} />
      <Route path="/assistant" element={<Screen clinics={clinics}><Assistant /></Screen>} />
      <Route
        path="*"
        element={
          <div className="screen narrow">
            <h1>Page not found</h1>
            <p className="lede-small">That page is not part of {productName}.</p>
            <NavLink className="btn btn-primary" to={signedIn ? '/today' : '/'}>
              {signedIn ? 'Go to Today' : 'Go home'}
            </NavLink>
          </div>
        }
      />
    </Routes>
    </RouteErrorBoundary>
  );

  // Until the session is known, show neither frame, so the page does not jump from one to the other.
  if (clinics.sessionPending && !onLanding)
    return (
      <main id="main" tabIndex={-1} className="boot">
        <Loading>Checking your account…</Loading>
      </main>
    );
  // The front page and signing in use the simple top bar; everything after sign-in has the sidebar.
  if (onLanding || !signedIn) return <PublicShell signedIn={signedIn}>{routes}</PublicShell>;
  return <AppShell clinics={clinics}>{routes}</AppShell>;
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
      <a className="skip" href="#main" onClick={event => {
        event.preventDefault();
        document.getElementById('main')?.focus();
      }}>
        Skip to content
      </a>
      <ClinicsContext.Provider value={clinics}>
        <Routed clinics={clinics} />
      </ClinicsContext.Provider>
    </HashRouter>
  );
}
document.title = productName;
installGlobalErrorReporting();
// Never render inside another site's frame (clickjacking).
if (guardAgainstFraming()) {
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
