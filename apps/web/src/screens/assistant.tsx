import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { assistantApi, messageOf, visitsApi, type AgentTool, type Approval, type TaskResult } from '../api';
import { Empty, Failed, Loading, dateTimeOf, useLoad, visitTypes } from '../ui';
import { noteFailure } from '../failures';
import { PageHead } from '../shell';
import { Icon } from '../brand';
import { openAssistantMemory } from '../assistantMemory';

/* The front-desk assistant. It looks things up by itself; anything that
   changes data comes back as a request for your OK first. The conversation
   lives in AssistantProvider, so the same chat is on its own screen and in
   the slide-over panel on every screen, and a request for your OK can also be
   shown where the action happens (Today, and the visit it is about). */

const toolNames: Record<string, string> = {
  visits__patients_list_patients: 'Look up patients',
  visits__patients_get_patient: 'Open a patient’s full record',
  visits__patients_create_patient: 'Add patient',
  visits__visits_list_visits: 'Look up visits',
  visits__visits_get_visit: 'Open a visit',
  visits__visits_create_visit: 'Book visit',
  visits__visits_cancel_visit: 'Cancel visit',
  visits__visits_send_visit_reminder: 'Send reminder',
  visits__visits_complete_visit: 'Finish visit',
  visits__visits_estimate_visit: 'Get a visit’s price',
  visits__visits_summarize_visit: 'Write a visit summary',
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

  if (approval.name === 'visits__visits_send_visit_reminder') lines.push('Send a reminder email · no health details');
  if (approval.name === 'visits__visits_complete_visit' && text(body.clinicianNote)) lines.push(`Note: ${text(body.clinicianNote)}`);
  if (approval.name === 'visits__visits_estimate_visit') lines.push(body.insured ? 'With insurance' : 'Without insurance');
  return lines.filter(Boolean);
}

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

type ApprovalState = 'waiting' | 'sending' | 'approved' | 'denied' | 'unknown';
export type ApprovalMessage = {
  id: number;
  kind: 'approval';
  approval: Approval;
  lines: string[];
  state: ApprovalState;
  /** The visit this action is about, when it is about one. */
  visitId?: string;
  error?: string;
};
type Message =
  | { id: number; kind: 'me'; text: string }
  | { id: number; kind: 'answer'; text: string; tools: TaskResult['toolCalls'] }
  | { id: number; kind: 'error'; text: string }
  | ApprovalMessage;
type NewMessage = Message extends infer M ? (M extends { id: number } ? Omit<M, 'id'> : never) : never;

const visitIdOf = (approval: Approval) => {
  const args = (approval.arguments && typeof approval.arguments === 'object' ? approval.arguments : {}) as Args;
  return approval.name.startsWith('visits__visits_') ? text(args.params?.id) || undefined : undefined;
};

type AssistantState = {
  messages: Message[];
  thinking: boolean;
  restoring: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  ask: (task: string) => Promise<void>;
  decide: (id: number, decision: 'approve' | 'deny') => Promise<void>;
  /** Requests still waiting for an OK. */
  waiting: ApprovalMessage[];
};

const AssistantContext = createContext<AssistantState | null>(null);

export function useAssistant() {
  const value = useContext(AssistantContext);
  if (!value) throw new Error('useAssistant needs AssistantProvider');
  return value;
}

// The parent remounts this provider whenever the signed-in session, user or clinic changes.
export function AssistantProvider({ scope, children }: { scope: string | null; children: React.ReactNode }) {
  const active = Boolean(scope);
  const [memory] = useState(() => openAssistantMemory(scope));
  const [restoring, setRestoring] = useState(Boolean(memory.token));
  const pending = useRef(restoring);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  // Times are shown in the clinic's time zone, as on the Visits screen. Nothing to load until a clinic is open.
  const clinic = useLoad(
    () =>
      active
        ? visitsApi.getClinic().catch(error => {
            noteFailure('clinic settings; showing times in this browser\'s zone', error);
            return null;
          })
        : Promise.resolve(null),
    [active]
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [thinking, setThinking] = useState(false);
  const [open, setOpen] = useState(false);
  const nextId = useRef(1);
  // Continuations that have been sent. Checked before any send, so a decision
  // can never go out twice, even on a double click or from two places at once.
  const decided = useRef(new Set<string>());
  const latest = useRef(messages);
  latest.current = messages;
  const timeZone = clinic.data?.timezone;

  const add = useCallback((message: NewMessage) => {
    if (!mounted.current) return;
    const item = { ...message, id: nextId.current++ } as Message;
    setMessages(all => [...all, item]);
  }, []);

  useEffect(() => {
    const saved = memory.token;
    if (!saved) return;
    let current = true;
    assistantApi.history(saved).then(({ messages: history }) => {
      if (!current || !mounted.current) return;
      // History restores display text only. A prior approval is never reconstructed as an action.
      if (!history.length) memory.replace(undefined);
      for (const turn of history) {
        if (turn.role === 'user') add({ kind: 'me', text: turn.content });
        else add({ kind: 'answer', text: turn.content, tools: [] });
      }
    }).catch(() => {
      if (current && mounted.current) add({ kind: 'error', text: 'Earlier messages could not be loaded. You can still ask a question.' });
    }).finally(() => {
      if (current && mounted.current) {
        pending.current = false;
        setRestoring(false);
      }
    });
    return () => { current = false; };
  }, [add, memory]);

  const show = useCallback(
    async (result: TaskResult) => {
      if (!mounted.current) return;
      if (result.memory) memory.replace(result.memory);
      if (result.answer) add({ kind: 'answer', text: result.answer, tools: result.toolCalls });
      if (result.approval) {
        const lines = await describe(result.approval, timeZone).catch(error => {
          noteFailure('approval details; showing the tool name only', error);
          return [toolLabel(result.approval!.name)];
        });
        add({ kind: 'approval', approval: result.approval, lines, state: 'waiting', visitId: visitIdOf(result.approval) });
      } else if (!result.answer) add({ kind: 'answer', text: 'Done. There was nothing more to say.', tools: result.toolCalls });
    },
    [add, memory, timeZone],
  );

  const ask = useCallback(
    async (task: string) => {
      if (!active || !task.trim() || pending.current) return;
      pending.current = true;
      add({ kind: 'me', text: task.trim() });
      setThinking(true);
      try {
        await show(await assistantApi.ask(task.trim(), memory.token));
      } catch (error) {
        add({ kind: 'error', text: messageOf(error) });
      } finally {
        pending.current = false;
        if (mounted.current) setThinking(false);
      }
    },
    [active, add, memory, show],
  );

  const decide = useCallback(
    async (id: number, decision: 'approve' | 'deny') => {
      const message = latest.current.find(one => one.id === id);
      if (!message || message.kind !== 'approval' || pending.current) return;
      const { approval } = message;
      if (decided.current.has(approval.continuation)) return;
      decided.current.add(approval.continuation);
      pending.current = true;
      const update = (patch: Partial<ApprovalMessage>) =>
        setMessages(all => all.map(one => (one.id === id && one.kind === 'approval' ? { ...one, ...patch } : one)));
      update({ state: 'sending' });
      setThinking(true);
      try {
        const result = await assistantApi.decide(approval.continuation, decision, memory.token);
        if (!mounted.current) return;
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
        pending.current = false;
        if (mounted.current) setThinking(false);
      }
    },
    [memory, show],
  );

  const waiting = messages.filter((one): one is ApprovalMessage => one.kind === 'approval' && (one.state === 'waiting' || one.state === 'sending'));
  return (
    <AssistantContext.Provider value={{ messages, thinking: thinking || restoring, restoring, open, setOpen, ask, decide, waiting }}>{children}</AssistantContext.Provider>
  );
}

/** A request for your OK. The same card shows in the chat, on Today and on the visit it is about. */
export function ApprovalCard({ message, where }: { message: ApprovalMessage; where?: string }) {
  const { decide } = useAssistant();
  const locked = message.state !== 'waiting';
  return (
    <div className="approve" role="group" aria-label="The assistant asks for your OK">
      <div className="approve-title">{where ?? 'The assistant asks for your OK to'}</div>
      {message.lines.map((line, index) => (
        <div className="approve-line" key={index}>
          {line}
        </div>
      ))}
      <div className="approve-actions">
        <button type="button" className="btn btn-primary" disabled={locked} onClick={() => void decide(message.id, 'approve')}>
          Approve
        </button>
        <button type="button" className="btn" disabled={locked} onClick={() => void decide(message.id, 'deny')}>
          Not now
        </button>
      </div>
      {message.state === 'sending' && <div className="fine">Working…</div>}
      {message.state === 'approved' && <div className="fine">Approved. The assistant did it.</div>}
      {message.state === 'denied' && <div className="fine">You said not now. Nothing was changed.</div>}
      {message.state === 'unknown' && (
        <p className="note note-bad" role="alert">
          {message.error}
        </p>
      )}
    </div>
  );
}

const starters = ['Who is coming in today?', 'Cancel the next visit and tell me who it was.', 'Send a reminder for tomorrow’s first visit.'];

/** The conversation and the message box. Used on the Assistant screen and in the slide-over panel. */
export function AssistantChat({ inputId }: { inputId: string }) {
  const { messages, thinking, restoring, ask, waiting } = useAssistant();
  const [draft, setDraft] = useState('');
  const [longWait, setLongWait] = useState(false);
  useEffect(() => {
    if (!thinking) {
      setLongWait(false);
      return;
    }
    const timer = window.setTimeout(() => setLongWait(true), 4000);
    return () => window.clearTimeout(timer);
  }, [thinking]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, thinking]);
  const blocked = waiting.length > 0;
  return (
    <>
      <div className="chat-log" aria-live="polite">
        {messages.length === 0 && !restoring && (
          <div className="starters">
            <p className="muted">Ask about patients or visits, or try one of these:</p>
            {starters.map(starter => (
              <button type="button" className="btn" key={starter} disabled={thinking} onClick={() => void ask(starter)}>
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
                  <div className="fine">Looked at: {message.tools.map(call => `${toolLabel(call.name)}${call.ok ? '' : ' (failed)'}`).join(' · ')}</div>
                )}
              </div>
            );
          return <ApprovalCard key={message.id} message={message} />;
        })}
        {thinking && <Loading>{restoring ? 'Loading earlier messages…' : longWait ? 'The agent sandbox may be starting up or resuming…' : 'The assistant is working…'}</Loading>}
        <div ref={end} />
      </div>
      <form
        className="inline-form"
        onSubmit={event => {
          event.preventDefault();
          const task = draft;
          setDraft('');
          void ask(task);
        }}
      >
        <label className="grow" htmlFor={inputId}>
          <span className="sr-only">Message to the assistant</span>
          <input
            id={inputId}
            placeholder={blocked ? 'Approve or say not now first' : 'Ask the assistant'}
            value={draft}
            disabled={blocked}
            onChange={event => setDraft(event.target.value)}
          />
        </label>
        <button className="btn btn-primary" disabled={thinking || blocked || !draft.trim()}>
          Send
        </button>
      </form>
      <div className="fine">Not medical advice. You can ask follow-up questions about this clinic.</div>
    </>
  );
}

/** The assistant as a panel that slides in over any screen. */
export function AssistantDrawer() {
  const { open, setOpen } = useAssistant();
  useEffect(() => {
    if (!open) return undefined;
    document.getElementById('drawer-input')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);
  if (!open) return null;
  return (
    <aside className="drawer" role="dialog" aria-modal="false" aria-labelledby="drawer-title">
      <div className="drawer-head">
        <h2 id="drawer-title">Assistant</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close the assistant"
          onClick={() => {
            setOpen(false);
            document.getElementById('open-assistant')?.focus();
          }}
        >
          <Icon name="close" />
        </button>
      </div>
      <p className="muted small">It looks things up by itself. Before it changes anything, it asks you.</p>
      <AssistantChat inputId="drawer-input" />
    </aside>
  );
}

function ToolList({ title, tools }: { title: string; tools: AgentTool[] }) {
  return (
    <>
      <h3 className="block-title">{title}</h3>
      {tools.length === 0 && <Empty>Nothing here.</Empty>}
      {tools.map(tool => (
        <div className="line" key={tool.name} title={tool.available ? undefined : (tool.unavailableReason ?? undefined)}>
          <span className={tool.available ? 'dot dot-on' : 'dot dot-off'} />
          <span className={tool.available ? '' : 'muted'}>{toolLabel(tool.name, tool.title)}</span>
          {!tool.available && <span className="muted small row-end">off</span>}
        </div>
      ))}
    </>
  );
}

export function Assistant() {
  const tools = useLoad(() => assistantApi.tools(), []);
  const { setOpen } = useAssistant();
  // On its own screen the chat is already showing, so the panel is not needed.
  useEffect(() => setOpen(false), [setOpen]);
  const list = tools.data?.tools ?? [];
  return (
    <div className="screen">
      <PageHead shows="assistant" title="Assistant" lede="It looks things up by itself. Before it changes anything, it asks you. You can also open it from the top of any screen." />

      <div className="split-view has-side">
        <section className="panel chat" aria-label="Chat">
          <AssistantChat inputId="page-input" />
        </section>

        <aside className="panel" aria-label="What it can do">
          <div className="panel-head">
            <span>What it can do</span>
          </div>
          {tools.loading && !tools.data && <Loading>Loading…</Loading>}
          {tools.error && <Failed message={tools.error} retry={tools.reload} />}
          {tools.data && list.length === 0 && <Empty>The assistant has no tools right now. Check that the visits service is running, then reload.</Empty>}
          {tools.data && list.length > 0 && (
            <>
              <ToolList title="Does by itself" tools={list.filter(tool => !tool.requiresApproval)} />
              <ToolList title="Asks for your OK first" tools={list.filter(tool => tool.requiresApproval)} />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
