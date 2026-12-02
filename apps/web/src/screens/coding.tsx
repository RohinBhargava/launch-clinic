import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { visitsApi, type ClaimCheck, type Visit } from '../api';
import { Empty, Failed, Loading, Note, Pill, dateTimeOf, useAction, useLoad, visitTypes } from '../ui';
import { PageHead } from '../shell';

/* Medical coding: finished visits, the codes entered for them, and the claim
   check. Codes are entered when a visit is completed on the Visits screen. */

const findingLabels: Record<string, string> = {
  ncci_ptp: 'Billed together',
  ncci_mue: 'Too many units',
  lcd_ncd: 'No diagnosis',
  required_fields: 'Missing or unknown',
};

/** A finished visit's codes, each with what it means, and the claim check. Used here and on Visits. */
export function CodesAndClaim({ visit, disabled = false }: { visit: Visit; disabled?: boolean }) {
  const claim = useAction<ClaimCheck>();
  return (
    <>
      {visit.codes.length === 0 && <Empty>No codes were entered for this visit.</Empty>}
      {visit.codes.map((code, index) => (
        <div className="line code-row" key={`${code.kind}-${code.code}-${index}`}>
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
        <button
          type="button"
          className="btn"
          disabled={disabled || claim.busy}
          onClick={() => void claim.run(() => visitsApi.checkClaim(visit.id))}
        >
          {claim.busy ? 'Checking…' : claim.result ? 'Check again' : 'Check the claim'}
        </button>
      </div>
      {claim.result?.clean && <Note tone="ok">Clean. Nothing to fix.</Note>}
      {claim.result &&
        !claim.result.clean &&
        claim.result.findings.map((finding, index) => (
          <div className="line code-row" key={index}>
            <Pill tone="warn">{findingLabels[finding.category] ?? 'Finding'}</Pill>
            <span className="grow">{finding.message}</span>
            <span className="mono muted">{finding.carcCode}</span>
          </div>
        ))}
      {claim.result && !claim.result.clean && claim.result.findings.length === 0 && (
        <Note tone="bad">The claim would be turned down, but no reason came back.</Note>
      )}
      {claim.error && <Note tone="bad">Claim check failed. {claim.error}</Note>}
      <div className="fine">Sample codes and sample rules. Nothing is sent to an insurer.</div>
    </>
  );
}

function CodedVisit({ id, timeZone, onClose }: { id: string; timeZone?: string; onClose: () => void }) {
  const visit = useLoad(() => visitsApi.getVisit(id), [id]);
  return (
    <aside className="panel detail" aria-label="Codes for this visit">
      <div className="panel-head">
        <span>{visit.data ? visit.data.patientName : 'Visit'}</span>
        <span className="btn-pair">
          <NavLink className="btn" to={`/visits/${id}`}>
            Open the visit
          </NavLink>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </span>
      </div>
      {visit.loading && !visit.data && <Loading>Loading the visit…</Loading>}
      {visit.error && !visit.data && <Failed message={visit.error} retry={visit.reload} />}
      {visit.data && (
        <>
          <div className="line wrap">
            <span className="mono">{dateTimeOf(visit.data.scheduledAt, timeZone)}</span>
            <span className="muted">{visitTypes[visit.data.visitType] ?? visit.data.visitType}</span>
          </div>
          {visit.data.clinicianNote && (
            <div className="line">
              <span className="muted label">Note</span>
              <span>{visit.data.clinicianNote}</span>
            </div>
          )}
          <h3 className="block-title">Codes and claim</h3>
          <CodesAndClaim visit={visit.data} />
        </>
      )}
    </aside>
  );
}

export function Coding() {
  const clinic = useLoad(() => visitsApi.getClinic().catch(() => null), []);
  const timeZone = clinic.data?.timezone;
  const done = useLoad(() => visitsApi.listVisits({ status: 'completed' }), []);
  const [open, setOpen] = useState<string | null>(null);
  // Newest first: the visit just finished is the one people want to check.
  const rows = [...(done.data ?? [])].sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));

  return (
    <div className="screen">
      <PageHead
        shows="coding"
        title="Coding"
        lede="Finished visits and their codes. Check each claim before billing. Nothing is sent to an insurer."
        actions={
          <NavLink className="btn" to="/visits">
            Finish a visit
          </NavLink>
        }
      />
      <div className={open ? 'split-view has-side' : 'split-view'}>
        <div className="table-card">
          <div className="table">
            <div className="tr tr-coding th">
              <span>Date</span>
              <span>Patient</span>
              <span>Visit</span>
              <span />
            </div>
            {done.loading && !done.data && <Loading>Loading finished visits…</Loading>}
            {done.error && <Failed message={done.error} retry={done.reload} />}
            {done.data && rows.length === 0 && (
              <Empty
                action={
                  <NavLink className="btn btn-primary" to="/visits">
                    Go to Visits
                  </NavLink>
                }
              >
                No finished visits yet. Open a visit, write a short note and its codes (try J06.9 and PROC-001), then press
                Finish visit. It shows up here.
              </Empty>
            )}
            {rows.map(visit => (
              <button
                type="button"
                className={visit.id === open ? 'tr tr-coding row-btn on' : 'tr tr-coding row-btn'}
                key={visit.id}
                aria-expanded={visit.id === open}
                onClick={() => setOpen(visit.id === open ? null : visit.id)}
              >
                <span className="mono">{dateTimeOf(visit.scheduledAt, timeZone)}</span>
                <span className="clip">{visit.patientName}</span>
                <span className="muted">{visitTypes[visit.visitType] ?? visit.visitType}</span>
                <span className="row-end muted small">{visit.id === open ? 'Showing' : 'Check claim'}</span>
              </button>
            ))}
          </div>
        </div>
        {open && <CodedVisit key={open} id={open} timeZone={timeZone} onClose={() => setOpen(null)} />}
      </div>

      <section className="panel" aria-labelledby="code-help">
        <h2 id="code-help" className="panel-head">
          Codes you can try
        </h2>
        <div className="line wrap">
          <span className="muted label">Diagnosis</span>
          <span className="mono">J06.9</span>
          <span className="mono">Z00.00</span>
          <span className="muted small">Real ICD-10-CM codes from the demo’s short list</span>
        </div>
        <div className="line wrap">
          <span className="muted label">Procedure</span>
          <span className="mono">PROC-001 to PROC-011</span>
          <span className="muted small">Sample codes, not CPT. PROC-001 with PROC-002 is a claim problem.</span>
        </div>
      </section>
    </div>
  );
}
