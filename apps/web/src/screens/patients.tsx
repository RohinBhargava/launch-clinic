import { demoLocked } from '../config';
import React, { useState } from 'react';
import { NavLink, useParams, useSearchParams } from 'react-router-dom';
import { visitsApi, type NewPatient, type Patient } from '../api';
import { Empty, Failed, Loading, Note, dateTimeOf, useAction, useLoad, visitTypes } from '../ui';
import { PageHead } from '../shell';
import { StatusPill } from './visits';

/* Patients. Private details (birthday, phone, email, notes) load hidden; each
   has its own Show button, and the visits service logs every look. */

const blank: NewPatient = { name: '', email: '', phone: '', dateOfBirth: '', notes: '', emailReminders: true, smsReminders: false };

function AddPatient({ onDone, onClose }: { onDone: (patient: Patient) => void; onClose: () => void }) {
  const [form, setForm] = useState(blank);
  const [registrationKey] = useState(() => crypto.randomUUID());
  const create = useAction<Patient>();
  const set = (key: keyof NewPatient) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [key]: event.target.value });
  return (
    <form
      className="panel"
      aria-labelledby="add-patient-title"
      onSubmit={async event => {
        event.preventDefault();
        const notes = form.notes?.trim();
        const created = await create.run(() => visitsApi.createPatient({ ...form, notes: notes || undefined }, registrationKey));
        if (created) onDone(created);
      }}
    >
      <div className="panel-head">
        <h2 id="add-patient-title">Add a patient</h2>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="muted small">
        Make one up. Do not enter a real person.
        {demoLocked && ' On this demo the email must end in @example.com and the phone must be a 555-01xx number, for example +12025550143.'}
      </p>
      <label>
        Full name
        <input required value={form.name} onChange={set('name')} />
      </label>
      <label>
        Email
        <input type="email" required value={form.email} onChange={set('email')} />
      </label>
      <div className="pair">
        <label>
          Phone
          <input type="tel" required placeholder="+12025550143" pattern="\+[1-9][0-9]{6,14}" title="Start with + and the country code, for example +12025550143" value={form.phone} onChange={set('phone')} />
        </label>
        <label>
          Date of birth
          <input type="date" required max={new Date().toISOString().slice(0, 10)} value={form.dateOfBirth} onChange={set('dateOfBirth')} />
        </label>
      </div>
      <label>
        Notes (optional)
        <textarea rows={2} value={form.notes} onChange={set('notes')} />
      </label>
      <fieldset className="stack">
        <legend className="muted small">Appointment reminders the patient agreed to</legend>
        <label className="check">
          <input type="checkbox" checked={form.emailReminders === true} onChange={event => setForm({ ...form, emailReminders: event.target.checked })} />
          By email
        </label>
        <label className="check">
          <input type="checkbox" checked={form.smsReminders === true} onChange={event => setForm({ ...form, smsReminders: event.target.checked })} />
          By text message
        </label>
      </fieldset>
      <div className="row-actions">
        <span className="muted small">Birthday, phone, email and notes are stored locked.</span>
        <button className="btn btn-primary" disabled={create.busy}>
          {create.busy ? 'Adding…' : 'Add patient'}
        </button>
      </div>
      {create.error && <Note tone="bad">{create.error}</Note>}
    </form>
  );
}

export function Patients() {
  const patients = useLoad(() => visitsApi.listPatients(), []);
  const [params, setParams] = useSearchParams();
  const adding = params.get('add') === '1';
  const [added, setAdded] = useState<Patient | null>(null);
  const [query, setQuery] = useState('');
  const shown = (patients.data ?? []).filter(patient => patient.name.toLowerCase().includes(query.trim().toLowerCase()));
  const openAdd = () => {
    setAdded(null);
    setParams({ add: '1' });
  };

  return (
    <div className="screen">
      <PageHead
        shows="patients"
        title="Patients"
        lede="Open a patient to see their visits. Private details stay hidden until you press Show, and every look is logged."
        actions={
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            Add patient
          </button>
        }
      />
      {added && (
        <Note tone="ok">
          Added {added.name}.{' '}
          <NavLink className="text-link" to={`/patients/${added.id}`}>
            Open their page
          </NavLink>
        </Note>
      )}

      <div className={adding ? 'split-view has-side' : 'split-view'}>
        <div className="stack">
          <label className="search" htmlFor="filter-patients">
            <span className="sr-only">Find a patient by name</span>
            <input id="filter-patients" type="search" placeholder="Find a patient by name" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          <div className="table-card">
            <div className="table">
              <div className="tr tr-patients th">
                <span>Name</span>
                <span>Born</span>
                <span>Phone</span>
                <span />
              </div>
              {patients.loading && !patients.data && <Loading>Loading patients…</Loading>}
              {patients.error && <Failed message={patients.error} retry={patients.reload} />}
              {patients.data && patients.data.length === 0 && (
                <Empty
                  action={
                    <button type="button" className="btn btn-primary" onClick={openAdd}>
                      Add a patient
                    </button>
                  }
                >
                  This clinic has no patients yet. Add a made-up one to start.
                </Empty>
              )}
              {patients.data && patients.data.length > 0 && shown.length === 0 && <Empty>No patient called “{query.trim()}” here.</Empty>}
              {shown.map(patient => (
                <NavLink className="tr tr-patients row-btn" key={patient.id} to={`/patients/${patient.id}`}>
                  <span className="clip">{patient.name}</span>
                  <span className="mono muted">{patient.birthYear}</span>
                  <span className="mono muted">{patient.phoneMasked}</span>
                  <span className="row-end muted small">Open</span>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
        {adding && (
          <AddPatient
            onClose={() => setParams({})}
            onDone={patient => {
              setParams({});
              setAdded(patient);
              patients.reload();
            }}
          />
        )}
      </div>
    </div>
  );
}

type Field = 'dateOfBirth' | 'phone' | 'email' | 'notes';
const fields: Field[] = ['dateOfBirth', 'phone', 'email', 'notes'];
const fieldNames: Record<Field, string> = { dateOfBirth: 'Date of birth', phone: 'Phone', email: 'Email', notes: 'Notes' };

export function PatientPage() {
  const { id = '' } = useParams();
  const list = useLoad(() => visitsApi.listPatients(), []);
  const visits = useLoad(() => visitsApi.listPatientVisits(id), [id]);
  const clinic = useLoad(() => visitsApi.getClinic().catch(() => null), []);
  const [record, setRecord] = useState<Patient | null>(null);
  const [shown, setShown] = useState<Set<Field>>(new Set());
  const [busy, setBusy] = useState<Field | null>(null);
  const [error, setError] = useState('');
  const [lookedAt, setLookedAt] = useState('');
  const summary = list.data?.find(patient => patient.id === id);

  const show = async (field: Field) => {
    setError('');
    if (!record) {
      setBusy(field);
      try {
        // The full record. The visits service logs this call as a look at private details.
        setRecord(await visitsApi.revealPatient(id));
        setLookedAt(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }));
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Could not show that. Try again.');
        setBusy(null);
        return;
      }
      setBusy(null);
    }
    setShown(all => new Set(all).add(field));
  };
  const hide = (field: Field) =>
    setShown(all => {
      const next = new Set(all);
      next.delete(field);
      return next;
    });

  if (list.loading && !list.data) return <Loading>Loading the patient…</Loading>;
  if (list.error) return <Failed message={list.error} retry={list.reload} />;
  if (!summary)
    return (
      <div className="screen narrow">
        <h1>Patient not found</h1>
        <p className="lede-small">This patient is not at this clinic. If you work at two clinics, check the clinic at the top.</p>
        <NavLink className="btn" to="/patients">
          Back to patients
        </NavLink>
      </div>
    );

  const hidden: Record<Field, string> = {
    dateOfBirth: `••/••/${summary.birthYear}`,
    phone: summary.phoneMasked,
    email: '•••••@•••••',
    notes: '•••••',
  };

  return (
    <div className="screen">
      <PageHead
        shows="patients"
        title={summary.name}
        crumbs={[{ to: '/patients', label: 'Patients' }]}
        actions={
          <NavLink className="btn btn-primary" to="/visits?new=1" state={{ patientId: id }}>
            Book a visit
          </NavLink>
        }
      />
      <div className="two-up">
        <section className="panel" aria-labelledby="private-title">
          <h2 id="private-title" className="panel-head">
            Private details
          </h2>
          <p className="muted small">
            Hidden until you press Show. Each time you do, the app logs who looked, at which patient, and when.
          </p>
          {fields.map(field => {
            const open = shown.has(field) && record;
            const value = open ? (record[field] ?? '') || 'None' : hidden[field];
            return (
              <div className="line field" key={field}>
                <span className="muted label">{fieldNames[field]}</span>
                <span className={open ? 'grow field-value' : 'grow mono muted'}>{value}</span>
                {open ? (
                  <button type="button" className="btn" onClick={() => hide(field)} aria-label={`Hide ${fieldNames[field].toLowerCase()}`}>
                    Hide
                  </button>
                ) : (
                  <button type="button" className="btn" disabled={busy !== null} onClick={() => void show(field)} aria-label={`Show ${fieldNames[field].toLowerCase()}`}>
                    {busy === field ? 'Showing…' : 'Show'}
                  </button>
                )}
              </div>
            );
          })}
          {record && record.emailReminders !== undefined && (
            <div className="line field">
              <span className="muted label">Reminders</span>
              <span className="grow field-value">
                {[record.emailReminders && 'Email', record.smsReminders && 'Text'].filter(Boolean).join(', ') || 'None'}
                {record.remindersConsentSource && <span className="muted"> · {record.remindersConsentSource}</span>}
              </span>
            </div>
          )}
          {lookedAt && <Note tone="ok">Logged: you looked at {summary.name}’s private details at {lookedAt}.</Note>}
          {error && <Note tone="bad">{error}</Note>}
        </section>

        <section className="panel" aria-labelledby="patient-visits-title">
          <h2 id="patient-visits-title" className="panel-head">
            Visits
          </h2>
          {visits.loading && !visits.data && <Loading>Loading visits…</Loading>}
          {visits.error && <Failed message={visits.error} retry={visits.reload} />}
          {visits.data && visits.data.length === 0 && (
            <Empty
              action={
                <NavLink className="btn" to="/visits?new=1" state={{ patientId: id }}>
                  Book a visit
                </NavLink>
              }
            >
              No visits yet.
            </Empty>
          )}
          {[...(visits.data ?? [])]
            .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
            .map(visit => (
              <NavLink className="line link-line" key={visit.id} to={`/visits/${visit.id}`}>
                <span className="mono">{dateTimeOf(visit.scheduledAt, clinic.data?.timezone)}</span>
                <span className="muted grow">{visitTypes[visit.visitType] ?? visit.visitType}</span>
                <StatusPill visit={visit} />
              </NavLink>
            ))}
        </section>
      </div>
    </div>
  );
}
