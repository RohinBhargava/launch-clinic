import React, { useEffect, useRef, useState } from 'react';
import { assistantApi, messageOf, visitsApi, type AgentTool, type Approval, type TaskResult } from '../api';
import { Empty, Failed, Loading, dateTimeOf, useLoad, visitTypes } from '../ui';
import { noteFailure } from '../failures';

/* Chat with the front-desk assistant. It looks things up by itself; anything
   that changes data comes back as an approval card first. */

const toolNames: Record<string, string> = {
  visits__patients_list_patients: 'Look up patients',
  visits__patients_get_patient: 'Open a patient’s full record',
  visits__patients_create_patient: 'Add patient',
  visits__visits_list_visits: 'Look up visits',
  visits__visits_get_visit: 'Open a visit',
  visits__visits_create_visit: 'Book visit',
  visits__visits_cancel_visit: 'Cancel visit',
  visits__visits_send_visit_reminder: 'Send reminder',
  visits__visits_complete_visit: 'Complete visit',
  visits__visits_estimate_visit: 'Estimate visit',
  visits__visits_summarize_visit: 'Write visit summary',
  visits__clinic_profile_get_clinic: 'Read clinic details',
  evidence__search_evidence: 'Search medical sources',
  evidence__verify_claims: 'Check claims against sources',
  evidence__get_article: 'Read a source',
  evidence__get_passages: 'Read passages from a source',
};

export function toolLabel(name: string, title?: string) {
  if (toolNames[name]) return toolNames[name];
  if (title) return title;
  const words = name.split('__').pop()!.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type Args = { params?: Record<string, unknown>; query?: Record<string, unknown>; body?: Record<string, unknown> };
const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');

/** Says what an approval would do in plain words. Looks up names where it can. */
async function describe(approval: Approval, timeZone?: string): Promise<string[]> {
  const args = (approval.arguments && typeof approval.arguments === 'object' ? approval.arguments : {}) as Args;
  const label = toolLabel(approval.name, text(approval.annotations?.title));
  const body = args.body ?? {};
  const visitId = text(args.params?.id);
  const lines: string[] = [];

  if (approval.name.startsWith('visits__visits_') && visitId) {
    // The schedule list holds no health details, so this is not a reveal.
    const visit = await visitsApi.listVisits().then(all => all.find(one => one.id === visitId), () => undefined);
    lines.push(visit ? `${label} · ${visit.patientName} · ${dateTimeOf(visit.scheduledAt, timeZone)}` : label);
  } else if (approval.name === 'visits__visits_create_visit') {
    const patientId = text(body.patientId);
    const patient = await visitsApi.listPatients().then(all => all.find(one => one.id === patientId), () => undefined);
    const when = text(body.scheduledAt);
    lines.push([label, patient?.name, when && !Number.isNaN(Date.parse(when)) ? dateTimeOf(when, timeZone) : when].filter(Boolean).join(' · '));
    const type = text(body.visitType) as keyof typeof visitTypes;
    const minutes = text(body.durationMinutes);
    lines.push([visitTypes[type] ?? type, minutes && `${minutes} minutes`].filter(Boolean).join(' · '));
    if (text(body.reason)) lines.push(`Reason: ${text(body.reason)}`);
  } else if (approval.name === 'visits__patients_create_patient') {
    lines.push([label, text(body.name)].filter(Boolean).join(' · '));
    lines.push('Saves their email, phone and date of birth');
  } else {
    lines.push(label);
    for (const [key, value] of Object.entries(body)) if (text(value)) lines.push(`${key}: ${text(value)}`);
  }

  if (approval.name === 'visits__visits_send_visit_reminder') lines.push('Send an email and a text · no health details');
  if (approval.name === 'visits__visits_complete_visit' && text(body.clinicianNote)) lines.push(`Note: ${text(body.clinicianNote)}`);
  if (approval.name === 'visits__visits_estimate_visit') lines.push(body.insured ? 'With insurance' : 'Without insurance');
  return lines.filter(Boolean);
}

type ApprovalState = 'waiting' | 'sending' | 'approved' | 'denied' | 'unknown';
type Message =
  | { id: number; kind: 'me'; text: string }
  | { id: number; kind: 'answer'; text: string; tools: TaskResult['toolCalls'] }
  | { id: number; kind: 'error'; text: string }
  | { id: number; kind: 'approval'; approval: Approval; lines: string[]; state: ApprovalState; error?: string };

/** Turns web addresses and [text](address) links in an answer into links. */
function Linked({ children }: { children: string }) {
  const parts: React.ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)/g;
  let last = 0;
  for (const match of children.matchAll(pattern)) {
    if (match.index > last) parts.push(children.slice(last, match.index));
    let href = match[2] ?? match[3];
    let tail = '';
    if (!match[2]) {
      const trimmed = href.replace(/[.,;:!?]+$/, '');
      tail = href.slice(trimmed.length);
      href = trimmed;
    }
    parts.push(
      <a key={match.index} className="text-link" href={href} target="_blank" rel="noreferrer noopener">
        {match[1] ?? href.replace(/^https?:\/\//, '')}
      </a>,
    );
    if (tail) parts.push(tail);
    last = match.index + match[0].length;
  }
  if (last < children.length) parts.push(children.slice(last));
  return <>{parts}</>;
}

function ToolList({ title, tools }: { title: string; tools: AgentTool[] }) {
  return (
    <>
      <h3 className="block-title">{title}</h3>
      {tools.length === 0 && <Empty>Nothing here.</Empty>}
      {tools.map(tool => (
        <div className="mock-row" key={tool.name} title={tool.available ? undefined : (tool.unavailableReason ?? undefined)}>
          <span className={tool.available ? 'dot dot-on' : 'dot dot-off'} />
          <span className={tool.available ? '' : 'muted'}>{toolLabel(tool.name, tool.title)}</span>
          {!tool.available && <span className="muted small row-end">off</span>}
        </div>
      ))}
    </>
  );
}

const starters = ['Who is coming in today?', 'Cancel the next visit and tell me who it was.', 'Send a reminder for tomorrow’s first visit.'];

export function Assistant() {
  const tools = useLoad(() => assistantApi.tools(), []);
  // Times are shown in the clinic's time zone, as on the Visits screen.
  const clinic = useLoad(
    () =>
      visitsApi.getClinic().catch(error => {
        noteFailure('clinic settings; showing times in this browser\'s zone', error);
        return null;
      }),
    []
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const nextId = useRef(1);
  // Continuations that have been sent. Checked before any send, so a decision
  // can never go out twice, even on a double click.
  const decided = useRef(new Set<string>());
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, thinking]);

  const add = (message: Message extends infer M ? (M extends { id: number } ? Omit<M, 'id'> : never) : never) =>
    setMessages(all => [...all, { ...message, id: nextId.current++ } as Message]);

  const show = async (result: TaskResult) => {
    if (result.answer) add({ kind: 'answer', text: result.answer, tools: result.toolCalls });
    if (result.approval) {
      const lines = await describe(result.approval, clinic.data?.timezone).catch(error => {
        noteFailure('approval details; showing the tool name only', error);
        return [toolLabel(result.approval!.name)];
      });
      add({ kind: 'approval', approval: result.approval, lines, state: 'waiting' });
    } else if (!result.answer) add({ kind: 'answer', text: 'Done. There was nothing more to say.', tools: result.toolCalls });
  };

  const ask = async (task: string) => {
    if (!task.trim() || thinking) return;
    setDraft('');
    add({ kind: 'me', text: task.trim() });
    setThinking(true);
    try {
      await show(await assistantApi.ask(task.trim()));
    } catch (error) {
      add({ kind: 'error', text: messageOf(error) });
    } finally {
      setThinking(false);
    }
  };

  const decide = async (id: number, approval: Approval, decision: 'approve' | 'deny') => {
    if (decided.current.has(approval.continuation)) return;
    decided.current.add(approval.continuation);
    const update = (patch: Partial<Extract<Message, { kind: 'approval' }>>) =>
      setMessages(all => all.map(message => (message.id === id && message.kind === 'approval' ? { ...message, ...patch } : message)));
    update({ state: 'sending' });
    setThinking(true);
    try {
      const result = await assistantApi.decide(approval.continuation, decision);
      update({ state: decision === 'approve' ? 'approved' : 'denied' });
      await show(result);
    } catch (error) {
      const status = (error as { status?: number }).status;
      // A refusal (400 and the like) means nothing ran. No answer at all means we cannot tell.
      update({
        state: 'unknown',
        error:
          status && status >= 400 && status < 500
            ? messageOf(error)
            : `${messageOf(error)} We could not confirm whether this happened. Check before asking again.`,
      });
    } finally {
      setThinking(false);
    }
  };

  const waiting = messages.some(message => message.kind === 'approval' && (message.state === 'waiting' || message.state === 'sending'));
  const list = tools.data?.tools ?? [];

  return (
    <div className="screen">
      <div className="screen-head">
        <div>
          <h1>Assistant</h1>
          <p className="muted">It looks things up by itself. Before it changes anything, it asks you.</p>
        </div>
      </div>

      <div className="split-view has-side">
        <section className="mock wide-mock chat" aria-label="Chat">
          <div className="chat-log" aria-live="polite">
            {messages.length === 0 && (
              <div className="starters">
                <Empty>Ask about patients or visits. Try one of these:</Empty>
                {starters.map(starter => (
                  <button type="button" className="ghost-btn" key={starter} disabled={thinking} onClick={() => ask(starter)}>
                    {starter}
                  </button>
                ))}
              </div>
            )}
            {messages.map(message => {
              if (message.kind === 'me')
                return (
                  <div className="bubble bubble-me" key={message.id}>
                    {message.text}
                  </div>
                );
              if (message.kind === 'error') return <Failed key={message.id} message={message.text} />;
              if (message.kind === 'answer')
                return (
                  <div className="bubble bubble-it" key={message.id}>
                    <Linked>{message.text}</Linked>
                    {message.tools.length > 0 && (
                      <div className="mock-note">
                        {message.tools.map(call => `${toolLabel(call.name)}${call.ok ? '' : ' (failed)'}`).join(' · ')}
                      </div>
                    )}
                  </div>
                );
              const locked = message.state !== 'waiting';
              return (
                <div className="approve" key={message.id}>
                  <div className="approve-title">The assistant wants to</div>
                  {message.lines.map((line, index) => (
                    <div className="approve-line" key={index}>
                      {line}
                    </div>
                  ))}
                  <div className="approve-actions">
                    <button type="button" className="solid-btn" disabled={locked} onClick={() => decide(message.id, message.approval, 'approve')}>
                      Approve
                    </button>
                    <button type="button" className="ghost-btn" disabled={locked} onClick={() => decide(message.id, message.approval, 'deny')}>
                      Not now
                    </button>
                  </div>
                  {message.state === 'sending' && <div className="mock-note">Working…</div>}
                  {message.state === 'approved' && <div className="mock-note">You approved this</div>}
                  {message.state === 'denied' && <div className="mock-note">You said not now · nothing was changed</div>}
                  {message.state === 'unknown' && (
                    <p className="note note-bad" role="alert">
                      {message.error}
                    </p>
                  )}
                </div>
              );
            })}
            {thinking && <Loading>The assistant is working…</Loading>}
            <div ref={end} />
          </div>
          <form
            className="inline-form"
            onSubmit={event => {
              event.preventDefault();
              void ask(draft);
            }}
          >
            <label className="grow">
              <span className="sr-only">Message</span>
              <input
                placeholder={waiting ? 'Answer the request above first' : 'Ask the assistant'}
                value={draft}
                disabled={waiting}
                onChange={event => setDraft(event.target.value)}
              />
            </label>
            <button className="solid-btn" disabled={thinking || waiting || !draft.trim()}>
              Send
            </button>
          </form>
          <div className="mock-note">Not medical advice. Each message is a fresh request.</div>
        </section>

        <aside className="mock wide-mock" aria-label="What it can do">
          <div className="panel-head">
            <span>What it can do</span>
          </div>
          {tools.loading && !tools.data && <Loading>Loading…</Loading>}
          {tools.error && <Failed message={tools.error} retry={tools.reload} />}
          {tools.data && list.length === 0 && <Empty>The assistant has no tools right now.</Empty>}
          {tools.data && list.length > 0 && (
            <>
              <ToolList title="Runs by itself" tools={list.filter(tool => !tool.requiresApproval)} />
              <ToolList title="Asks first" tools={list.filter(tool => tool.requiresApproval)} />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
