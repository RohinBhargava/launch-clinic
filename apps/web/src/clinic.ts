import { useEffect, useLayoutEffect, useState } from 'react';
import { auth } from './auth';
import { forgetToken } from './api';

/* A clinic is an IAM organization. The services read the active one from the
   sign-in token, so the token is thrown away whenever it changes. */

export type ClinicChoice = { id: string; name: string };

// Bumped whenever the list of clinics may have changed (one was created).
let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version++;
  listeners.forEach(listener => listener());
};

export function useClinics() {
  const session = auth.useSession();
  // Anything that is not the expected shape (a wrong address answers with a web page) counts as signed out.
  const user = session.data?.user?.email ? session.data.user : null;
  const userId = user?.id ?? null;
  const activeId = (user && session.data?.session?.activeOrganizationId) || null;
  const sessionId = user ? session.data?.session?.id : undefined;
  // A different tab can also change the signed-in account or active organization.
  useLayoutEffect(() => { forgetToken(); }, [sessionId, userId, activeId]);
  const [seen, setSeen] = useState(version);
  const [list, setList] = useState<{ for: string | null; clinics: ClinicChoice[]; error: string; pending: boolean }>({
    for: null,
    clinics: [],
    error: '',
    pending: false,
  });

  useEffect(() => {
    const listener = () => setSeen(version);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, []);

  // The clinics are loaded for the signed-in person, and again whenever that person changes.
  useEffect(() => {
    if (!userId) {
      setList({ for: null, clinics: [], error: '', pending: false });
      return;
    }
    let current = true;
    setList(previous => ({ ...previous, for: userId, error: '', pending: true, clinics: previous.for === userId ? previous.clinics : [] }));
    auth.organization.list().then(
      result => {
        if (!current) return;
        if (result.error || !Array.isArray(result.data))
          setList({ for: userId, clinics: [], error: 'We couldn’t load your clinics. Refresh the page to try again.', pending: false });
        else setList({ for: userId, clinics: result.data.map(({ id, name }) => ({ id, name })), error: '', pending: false });
      },
      () => current && setList({ for: userId, clinics: [], error: 'We couldn’t load your clinics. Refresh the page to try again.', pending: false }),
    );
    return () => {
      current = false;
    };
  }, [userId, seen]);

  const clinics = list.for === userId ? list.clinics : [];
  return {
    user,
    sessionId,
    sessionPending: session.isPending,
    sessionError: session.error,
    retrySession: session.refetch,
    clinics,
    clinicsPending: Boolean(userId) && (list.pending || list.for !== userId),
    clinicsError: list.for === userId ? list.error : '',
    activeId,
    active: clinics.find(clinic => clinic.id === activeId) ?? null,
  };
}

export async function switchClinic(organizationId: string) {
  const result = await auth.organization.setActive({ organizationId });
  if (result.error) throw new Error(result.error.message || 'We couldn’t switch clinics. Try again.');
  forgetToken();
}

export async function createClinic(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'clinic';
  const slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;
  const result = await auth.organization.create({ name, slug });
  if (result.error || !result.data) throw new Error(result.error?.message || 'We couldn’t create that clinic. Try again.');
  await switchClinic(result.data.id);
  changed();
}

export async function signOut() {
  const result = await auth.signOut();
  forgetToken();
  if (result.error) throw new Error('You could not be signed out. Try again.');
}
