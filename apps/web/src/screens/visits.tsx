import React, { useEffect, useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { visitsApi, type ClaimCheck, type CompleteVisit, type NewVisit, type Visit, type VisitEstimate, type VisitReminder, type VisitSummary, type VisitType } from '../api';
import { Empty, Failed, Loading, Note, Pill, dateTimeOf, dayKey, dayOf, money, timeOf, useAction, useLoad, visitTypes } from '../ui';
import { noteFailure } from '../failures';

function StatusPill({ visit }: { visit: VisitSummary }) {
  if (visit.status === 'completed') return <Pill tone="ok">Completed</Pill>;
  if (visit.status === 'cancelled') return <Pill tone="bad">Cancelled</Pill>;
  if (visit.reminderSentAt) return <Pill tone="ok">Reminder sent</Pill>;
  return <Pill tone="plain">Scheduled</Pill>;
}

const findingLabels: Record<string, string> = {
  ncci_ptp: 'Billed together',
  ncci_mue: 'Too many units',
  lcd_ncd: 'No diagnosis',
  required_fields: 'Missing or unknown',
};

function NewVisitForm({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const patients = useLoad(() => visitsApi.listPatients(), []);
  const create = useAction<Visit>();
  // One key per form: resubmitting after a lost answer books one visit.
  const [bookingKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState({ patientId: '', when: '', visitType: 'follow-up' as VisitType, durationMinutes: 30, reason: '' });
  return (
    <form
      className="mock wide-mock"
      onSubmit={async event => {
        event.preventDefault();
        const body: NewVisit = {
          patientId: form.patientId,
          scheduledAt: new Date(form.when).toISOString(),
          visitType: form.visitType,
          durationMinutes: form.durationMinutes,
          reason: form.reason,
        };
        if (await create.run(() => visitsApi.createVisit(body, bookingKey))) onDone();
      }}
    >
      <div className="panel-head">
        <span>New visit</span>
        <button type="button" className="ghost-btn" onClick={onClose}>
          Close
        </button>
      </div>
      {patients.loading && <Loading>Loading patients…</Loading>}
      {patients.error && <Failed message={patients.error} retry={patients.reload} />}
      {patients.data && patients.data.length === 0 && (
        <Empty>
          Add a patient first on the <NavLink className="text-link" to="/patients">Patients</NavLink> screen.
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
            <input required value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} />
          </label>
          <div className="row-actions">
            <button className="solid-btn" disabled={create.busy}>
              {create.busy ? 'Booking…' : 'Book visit'}
            </button>
          </div>
          {create.error && <Note tone="bad">{create.error}</Note>}
        </>
      )}
    </form>
  );
}

function Detail({ id, timeZone, onChanged, onClose }: { id: string; timeZone?: string; onChanged: () => void; onClose: () => void }) {
  const loaded = useLoad(() => visitsApi.getVisit(id), [id]);
  const [fresh, setFresh] = useState<Visit | null>(null);
  const [insured, setInsured] = useState(true);
  const [note, setNote] = useState('');
  const [diagnoses, setDiagnoses] = useState('');
  const [procedures, setProcedures] = useState([{ code: '', units: 1 }]);
  const claim = useAction<ClaimCheck>();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const estimate = useAction<VisitEstimate>();
  const reminder = useAction<VisitReminder>();
  const complete = useAction<Visit>();
  const summary = useAction<Visit>();
  const cancel = useAction<Visit>();

  const visit = fresh ?? loaded.data;
  const updated = (next: Visit | undefined) => {
    if (!next) return;
    setFresh(next);
    onChanged();
  };
  const anyBusy = estimate.busy || reminder.busy || complete.busy || summary.busy || cancel.busy || claim.busy;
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

  return (
    <aside className="mock wide-mock detail" aria-label="Visit details">
      <div className="panel-head">
        <span>{visit ? visit.patientName : 'Visit'}</span>
        <button type="button" className="ghost-btn" onClick={onClose}>
          Close
        </button>
      </div>
      {loaded.loading && !visit && <Loading>Loading visit…</Loading>}
      {loaded.error && !visit && <Failed message={loaded.error} retry={loaded.reload} />}
      {visit && (
        <>
          <div className="mock-row wrap">
            <span className="mono">{dateTimeOf(visit.scheduledAt, timeZone)}</span>
            <span className="muted">
              {visitTypes[visit.visitType] ?? visit.visitType} · {visit.durationMinutes} min
            </span>
            <span className="row-end">
              <StatusPill visit={visit} />
            </span>
          </div>
          {visit.reason && (
            <div className="mock-row">
              <span className="muted">Reason</span>
              <span>{visit.reason}</span>
            </div>
          )}

          <h3 className="block-title">Estimate</h3>
          <div className="row-actions">
            <label className="check">
              <input type="checkbox" checked={insured} onChange={event => setInsured(event.target.checked)} />
              Patient has insurance
            </label>
            <button
              type="button"
              className="ghost-btn"
              disabled={anyBusy}
              onClick={async () => {
                const result = await estimate.run(() => visitsApi.estimateVisit(id, insured));
                if (result) {
                  setFresh({ ...visit, estimateCents: result.estimateCents });
                  onChanged();
                }
              }}
            >
              {estimate.busy ? 'Pricing…' : 'Get estimate'}
            </button>
          </div>
          {estimate.result && (
            <>
              {estimate.result.lines.map((line, index) => (
                <div className="mock-row" key={index}>
                  <span className={line.cents < 0 ? 'muted' : ''}>{line.label}</span>
                  <span className="grow" />
                  <span className={line.cents < 0 ? 'mono muted' : 'mono'}>{money(line.cents)}</span>
                </div>
              ))}
              <div className="mock-row total">
                <span>Estimate</span>
                <span className="grow" />
                <span className="mono">{money(estimate.result.estimateCents)}</span>
              </div>
              <div className="mock-note">Priced by the Rust service · saved on the visit</div>
            </>
          )}
          {!estimate.result && visit.estimateCents !== undefined && (
            <div className="mock-row total">
              <span>Saved estimate</span>
              <span className="grow" />
              <span className="mono">{money(visit.estimateCents)}</span>
            </div>
          )}
          {estimate.error && <Note tone="bad">Estimate failed. {estimate.error}</Note>}

          {visit.status === 'scheduled' && (
            <>
              <h3 className="block-title">Reminder</h3>
              <div className="row-actions">
                <span className="muted small">Date, time and clinic name only. Never the reason.</span>
                <button type="button" className="ghost-btn" disabled={anyBusy} onClick={async () => {
                  const result = await reminder.run(() => visitsApi.remindVisit(id));
                  if (result) onChanged();
                }}>
                  {reminder.busy ? 'Queueing…' : visit.reminderSentAt ? 'Send again' : 'Send reminder'}
                </button>
              </div>
              {reminder.result && (
                <Note tone="ok">
                  {reminder.result.queued ? 'Reminder queued' : 'A reminder is already waiting to be sent'}
                  {' by '}
                  {[reminder.result.channels.email && 'email', reminder.result.channels.sms && 'text'].filter(Boolean).join(' and ')}.
                  {' It goes out within a minute.'}
                </Note>
              )}
              {reminder.error && <Note tone="bad">Reminder failed. {reminder.error}</Note>}
            </>
          )}

          {visit.status === 'scheduled' && (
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
              <h3 className="block-title">Complete</h3>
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
                      className="ghost-btn"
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
                Sample procedure codes are PROC-001 to PROC-011. They are not CPT codes. Leave the codes empty to use any written in the note.
              </p>
              <div className="row-actions">
                <span className="muted small">Each code is checked when you finish.</span>
                <button className="ghost-btn" disabled={anyBusy}>
                  {complete.busy ? 'Finishing…' : 'Complete visit'}
                </button>
              </div>
              {complete.error && <Note tone="bad">Could not complete. {complete.error}</Note>}
            </form>
          )}

          {visit.status === 'completed' && (
            <>
              <h3 className="block-title">Note</h3>
              {visit.clinicianNote ? (
                <div className="mock-row">
                  <span>{visit.clinicianNote}</span>
                </div>
              ) : (
                <Empty>No note was saved.</Empty>
              )}

              <h3 className="block-title">Codes and claim</h3>
              {visit.codes.length === 0 && <Empty>No codes were entered for this visit.</Empty>}
              {visit.codes.map((code, index) => (
                <div className="mock-row code-row" key={`${code.kind}-${code.code}-${index}`}>
                  <span className="mono">
                    {code.code}
                    {code.units && code.units > 1 ? ` × ${code.units}` : ''}
                  </span>
                  <span className="muted grow">
                    {code.status === 'valid'
                      ? code.description || (code.kind === 'diagnosis' ? 'Diagnosis' : 'Procedure')
                      : code.reason || 'Not a known code'}
                  </span>
                  <Pill tone={code.status === 'valid' ? 'ok' : 'bad'}>{code.status === 'valid' ? 'Valid' : 'Not found'}</Pill>
                </div>
              ))}
              <div className="row-actions">
                <span className="muted small">Checks the codes the way an insurer would.</span>
                <button type="button" className="ghost-btn" disabled={anyBusy} onClick={() => void claim.run(() => visitsApi.checkClaim(id))}>
                  {claim.busy ? 'Checking…' : claim.result ? 'Check again' : 'Check the claim'}
                </button>
              </div>
              {claim.result?.clean && <Note tone="ok">Clean — nothing to fix.</Note>}
              {claim.result &&
                !claim.result.clean &&
                claim.result.findings.map((finding, index) => (
                  <div className="mock-row code-row" key={index}>
                    <Pill tone="warn">{findingLabels[finding.category] ?? 'Finding'}</Pill>
                    <span className="grow">{finding.message}</span>
                    <span className="mono muted">{finding.carcCode}</span>
                  </div>
                ))}
              {claim.result && !claim.result.clean && claim.result.findings.length === 0 && (
                <Note tone="bad">The claim would be turned down, but no reason came back.</Note>
              )}
              {claim.error && <Note tone="bad">Claim check failed. {claim.error}</Note>}
              <div className="mock-note">Sample codes and sample rules. Nothing is submitted.</div>
            </>
          )}

          <h3 className="block-title">Summary</h3>
          {visit.summary && (
            <div className="mock-row">
              <span>{visit.summary}</span>
            </div>
          )}
          <div className="row-actions">
            <span className="muted small">Two plain sentences, written by AI.</span>
            <button type="button" className="ghost-btn" disabled={anyBusy || summaryPending} onClick={async () => updated(await summary.run(() => visitsApi.summarizeVisit(id)))}>
              {summary.busy || summaryPending ? 'Writing…' : visit.summary ? 'Write again' : 'Write summary'}
            </button>
          </div>
          {summary.error && <Note tone="bad">Summary failed. {summary.error}</Note>}
          {visit.summaryStatus === 'failed' && !summaryPending && <Note tone="bad">The summary could not be written. Try again.</Note>}

          {visit.status === 'scheduled' && (
            <>
              <h3 className="block-title">Cancel</h3>
              <div className="row-actions">
                {confirmCancel ? (
                  <>
                    <span className="small">Cancel this visit?</span>
                    <span className="btn-pair">
                      <button
                        type="button"
                        className="solid-btn"
                        disabled={anyBusy}
                        onClick={async () => {
                          updated(await cancel.run(() => visitsApi.cancelVisit(id)));
                          setConfirmCancel(false);
                        }}
                      >
                        {cancel.busy ? 'Cancelling…' : 'Yes, cancel'}
                      </button>
                      <button type="button" className="ghost-btn" disabled={anyBusy} onClick={() => setConfirmCancel(false)}>
                        Keep it
                      </button>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="muted small">The patient is not told unless you send a message.</span>
                    <button type="button" className="ghost-btn danger" disabled={anyBusy} onClick={() => setConfirmCancel(true)}>
                      Cancel visit
                    </button>
                  </>
                )}
              </div>
              {cancel.error && <Note tone="bad">Could not cancel. {cancel.error}</Note>}
            </>
          )}
          {cancel.result && <Note tone="ok">Visit cancelled.</Note>}
          {complete.result && <Note tone="ok">Visit completed.</Note>}
        </>
      )}
    </aside>
  );
}

export function Visits() {
  const [range, setRange] = useState<'upcoming' | 'all'>('upcoming');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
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
      <div className="screen-head">
        <div>
          <h1>Visits</h1>
          <p className="muted">
            {range === 'upcoming' ? 'Today and what is coming up.' : 'Every visit, oldest first.'}
            {timeZone ? ` Times are in the clinic’s time zone (${timeZone.replace(/_/g, ' ')}).` : ''}
          </p>
        </div>
        <div className="btn-pair">
          <button type="button" className="ghost-btn" onClick={() => setRange(range === 'upcoming' ? 'all' : 'upcoming')}>
            {range === 'upcoming' ? 'Show past visits' : 'Hide past visits'}
          </button>
          <button type="button" className="solid-btn" onClick={() => { setAdding(true); setOpen(null); }}>
            New visit
          </button>
        </div>
      </div>

      <div className={open || adding ? 'split-view has-side' : 'split-view'}>
        <div className="window flat">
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
              <Empty>{range === 'upcoming' ? 'No visits today or coming up. Book one with “New visit”.' : 'No visits yet.'}</Empty>
            )}
            {days.map(day => (
              <React.Fragment key={day.key}>
                <div className="day">{day.label}</div>
                {day.rows.map(visit => (
                  <button
                    type="button"
                    className={visit.id === open ? 'tr row-btn on' : 'tr row-btn'}
                    key={visit.id}
                    aria-expanded={visit.id === open}
                    onClick={() => { setOpen(visit.id === open ? null : visit.id); setAdding(false); }}
                  >
                    <span className="mono">{timeOf(visit.scheduledAt, timeZone)}</span>
                    <span className="clip">{visit.patientName}</span>
                    <span className="muted">{visitTypes[visit.visitType] ?? visit.visitType}</span>
                    <span className="mono muted">{visit.durationMinutes} min</span>
                    <span>
                      <StatusPill visit={visit} />
                    </span>
                  </button>
                ))}
              </React.Fragment>
            ))}
          </div>
        </div>
        {adding && <NewVisitForm onClose={() => setAdding(false)} onDone={() => { setAdding(false); visits.reload(); }} />}
        {open && !adding && <Detail key={open} id={open} timeZone={timeZone} onChanged={visits.reload} onClose={() => setOpen(null)} />}
      </div>
    </div>
  );
}
