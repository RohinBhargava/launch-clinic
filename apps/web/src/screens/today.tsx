import React, { useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { shopApi, visitsApi, type VisitSummary } from '../api';
import { Failed, Loading, dayKey, timeOf, useLoad, visitTypes } from '../ui';
import { Icon } from '../brand';
import { PageHead } from '../shell';
import { useTour } from '../frame';
import { ApprovalCard, useAssistant } from './assistant';
import { StatusPill } from './visits';

/* The home screen for the front desk: today's visits with the next one
   marked, a search box for any patient, and what is waiting. */

function FindPatient() {
  const patients = useLoad(() => visitsApi.listPatients(), []);
  const [query, setQuery] = useState('');
  const found = useMemo(() => {
    const words = query.trim().toLowerCase();
    if (!words) return [];
    return (patients.data ?? []).filter(patient => patient.name.toLowerCase().includes(words)).slice(0, 6);
  }, [patients.data, query]);
  return (
    <section className="panel find" aria-labelledby="find-title">
      <h2 id="find-title" className="panel-head">
        Find a patient
      </h2>
      <label className="search" htmlFor="find-patient">
        <Icon name="search" size={16} />
        <span className="sr-only">Patient name</span>
        <input
          id="find-patient"
          type="search"
          autoComplete="off"
          placeholder="Type a name"
          value={query}
          onChange={event => setQuery(event.target.value)}
          aria-describedby="find-result"
        />
      </label>
      {patients.error && <Failed message={patients.error} retry={patients.reload} />}
      <p id="find-result" className="sr-only" role="status">
        {query.trim() ? `${found.length} ${found.length === 1 ? 'patient' : 'patients'} found` : ''}
      </p>
      {query.trim() && found.length === 0 && patients.data && (
        <p className="muted small">
          No patient called “{query.trim()}” at this clinic.{' '}
          <NavLink className="text-link" to="/patients?add=1">
            Add a patient
          </NavLink>
        </p>
      )}
      {found.length > 0 && (
        <ul className="results">
          {found.map(patient => (
            <li key={patient.id}>
              <NavLink className="result" to={`/patients/${patient.id}`}>
                <span>{patient.name}</span>
                <span className="muted small">Born {patient.birthYear}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function VisitRow({ visit, timeZone, next }: { visit: VisitSummary; timeZone?: string; next: boolean }) {
  return (
    <li className={next ? 'day-row next' : 'day-row'}>
      <span className="mono">{timeOf(visit.scheduledAt, timeZone)}</span>
      <span className="day-row-who">
        <NavLink className="day-row-link" to={`/visits/${visit.id}`}>
          {visit.patientName}
        </NavLink>
        <span className="muted small">
          {visitTypes[visit.visitType] ?? visit.visitType} · {visit.durationMinutes} min
          {next ? ' · Next up' : ''}
        </span>
      </span>
      <span className="day-row-status">
        <StatusPill visit={visit} />
      </span>
      {visit.status === 'scheduled' ? (
        <NavLink className={next ? 'btn btn-primary' : 'btn'} to={`/visits/${visit.id}`} aria-label={`Check in ${visit.patientName}`}>
          Check in
        </NavLink>
      ) : (
        <NavLink className="btn" to={`/visits/${visit.id}`} aria-label={`Open ${visit.patientName}’s visit`}>
          Open
        </NavLink>
      )}
    </li>
  );
}

export function Today() {
  const clinic = useLoad(() => visitsApi.getClinic().catch(() => null), []);
  const timeZone = clinic.data?.timezone;
  const visits = useLoad(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 3);
    return visitsApi.listVisits({ from: start.toISOString(), to: end.toISOString() });
  }, []);
  const finished = useLoad(() => visitsApi.listVisits({ status: 'completed' }), []);
  const cart = useLoad(() => shopApi.getCart(), []);
  const assistant = useAssistant();
  const tour = useTour();

  const { today, tomorrow, next } = useMemo(() => {
    const sorted = [...(visits.data ?? [])].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    const todayKey = dayKey(new Date(), timeZone);
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrowKey = dayKey(tomorrowDate, timeZone);
    const now = Date.now();
    const todays = sorted.filter(visit => dayKey(visit.scheduledAt, timeZone) === todayKey);
    return {
      today: todays,
      tomorrow: sorted.filter(visit => dayKey(visit.scheduledAt, timeZone) === tomorrowKey),
      // The next visit still to happen today; if every one has started, the last one still open.
      next:
        todays.find(visit => visit.status === 'scheduled' && Date.parse(visit.scheduledAt) >= now - 15 * 60_000) ??
        todays.filter(visit => visit.status === 'scheduled').at(-1),
    };
  }, [visits.data, timeZone]);

  const unreminded = tomorrow.filter(visit => visit.status === 'scheduled' && !visit.reminderSentAt);
  const cartCount = (cart.data?.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
  const finishedCount = finished.data?.length ?? 0;
  const dateLine = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', ...(timeZone ? { timeZone } : {}) });

  return (
    <div className="screen">
      <PageHead
        shows="today"
        title="Today"
        lede={dateLine}
        actions={
          <>
            <NavLink className="btn" to="/patients?add=1">
              Add patient
            </NavLink>
            <NavLink className="btn btn-primary" to="/visits?new=1">
              New visit
            </NavLink>
          </>
        }
      />

      <div className="today-grid">
        <section className="panel schedule" aria-labelledby="schedule-title">
          <div className="panel-head">
            <h2 id="schedule-title">Today’s visits</h2>
            <NavLink className="text-link small" to="/visits">
              See all visits
            </NavLink>
          </div>
          {visits.loading && !visits.data && <Loading>Loading today’s visits…</Loading>}
          {visits.error && <Failed message={visits.error} retry={visits.reload} />}
          {visits.data && today.length === 0 && (
            <div className="empty">
              <p>No visits today. Book one, or look at what is coming up.</p>
              <NavLink className="btn btn-primary" to="/visits?new=1">
                New visit
              </NavLink>
            </div>
          )}
          {today.length > 0 && (
            <ol className="day-list">
              {today.map(visit => (
                <VisitRow key={visit.id} visit={visit} timeZone={timeZone} next={visit.id === next?.id} />
              ))}
            </ol>
          )}
          {tomorrow.length > 0 && (
            <>
              <h3 className="block-title">Tomorrow</h3>
              <ol className="day-list">
                {tomorrow.map(visit => (
                  <VisitRow key={visit.id} visit={visit} timeZone={timeZone} next={false} />
                ))}
              </ol>
            </>
          )}
        </section>

        <div className="today-side">
          <FindPatient />

          <section className="panel" aria-labelledby="waiting-title">
            <h2 id="waiting-title" className="panel-head">
              Waiting for you
            </h2>
            {assistant.waiting.map(message => (
              <ApprovalCard key={message.id} message={message} where="The assistant asks for your OK to" />
            ))}
            <NavLink className="waiting" to={unreminded[0] ? `/visits/${unreminded[0].id}` : '/visits'}>
              <span className="waiting-count">{unreminded.length}</span>
              <span>
                <strong>Reminders to send</strong>
                <span className="muted small">
                  {unreminded.length === 0
                    ? 'Everyone coming tomorrow has been reminded.'
                    : `${unreminded.length === 1 ? 'One visit' : `${unreminded.length} visits`} tomorrow without a reminder. Open the first one.`}
                </span>
              </span>
            </NavLink>
            <NavLink className="waiting" to="/coding">
              <span className="waiting-count">{finishedCount}</span>
              <span>
                <strong>Claims to check</strong>
                <span className="muted small">
                  {finishedCount === 0 ? 'No finished visits yet.' : 'Finished visits. Check each claim before billing.'}
                </span>
              </span>
            </NavLink>
            <NavLink className="waiting" to="/shop">
              <span className="waiting-count">{cartCount}</span>
              <span>
                <strong>Your cart</strong>
                <span className="muted small">{cartCount === 0 ? 'Empty. Open the shop to sell something.' : 'Items waiting to be paid for.'}</span>
              </span>
            </NavLink>
            {assistant.waiting.length === 0 && (
              <button type="button" className="waiting as-button" onClick={() => assistant.setOpen(true)}>
                <span className="waiting-count">0</span>
                <span>
                  <strong>Assistant requests</strong>
                  <span className="muted small">Nothing waiting for your OK. Ask the assistant for help.</span>
                </span>
              </button>
            )}
          </section>

          <p className="muted small">
            New here?{' '}
            <button type="button" className="link-btn" onClick={tour.start}>
              Take the guided tour
            </button>{' '}
            (7 short steps).
          </p>
        </div>
      </div>
    </div>
  );
}
