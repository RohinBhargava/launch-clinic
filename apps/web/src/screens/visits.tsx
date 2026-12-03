import React, { useContext, useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { visitsApi, type CompleteVisit, type NewVisit, type OwnInboxReminder, type Visit, type VisitEstimate, type VisitReminder, type VisitSummary, type VisitType } from '../api';
import { Empty, Failed, Loading, Note, Pill, dateTimeOf, dayKey, dayOf, money, timeOf, useAction, useLoad, visitTypes } from '../ui';
import { ClinicsContext, PageHead } from '../shell';
import { useInSandbox } from '../sandboxBanner';
import { CodesAndClaim } from './coding';
import { ApprovalCard, useAssistant } from './assistant';
import { noteFailure } from '../failures';

/* The schedule, booking a visit, and one visit's own page. A visit page runs
   in the order the front desk works: check in and price it, remind the
   patient, finish it with its codes, then check the claim. */

export function StatusPill({ visit }: { visit: VisitSummary }) {
  if (visit.status === 'completed') return <Pill tone="ok">Finished</Pill>;
  if (visit.status === 'cancelled') return <Pill tone="bad">Cancelled</Pill>;
  if (visit.reminderSentAt) return <Pill tone="ok">Reminder sent</Pill>;
  return <Pill tone="plain">Booked</Pill>;
}

function NewVisitForm({ patientId, onDone, onClose }: { patientId?: string; onDone: (visit: Visit) => void; onClose: () => void }) {
  const patients = useLoad(() => visitsApi.listPatients(), []);
  const create = useAction<Visit>();
  // One key per form: resubmitting after a lost answer books one visit.
  const [bookingKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState({ patientId: patientId ?? '', when: '', visitType: 'follow-up' as VisitType, durationMinutes: 30, reason: '' });
  return (
    <form
      className="panel"
      aria-labelledby="new-visit-title"
      onSubmit={async event => {
        event.preventDefault();
        const body: NewVisit = {
          patientId: form.patientId,
          scheduledAt: new Date(form.when).toISOString(),
          visitType: form.visitType,
          durationMinutes: form.durationMinutes,
          reason: form.reason,
        };
        const created = await create.run(() => visitsApi.createVisit(body, bookingKey));
        if (created) onDone(created);
      }}
    >
      <div className="panel-head">
        <h2 id="new-visit-title">Book a visit</h2>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
      {patients.loading && <Loading>Loading patients…</Loading>}
      {patients.error && <Failed message={patients.error} retry={patients.reload} />}
      {patients.data && patients.data.length === 0 && (
        <Empty
          action={
            <NavLink className="btn btn-primary" to="/patients?add=1">
              Add a patient
            </NavLink>
          }
        >
          A visit needs a patient. Add one first.
        </Empty>
      )}
      {patients.data && patients.data.length > 0 && (
        <>
          <label>
            Patient
            <select required value={form.patientId} onChange={event => setForm({ ...form, patientId: event.target.value })}>
              <option value="">Choose a patient</option>
              {patients.data.map(patient => (
                <option key={patient.id} value={patient.id}>
                  {patient.name} · born {patient.birthYear}
                </option>
              ))}
            </select>
          </label>
          <div className="pair">
            <label>
              Day and time (your time)
              <input type="datetime-local" required value={form.when} onChange={event => setForm({ ...form, when: event.target.value })} />
            </label>
            <label>
              Minutes
              <input
                type="number"
                min={5}
                max={480}
                step={5}
                required
                value={form.durationMinutes}
                onChange={event => setForm({ ...form, durationMinutes: Number(event.target.value) })}
              />
            </label>
          </div>
          <label>
            Visit type
            <select value={form.visitType} onChange={event => setForm({ ...form, visitType: event.target.value as VisitType })}>
              {Object.entries(visitTypes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reason
            <input required placeholder="Follow-up on blood pressure" value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} />
          </label>
          <div className="row-actions">
            <span className="muted small">The patient is not told until you send a reminder.</span>
            <button className="btn btn-primary" disabled={create.busy}>
              {create.busy ? 'Booking…' : 'Book visit'}
            </button>
          </div>
          {create.error && <Note tone="bad">{create.error}</Note>}
        </>
      )}
    </form>
  );
}

/** One numbered step on a visit page. */
// Demo sandboxes only: every patient here has a made-up address, so this lets
// the visitor see the real email in their own inbox. The service allows 3 per
// sandbox and uses the address only to send it.
function OwnInboxReminder({ visitId, disabled }: { visitId: string; disabled: boolean }) {
  const [email, setEmail] = useState('');
  const send = useAction<OwnInboxReminder>();
  return (
    <form
      className="stack"
      onSubmit={async event => {
        event.preventDefault();
        const result = await send.run(() => visitsApi.remindVisitToMe(visitId, email));
        if (result) setEmail('');
      }}
    >
      <p className="muted small">
        Want to see the email? This demo can send this reminder to your own inbox, up to 3 per sandbox. We only use your
        address to send it, and we don’t keep it.
      </p>
      <div className="inline-form">
        <label className="grow">
          <span className="sr-only">Your email</span>
          <input type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <button type="submit" className="btn" disabled={disabled || send.busy}>
          {send.busy ? 'Sending…' : 'Send to me'}
        </button>
      </div>
      {send.result && (
        <Note tone="ok">
          Sent. Check your inbox. It uses a made-up clinic name.{' '}
          {send.result.remaining > 0
            ? `You can send ${send.result.remaining} more from this sandbox.`
            : 'That was the last one for this sandbox.'}
        </Note>
      )}
      {send.error && <Note tone="bad">Could not send it. {send.error}</Note>}
    </form>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section className={done ? 'step done' : 'step'} aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="step-title">
        <span className="step-n" aria-hidden="true">
          {done ? '✓' : n}
        </span>
        {title}
        {done && <span className="sr-only"> (done)</span>}
      </h2>
      <div className="step-body">{children}</div>
    </section>
  );
}

export function VisitPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const clinic = useLoad(() => visitsApi.getClinic().catch(() => null), []);
  const timeZone = clinic.data?.timezone;
  const loaded = useLoad(() => visitsApi.getVisit(id), [id]);
  const assistant = useAssistant();
  const [fresh, setFresh] = useState<Visit | null>(null);
  const [insured, setInsured] = useState(true);
  const [note, setNote] = useState('');
  const [diagnoses, setDiagnoses] = useState('');
  const [procedures, setProcedures] = useState([{ code: '', units: 1 }]);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const estimate = useAction<VisitEstimate>();
  const reminder = useAction<VisitReminder>();
  const inSandbox = useInSandbox(useContext(ClinicsContext));
  const complete = useAction<Visit>();
  const summary = useAction<Visit>();
  const cancel = useAction<Visit>();

  const visit = fresh ?? loaded.data;
  const anyBusy = estimate.busy || reminder.busy || complete.busy || summary.busy || cancel.busy;
  const asks = assistant.waiting.filter(message => message.visitId === id);
  const updated = (next: Visit | undefined) => {
    if (next) setFresh(next);
  };
  // The summary is written in the background: check back until it is there.
  const summaryPending = visit?.summaryStatus === 'pending';
  useEffect(() => {
    if (!summaryPending) return;
    let tries = 0;
    const timer = window.setInterval(async () => {
      tries += 1;
      try {
        const next = await visitsApi.getVisit(id);
        if (next.summaryStatus !== 'pending' || tries >= 30) {
          window.clearInterval(timer);
          updated(next);
        }
      } catch (error) {
        noteFailure('summary status check', error);
        if (tries >= 30) window.clearInterval(timer);
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [summaryPending, id]);

  if (loaded.loading && !visit) return <Loading>Loading the visit…</Loading>;
  if (loaded.error && !visit)
    return (
      <div className="screen narrow">
        <Failed message={loaded.error} retry={loaded.reload} />
        <NavLink className="btn" to="/visits">
          Back to visits
        </NavLink>
      </div>
    );
  if (!visit) return null;

  const scheduled = visit.status === 'scheduled';
  const priced = Boolean(estimate.result) || visit.estimateCents !== undefined;

  return (
    <div className="screen visit-page">
      <PageHead
        shows="visits"
        title={visit.patientName}
        crumbs={[{ to: '/visits', label: 'Visits' }]}
        lede={
          <>
            <span className="mono">{dateTimeOf(visit.scheduledAt, timeZone)}</span> · {visitTypes[visit.visitType] ?? visit.visitType} ·{' '}
            {visit.durationMinutes} min · <StatusPill visit={visit} />
          </>
        }
        actions={
          <NavLink className="btn" to={`/patients/${visit.patientId}`}>
            Patient details
          </NavLink>
        }
      />

      {asks.map(message => (
        <ApprovalCard key={message.id} message={message} where="The assistant asks for your OK to change this visit" />
      ))}
      {cancel.result && <Note tone="ok">Visit cancelled. The patient has not been told.</Note>}
      {complete.result && <Note tone="ok">Visit finished. Its codes were checked; you can check the claim below.</Note>}

      {visit.reason && (
        <div className="line">
          <span className="muted label">Reason</span>
          <span>{visit.reason}</span>
        </div>
      )}

      <div className="steps">
        <Step n={1} title={scheduled ? 'Check in and get a price' : 'Price'} done={priced}>
          <p className="muted small">The price comes from the clinic’s fee list, worked out by a separate service written in Rust.</p>
          <div className="row-actions">
            <label className="check">
              <input type="checkbox" checked={insured} onChange={event => setInsured(event.target.checked)} />
              Patient has insurance
            </label>
            <button
              type="button"
              className={priced ? 'btn' : 'btn btn-primary'}
              disabled={anyBusy}
              onClick={async () => {
                const result = await estimate.run(() => visitsApi.estimateVisit(id, insured));
                if (result) setFresh({ ...visit, estimateCents: result.estimateCents });
              }}
            >
              {estimate.busy ? 'Getting a price…' : priced ? 'Get the price again' : 'Get a price'}
            </button>
          </div>
          {estimate.result && (
            <>
              {estimate.result.lines.map((line, index) => (
                <div className="line" key={index}>
                  <span className={line.cents < 0 ? 'muted' : ''}>{line.label}</span>
                  <span className="grow" />
                  <span className={line.cents < 0 ? 'mono muted' : 'mono'}>{money(line.cents)}</span>
                </div>
              ))}
              <div className="line total">
                <span>Price</span>
                <span className="grow" />
                <span className="mono">{money(estimate.result.estimateCents)}</span>
              </div>
              <Note tone="ok">Price saved on the visit.</Note>
            </>
          )}
          {!estimate.result && visit.estimateCents !== undefined && (
            <div className="line total">
              <span>Saved price</span>
              <span className="grow" />
              <span className="mono">{money(visit.estimateCents)}</span>
            </div>
          )}
          {estimate.error && <Note tone="bad">Could not get a price. {estimate.error}</Note>}
        </Step>

        {scheduled && (
          <Step n={2} title="Remind the patient" done={Boolean(visit.reminderSentAt)}>
            <p className="muted small">
              An email with the day, time and clinic name. It never says why they are coming. Text reminders are coming.
            </p>
            <div className="row-actions">
              <span className="muted small">
                {visit.reminderSentAt ? `Last sent ${dateTimeOf(visit.reminderSentAt, timeZone)}.` : 'Not sent yet.'}
              </span>
              <button
                type="button"
                className={visit.reminderSentAt ? 'btn' : 'btn btn-primary'}
                disabled={anyBusy}
                onClick={async () => {
                  const result = await reminder.run(() => visitsApi.remindVisit(id));
                  if (result) {
                    setFresh(null);
                    loaded.reload();
                  }
                }}
              >
                {reminder.busy ? 'Queueing…' : visit.reminderSentAt ? 'Send again' : 'Send reminder'}
              </button>
            </div>
            {reminder.result && (
              <Note tone="ok">
                {reminder.result.queued ? 'Reminder queued' : 'A reminder is already waiting to be sent'}
                {' by '}
                {[reminder.result.channels.email && 'email', reminder.result.channels.sms && 'text'].filter(Boolean).join(' and ')}.
                {inSandbox
                  ? ' In this sandbox it stays inside the demo and reaches no one. Use "Send to me" below to get one in your inbox.'
                  : ' It goes out within a minute.'}
              </Note>
            )}
            {reminder.error && <Note tone="bad">Could not send the reminder. {reminder.error}</Note>}
            {inSandbox && <OwnInboxReminder visitId={id} disabled={anyBusy} />}
          </Step>
        )}

        {scheduled ? (
          <Step n={3} title="Finish the visit">
            <form
              className="stack"
              onSubmit={async event => {
                event.preventDefault();
                const diagnosisCodes = diagnoses.split(/[\s,;]+/).map(code => code.trim().toUpperCase()).filter(Boolean);
                const lines = procedures
                  .map(line => ({ code: line.code.trim().toUpperCase(), units: Math.max(1, Math.round(line.units) || 1) }))
                  .filter(line => line.code);
                const body: CompleteVisit = { clinicianNote: note.trim() };
                // With no codes entered, both lists are left out and codes written in the note are used.
                if (diagnosisCodes.length || lines.length) {
                  body.diagnosisCodes = diagnosisCodes;
                  body.procedures = lines;
                }
                updated(await complete.run(() => visitsApi.completeVisit(id, body)));
              }}
            >
              <label>
                Clinician note
                <textarea
                  required
                  rows={3}
                  placeholder="Sore throat for three days. No fever. Rest and fluids."
                  value={note}
                  onChange={event => setNote(event.target.value)}
                />
              </label>
              <label>
                Diagnosis codes
                <input placeholder="J06.9, Z00.00" value={diagnoses} onChange={event => setDiagnoses(event.target.value)} />
              </label>
              {procedures.map((line, index) => (
                <div className="proc-row" key={index}>
                  <label>
                    {index === 0 ? 'Procedure code' : <span className="sr-only">Procedure code {index + 1}</span>}
                    <input
                      placeholder="PROC-001"
                      value={line.code}
                      onChange={event => setProcedures(procedures.map((one, at) => (at === index ? { ...one, code: event.target.value } : one)))}
                    />
                  </label>
                  <label>
                    {index === 0 ? 'Units' : <span className="sr-only">Units for procedure {index + 1}</span>}
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={line.units}
                      onChange={event => setProcedures(procedures.map((one, at) => (at === index ? { ...one, units: Number(event.target.value) } : one)))}
                    />
                  </label>
                  {procedures.length > 1 && (
                    <button
                      type="button"
                      className="btn"
                      aria-label={`Remove procedure ${index + 1}`}
                      onClick={() => setProcedures(procedures.filter((_, at) => at !== index))}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <div className="row-actions">
                <button type="button" className="link-btn" onClick={() => setProcedures([...procedures, { code: '', units: 1 }])}>
                  Add another procedure
                </button>
              </div>
              <p className="muted small">
                Sample procedure codes are PROC-001 to PROC-011 (not real CPT codes). Leave the codes empty to use any written in the note.
              </p>
              <div className="row-actions">
                <span className="muted small">Each code is checked when you finish.</span>
                <button className="btn btn-primary" disabled={anyBusy}>
                  {complete.busy ? 'Finishing…' : 'Finish visit'}
                </button>
              </div>
              {complete.error && <Note tone="bad">Could not finish the visit. {complete.error}</Note>}
            </form>
          </Step>
        ) : (
          visit.status === 'completed' && (
            <>
              <Step n={2} title="Note" done>
                {visit.clinicianNote ? <p>{visit.clinicianNote}</p> : <p className="muted">No note was saved.</p>}
              </Step>
              <Step n={3} title="Codes and claim check">
                <CodesAndClaim visit={visit} disabled={anyBusy} />
              </Step>
            </>
          )
        )}

        <Step n={visit.status === 'completed' ? 4 : scheduled ? 4 : 2} title="Summary" done={Boolean(visit.summary)}>
          {visit.summary && <p>{visit.summary}</p>}
          <div className="row-actions">
            <span className="muted small">Two plain sentences, written by AI. Read it before you use it.</span>
            <button type="button" className="btn" disabled={anyBusy || summaryPending} onClick={async () => updated(await summary.run(() => visitsApi.summarizeVisit(id)))}>
              {summary.busy || summaryPending ? 'Writing…' : visit.summary ? 'Write it again' : 'Write a summary'}
            </button>
          </div>
          {summary.result && !summaryPending && <Note tone="ok">Summary saved on the visit.</Note>}
          {summary.error && <Note tone="bad">Could not write the summary. {summary.error}</Note>}
          {visit.summaryStatus === 'failed' && !summaryPending && <Note tone="bad">The summary could not be written. Try again.</Note>}
        </Step>
      </div>

      {scheduled && (
        <section className="danger-zone" aria-labelledby="cancel-title">
          <h2 id="cancel-title" className="block-title">
            Cancel this visit
          </h2>
          <div className="row-actions">
            {confirmCancel ? (
              <>
                <span className="small">Cancel {visit.patientName}’s visit?</span>
                <span className="btn-pair">
                  <button
                    type="button"
                    className="btn danger"
                    disabled={anyBusy}
                    onClick={async () => {
                      updated(await cancel.run(() => visitsApi.cancelVisit(id)));
                      setConfirmCancel(false);
                    }}
                  >
                    {cancel.busy ? 'Cancelling…' : 'Yes, cancel it'}
                  </button>
                  <button type="button" className="btn" disabled={anyBusy} onClick={() => setConfirmCancel(false)}>
                    Keep it
                  </button>
                </span>
              </>
            ) : (
              <>
                <span className="muted small">The patient is not told unless you send them a message.</span>
                <button type="button" className="btn danger" disabled={anyBusy} onClick={() => setConfirmCancel(true)}>
                  Cancel visit
                </button>
              </>
            )}
          </div>
          {cancel.error && <Note tone="bad">Could not cancel. {cancel.error}</Note>}
        </section>
      )}
      <p>
        <button type="button" className="link-btn" onClick={() => void navigate(-1)}>
          Back
        </button>
      </p>
    </div>
  );
}

export function Visits() {
  const [params, setParams] = useSearchParams();
  // The patient to book for travels in navigation state, not the address, so
  // it stays out of browser history.
  const location = useLocation();
  const bookFor = (location.state as { patientId?: string } | null)?.patientId;
  const [range, setRange] = useState<'upcoming' | 'all'>('upcoming');
  const adding = params.get('new') === '1';
  const [booked, setBooked] = useState<Visit | null>(null);
  const clinic = useLoad(
    () =>
      visitsApi.getClinic().catch(error => {
        noteFailure('clinic settings; showing times in this browser\'s zone', error);
        return null;
      }),
    []
  );
  const timeZone = clinic.data?.timezone;
  const visits = useLoad(() => {
    if (range === 'all') return visitsApi.listVisits();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return visitsApi.listVisits({ from: start.toISOString() });
  }, [range]);
  const openNew = () => {
    setBooked(null);
    setParams({ new: '1' });
  };

  const days = useMemo(() => {
    const sorted = [...(visits.data ?? [])].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    const today = dayKey(new Date(), timeZone);
    const groups: { key: string; label: string; rows: VisitSummary[] }[] = [];
    for (const visit of sorted) {
      const key = dayKey(visit.scheduledAt, timeZone);
      const last = groups[groups.length - 1];
      if (last?.key === key) last.rows.push(visit);
      else groups.push({ key, label: key === today ? 'Today' : dayOf(visit.scheduledAt, timeZone), rows: [visit] });
    }
    return groups;
  }, [visits.data, timeZone]);

  return (
    <div className="screen">
      <PageHead
        shows="visits"
        title="Visits"
        lede={
          <>
            {range === 'upcoming' ? 'Today and what is coming up.' : 'Every visit, oldest first.'}
            {timeZone ? ` Times are the clinic’s (${timeZone.replace(/_/g, ' ')}).` : ''} Open a visit to price it, remind the patient or finish it.
          </>
        }
        actions={
          <>
            <button type="button" className="btn" aria-pressed={range === 'all'} onClick={() => setRange(range === 'upcoming' ? 'all' : 'upcoming')}>
              {range === 'upcoming' ? 'Show past visits' : 'Hide past visits'}
            </button>
            <button type="button" className="btn btn-primary" onClick={openNew}>
              New visit
            </button>
          </>
        }
      />
      {booked && (
        <Note tone="ok">
          Booked {booked.patientName} for {dateTimeOf(booked.scheduledAt, timeZone)}.{' '}
          <NavLink className="text-link" to={`/visits/${booked.id}`}>
            Open the visit
          </NavLink>
        </Note>
      )}

      <div className={adding ? 'split-view has-side' : 'split-view'}>
        <div className="table-card">
          <div className="table">
            <div className="tr th">
              <span>Time</span>
              <span>Patient</span>
              <span>Visit</span>
              <span>Length</span>
              <span>Status</span>
            </div>
            {visits.loading && !visits.data && <Loading>Loading visits…</Loading>}
            {visits.error && <Failed message={visits.error} retry={visits.reload} />}
            {visits.data && days.length === 0 && (
              <Empty
                action={
                  <button type="button" className="btn btn-primary" onClick={openNew}>
                    Book a visit
                  </button>
                }
              >
                {range === 'upcoming' ? 'Nothing booked for today or later. Book a visit to fill the schedule.' : 'No visits yet. Book one to start.'}
              </Empty>
            )}
            {days.map(day => (
              <React.Fragment key={day.key}>
                <div className="day">{day.label}</div>
                {day.rows.map(visit => (
                  <NavLink className="tr row-btn" key={visit.id} to={`/visits/${visit.id}`}>
                    <span className="mono">{timeOf(visit.scheduledAt, timeZone)}</span>
                    <span className="clip">{visit.patientName}</span>
                    <span className="muted">{visitTypes[visit.visitType] ?? visit.visitType}</span>
                    <span className="mono muted">{visit.durationMinutes} min</span>
                    <span>
                      <StatusPill visit={visit} />
                    </span>
                  </NavLink>
                ))}
              </React.Fragment>
            ))}
          </div>
        </div>
        {adding && (
          <NewVisitForm
            patientId={bookFor}
            onClose={() => setParams({})}
            onDone={visit => {
              setParams({});
              setBooked(visit);
              visits.reload();
            }}
          />
        )}
      </div>
    </div>
  );
}
