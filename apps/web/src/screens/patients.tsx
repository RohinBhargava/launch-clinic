import { demoLocked } from '../config';
import React, { useState } from 'react';
import { messageOf, visitsApi, type NewPatient, type Patient } from '../api';
import { Empty, Failed, Loading, Note, useAction, useLoad } from '../ui';

type Reveal = { busy?: boolean; error?: string; record?: Patient; at?: string };

const blank: NewPatient = { name: '', email: '', phone: '', dateOfBirth: '', notes: '', emailReminders: true, smsReminders: false };

function AddPatient({ onDone, onClose }: { onDone: (patient: Patient) => void; onClose: () => void }) {
  const [form, setForm] = useState(blank);
  const [registrationKey] = useState(() => crypto.randomUUID());
  const create = useAction<Patient>();
  const set = (key: keyof NewPatient) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [key]: event.target.value });
  return (
    <form
      className="mock wide-mock"
      onSubmit={async event => {
        event.preventDefault();
        const notes = form.notes?.trim();
        const created = await create.run(() => visitsApi.createPatient({ ...form, notes: notes || undefined }, registrationKey));
        if (created) onDone(created);
      }}
    >
      <div className="panel-head">
        <span>Add patient</span>
        <button type="button" className="ghost-btn" onClick={onClose}>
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
        <span className="muted small">Private fields are stored encrypted.</span>
        <button className="solid-btn" disabled={create.busy}>
          {create.busy ? 'Adding…' : 'Add patient'}
        </button>
      </div>
      {create.error && <Note tone="bad">{create.error}</Note>}
    </form>
  );
}

export function Patients() {
  const patients = useLoad(() => visitsApi.listPatients(), []);
  const [reveals, setReveals] = useState<Record<string, Reveal>>({});
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState('');

  const reveal = async (id: string) => {
    setReveals(all => ({ ...all, [id]: { busy: true } }));
    try {
      const record = await visitsApi.revealPatient(id);
      const at = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
      setReveals(all => ({ ...all, [id]: { record, at } }));
    } catch (error) {
      setReveals(all => ({ ...all, [id]: { error: messageOf(error) } }));
    }
  };
  const hide = (id: string) => setReveals(({ [id]: _gone, ...rest }) => rest);

  return (
    <div className="screen">
      <div className="screen-head">
        <div>
          <h1>Patients</h1>
          <p className="muted">Private details load hidden. Showing them is recorded.</p>
        </div>
        <button type="button" className="solid-btn" onClick={() => { setAdding(true); setAdded(''); }}>
          Add patient
        </button>
      </div>
      {added && <Note tone="ok">{added} was added.</Note>}

      <div className={adding ? 'split-view has-side' : 'split-view'}>
        <div className="window flat">
          <div className="table">
            <div className="tr tr-patients th">
              <span>Name</span>
              <span>Born</span>
              <span>Phone</span>
              <span />
            </div>
            {patients.loading && !patients.data && <Loading>Loading patients…</Loading>}
            {patients.error && <Failed message={patients.error} retry={patients.reload} />}
            {patients.data && patients.data.length === 0 && <Empty>No patients yet. Add one to get started.</Empty>}
            {(patients.data ?? []).map(patient => {
              const state = reveals[patient.id];
              return (
                <React.Fragment key={patient.id}>
                  <div className="tr tr-patients">
                    <span className="clip">{patient.name}</span>
                    <span className="mono muted">{patient.birthYear}</span>
                    <span className="mono muted">{patient.phoneMasked}</span>
                    <span className="row-end">
                      {state?.record ? (
                        <button type="button" className="ghost-btn" onClick={() => hide(patient.id)}>
                          Hide
                        </button>
                      ) : (
                        <button type="button" className="ghost-btn" disabled={state?.busy} onClick={() => reveal(patient.id)}>
                          {state?.busy ? 'Loading…' : 'Reveal'}
                        </button>
                      )}
                    </span>
                  </div>
                  {state?.error && (
                    <div className="reveal">
                      <Failed message={state.error} retry={() => reveal(patient.id)} />
                    </div>
                  )}
                  {state?.record && (
                    <div className="reveal">
                      {state.record.dateOfBirth && (
                        <div className="mock-row">
                          <span className="muted label">Date of birth</span>
                          <span className="mono">{state.record.dateOfBirth}</span>
                        </div>
                      )}
                      {state.record.phone && (
                        <div className="mock-row">
                          <span className="muted label">Phone</span>
                          <span className="mono">{state.record.phone}</span>
                        </div>
                      )}
                      {state.record.email && (
                        <div className="mock-row">
                          <span className="muted label">Email</span>
                          <span className="mono clip">{state.record.email}</span>
                        </div>
                      )}
                      {state.record.notes && (
                        <div className="mock-row">
                          <span className="muted label">Notes</span>
                          <span>{state.record.notes}</span>
                        </div>
                      )}
                      {state.record.emailReminders !== undefined && (
                        <div className="mock-row">
                          <span className="muted label">Reminders</span>
                          <span>
                            {[state.record.emailReminders && 'Email', state.record.smsReminders && 'Text'].filter(Boolean).join(', ') || 'None'}
                            {state.record.remindersConsentSource && <span className="muted"> · {state.record.remindersConsentSource}</span>}
                          </span>
                        </div>
                      )}
                      <div className="mock-note">Reveal recorded · {state.at}</div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
        {adding && (
          <AddPatient
            onClose={() => setAdding(false)}
            onDone={patient => {
              setAdding(false);
              setAdded(patient.name);
              patients.reload();
            }}
          />
        )}
      </div>
    </div>
  );
}
